import { num } from "./calc";
import type { Rec } from "./types";

/** One supplier's rate on a quotation's rate comparison. */
export type SupplierRate = {
  supplierId: string;
  brand?: string;
  origin?: string;
  currency?: string;
  exchangeRate?: number;
  price?: number;
  delivery?: string;
  paymentTerms?: string;
  remarks?: string;
};

export type ComparedRate = SupplierRate & { index: number; pkr: number; best: boolean; diffPct: number | null };

/** The rate in PKR, so suppliers quoting in different currencies can be compared. */
export const ratePKR = (r: SupplierRate) => num(r.price) * (!r.currency || r.currency === "PKR" ? 1 : num(r.exchangeRate) || 0);

/** Every supplier's rate on a quotation, with the lowest marked and how far each is above it. */
export function compareRates(q: Rec): ComparedRate[] {
  const rows: SupplierRate[] = Array.isArray(q.rateComparison) ? q.rateComparison : [];
  const priced = rows.map((r, index) => ({ ...r, index, pkr: ratePKR(r) }));
  const best = Math.min(...priced.filter((r) => r.pkr > 0).map((r) => r.pkr));
  return priced.map((r) => ({
    ...r,
    best: r.pkr > 0 && r.pkr === best,
    diffPct: r.pkr > 0 && Number.isFinite(best) && best > 0 ? ((r.pkr - best) / best) * 100 : null,
  }));
}

/** The lowest-priced supplier on a quotation's rate comparison, if any rate is filled in. */
export const bestRate = (q: Rec) => compareRates(q).find((r) => r.best);
