'use client';

import { useEffect, useId, useRef, useState, type KeyboardEvent as ReactKeyboardEvent, type ReactNode } from 'react';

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
  const menuId = useId();
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const focusFrame = requestAnimationFrame(() => {
      rootRef.current?.querySelector<HTMLButtonElement>('[role="menuitem"]')?.focus();
    });
    function handlePointerDown(event: PointerEvent) {
      if (rootRef.current && !rootRef.current.contains(event.target as Node)) setOpen(false);
    }
    document.addEventListener('pointerdown', handlePointerDown);
    return () => {
      cancelAnimationFrame(focusFrame);
      document.removeEventListener('pointerdown', handlePointerDown);
    };
  }, [open]);

  function handleMenuKeyDown(event: ReactKeyboardEvent<HTMLDivElement>) {
    const items = [...(rootRef.current?.querySelectorAll<HTMLButtonElement>('[role="menuitem"]') ?? [])];
    const activeIndex = items.indexOf(document.activeElement as HTMLButtonElement);
    if (event.key === 'Escape') {
      event.preventDefault();
      setOpen(false);
      triggerRef.current?.focus();
      return;
    }
    let nextIndex = activeIndex;
    if (event.key === 'ArrowDown') nextIndex = (activeIndex + 1) % items.length;
    else if (event.key === 'ArrowUp') nextIndex = (activeIndex - 1 + items.length) % items.length;
    else if (event.key === 'Home') nextIndex = 0;
    else if (event.key === 'End') nextIndex = items.length - 1;
    else return;
    event.preventDefault();
    items[nextIndex]?.focus();
  }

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
        aria-controls={menuId}
        onClick={() => setOpen((value) => !value)}
        className="inline-flex min-h-10 min-w-10 items-center justify-center rounded-[var(--radius-input)] px-1.5 py-1 text-muted hover:bg-paper-2 hover:text-print focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-focus"
      >
        &#8942;
      </button>
      {open && (
        <div
          role="menu"
          id={menuId}
          aria-label={label}
          onKeyDown={handleMenuKeyDown}
          className="menu-surface absolute end-0 top-full z-[var(--z-dropdown)] mt-1 min-w-36 py-1"
        >
          {items.map((item, index) => (
            <button
              key={index}
              type="button"
              role="menuitem"
              tabIndex={-1}
              onClick={() => choose(item.onClick)}
              className={`menu-item w-full text-start text-sm ${
                item.destructive ? 'text-error hover:bg-error-soft' : 'text-muted hover:text-print'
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
