'use client';
import * as React from 'react';
import { cn } from '../lib/utils';

/*
 * Dropdown: React version of the style guide's custom select (panel.js), using the same .p-dd classes
 * from panel.css. Shopify-style trigger + popover listbox.
 * Keyboard: Enter/Space/ArrowDown open · ↑/↓ move · Home/End · Enter select · Esc close · type-ahead · Tab leaves.
 * Pass `name` to submit the value with a normal <form> (a hidden input is rendered).
 */
export interface DropdownOption {
  value: string;
  label: string;
}
export interface DropdownProps {
  options: DropdownOption[];
  value?: string;
  defaultValue?: string;
  onChange?: (value: string) => void;
  name?: string;
  id?: string;
  placeholder?: string;
  disabled?: boolean;
  className?: string;
  'aria-describedby'?: string;
  'aria-label'?: string;
}

const Chevron = () => (
  <svg className="wi" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="m7 15 5 5 5-5M7 9l5-5 5 5" />
  </svg>
);
const Check = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M20 6 9 17l-5-5" />
  </svg>
);

export function Dropdown({ options, value, defaultValue, onChange, name, id, placeholder = 'Select', disabled, className, ...aria }: DropdownProps) {
  const [inner, setInner] = React.useState(defaultValue ?? options[0]?.value ?? '');
  const current = value ?? inner;
  const [open, setOpen] = React.useState(false);
  const [active, setActive] = React.useState(0);
  const auto = React.useId();
  const btnId = id ?? `${auto}-btn`;
  const listId = `${auto}-list`;
  const wrap = React.useRef<HTMLDivElement>(null);
  const btn = React.useRef<HTMLButtonElement>(null);
  const typed = React.useRef({ text: '', t: 0 as unknown as ReturnType<typeof setTimeout> });
  const selectedIndex = Math.max(0, options.findIndex((o) => o.value === current));
  const selected = options.find((o) => o.value === current);

  React.useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => { if (!wrap.current?.contains(e.target as Node)) setOpen(false); };
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, [open]);

  React.useEffect(() => {
    if (open) document.getElementById(`${listId}-${active}`)?.scrollIntoView({ block: 'nearest' });
  }, [open, active, listId]);

  const openMenu = () => { if (disabled) return; setActive(selectedIndex); setOpen(true); };
  const choose = (i: number) => {
    const opt = options[i];
    if (!opt) return;
    if (value === undefined) setInner(opt.value);
    if (opt.value !== current) onChange?.(opt.value);
    setOpen(false);
    btn.current?.focus();
  };
  const move = (d: number) => setActive((a) => (a + d + options.length) % options.length);

  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); if (!open) openMenu(); else move(e.key === 'ArrowDown' ? 1 : -1); }
    else if (e.key === 'Home' && open) { e.preventDefault(); setActive(0); }
    else if (e.key === 'End' && open) { e.preventDefault(); setActive(options.length - 1); }
    else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); if (open) choose(active); else openMenu(); }
    else if (e.key === 'Escape' && open) { e.preventDefault(); setOpen(false); }
    else if (e.key === 'Tab') setOpen(false);
    else if (e.key.length === 1 && /\S/.test(e.key)) {
      const t = typed.current;
      t.text += e.key.toLowerCase();
      clearTimeout(t.t);
      t.t = setTimeout(() => { t.text = ''; }, 600);
      const i = options.findIndex((o) => o.label.toLowerCase().startsWith(t.text));
      if (i >= 0) { if (!open) setOpen(true); setActive(i); }
    }
  };

  return (
    <div ref={wrap} className={cn('p-dd w-full', open && 'open', className)}>
      {name && <input type="hidden" name={name} value={current} />}
      <button
        ref={btn}
        id={btnId}
        type="button"
        className="p-dd-btn"
        role="combobox"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listId}
        aria-activedescendant={open ? `${listId}-${active}` : undefined}
        disabled={disabled}
        onClick={() => (open ? setOpen(false) : openMenu())}
        onKeyDown={onKey}
        {...aria}
      >
        <span className="v">{selected?.label ?? placeholder}</span>
        <Chevron />
      </button>
      <div className="p-dd-menu" id={listId} role="listbox" aria-labelledby={btnId} onMouseDown={(e) => e.preventDefault()}>
        {options.map((o, i) => (
          <div
            key={o.value}
            id={`${listId}-${i}`}
            role="option"
            aria-selected={o.value === current}
            className={cn('p-dd-opt', i === active && 'active')}
            onMouseMove={() => i !== active && setActive(i)}
            onClick={() => choose(i)}
          >
            <span className="txt">{o.label}</span>
            <span className="chk">{o.value === current ? <Check /> : null}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
