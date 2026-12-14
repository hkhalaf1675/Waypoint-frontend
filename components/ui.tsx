import type { ButtonHTMLAttributes, HTMLAttributes, InputHTMLAttributes, LabelHTMLAttributes, ReactNode, SelectHTMLAttributes } from 'react';
import { twMerge } from 'tailwind-merge';

const BUTTON_BASE =
  'inline-flex items-center justify-center gap-2 min-h-12 px-5 text-sm font-medium transition-transform duration-[var(--dur-short)] ease-[var(--ease-out)] hover:-translate-y-px active:translate-y-px disabled:pointer-events-none disabled:opacity-55 disabled:cursor-not-allowed';

const BUTTON_VARIANTS = {
  primary:
    'rounded-[var(--radius-stock)] bg-board text-board-type shadow-[var(--cast-stock)] [text-shadow:0_-0.75px_0_var(--color-ink)] hover:shadow-[var(--cast-stock-lift)]',
  accent:
    'rounded-[var(--radius-stock)] bg-board text-board-type shadow-[var(--cast-stock)] [text-shadow:0_-0.75px_0_var(--color-ink)] hover:shadow-[var(--cast-stock-lift)]',
  outline:
    'rounded-[var(--radius-stock)] bg-cotton bg-[image:var(--tex-cotton)] text-print shadow-[var(--edge-stock),var(--cast-stock)] [text-shadow:0.5px_0.75px_0_var(--color-cotton)] hover:shadow-[var(--edge-stock),var(--cast-stock-lift)]',
  ghost: 'min-h-0 px-1 text-muted underline-offset-4 hover:text-ink hover:underline',
  destructive: 'min-h-0 px-1 text-ink-2 underline-offset-4 hover:text-ink hover:underline',
} satisfies Record<string, string>;

export function Button({
  variant = 'primary',
  className = '',
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: keyof typeof BUTTON_VARIANTS }) {
  return <button className={twMerge(BUTTON_BASE, BUTTON_VARIANTS[variant], className)} {...props} />;
}

const FIELD_BASE =
  'w-full min-h-12 rounded-[var(--radius-input)] border border-muted bg-cotton px-3.5 text-sm text-print placeholder:text-muted focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-focus';

export function Input({ className = '', ...props }: InputHTMLAttributes<HTMLInputElement>) {
  return <input className={twMerge(FIELD_BASE, className)} {...props} />;
}

export function Select({ className = '', ...props }: SelectHTMLAttributes<HTMLSelectElement>) {
  return <select className={twMerge(FIELD_BASE, className)} {...props} />;
}

export function Label({ className = '', ...props }: LabelHTMLAttributes<HTMLLabelElement>) {
  return <label className={twMerge('text-sm font-medium text-muted', className)} {...props} />;
}

export function FieldError({ children }: { children?: ReactNode }) {
  if (!children) return null;
  return <p className="mt-1.5 text-sm text-accent-2">{children}</p>;
}

export function Card({ className = '', children, ...props }: HTMLAttributes<HTMLDivElement> & { children: ReactNode }) {
  return (
    <div
      {...props}
      className={twMerge(
        'rounded-[var(--radius-stock)] border border-rule bg-cotton text-print shadow-[0_8px_24px_-18px_oklch(32%_0.03_50_/_0.35)]',
        className,
      )}
    >
      {children}
    </div>
  );
}

export function EmptyState({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <div className="empty-state">
      <div className="empty-state-mark" aria-hidden="true">
        <svg viewBox="0 0 48 48" fill="none" className="h-12 w-12">
          <circle cx="24" cy="24" r="20" stroke="currentColor" strokeOpacity=".2" />
          <path d="m12.5 34 8.5-9 7 3.5L36 16" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          <circle cx="12.5" cy="34" r="2.5" fill="var(--color-accent)" />
          <circle cx="36" cy="16" r="3" fill="var(--color-accent-2)" />
          <path d="M31.5 16H36v4.5" stroke="var(--color-accent-2)" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </div>
      <div className="min-w-0">
        <p className="font-medium text-print">{children}</p>
        {action && <div className="mt-3">{action}</div>}
      </div>
    </div>
  );
}

const BADGE_TONES = {
  neutral: 'bg-paper-2 text-muted',
  success: 'bg-paper-2 text-ink-2',
  warning: 'bg-paper-2 text-accent-2',
  solid: 'bg-board text-board-type',
} satisfies Record<string, string>;

export function Badge({
  tone = 'neutral',
  children,
}: {
  tone?: keyof typeof BADGE_TONES;
  children: ReactNode;
}) {
  return (
    <span className={`inline-flex items-center gap-1 rounded-[var(--radius-pill)] px-2.5 py-0.5 text-sm ${BADGE_TONES[tone]}`}>
      {children}
    </span>
  );
}

export function PageHeader({
  title,
  description,
  action,
}: {
  title: string;
  description?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-4 border-b border-rule pb-6">
      <div>
        <h1 className="font-display text-3xl text-ink">{title}</h1>
        {description && <p className="lead mt-2 max-w-xl text-muted">{description}</p>}
      </div>
      {action}
    </div>
  );
}
