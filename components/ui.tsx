import type { ButtonHTMLAttributes, InputHTMLAttributes, LabelHTMLAttributes, ReactNode, SelectHTMLAttributes } from 'react';
import { twMerge } from 'tailwind-merge';

const BUTTON_BASE =
  'inline-flex items-center justify-center gap-2 rounded-sm px-4 py-2.5 text-sm font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-40';

const BUTTON_VARIANTS = {
  primary: 'bg-ink text-paper-raised hover:bg-rust',
  accent: 'bg-rust text-paper-raised hover:bg-rust-dark',
  outline: 'border border-line-strong text-ink hover:border-ink',
  ghost: 'text-ink-soft hover:text-ink hover:bg-paper-raised',
  destructive: 'border border-transparent text-rust-dark hover:bg-rust-dark hover:text-paper-raised',
} satisfies Record<string, string>;

export function Button({
  variant = 'primary',
  className = '',
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: keyof typeof BUTTON_VARIANTS }) {
  return <button className={twMerge(BUTTON_BASE, BUTTON_VARIANTS[variant], className)} {...props} />;
}

const FIELD_BASE =
  'w-full rounded-sm border border-line-strong bg-paper-raised px-3 py-2.5 text-sm text-ink placeholder:text-ink-faint focus:border-rust focus:outline-none focus:ring-2 focus:ring-rust/15';

export function Input({ className = '', ...props }: InputHTMLAttributes<HTMLInputElement>) {
  return <input className={twMerge(FIELD_BASE, className)} {...props} />;
}

export function Select({ className = '', ...props }: SelectHTMLAttributes<HTMLSelectElement>) {
  return <select className={twMerge(FIELD_BASE, className)} {...props} />;
}

export function Label({ className = '', ...props }: LabelHTMLAttributes<HTMLLabelElement>) {
  return (
    <label
      className={twMerge('font-mono text-[11px] uppercase tracking-[0.08em] text-ink-soft', className)}
      {...props}
    />
  );
}

export function FieldError({ children }: { children?: ReactNode }) {
  if (!children) return null;
  return <p className="mt-1.5 text-sm text-rust-dark">{children}</p>;
}

export function Card({ className = '', children }: { className?: string; children: ReactNode }) {
  return <div className={twMerge('rounded-md border border-line bg-paper-raised', className)}>{children}</div>;
}

const BADGE_TONES = {
  neutral: 'border-line-strong bg-paper text-ink-soft',
  success: 'border-transparent bg-moss-soft text-moss',
  warning: 'border-transparent bg-rust-soft text-rust-dark',
  solid: 'border-transparent bg-rust text-paper-raised',
} satisfies Record<string, string>;

export function Badge({
  tone = 'neutral',
  children,
}: {
  tone?: keyof typeof BADGE_TONES;
  children: ReactNode;
}) {
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 font-mono text-[11px] uppercase tracking-wide ${BADGE_TONES[tone]}`}
    >
      {children}
    </span>
  );
}

export function PageHeader({
  eyebrow,
  title,
  description,
  action,
}: {
  eyebrow?: string;
  title: string;
  description?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-4 border-b border-line pb-6">
      <div>
        {eyebrow && (
          <p className="font-mono text-xs uppercase tracking-[0.2em] text-rust">{eyebrow}</p>
        )}
        <h1 className="mt-1 font-display text-3xl text-ink">{title}</h1>
        {description && <p className="mt-2 max-w-xl text-sm text-ink-soft">{description}</p>}
      </div>
      {action}
    </div>
  );
}
