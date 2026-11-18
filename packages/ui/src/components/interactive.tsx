'use client';
import * as React from 'react';
import { cn } from '../lib/utils';

/* ---------- Tabs (WAI-ARIA tabs pattern, arrow-key navigation) ---------- */
export interface TabItem {
  id: string;
  label: React.ReactNode;
  content: React.ReactNode;
}
export function Tabs({ items, defaultId, className }: { items: TabItem[]; defaultId?: string; className?: string }) {
  const [active, setActive] = React.useState(defaultId ?? items[0]?.id);
  const base = React.useId();
  const refs = React.useRef<(HTMLButtonElement | null)[]>([]);
  const onKey = (e: React.KeyboardEvent, i: number) => {
    const next = e.key === 'ArrowRight' ? i + 1 : e.key === 'ArrowLeft' ? i - 1 : e.key === 'Home' ? 0 : e.key === 'End' ? items.length - 1 : null;
    if (next === null) return;
    e.preventDefault();
    const idx = (next + items.length) % items.length;
    setActive(items[idx]!.id);
    refs.current[idx]?.focus();
  };
  return (
    <div className={className}>
      <div role="tablist" className="p-tabs">
        {items.map((t, i) => {
          const selected = t.id === active;
          return (
            <button
              key={t.id}
              ref={(el) => { refs.current[i] = el; }}
              role="tab"
              id={`${base}-tab-${t.id}`}
              aria-selected={selected}
              aria-controls={`${base}-panel-${t.id}`}
              tabIndex={selected ? 0 : -1}
              onClick={() => setActive(t.id)}
              onKeyDown={(e) => onKey(e, i)}
              className={cn('p-tab', selected && 'on')}
            >
              {t.label}
            </button>
          );
        })}
      </div>
      {items.map((t) => (
        <div key={t.id} role="tabpanel" id={`${base}-panel-${t.id}`} aria-labelledby={`${base}-tab-${t.id}`} hidden={t.id !== active}>
          {t.content}
        </div>
      ))}
    </div>
  );
}

/* ---------- Modal (native <dialog>: focus trap, Esc to close, backdrop) ---------- */
export interface ModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
  className?: string;
}
export function Modal({ open, onClose, title, children, footer, className }: ModalProps) {
  const ref = React.useRef<HTMLDialogElement>(null);
  const titleId = React.useId();
  React.useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);
  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onClose={onClose}
      onClick={(e) => { if (e.target === ref.current) onClose(); }}
      className={cn('w-full max-w-lg rounded-[14px] border border-border bg-surface p-0 text-ink shadow-lg backdrop:bg-black/40', className)}
    >
      <div className="flex items-center justify-between border-b border-border px-5 py-3.5">
        <h2 id={titleId} className="text-[14px] font-semibold">{title}</h2>
        <button type="button" onClick={onClose} aria-label="Close" className="p-icon-btn">
          <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" /></svg>
        </button>
      </div>
      <div className="px-5 py-4 text-[13px]">{children}</div>
      {footer && <div className="flex justify-end gap-2 border-t border-border px-5 py-3">{footer}</div>}
    </dialog>
  );
}

/* ---------- Toasts ---------- */
type ToastTone = 'info' | 'ok' | 'warn' | 'danger';
interface ToastMsg { id: number; text: string; tone: ToastTone }
const ToastCtx = React.createContext<(text: string, tone?: ToastTone) => void>(() => {});
export const useToast = () => React.useContext(ToastCtx);

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = React.useState<ToastMsg[]>([]);
  const push = React.useCallback((text: string, tone: ToastTone = 'info') => {
    const id = Date.now() + Math.random();
    setItems((xs) => [...xs, { id, text, tone }]);
    setTimeout(() => setItems((xs) => xs.filter((x) => x.id !== id)), 4000);
  }, []);
  const dotCls: Record<ToastTone, string> = { info: 'bg-blue-400', ok: 'bg-[#34D399]', warn: 'bg-[#FBBF24]', danger: 'bg-[#F87171]' };
  return (
    <ToastCtx.Provider value={push}>
      {children}
      {/* Same look as the style guide's .p-toast: dark pill, bottom centre */}
      <div aria-live="polite" className="pointer-events-none fixed bottom-5 left-1/2 z-50 flex -translate-x-1/2 flex-col items-center gap-2">
        {items.map((t) => (
          <div key={t.id} role="status" className="inline-flex items-center gap-2 rounded-[12px] bg-[#1A1A1A] px-3.5 py-2.5 text-[13px] font-[550] text-white shadow-[0_8px_24px_rgba(0,0,0,.25)]">
            <span className={cn('h-1.5 w-1.5 rounded-full', dotCls[t.tone])} aria-hidden="true" />
            {t.text}
          </div>
        ))}
      </div>
    </ToastCtx.Provider>
  );
}
