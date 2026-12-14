import type { ButtonHTMLAttributes, HTMLAttributes, InputHTMLAttributes, LabelHTMLAttributes, ReactNode, SelectHTMLAttributes } from 'react';
import { twMerge } from 'tailwind-merge';

const BUTTON_BASE =
  'inline-flex items-center justify-center gap-2 min-h-11 px-4 text-sm font-medium transition-[color,background-color,border-color,box-shadow,transform] duration-[var(--dur-micro)] ease-[var(--ease-out)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus active:translate-y-px disabled:pointer-events-none disabled:opacity-55 disabled:cursor-not-allowed';

const BUTTON_VARIANTS = {
  primary:
    'rounded-[var(--radius-card)] bg-board text-board-type hover:bg-ink-2 hover:shadow-[var(--shadow-subtle)]',
  accent:
    'rounded-[var(--radius-card)] bg-accent-2 text-accent-ink hover:bg-board hover:shadow-[var(--shadow-subtle)]',
  danger: 'rounded-[var(--radius-card)] bg-error text-white hover:bg-error-strong hover:shadow-[var(--shadow-subtle)]',
  outline: 'rounded-[var(--radius-card)] border border-control-border bg-cotton text-print hover:bg-paper-2',
  ghost: 'min-h-10 px-2 text-muted underline-offset-4 hover:text-ink hover:underline',
  destructive: 'min-h-10 px-2 text-error underline-offset-4 hover:text-error hover:underline',
} satisfies Record<string, string>;
export type ButtonVariant = keyof typeof BUTTON_VARIANTS;

export function buttonClassName(variant: ButtonVariant = 'primary', className = '') {
  return twMerge(BUTTON_BASE, BUTTON_VARIANTS[variant], className);
}

export function Button({
  variant = 'primary',
  className = '',
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: ButtonVariant }) {
  return <button className={buttonClassName(variant, className)} {...props} />;
}

const FIELD_BASE =
  'w-full min-h-11 rounded-[var(--radius-input)] border border-control-border bg-cotton px-3.5 text-sm text-print placeholder:text-muted transition-[border-color,box-shadow] duration-[var(--dur-micro)] aria-invalid:border-error aria-invalid:focus-visible:outline-error focus-visible:border-focus focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-focus';

export function Input({ className = '', ...props }: InputHTMLAttributes<HTMLInputElement>) {
  return <input className={twMerge(FIELD_BASE, className)} {...props} />;
}

export function Select({ className = '', ...props }: SelectHTMLAttributes<HTMLSelectElement>) {
  return <select className={twMerge(FIELD_BASE, 'wp-select pe-10', className)} {...props} />;
}

export function Label({ className = '', ...props }: LabelHTMLAttributes<HTMLLabelElement>) {
  return <label className={twMerge('text-sm font-medium text-muted', className)} {...props} />;
}

export function FieldError({ children, id }: { children?: ReactNode; id?: string }) {
  if (!children) return null;
  return <p id={id} className="mt-1.5 text-sm text-error" role="alert">{children}</p>;
}

const FEEDBACK_TONES = {
  success: 'feedback-success',
  warning: 'feedback-warning',
  error: 'feedback-error',
  info: 'feedback-info',
} as const;

export function Feedback({
  tone = 'info',
  children,
  className = '',
}: {
  tone?: keyof typeof FEEDBACK_TONES;
  children: ReactNode;
  className?: string;
}) {
  return (
    <p
      role={tone === 'error' ? 'alert' : 'status'}
      aria-live={tone === 'error' ? 'assertive' : 'polite'}
      className={twMerge('feedback-message', FEEDBACK_TONES[tone], className, typeof children === 'string' && !children ? 'feedback-empty' : '')}
    >
      {children}
    </p>
  );
}

export function Card({ className = '', children, ...props }: HTMLAttributes<HTMLDivElement> & { children: ReactNode }) {
  return (
    <div
      {...props}
      className={twMerge(
        'rounded-[var(--radius-card)] border border-rule bg-cotton text-print shadow-[var(--shadow-subtle)]',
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
  neutral: 'bg-paper-2 text-ink-2',
  success: 'bg-success-soft text-success',
  warning: 'bg-warning-soft text-warning',
  error: 'bg-error-soft text-error',
  info: 'bg-info-soft text-info',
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
