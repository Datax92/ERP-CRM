import { beforeEach, expect, it, vi } from 'vitest';
vi.mock('@/lib/db', () => import('./memory-db'));
vi.mock('@/components/RecordDrawer', () => ({ RecordLink: ({ children }: { children: unknown }) => children }));
import { mem, saveRecord, store } from './memory-db';
import { MODULES, isLoanReceivable } from '@/lib/modules';
import { applyFilters } from '@/components/ModulePage';
import { cashFlows, loanBalances } from '@/lib/finance';
import { bestRate, compareRates } from '@/lib/rates';
import { costSheetTaxes, reportByKey } from '@/lib/standardReports';
import type { CollectionName, Rec } from '@/lib/types';

beforeEach(() => mem.reset());
async function save(col: CollectionName, data: Partial<Rec>) {
  const m = MODULES[col];
  const r = { id: '', ...m.defaults(store()), ...data } as Rec;
  return saveRecord(col, { ...r, ...m.compute?.(r) }, { itemsMode: m.itemsMode?.(r), amountField: m.amountField, serialPrefix: m.prefix });
}
const none = { q: '', from: '', to: '', sel: {} };

it('records when a client contact resigns or retires, and the company they joined', async () => {
  await save('clients', { id: 'a', name: 'Cement Co', contactPerson: 'Ali', personStatus: 'Resigned', joinedCompany: 'Steel Mills', leftDate: '2026-11-01' });
  await save('clients', { id: 'b', name: 'Power Co', contactPerson: 'Sara', personStatus: 'Retired' });
  await save('clients', { id: 'c', name: 'Oil Co', contactPerson: 'Omar' });
  const s = store();
  const col = MODULES.clients.columns.find((c) => c.key === 'personStatus')!;
  expect(col.cell(s.byId.clients.get('a')!, s)).toMatchObject({ text: 'Resigned', subtext: expect.stringContaining('Joined Steel Mills') });
  expect(col.cell(s.byId.clients.get('c')!, s).text).toBe('Working');
  expect(applyFilters(MODULES.clients, s.clients, { ...none, sel: { personStatus: 'Retired' } }, s).map((r) => r.id)).toEqual(['b']);
  expect(applyFilters(MODULES.clients, s.clients, { ...none, q: 'steel mills' }, s).map((r) => r.id)).toEqual(['a']);
});

it('compares supplier rates on a quotation across currencies and marks the lowest', () => {
  const q = { id: 'q', rateComparison: [
    { supplierId: 'a', currency: 'PKR', price: 300000 },
    { supplierId: 'b', currency: 'USD', exchangeRate: 280, price: 1000 },
    { supplierId: 'c', currency: 'PKR', price: 0 },
  ] };
  const rows = compareRates(q);
  expect(bestRate(q)?.supplierId).toBe('b');
  expect(rows[0].diffPct).toBeCloseTo((300000 - 280000) / 280000 * 100);
  expect(rows[2].best).toBe(false);
});

it('keeps loans payable and receivable apart in balances and cash flow', async () => {
  await save('investors', { id: 'p', name: 'Bank', principal: 1000, repaid: 200 });
  await save('investors', { id: 'r', name: 'Friend', principal: 500, repaid: 100, loanSide: 'Receivable (we lent)' });
  const s = store();
  expect(isLoanReceivable(s.byId.investors.get('p')!)).toBe(false);
  expect(loanBalances(s)).toEqual({ payable: 800, receivable: 400 });
  const flows = cashFlows(s);
  expect(flows.find((f) => f.id === 'p')?.dir).toBe('in');
  expect(flows.find((f) => f.id === 'r')).toMatchObject({ dir: 'out', kind: 'Loans given' });
});

it('finds suppliers by brand and product, also from what they supplied', async () => {
  await save('suppliers', { id: 'a', name: 'Alpha', brands: ['Siemens'], products: ['Motor'] });
  await save('suppliers', { id: 'b', name: 'Beta' });
  await save('quotations', { date: '2026-11-01', items: [{ description: 'Valve', product: 'Gate valve', brand: 'KSB', supplierId: 'b', qty: 1, unitCost: 1, unitPrice: 2 }] });
  const s = store();
  const find = (q: string) => applyFilters(MODULES.suppliers, s.suppliers, { ...none, q }, s).map((r) => r.id);
  expect(find('siemens')).toEqual(['a']);
  expect(find('motor')).toEqual(['a']);
  expect(find('ksb')).toEqual(['b']);
  expect(applyFilters(MODULES.suppliers, s.suppliers, { ...none, sel: { brand: 'KSB' } }, s).map((r) => r.id)).toEqual(['b']);
});

it('offers separate country lists on client and supplier records', () => {
  expect(MODULES.clients.fields.find((f) => f.name === 'country')?.list).toBe('clientCountries');
  expect(MODULES.suppliers.fields.find((f) => f.name === 'country')?.list).toBe('supplierCountries');
});

it('lists every tax paid on the cost sheets', async () => {
  await save('costSheets', { id: 'k', title: 'Pumps', date: '2026-11-02', taxMode: 'wht', whtSaleRate: 4, whtImportRate: 0, gstOutputRate: 0, gstInputRate: 0, items: [{ description: 'Pump', qty: 1, unitCost: 500, unitPrice: 1000 }] });
  await save('costSheets', { id: 'z', title: 'No tax', date: '2026-11-03', taxMode: 'none', items: [{ description: 'Pump', qty: 1, unitCost: 500, unitPrice: 1000 }] });
  const s = store();
  expect(costSheetTaxes(s.byId.costSheets.get('k')!)).toMatchObject({ whtSale: 40, total: 40 });
  const out = reportByKey('taxesPaid')!.run(s, {});
  expect(out.rows.map((r) => r.link?.id)).toEqual(['k']);
});
