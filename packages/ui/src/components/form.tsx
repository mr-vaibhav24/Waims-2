import * as React from 'react';
import { cn } from '../lib/utils';

/* Form controls from the style guide: .p-input (+ .err), .p-textarea, .p-select, .p-check, .p-radio,
 * .p-field, .p-help (+ .err), .p-field-row, .p-affix, .p-drop. */

export type InputProps = React.InputHTMLAttributes<HTMLInputElement>;
export const Input = React.forwardRef<HTMLInputElement, InputProps>(({ className, ...props }, ref) => (
  <input ref={ref} className={cn('p-input w-full', props['aria-invalid'] && 'err', className)} {...props} />
));
Input.displayName = 'Input';

export type TextareaProps = React.TextareaHTMLAttributes<HTMLTextAreaElement>;
export const Textarea = React.forwardRef<HTMLTextAreaElement, TextareaProps>(({ className, ...props }, ref) => (
  <textarea ref={ref} className={cn('p-textarea', className)} {...props} />
));
Textarea.displayName = 'Textarea';

export type SelectProps = React.SelectHTMLAttributes<HTMLSelectElement>;
/** Native select with the panel look (panel.js upgrades .p-select on the static style guide only). */
export const Select = React.forwardRef<HTMLSelectElement, SelectProps>(({ className, children, ...props }, ref) => (
  <select ref={ref} className={cn('p-select w-full', className)} {...props}>
    {children}
  </select>
));
Select.displayName = 'Select';

/** Input with a prefix/suffix, e.g. ₹ price or a search icon. */
export function AffixInput({ prefix, suffix, className, ...props }: InputProps & { prefix?: React.ReactNode; suffix?: React.ReactNode }) {
  return (
    <div className={cn('p-affix', className)}>
      {prefix && <span className="pre">{prefix}</span>}
      <input {...props} />
      {suffix && <span className="pre">{suffix}</span>}
    </div>
  );
}

export interface CheckboxProps extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'type'> {
  label: React.ReactNode;
}
export const Checkbox = React.forwardRef<HTMLInputElement, CheckboxProps>(({ className, label, ...props }, ref) => (
  <label className={cn('p-check', className)}>
    <input ref={ref} type="checkbox" {...props} />
    <span>{label}</span>
  </label>
));
Checkbox.displayName = 'Checkbox';

export const Radio = React.forwardRef<HTMLInputElement, CheckboxProps>(({ className, label, ...props }, ref) => (
  <label className={cn('p-radio', className)}>
    <input ref={ref} type="radio" {...props} />
    <span>{label}</span>
  </label>
));
Radio.displayName = 'Radio';

export interface FieldProps {
  label: string;
  /** Render prop receives ids so label, help and error are linked for screen readers */
  children: (ids: { id: string; describedBy?: string; invalid: boolean }) => React.ReactNode;
  help?: string;
  error?: string;
  required?: boolean;
  className?: string;
}
/** Label + control + help/error text, with aria wiring done for you. */
export function Field({ label, children, help, error, required, className }: FieldProps) {
  const id = React.useId();
  const helpId = help ? `${id}-help` : undefined;
  const errorId = error ? `${id}-error` : undefined;
  const describedBy = [errorId, helpId].filter(Boolean).join(' ') || undefined;
  return (
    <div className={cn('p-field', className)}>
      <label htmlFor={id}>
        {label}
        {required && <span className="ml-0.5 text-danger" aria-hidden="true">*</span>}
      </label>
      {children({ id, describedBy, invalid: Boolean(error) })}
      {error ? (
        <p id={errorId} className="p-help err">{error}</p>
      ) : help ? (
        <p id={helpId} className="p-help">{help}</p>
      ) : null}
    </div>
  );
}

/** Responsive row of fields (auto-fit, min 150px each). */
export function FieldRow({ children }: { children: React.ReactNode }) {
  return <div className="p-field-row">{children}</div>;
}

/** File drop area (visual only; wire onDrop/onChange in the page). */
export function Dropzone({ title, hint, actions, className, ...props }: React.HTMLAttributes<HTMLDivElement> & { title: string; hint?: string; actions?: React.ReactNode }) {
  return (
    <div className={cn('p-drop', className)} {...props}>
      {actions && <div className="acts">{actions}</div>}
      <p className="text-[13px] font-medium text-ink">{title}</p>
      {hint && <p className="p-help">{hint}</p>}
    </div>
  );
}
