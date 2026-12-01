'use client';

import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui';

interface ConfirmState {
  message: string;
  resolve: (value: boolean) => void;
}

type ConfirmFn = (message: string) => Promise<boolean>;

const ConfirmContext = createContext<ConfirmFn | null>(null);

/** Replaces window.confirm() with a dialog in the app's own system (a cotton
 * letterpress card, an ink-board confirm action -- deleting is the one thing this
 * dialog does, so it takes the primary recipe here, inverted from how a delete
 * control sits quietly in a list row). A native <dialog> gives focus trapping,
 * Escape-to-cancel and ::backdrop for free, so none of that is hand-rolled. Mount
 * once near the root; every descendant calls useConfirm(). */
export function ConfirmDialogProvider({ children }: { children: ReactNode }) {
  const t = useTranslations('confirmDialog');
  const [state, setState] = useState<ConfirmState | null>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);

  const confirm = useCallback<ConfirmFn>((message) => {
    return new Promise((resolve) => setState({ message, resolve }));
  }, []);

  useEffect(() => {
    if (state && dialogRef.current && !dialogRef.current.open) {
      dialogRef.current.showModal();
    }
  }, [state]);

  function settle(result: boolean) {
    state?.resolve(result);
    dialogRef.current?.close();
    setState(null);
  }

  return (
    <ConfirmContext.Provider value={confirm}>
      {children}
      <dialog
        ref={dialogRef}
        onCancel={(e) => {
          e.preventDefault();
          settle(false);
        }}
        onClick={(e) => {
          if (e.target === dialogRef.current) settle(false);
        }}
        className="m-auto rounded-[var(--radius-stock)] bg-cotton bg-[image:var(--tex-cotton)] p-0 text-print shadow-[var(--edge-stock),var(--cast-stock)] backdrop:bg-[color-mix(in_oklab,var(--color-ink)_45%,transparent)]"
      >
        {state && (
          <div className="w-[min(90vw,26rem)] p-6">
            <p>{state.message}</p>
            <div className="mt-6 flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => settle(false)}>
                {t('cancel')}
              </Button>
              <Button type="button" variant="primary" onClick={() => settle(true)}>
                {t('confirm')}
              </Button>
            </div>
          </div>
        )}
      </dialog>
    </ConfirmContext.Provider>
  );
}

export function useConfirm(): ConfirmFn {
  const ctx = useContext(ConfirmContext);
  if (!ctx) throw new Error('useConfirm must be used within a ConfirmDialogProvider');
  return ctx;
}
