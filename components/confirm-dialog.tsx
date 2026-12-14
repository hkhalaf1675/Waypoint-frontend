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
 * surface and a clear destructive action). A native <dialog> gives focus trapping,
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
        aria-labelledby="confirm-dialog-message"
        onCancel={(e) => {
          e.preventDefault();
          settle(false);
        }}
        onClick={(e) => {
          if (e.target === dialogRef.current) settle(false);
        }}
        className="m-auto rounded-[var(--radius-card)] border border-rule bg-cotton p-0 text-print shadow-[var(--shadow-raised)] backdrop:bg-[color-mix(in_oklab,var(--color-ink)_45%,transparent)]"
      >
        {state && (
          <div className="w-[min(90vw,26rem)] p-6">
            <p id="confirm-dialog-message">{state.message}</p>
            <div className="mt-6 flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => settle(false)}>
                {t('cancel')}
              </Button>
              <Button type="button" variant="danger" onClick={() => settle(true)}>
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
