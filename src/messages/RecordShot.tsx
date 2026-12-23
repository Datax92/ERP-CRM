'use client';

/* The record a message is about, shown as a read-only form beside the message
   (the right half of the message window), so it can be read without leaving the message. */

import React, { useMemo } from 'react';
import { useApp } from './app';
import { useMessages } from './MessagesContext';
import { findRecord, kindOf } from './records';
import { useStore } from '@/components/DataProvider';
import { MODULES, labelOf, type FieldDef } from '@/lib/modules';
import { fmtDate } from '@/lib/calc';
import type { CollectionName, Rec } from '@/lib/types';

function shown(f: FieldDef, v: any, r: Rec, s: ReturnType<typeof useStore>): string {
  if (v == null || v === '') return '';
  if (f.type === 'checkbox') return v ? 'Yes' : 'No';
  if (Array.isArray(v)) return v.map(String).join(', ');
  if (f.type === 'date') return fmtDate(String(v)) || String(v);
  if (f.type === 'number') return Number(v).toLocaleString('en-US', { maximumFractionDigits: 4 });
  if (f.type === 'currency') return `${r.currency || ''} ${r.exchangeRate ? `@ ${r.exchangeRate}` : ''}`.trim();
  if (f.type === 'ref' && f.ref) {
    const hit = (s.byId as any)[f.ref]?.get(String(v));
    return hit ? labelOf(f.ref, hit, s) : String(v);
  }
  if (typeof v === 'object') return '';
  return String(v);
}

export function RecordShot({ coll, id, label, onOpen, onClose }: { coll: string; id: string; label?: string; onOpen?: () => void; onClose?: () => void }) {
  const { sectionDenied, openEdit, openAttachments, dataVersion } = useApp();
  const { hasRecords } = useMessages();
  const store = useStore();
  const kind = kindOf(coll);
  const denied = !hasRecords || (!!kind && sectionDenied(kind.section));
  const rec = denied ? null : findRecord(coll, id);
  const mod = MODULES[coll as CollectionName];
  const formId = rec && mod ? coll : null;

  const rows = useMemo(() => {
    if (!rec || !mod) return [];
    const out: { g?: string; l?: string; v?: string; files?: number }[] = [];
    let group = '';
    for (const f of mod.fields) {
      if (f.showIf && !f.showIf(rec)) continue;
      const g = f.section || (group ? '' : 'Details');
      if (g && g !== group) {
        out.push({ g });
        group = g;
      }
      out.push({ l: f.label, v: shown(f, rec[f.name], rec, store) || '—' });
    }
    const n = Array.isArray(rec.attachments) ? rec.attachments.length : 0;
    out.push({ g: 'Files' });
    out.push({ l: 'Attachments', v: n ? `${n} file${n === 1 ? '' : 's'}` : '—', files: n });
    return out.filter((r, i) => !r.g || (out[i + 1] && !out[i + 1].g));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rec, mod, dataVersion]);

  return (
    <div className="erp-shot">
      <div className="erp-shot-cap">
        <b>{kind ? kind.module : 'Record'}</b>
        <span title={label || id}>{label || id}</span>
        <span className="spacer" />
        {rec && formId && (
          <button
            type="button"
            onClick={() => {
              onClose?.();
              openEdit(coll, id);
            }}
            title="Open the record's form to change it"
          >
            Edit
          </button>
        )}
        {rec && onOpen && (
          <button type="button" onClick={onOpen} title={`Show it in the ${kind ? kind.module.toLowerCase() : 'record'} list`}>
            Open in list
          </button>
        )}
      </div>
      {denied ? (
        <p className="erp-shot-note">This record is kept in a module your login has not been given. Its name is saved on the message: {label || id}.</p>
      ) : !rec ? (
        <p className="erp-shot-note">Record {id} is not in the books any more (deleted, or not loaded yet).</p>
      ) : (
        <div className="erp-shot-body">
          <dl className="erp-shot-grid">
            <dt>Record #</dt>
            <dd>
              <b>{id}</b>
            </dd>
            {rows.map((r, i) =>
              r.g ? (
                <div key={i} className="erp-shot-g">
                  {r.g}
                </div>
              ) : (
                <React.Fragment key={i}>
                  <dt>{r.l}</dt>
                  <dd>
                    {r.files ? (
                      <button type="button" className="erp-shot-files" onClick={() => {
                          onClose?.();
                          openAttachments(coll, id);
                        }}>
                        {r.v}
                      </button>
                    ) : (
                      r.v
                    )}
                  </dd>
                </React.Fragment>
              )
            )}
          </dl>
        </div>
      )}
    </div>
  );
}
