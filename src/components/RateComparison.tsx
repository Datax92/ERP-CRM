"use client";

import { Plus, Trash2 } from "lucide-react";
import { useStore } from "./DataProvider";
import { ListSelect, RefSelect } from "./fields";
import { Section } from "./ui";
import { fmtMoney, fmtNum, fmtPct } from "@/lib/calc";
import { fetchRateToPKR } from "@/lib/fx";
import { compareRates, type SupplierRate } from "@/lib/rates";
import type { Rec } from "@/lib/types";

/** Rates from two or three suppliers for the same offer, side by side, the lowest marked. */
export function RateComparison({ data, set }: { data: Rec; set: (patch: Partial<Rec>) => void }) {
  const s = useStore();
  const rows: SupplierRate[] = Array.isArray(data.rateComparison) ? data.rateComparison : [];
  const compared = compareRates(data);
  const write = (next: SupplierRate[]) => set({ rateComparison: next });
  const change = (i: number, patch: Partial<SupplierRate>) => write(rows.map((r, j) => (j === i ? { ...r, ...patch } : r)));
  const add = () => write([...rows, { supplierId: "", currency: data.currency || "PKR", exchangeRate: data.currency && data.currency !== "PKR" ? data.exchangeRate : 1 }]);
  const setCurrency = async (i: number, currency: string) => {
    const cur = currency || "PKR";
    change(i, { currency: cur, exchangeRate: cur === "PKR" ? 1 : rows[i].exchangeRate });
    if (cur === "PKR") return;
    try {
      const rate = await fetchRateToPKR(cur);
      write(rows.map((r, j) => (j === i ? { ...r, currency: cur, exchangeRate: rate } : r)));
    } catch {
      // The rate is typed in by hand.
    }
  };
  const chosen = data.selectedSupplierId;

  return (
    <Section title="Supplier rate comparison">
      <p className="mb-3 text-sm text-muted">
        Enter the rate each supplier quoted for this offer (usually 2–3 suppliers). Rates in other currencies are converted to PKR so they can be compared; the lowest is marked.
      </p>
      {rows.length === 0 ? (
        <p className="mb-3 text-sm text-faint">No supplier rates yet.</p>
      ) : (
        <div className="mb-3 overflow-x-auto rounded-md border border-line">
          <table className="erp-table w-full text-sm">
            <thead className="bg-surface-2/70 text-left">
              <tr>
                {["Supplier", "Brand / make", "Origin", "Currency", "Rate to PKR", "Price", "Price (PKR)", "vs lowest", "Delivery", "Payment terms", "Remarks", ""].map((h) => (
                  <th key={h} className="px-2 py-2 text-xs font-medium whitespace-nowrap text-muted">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {compared.map((r) => {
                const i = r.index;
                return (
                  <tr key={i} className={`border-t border-line ${r.best ? "bg-good/10" : ""}`}>
                    <td className="min-w-48 px-2 py-1.5"><RefSelect col="suppliers" value={r.supplierId} onChange={(v) => change(i, { supplierId: v })} /></td>
                    <td className="min-w-28 px-2 py-1.5"><input className="field" value={r.brand ?? ""} onChange={(e) => change(i, { brand: e.target.value })} /></td>
                    <td className="min-w-32 px-2 py-1.5"><ListSelect list="countries" value={r.origin ?? ""} onChange={(v) => change(i, { origin: v })} /></td>
                    <td className="min-w-24 px-2 py-1.5"><ListSelect list="currencies" value={r.currency || "PKR"} onChange={(v) => void setCurrency(i, v)} /></td>
                    <td className="min-w-24 px-2 py-1.5">
                      {(r.currency || "PKR") === "PKR" ? <span className="text-faint">1</span> : <input className="field font-mono" type="number" step="any" min="0" aria-label="Exchange rate to PKR" value={r.exchangeRate ?? ""} onChange={(e) => change(i, { exchangeRate: e.target.value === "" ? undefined : Number(e.target.value) })} />}
                    </td>
                    <td className="min-w-28 px-2 py-1.5"><input className="field font-mono" type="number" step="any" min="0" aria-label="Price" value={r.price ?? ""} onChange={(e) => change(i, { price: e.target.value === "" ? undefined : Number(e.target.value) })} /></td>
                    <td className="num px-2 py-1.5 text-right whitespace-nowrap">{r.pkr ? `PKR ${fmtNum(r.pkr)}` : "—"}</td>
                    <td className="px-2 py-1.5 whitespace-nowrap">
                      {r.best ? <span className="font-semibold text-good">Lowest</span> : r.diffPct != null ? <span className="text-bad">+{fmtPct(r.diffPct)}</span> : "—"}
                    </td>
                    <td className="min-w-28 px-2 py-1.5"><input className="field" placeholder="e.g. 6–8 weeks" value={r.delivery ?? ""} onChange={(e) => change(i, { delivery: e.target.value })} /></td>
                    <td className="min-w-32 px-2 py-1.5"><ListSelect list="paymentTerms" value={r.paymentTerms ?? ""} onChange={(v) => change(i, { paymentTerms: v })} /></td>
                    <td className="min-w-36 px-2 py-1.5"><input className="field" value={r.remarks ?? ""} onChange={(e) => change(i, { remarks: e.target.value })} /></td>
                    <td className="px-2 py-1.5 whitespace-nowrap">
                      <button type="button" className={`btn px-2 text-xs ${chosen && chosen === r.supplierId ? "btn-primary" : ""}`} disabled={!r.supplierId} onClick={() => set({ selectedSupplierId: chosen === r.supplierId ? "" : r.supplierId })} title="Mark the supplier chosen for this offer">
                        {chosen && chosen === r.supplierId ? "Chosen" : "Choose"}
                      </button>
                      <button type="button" className="btn ml-1 px-2" aria-label="Remove supplier rate" onClick={() => write(rows.filter((_, j) => j !== i))}><Trash2 size={13} /></button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      <div className="flex flex-wrap items-center gap-3">
        <button type="button" className="btn" onClick={add}><Plus size={14} /> Add supplier rate</button>
        {(() => {
          const best = compared.find((r) => r.best);
          if (!best) return null;
          const name = s.byId.suppliers.get(best.supplierId)?.name || "Supplier";
          return <span className="text-sm">Lowest: <strong>{name}</strong> at {fmtMoney(best.price, best.currency || "PKR")}{(best.currency || "PKR") !== "PKR" ? ` (PKR ${fmtNum(best.pkr)})` : ""}</span>;
        })()}
        {chosen && <span className="text-sm text-muted">Chosen supplier: <strong>{s.byId.suppliers.get(chosen)?.name || "—"}</strong></span>}
      </div>
    </Section>
  );
}
