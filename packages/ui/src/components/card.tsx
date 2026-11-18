import * as React from 'react';
import { cn } from '../lib/utils';

/* Cards and page layout from the style guide: .p-card (glass, default), .p-card.solid, .p-card-title,
 * .p-card-sep, .p-page-title, .p-layout (main 2/3 + aside 1/3), .p-bottom-actions, .p-savebar. */

export interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  /** glass = default frosted card; solid = Shopify form card */
  variant?: 'glass' | 'solid';
}
export const Card = React.forwardRef<HTMLDivElement, CardProps>(({ className, variant = 'glass', ...props }, ref) => (
  <div ref={ref} className={cn('p-card', variant === 'solid' && 'solid', className)} {...props} />
));
Card.displayName = 'Card';

/** Card header row: title on the left, optional action (link/button/badge) on the right. */
export const CardHeader = React.forwardRef<HTMLDivElement, React.HTMLAttributes<HTMLDivElement>>(({ className, ...props }, ref) => (
  <div ref={ref} className={cn('p-card-title', className)} {...props} />
));
CardHeader.displayName = 'CardHeader';

export const CardTitle = React.forwardRef<HTMLHeadingElement, React.HTMLAttributes<HTMLHeadingElement>>((props, ref) => <h3 ref={ref} {...props} />);
CardTitle.displayName = 'CardTitle';

export const CardContent = React.forwardRef<HTMLDivElement, React.HTMLAttributes<HTMLDivElement>>(({ className, ...props }, ref) => (
  <div ref={ref} className={cn('grid gap-4 text-[13px] text-ink', className)} {...props} />
));
CardContent.displayName = 'CardContent';

export const CardSeparator = () => <div className="p-card-sep" role="separator" />;

export const CardFooter = React.forwardRef<HTMLDivElement, React.HTMLAttributes<HTMLDivElement>>(({ className, children, ...props }, ref) => (
  <>
    <div className="p-card-sep" />
    <div ref={ref} className={cn('flex items-center justify-end gap-2', className)} {...props}>{children}</div>
  </>
));
CardFooter.displayName = 'CardFooter';

/* ---------- Page layout ---------- */
export function PageTitle({ title, back, actions }: { title: string; back?: React.ReactNode; actions?: React.ReactNode }) {
  return (
    <div className="p-page-title">
      {back}
      <h1>{title}</h1>
      {actions && <div className="ml-auto flex items-center gap-2">{actions}</div>}
    </div>
  );
}

/** Shopify form page: main column (2/3) + aside (1/3), stacks on small screens. */
export function PageLayout({ main, aside }: { main: React.ReactNode; aside?: React.ReactNode }) {
  return (
    <div className="p-layout">
      <div className="main">{main}</div>
      {aside && <div className="aside">{aside}</div>}
    </div>
  );
}

export function BottomActions({ children }: { children: React.ReactNode }) {
  return <div className="p-bottom-actions">{children}</div>;
}

/** Contextual save bar for unsaved changes. */
export function SaveBar({ message = 'Unsaved changes', onDiscard, onSave, saving }: { message?: string; onDiscard: () => void; onSave: () => void; saving?: boolean }) {
  return (
    <div className="p-savebar" role="region" aria-label="Unsaved changes">
      <span className="msg">{message}</span>
      <div className="flex gap-2">
        <button type="button" className="p-btn" onClick={onDiscard}>Discard</button>
        <button type="button" className="p-btn save" onClick={onSave} disabled={saving}>{saving ? 'Saving…' : 'Save'}</button>
      </div>
    </div>
  );
}
