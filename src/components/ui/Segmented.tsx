import type { CSSProperties, KeyboardEvent } from 'react';

export interface SegmentOption<T extends string> {
  value: T;
  label: string;
}

interface SegmentedProps<T extends string> {
  options: ReadonlyArray<SegmentOption<T>>;
  value: T;
  onChange: (value: T) => void;
  label: string;
  className?: string;
}

/**
 * v5 sliding segmented control: equal-width items on a 14px track with a separate 10px thumb that
 * travels with `translateX` (200ms ease-out) — physical continuity instead of a background swap.
 * ←/→ walk the options (the controller skips the already-handled key).
 */
export function Segmented<T extends string>({ options, value, onChange, label, className }: SegmentedProps<T>) {
  const idx = options.findIndex((o) => o.value === value);
  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    e.preventDefault();
    const from = Math.max(0, idx);
    const next = options[(from + (e.key === 'ArrowRight' ? 1 : -1) + options.length) % options.length];
    onChange(next.value);
    const group = e.currentTarget;
    requestAnimationFrame(() => group.querySelector<HTMLButtonElement>('[aria-checked="true"]')?.focus());
  };
  const style = { '--seg-count': String(options.length), '--seg-index': String(Math.max(0, idx)) } as CSSProperties;
  return (
    <div className={`seg${className ? ` ${className}` : ''}`} role="radiogroup" aria-label={label} onKeyDown={onKeyDown} style={style}>
      {idx >= 0 && <span className="seg-thumb" aria-hidden="true" />}
      {options.map((o) => {
        const on = o.value === value;
        return (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={on}
            tabIndex={on || (idx < 0 && o === options[0]) ? 0 : -1}
            className="seg-item"
            title={o.label}
            onClick={() => onChange(o.value)}
          >
            <span className="seg-label">{o.label}</span>
          </button>
        );
      })}
    </div>
  );
}
