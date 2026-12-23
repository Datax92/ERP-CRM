'use client';

/* Puts Messages around the whole app: the providers, plus the compose window and a record's
   comment panel, which can open from any page. */

import React, { Suspense } from 'react';
import { MxAppProvider } from './app';
import { MessagesProvider } from './MessagesContext';
import { ComposeModal } from './Compose';
import { RecordThreadDrawer } from './RecordThread';

export function MessagesRoot({ children }: { children: React.ReactNode }) {
  return (
    <Suspense fallback={<div className="grid min-h-screen place-items-center text-muted">Loading…</div>}>
      <MxAppProvider>
        <MessagesProvider>
          {children}
          <RecordThreadDrawer />
          <ComposeModal />
        </MessagesProvider>
      </MxAppProvider>
    </Suspense>
  );
}
