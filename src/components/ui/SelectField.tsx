'use client';
import { useEffect, useId, useRef, useState } from 'react';
import { inputClass } from './feedback';

type Option = { value: string; label: string };
export default function SelectField({ name, label, options, defaultValue, value, onChange, error }: {
  name: string; label: string; options: Option[]; defaultValue?: string;
  value?: string; onChange?: (value: string) => void; error?: string;
}) {
  const id = useId();
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const [selected, setSelected] = useState(defaultValue ?? options[0]?.value ?? '');
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const current = value ?? selected;
  useEffect(() => {
    const element = root.current;
    const reset = () => { setSelected(defaultValue ?? options[0]?.value ?? ''); setOpen(false); };
    const outside = (event: PointerEvent) => { if (!element?.contains(event.target as Node)) setOpen(false); };
    element?.closest('form')?.addEventListener('reset', reset);
    document.addEventListener('pointerdown', outside);
    return () => { element?.closest('form')?.removeEventListener('reset', reset); document.removeEventListener('pointerdown', outside); };
  }, [defaultValue, options]);
  function choose(index: number) {
    const option = options[index];
    if (!option) return;
    setSelected(option.value); onChange?.(option.value); setOpen(false); trigger.current?.focus();
  }
  return <div ref={root} className="relative space-y-1.5" onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false); }}>
    <label id={`${id}-label`} htmlFor={id} className="block text-sm font-medium">{label}</label>
    <input type="hidden" name={name} value={current} />
    <button ref={trigger} id={id} type="button" role="combobox" aria-haspopup="listbox" aria-expanded={open} aria-controls={`${id}-options`} aria-labelledby={`${id}-label ${id}-value`} aria-activedescendant={open ? `${id}-option-${active}` : undefined} aria-invalid={!!error} aria-describedby={error ? `${id}-error` : undefined}
      className={`${inputClass} flex items-center justify-between gap-3 text-left text-base`}
      onClick={() => { setActive(Math.max(0, options.findIndex(o => o.value === current))); setOpen(!open); }}
      onKeyDown={event => {
        if (['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) {
          event.preventDefault(); setOpen(true);
          setActive(index => event.key === 'Home' ? 0 : event.key === 'End' ? options.length - 1 : Math.max(0, Math.min(options.length - 1, (open ? index : Math.max(0, options.findIndex(o => o.value === current))) + (event.key === 'ArrowDown' ? 1 : -1))));
        } else if ((event.key === 'Enter' || event.key === ' ') && open) { event.preventDefault(); choose(active); }
        else if (event.key === 'Escape') { event.preventDefault(); setOpen(false); }
        else if (open && event.key.length === 1) { const index = options.findIndex(o => o.label.toLowerCase().startsWith(event.key.toLowerCase())); if (index >= 0) setActive(index); }
      }}><span id={`${id}-value`}>{options.find(o => o.value === current)?.label}</span><span aria-hidden="true">⌄</span></button>
    {open && <ul id={`${id}-options`} role="listbox" aria-labelledby={`${id}-label`} className="absolute left-0 right-0 top-full z-50 mt-2 max-h-60 overflow-y-auto rounded-xl border border-border bg-surface p-1.5 shadow-xl">
      {options.map((option, index) => <li key={option.value} id={`${id}-option-${index}`} role="option" aria-selected={current === option.value} className={`flex min-h-12 cursor-pointer items-center justify-between rounded-lg px-3 py-3 text-base ${active === index ? 'bg-primary-soft text-primary' : 'text-ink'}`} onPointerMove={() => setActive(index)} onPointerDown={event => event.preventDefault()} onClick={() => choose(index)}>{option.label}{current === option.value && <span aria-hidden="true">✓</span>}</li>)}
    </ul>}
    {error && <p id={`${id}-error`} className="text-sm text-danger">{error}</p>}
  </div>;
}
