"use client";
/* Records a message can be about, for ERP Trading: every module (clients, RFQs, orders…),
   how one is named in a list, and where it is opened. The live records come from the
   DataProvider; MessagesProvider hands them in with setRecordStore on every change. */

import { MODULES, labelOf } from '@/lib/modules';
import type { Store } from '@/lib/derive';
import type { CollectionName, Rec } from '@/lib/types';

export interface RecordKind {
  coll: string;
  module: string;
  label: (r: any) => string;
  /** Page the record is opened on (its drawer opens with ?id=). */
  path: (r: any) => string;
  need?: string;
  /** The module (page) the records are kept in: in ERP Trading, the collection itself. */
  section: string;
}

let store: Store | null = null;
/** The records as they are now (called by MessagesProvider). */
export function setRecordStore(s: Store) {
  store = s;
}

export const RECORD_KINDS: RecordKind[] = (Object.keys(MODULES) as CollectionName[]).map((col) => ({
  coll: col,
  module: MODULES[col].singular,
  section: col,
  label: (r: Rec) => {
    const name = store ? labelOf(col, r, store) : '';
    return name && name !== r.id ? `${r.id} · ${name}` : String(r.id);
  },
  path: (r: Rec) => `${MODULES[col].href}?id=${encodeURIComponent(r.id)}`,
}));

/** The module (page) a kind of record belongs to: its collection. */
export const sectionOfColl = (coll?: string | null) => RECORD_KINDS.find((k) => k.coll === coll)?.section || '';

export const kindOf = (coll?: string | null) => RECORD_KINDS.find((k) => k.coll === coll) || null;

export function findRecord(coll: string, id: string): any | null {
  if (!store) return null;
  const map = (store.byId as any)[coll] as Map<string, Rec> | undefined;
  return map ? map.get(id) || null : null;
}

/** The link saved on a message, read from the record as it is now. */
export function recordLink(coll: string, id: string) {
  const k = kindOf(coll);
  const r = findRecord(coll, id);
  if (!k) return null;
  return { coll, id, module: k.module, label: r ? k.label(r) : id };
}

/** Records of one kind, newest first, that match a search — for picking one in a message. */
export function searchRecords(coll: string, q: string, limit = 40) {
  const k = kindOf(coll);
  const list: any[] = store ? (((store as any)[coll] as Rec[]) || []).slice() : [];
  if (!k) return [];
  const needle = q.trim().toLowerCase();
  const out: { id: string; label: string }[] = [];
  for (let i = list.length - 1; i >= 0 && out.length < limit; i--) {
    const r = list[i];
    if (!r || !r.id) continue;
    const label = k.label(r);
    if (!needle || label.toLowerCase().includes(needle)) out.push({ id: r.id, label });
  }
  return out;
}

/** The module a page shows, from its path: e.g. /sales-orders → salesOrders. */
export function collOfPath(pathname: string): CollectionName | null {
  const p = pathname.replace(/\/$/, '') || '/';
  const hit = (Object.keys(MODULES) as CollectionName[]).find((c) => MODULES[c].href === p);
  return hit || null;
}
