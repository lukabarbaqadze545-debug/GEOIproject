/**
 * Shared UI primitives.
 *
 * Deliberately small and unopinionated — every screen composes from these so
 * spacing, radii, focus rings and disabled states stay identical across the
 * app without a component library dependency.
 */
import clsx from 'clsx';
import type {
  ButtonHTMLAttributes,
  HTMLAttributes,
  InputHTMLAttributes,
  ReactNode,
  SelectHTMLAttributes,
  TextareaHTMLAttributes,
} from 'react';
import { forwardRef } from 'react';
import { Icon, type IconName } from './Icon';

/* --------------------------------- Button -------------------------------- */

type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'subtle';
type ButtonSize = 'sm' | 'md' | 'lg';

const BUTTON_VARIANTS: Record<ButtonVariant, string> = {
  primary:
    'bg-accent text-accent-contrast hover:brightness-110 active:brightness-95 shadow-sm font-semibold',
  secondary:
    'bg-surface-2 text-text border border-border-strong hover:bg-surface-3 active:bg-surface-2',
  ghost: 'text-muted hover:text-text hover:bg-surface-2 active:bg-surface-3',
  danger: 'bg-negative-soft text-negative border border-negative/30 hover:bg-negative hover:text-white',
  subtle: 'bg-surface-2 text-muted hover:text-text hover:bg-surface-3',
};

const BUTTON_SIZES: Record<ButtonSize, string> = {
  sm: 'h-8 px-2.5 text-[13px] gap-1.5 rounded-lg',
  md: 'h-10 px-3.5 text-sm gap-2 rounded-xl',
  lg: 'h-12 px-5 text-base gap-2.5 rounded-xl',
};

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  icon?: IconName;
  iconRight?: IconName;
  /** Square icon-only button; `aria-label` becomes required in practice. */
  iconOnly?: boolean;
  block?: boolean;
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant = 'secondary', size = 'md', icon, iconRight, iconOnly, block, className, children, type, ...props },
  ref,
) {
  const iconSize = size === 'sm' ? 15 : size === 'lg' ? 20 : 17;
  return (
    <button
      ref={ref}
      type={type ?? 'button'}
      className={clsx(
        'inline-flex items-center justify-center whitespace-nowrap transition-colors select-none',
        'disabled:opacity-40 disabled:pointer-events-none',
        BUTTON_VARIANTS[variant],
        BUTTON_SIZES[size],
        iconOnly && (size === 'sm' ? '!px-0 w-8' : size === 'lg' ? '!px-0 w-12' : '!px-0 w-10'),
        block && 'w-full',
        className,
      )}
      {...props}
    >
      {icon && <Icon name={icon} size={iconSize} />}
      {children}
      {iconRight && <Icon name={iconRight} size={iconSize} />}
    </button>
  );
});

/* ---------------------------------- Card --------------------------------- */

export function Card({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={clsx('bg-surface border border-border rounded-[var(--radius-card)]', className)}
      style={{ boxShadow: 'var(--shadow-card)' }}
      {...props}
    />
  );
}

export interface CardHeaderProps {
  title: ReactNode;
  subtitle?: ReactNode;
  icon?: IconName;
  action?: ReactNode;
  className?: string;
}

export function CardHeader({ title, subtitle, icon, action, className }: CardHeaderProps) {
  return (
    <div className={clsx('flex items-start justify-between gap-3 px-4 pt-4 pb-3 sm:px-5', className)}>
      <div className="min-w-0">
        <h2 className="flex items-center gap-2 text-[13px] font-semibold tracking-wide text-muted uppercase">
          {icon && <Icon name={icon} size={15} />}
          <span className="truncate">{title}</span>
        </h2>
        {subtitle && <p className="mt-1 text-sm text-dim">{subtitle}</p>}
      </div>
      {action && <div className="flex shrink-0 items-center gap-1.5">{action}</div>}
    </div>
  );
}

export function CardBody({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return <div className={clsx('px-4 pb-4 sm:px-5 sm:pb-5', className)} {...props} />;
}

/* --------------------------------- Fields -------------------------------- */

export interface FieldProps {
  label?: ReactNode;
  hint?: ReactNode;
  error?: ReactNode;
  required?: boolean;
  htmlFor?: string;
  children: ReactNode;
  className?: string;
}

export function Field({ label, hint, error, required, htmlFor, children, className }: FieldProps) {
  return (
    <div className={clsx('flex flex-col gap-1.5', className)}>
      {label && (
        <label htmlFor={htmlFor} className="text-[13px] font-medium text-muted">
          {label}
          {required && <span className="ml-0.5 text-negative">*</span>}
        </label>
      )}
      {children}
      {error ? (
        <p className="text-xs text-negative">{error}</p>
      ) : (
        hint && <p className="text-xs text-dim">{hint}</p>
      )}
    </div>
  );
}

const CONTROL_CLASS =
  'w-full bg-surface-2 border border-border rounded-lg px-3 text-sm text-text placeholder:text-dim ' +
  'transition-colors hover:border-border-strong focus:border-accent focus:outline-none ' +
  'disabled:opacity-50 disabled:cursor-not-allowed';

export const Input = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement>>(
  function Input({ className, ...props }, ref) {
    return <input ref={ref} className={clsx(CONTROL_CLASS, 'h-10', className)} {...props} />;
  },
);

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaHTMLAttributes<HTMLTextAreaElement>>(
  function Textarea({ className, rows = 4, ...props }, ref) {
    return (
      <textarea
        ref={ref}
        rows={rows}
        className={clsx(CONTROL_CLASS, 'py-2.5 leading-relaxed resize-y min-h-[2.5rem]', className)}
        {...props}
      />
    );
  },
);

export const Select = forwardRef<HTMLSelectElement, SelectHTMLAttributes<HTMLSelectElement>>(
  function Select({ className, children, ...props }, ref) {
    return (
      <div className="relative">
        <select
          ref={ref}
          className={clsx(CONTROL_CLASS, 'h-10 appearance-none pr-8 cursor-pointer', className)}
          {...props}
        >
          {children}
        </select>
        <Icon
          name="chevronDown"
          size={15}
          className="pointer-events-none absolute top-1/2 right-2.5 -translate-y-1/2 text-dim"
        />
      </div>
    );
  },
);

export interface CheckboxProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'type'> {
  label?: ReactNode;
}

export function Checkbox({ label, className, ...props }: CheckboxProps) {
  return (
    <label className={clsx('inline-flex cursor-pointer items-center gap-2.5 select-none', className)}>
      <input
        type="checkbox"
        className="h-[18px] w-[18px] shrink-0 cursor-pointer rounded border-border-strong bg-surface-2 accent-[var(--accent)]"
        {...props}
      />
      {label && <span className="text-sm">{label}</span>}
    </label>
  );
}

/* --------------------------------- Badge --------------------------------- */

export type BadgeTone = 'neutral' | 'accent' | 'positive' | 'negative' | 'warning' | 'info' | 'violet';

const BADGE_TONES: Record<BadgeTone, string> = {
  neutral: 'bg-surface-3 text-muted border-border-strong',
  accent: 'bg-accent-soft text-accent border-accent/30',
  positive: 'bg-positive-soft text-positive border-positive/30',
  negative: 'bg-negative-soft text-negative border-negative/30',
  warning: 'bg-warning-soft text-warning border-warning/30',
  info: 'bg-info-soft text-info border-info/30',
  violet: 'bg-violet/15 text-violet border-violet/30',
};

export interface BadgeProps extends HTMLAttributes<HTMLSpanElement> {
  tone?: BadgeTone;
  icon?: IconName;
}

export function Badge({ tone = 'neutral', icon, className, children, ...props }: BadgeProps) {
  return (
    <span
      className={clsx(
        'inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-[11px] font-medium whitespace-nowrap',
        BADGE_TONES[tone],
        className,
      )}
      {...props}
    >
      {icon && <Icon name={icon} size={11} />}
      {children}
    </span>
  );
}

/* -------------------------------- Progress ------------------------------- */

export interface ProgressProps {
  /** 0..100. Values above 100 are shown as a full bar. */
  value: number | null;
  tone?: BadgeTone;
  size?: 'sm' | 'md';
  className?: string;
  label?: string;
}

export function Progress({ value, tone = 'accent', size = 'md', className, label }: ProgressProps) {
  const clamped = value === null ? 0 : Math.max(0, Math.min(100, value));
  const colors: Record<BadgeTone, string> = {
    neutral: 'bg-dim',
    accent: 'bg-accent',
    positive: 'bg-positive',
    negative: 'bg-negative',
    warning: 'bg-warning',
    info: 'bg-info',
    violet: 'bg-violet',
  };
  return (
    <div
      className={clsx('w-full overflow-hidden rounded-full bg-surface-3', size === 'sm' ? 'h-1' : 'h-1.5', className)}
      role="progressbar"
      aria-valuenow={value === null ? undefined : Math.round(clamped)}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-label={label}
    >
      <div
        className={clsx('h-full rounded-full transition-[width] duration-500', colors[tone])}
        style={{ width: `${clamped}%` }}
      />
    </div>
  );
}

/* ------------------------------- Empty state ----------------------------- */

export interface EmptyStateProps {
  icon?: IconName;
  title: string;
  description?: ReactNode;
  action?: ReactNode;
  className?: string;
}

export function EmptyState({ icon = 'info', title, description, action, className }: EmptyStateProps) {
  return (
    <div className={clsx('flex flex-col items-center px-6 py-12 text-center', className)}>
      <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-xl bg-surface-2 text-dim">
        <Icon name={icon} size={20} />
      </div>
      <p className="text-sm font-medium text-text">{title}</p>
      {description && <p className="mt-1.5 max-w-sm text-sm text-dim">{description}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

/* -------------------------------- Segmented ------------------------------ */

export interface SegmentedOption<T extends string> {
  value: T;
  label: string;
  icon?: IconName;
}

export interface SegmentedProps<T extends string> {
  options: SegmentedOption<T>[];
  value: T;
  onChange: (value: T) => void;
  size?: 'sm' | 'md';
  className?: string;
  ariaLabel?: string;
}

export function Segmented<T extends string>({
  options,
  value,
  onChange,
  size = 'md',
  className,
  ariaLabel,
}: SegmentedProps<T>) {
  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      className={clsx('inline-flex gap-0.5 rounded-lg border border-border bg-surface-2 p-0.5', className)}
    >
      {options.map((option) => {
        const active = option.value === value;
        return (
          <button
            key={option.value}
            role="tab"
            aria-selected={active}
            type="button"
            onClick={() => onChange(option.value)}
            className={clsx(
              'inline-flex items-center justify-center gap-1.5 rounded-[7px] font-medium transition-colors',
              size === 'sm' ? 'h-7 px-2.5 text-xs' : 'h-8 px-3 text-[13px]',
              active ? 'bg-surface-3 text-text shadow-sm' : 'text-dim hover:text-muted',
            )}
          >
            {option.icon && <Icon name={option.icon} size={14} />}
            {option.label}
          </button>
        );
      })}
    </div>
  );
}

/* ---------------------------------- Stat --------------------------------- */

export interface StatProps {
  label: string;
  value: ReactNode;
  hint?: ReactNode;
  tone?: BadgeTone;
  className?: string;
}

/** Compact metric tile. The value is the loudest thing in it, by design. */
export function Stat({ label, value, hint, tone = 'neutral', className }: StatProps) {
  const valueColor: Record<BadgeTone, string> = {
    neutral: 'text-text',
    accent: 'text-accent',
    positive: 'text-positive',
    negative: 'text-negative',
    warning: 'text-warning',
    info: 'text-info',
    violet: 'text-violet',
  };
  return (
    <div className={clsx('min-w-0', className)}>
      <p className="truncate text-[11px] font-medium tracking-wide text-dim uppercase">{label}</p>
      <p className={clsx('nums mt-1 text-2xl leading-none font-semibold', valueColor[tone])}>{value}</p>
      {hint && <p className="mt-1.5 truncate text-xs text-dim">{hint}</p>}
    </div>
  );
}

/* --------------------------------- Divider ------------------------------- */

export function Divider({ className }: { className?: string }) {
  return <div className={clsx('h-px bg-border', className)} />;
}

/** Section label used inside long forms and detail panes. */
export function SectionLabel({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <p className={clsx('text-[11px] font-semibold tracking-wider text-dim uppercase', className)}>
      {children}
    </p>
  );
}

/** Skeleton shown while an IndexedDB query resolves. */
export function Skeleton({ className }: { className?: string }) {
  return <div className={clsx('animate-pulse rounded-md bg-surface-2', className)} />;
}
