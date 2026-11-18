import * as React from 'react';
import { cn } from '../lib/utils';

/*
 * Buttons follow the style guide (http://localhost:4321/admin/dev/design/) exactly by using the
 * classes from design-system/panel.css: .p-btn (+ primary | accent | critical | plain), .p-link, .p-icon-btn.
 */
export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  /** secondary = default outlined button; primary = charcoal with shine; accent = brand blue (one per view);
   *  critical = destructive; plain = quiet; link = inline text link */
  variant?: 'secondary' | 'primary' | 'accent' | 'critical' | 'plain' | 'link';
  size?: 'sm' | 'md' | 'lg';
  loading?: boolean;
  /** Optional stroke icon shown before the label */
  icon?: React.ReactNode;
}

const sizeCls = { sm: '!h-7 !px-2.5 !text-xs', md: '', lg: '!h-10 !px-4 !text-sm' };

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant = 'secondary', size = 'md', loading = false, icon, children, disabled, type = 'button', ...props }, ref) => (
    <button
      ref={ref}
      type={type}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={cn(
        variant === 'link' ? 'p-link' : 'p-btn',
        variant !== 'link' && variant !== 'secondary' && variant,
        variant !== 'link' && sizeCls[size],
        className
      )}
      {...props}
    >
      {loading ? <Spinner /> : icon}
      {children}
    </button>
  )
);
Button.displayName = 'Button';

export interface IconButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  /** Accessible name: icon-only buttons must have one */
  label: string;
  tone?: 'default' | 'danger';
}
export const IconButton = React.forwardRef<HTMLButtonElement, IconButtonProps>(
  ({ label, tone = 'default', className, children, type = 'button', ...props }, ref) => (
    <button ref={ref} type={type} aria-label={label} title={label} className={cn('p-icon-btn', tone === 'danger' && 'danger', className)} {...props}>
      {children}
    </button>
  )
);
IconButton.displayName = 'IconButton';

export function Spinner({ className }: { className?: string }) {
  return (
    <svg className={cn('h-4 w-4 animate-spin', className)} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle cx="12" cy="12" r="9" stroke="currentColor" strokeOpacity=".25" strokeWidth="2.5" />
      <path d="M21 12a9 9 0 0 0-9-9" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
    </svg>
  );
}
