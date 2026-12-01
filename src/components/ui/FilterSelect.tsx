import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react';
import { cx } from '../../lib/cx';

/**
 * Figma "Filter control": outlined box with a label and a chevron. It opens the site's own
 * dropdown (the white panel the From / To fields use, PlaceCombobox), not the browser's menu
 * (Joy, 2026-12-01). The first option is the "no filter" choice (value "").
 *
 * Keyboard: Enter, Space or ↑/↓ opens it; ↑/↓ moves, Enter or Space picks, Esc or Tab closes.
 */
export function FilterSelect({
  label,
  value,
  options,
  onChange,
  className,
  size = 'md',
}: {
  /** `sm`: Figma's Community filter row (32px on phones with 11px text, 38px on desktop). */
  size?: 'md' | 'sm';
  /** Screen-reader name and the text shown while nothing is picked. */
  label: string;
  value: string;
  options: { value: string; label: string }[];
  onChange: (value: string) => void;
  className?: string;
}) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const box = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const current = Math.max(0, options.findIndex((o) => o.value === value));

  // A click anywhere else closes it.
  useEffect(() => {
    if (!open) return;
    const close = (e: PointerEvent) => {
      if (!box.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('pointerdown', close);
    return () => document.removeEventListener('pointerdown', close);
  }, [open]);

  // Opening focuses the list on the picked option.
  useEffect(() => {
    if (open) list.current?.focus();
  }, [open]);

  function show() {
    setActive(current);
    setOpen(true);
  }
  function pick(i: number) {
    setOpen(false);
    button.current?.focus();
    if (options[i] && options[i].value !== value) onChange(options[i].value);
  }

  function onButtonKey(e: KeyboardEvent) {
    if (['ArrowDown', 'ArrowUp', 'Enter', ' '].includes(e.key)) {
      e.preventDefault();
      show();
    }
  }
  function onListKey(e: KeyboardEvent) {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      setActive((a) => Math.min(options.length - 1, Math.max(0, a + (e.key === 'ArrowDown' ? 1 : -1))));
    } else if (e.key === 'Home' || e.key === 'End') {
      e.preventDefault();
      setActive(e.key === 'Home' ? 0 : options.length - 1);
    } else if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      pick(active);
    } else if (e.key === 'Escape') {
      e.preventDefault();
      setOpen(false);
      button.current?.focus();
    } else if (e.key === 'Tab') {
      setOpen(false);
    }
  }

  return (
    <div ref={box} className={cx('relative', size === 'sm' ? 'h-8 lg:h-[38px]' : 'h-12', className)}>
      <button
        ref={button}
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={`${id}-list`}
        aria-label={`${label}: ${options[current]?.label ?? ''}`}
        onClick={() => (open ? setOpen(false) : show())}
        onKeyDown={onButtonKey}
        className={cx(
          'flex size-full items-center justify-between gap-2 border border-line bg-bg text-left text-ink',
          'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus',
          size === 'sm' ? 'pl-2 pr-1 text-[11px] lg:pl-3 lg:pr-2 lg:text-[14px]' : 'pl-[14px] pr-3 text-fine lg:pl-[18px]',
        )}
      >
        <span className="min-w-0 truncate">{options[current]?.label}</span>
        <svg
          aria-hidden="true"
          viewBox="0 0 24 24"
          fill="none"
          className={cx('shrink-0 transition-transform duration-hover', open && 'rotate-180', size === 'sm' ? 'size-4 lg:size-5' : 'size-6')}
        >
          <path d="M7 10l5 5 5-5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>
      {open && (
        <ul
          ref={list}
          id={`${id}-list`}
          role="listbox"
          aria-label={label}
          tabIndex={-1}
          aria-activedescendant={`${id}-${active}`}
          onKeyDown={onListKey}
          className="absolute left-0 top-full z-[1000] m-0 mt-1 max-h-[360px] w-full min-w-[200px] list-none overflow-y-auto border border-line bg-bg p-0 py-2 shadow-raised outline-none"
        >
          {options.map((o, i) => (
            <li
              key={o.value}
              id={`${id}-${i}`}
              role="option"
              aria-selected={i === current}
              onClick={() => pick(i)}
              onMouseEnter={() => setActive(i)}
              className={cx(
                'flex cursor-pointer items-center justify-between gap-3 px-4 py-2 text-body text-ink',
                i === active && 'bg-mist',
                i === current && 'font-medium',
              )}
            >
              {o.label}
              {i === current && (
                <svg aria-hidden="true" viewBox="0 0 16 16" fill="none" className="size-4 shrink-0">
                  <path d="M3.5 8.5l3 3 6-7" stroke="currentColor" strokeWidth="1.6" strokeLinecap="square" />
                </svg>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
