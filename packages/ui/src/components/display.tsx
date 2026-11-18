import * as React from 'react';
import { cn } from '../lib/utils';

/* Display components from the style guide: .p-badge (+ ok | warn | danger | info | brand), .p-bar,
 * .p-table, .p-dotlist, .p-pager. Alert/EmptyState/Avatar reuse the same tokens. */

export type Tone = 'neutral' | 'brand' | 'ok' | 'warn' | 'danger' | 'info';

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  tone?: Tone;
  dot?: boolean;
}
/** Status tag. Use tone for meaning, never colour alone: always include text. */
export function Badge({ tone = 'neutral', dot, className, children, ...props }: BadgeProps) {
  return (
    <span className={cn('p-badge', tone !== 'neutral' && tone, className)} {...props}>
      {dot && <span className="h-1.5 w-1.5 rounded-full bg-current" aria-hidden="true" />}
      {children}
    </span>
  );
}

/** Progress bar. value 0–100. */
export function ProgressBar({ value, label, className }: { value: number; label: string; className?: string }) {
  const v = Math.max(0, Math.min(100, Math.round(value)));
  return (
    <div className={cn('p-bar', className)} role="progressbar" aria-label={label} aria-valuenow={v} aria-valuemin={0} aria-valuemax={100}>
      <i style={{ width: `${v}%` }} />
    </div>
  );
}

const alertTone: Record<Exclude<Tone, 'neutral' | 'brand'>, string> = {
  ok: 'bg-ok-bg', warn: 'bg-warn-bg', danger: 'bg-danger-bg', info: 'bg-info-bg',
};
export interface AlertProps extends React.HTMLAttributes<HTMLDivElement> {
  tone?: 'ok' | 'warn' | 'danger' | 'info';
  title?: string;
}
export function Alert({ tone = 'info', title, className, children, ...props }: AlertProps) {
  return (
    <div role={tone === 'danger' ? 'alert' : 'status'} className={cn('rounded-[10px] px-4 py-3 text-[13px] text-ink', alertTone[tone], className)} {...props}>
      {title && <p className="mb-0.5 font-semibold">{title}</p>}
      <div>{children}</div>
    </div>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn('animate-pulse rounded-[8px] bg-hover', className)} aria-hidden="true" />;
}

export interface EmptyStateProps {
  title: string;
  description?: string;
  icon?: React.ReactNode;
  action?: React.ReactNode;
  className?: string;
}
export function EmptyState({ title, description, icon, action, className }: EmptyStateProps) {
  return (
    <div className={cn('flex flex-col items-center gap-2 px-6 py-8 text-center', className)}>
      {icon && <div className="mb-1 text-ink-2">{icon}</div>}
      <p className="text-sm font-semibold text-ink">{title}</p>
      {description && <p className="max-w-sm text-[13px] text-ink-2">{description}</p>}
      {action && <div className="mt-2">{action}</div>}
    </div>
  );
}

export function Avatar({ name, src, size = 28, className }: { name: string; src?: string; size?: number; className?: string }) {
  const initials = name.split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]?.toUpperCase()).join('');
  return src ? (
    <img src={src} alt={name} width={size} height={size} className={cn('rounded-[8px] object-cover', className)} />
  ) : (
    <span
      role="img"
      aria-label={name}
      style={{ width: size, height: size, fontSize: Math.round(size * 0.4) }}
      className={cn('inline-flex flex-none items-center justify-center rounded-[8px] bg-[#2E2E30] font-semibold text-white', className)}
    >
      {initials || '?'}
    </span>
  );
}

/** Status list with dots (sales-channel style). */
export function DotList({ items }: { items: { label: React.ReactNode; on?: boolean; meta?: React.ReactNode }[] }) {
  return (
    <ul className="p-dotlist">
      {items.map((it, i) => (
        <li key={i}>
          <span className={cn('dot', it.on && 'on')} aria-hidden="true" />
          <span>{it.label}</span>
          <span className="text-ink-2">{it.meta}</span>
        </li>
      ))}
    </ul>
  );
}

/** Previous / next pager. */
export function Pager({ page, pages, onPage }: { page: number; pages: number; onPage: (p: number) => void }) {
  return (
    <nav className="p-pager" aria-label="Pagination">
      <button type="button" className="pg" aria-label="Previous page" disabled={page <= 1} onClick={() => onPage(page - 1)}>‹</button>
      <span className="n">{page} / {pages}</span>
      <button type="button" className="pg" aria-label="Next page" disabled={page >= pages} onClick={() => onPage(page + 1)}>›</button>
    </nav>
  );
}

/* ---------- Table (inside a solid card, like the style guide) ---------- */
export const Table = ({ className, ...p }: React.TableHTMLAttributes<HTMLTableElement>) => (
  <div className="p-card solid !p-0 overflow-x-auto">
    <table className={cn('p-table', className)} {...p} />
  </div>
);
export const THead = (p: React.HTMLAttributes<HTMLTableSectionElement>) => <thead {...p} />;
export const TBody = (p: React.HTMLAttributes<HTMLTableSectionElement>) => <tbody {...p} />;
export const TR = (p: React.HTMLAttributes<HTMLTableRowElement>) => <tr {...p} />;
export const TH = (p: React.ThHTMLAttributes<HTMLTableCellElement>) => <th scope="col" {...p} />;
export const TD = (p: React.TdHTMLAttributes<HTMLTableCellElement>) => <td {...p} />;
