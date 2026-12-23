'use client';

/* The few things the Messages screens need from the app around them — moving between pages,
   a short notice on screen, opening a record — given here in ERP Trading's terms (Next.js
   pages, records opened in their module's drawer with ?id=). */

import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { MODULES } from '@/lib/modules';
import type { CollectionName } from '@/lib/types';
import { useStore } from '@/components/DataProvider';
import { collOfPath, setRecordStore } from './records';

interface MxApp {
  /** "messages/inbox" (a folder), or a page path such as "/clients?id=C-001". */
  goto: (path: string) => void;
  toast: (text: string) => void;
  /** The open folder on the Messages page. */
  tab: string;
  /** "messages" on the Messages page, else the module (collection) the page shows. */
  page: string;
  setQuery: (q: string) => void;
  openEdit: (coll: string, id: string) => void;
  openAttachments: (coll: string, id: string) => void;
  sectionDenied: (id: string) => boolean;
  denied: (need?: string) => boolean;
  dataVersion: number;
}

const Ctx = createContext<MxApp | null>(null);

export function MxAppProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname() || '/';
  const params = useSearchParams();
  const s = useStore();
  setRecordStore(s);

  // Bumped whenever the records change, so a record shown beside a message stays current.
  const [dataVersion, setDataVersion] = useState(0);
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    setDataVersion((v) => v + 1);
  }, [s]);

  const [note, setNote] = useState<{ text: string; n: number } | null>(null);
  const toast = useCallback((text: string) => setNote((p) => ({ text, n: (p?.n || 0) + 1 })), []);
  useEffect(() => {
    if (!note) return;
    const t = setTimeout(() => setNote(null), 3200);
    return () => clearTimeout(t);
  }, [note]);

  const goto = useCallback(
    (path: string) => {
      if (path.startsWith('/')) return router.push(path);
      const [page, sub] = path.split('/');
      if (page === 'messages') return router.push(`/messages?f=${encodeURIComponent(sub || 'inbox')}`);
      router.push('/' + path);
    },
    [router]
  );
  const openRec = useCallback(
    (coll: string, id: string) => {
      const m = MODULES[coll as CollectionName];
      if (m) router.push(`${m.href}?id=${encodeURIComponent(id)}`);
    },
    [router]
  );

  const onMessages = pathname.replace(/\/$/, '') === '/messages';
  const value = useMemo<MxApp>(
    () => ({
      goto,
      toast,
      tab: onMessages ? params.get('f') || 'inbox' : '',
      page: onMessages ? 'messages' : collOfPath(pathname) || '',
      setQuery: () => undefined,
      openEdit: openRec,
      openAttachments: openRec,
      sectionDenied: () => false,
      denied: () => false,
      dataVersion,
    }),
    [goto, toast, onMessages, params, pathname, openRec, dataVersion]
  );

  return (
    <Ctx.Provider value={value}>
      {children}
      {note && (
        <div key={note.n} className="mx-toast" role="status" aria-live="polite">
          {note.text}
        </div>
      )}
    </Ctx.Provider>
  );
}

export function useApp(): MxApp {
  const c = useContext(Ctx);
  if (!c) throw new Error('useApp must be used within MxAppProvider');
  return c;
}
