'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';

export interface OverflowMenuItem {
  label: ReactNode;
  onClick: () => void;
  destructive?: boolean;
}

export interface OverflowMenuProps {
  label: string;
  items: OverflowMenuItem[];
  className?: string;
}

/** A small "⋮" menu for secondary/destructive actions that shouldn't sit next to
 * primary controls (e.g. a board column's rename/delete, a note editor's delete).
 * Closes on an outside click or Escape, and returns focus to its trigger on close
 * so keyboard users never lose their place. */
export function OverflowMenu({ label, items, className = '' }: OverflowMenuProps) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    function handlePointerDown(event: PointerEvent) {
      if (rootRef.current && !rootRef.current.contains(event.target as Node)) setOpen(false);
    }
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setOpen(false);
        triggerRef.current?.focus();
      }
    }
    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  function choose(action: () => void) {
    setOpen(false);
    action();
  }

  return (
    <div ref={rootRef} className={`relative shrink-0 ${className}`}>
      <button
        ref={triggerRef}
        type="button"
        aria-label={label}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
        className="inline-flex min-h-10 min-w-10 items-center justify-center rounded-[var(--radius-input)] px-1.5 py-1 text-muted hover:bg-paper-2 hover:text-print focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-focus"
      >
        &#8942;
      </button>
      {open && (
        <div
          role="menu"
          aria-label={label}
          className="absolute end-0 top-full z-[var(--z-dropdown)] mt-1 min-w-32 rounded-[var(--radius-input)] bg-cotton py-1 shadow-[var(--edge-stock),var(--cast-stock)]"
        >
          {items.map((item, index) => (
            <button
              key={index}
              type="button"
              role="menuitem"
              onClick={() => choose(item.onClick)}
              className={`block w-full px-3 py-1.5 text-start text-sm hover:bg-paper-2 ${
                item.destructive ? 'text-ink-2 hover:text-accent-2' : 'text-muted hover:text-print'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
