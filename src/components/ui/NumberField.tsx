import { useEffect, useState } from 'react';

interface NumberFieldProps {
  value: number;
  min: number;
  max: number;
  label: string;
  onCommit: (v: number) => number | void;
  onEnter?: (committed: number) => void;
  pad?: number;
  className?: string;
}

const clamp = (n: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, n));

/** 32 numeric input. Keeps a free-typing draft, commits a clamped integer on blur/Enter. */
export function NumberField({ value, min, max, label, onCommit, onEnter, pad, className }: NumberFieldProps) {
  const show = (n: number) => (pad ? String(n).padStart(pad, '0') : String(n));
  const [draft, setDraft] = useState(show(value));

  useEffect(() => {
    setDraft(show(value));
  }, [value]);

  const commit = () => {
    const n = clamp(Math.round(Number(draft) || 0), min, max);
    const accepted = n !== value ? onCommit(n) : undefined;
    const finalVal = typeof accepted === 'number' ? accepted : n;
    setDraft(show(finalVal));
    return finalVal;
  };

  return (
    <input
      className={`field field-num${className ? ` ${className}` : ''}`}
      inputMode="numeric"
      aria-label={label}
      title={label}
      value={draft}
      onChange={(e) => setDraft(e.target.value.replace(/[^\d]/g, '').slice(0, 3))}
      onBlur={commit}
      onKeyDown={(e) => {
        if (e.key === 'Enter') {
          const n = commit();
          onEnter?.(n);
        }
        if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
          e.preventDefault();
          const n = clamp((Number(draft) || 0) + (e.key === 'ArrowUp' ? 1 : -1), min, max);
          const accepted = onCommit(n);
          setDraft(show(typeof accepted === 'number' ? accepted : n));
        }
      }}
    />
  );
}
