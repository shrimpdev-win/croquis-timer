import { useCallback, useState, type KeyboardEvent } from 'react';
import { Ico } from '../Icons';
import { Menu } from './Menu';
import { Popover } from './Popover';

export interface SelectOption {
  value: string;
  label: string;
  /** Compact text for the closed trigger (narrow columns); the menu always shows `label`. */
  short?: string;
}

interface SelectProps {
  value: string;
  options: ReadonlyArray<SelectOption>;
  onChange: (value: string) => void;
  label: string;
  className?: string;
}

/**
 * 32 select-looking trigger + token menu (radio). Replaces the native <select>: while its OS popup was
 * open it swallowed every key, so a pen user who opened the routine picker and pressed Space got nothing
 * (ux-loop B4). The menu is ours, so Space/Enter pick, Esc / outside click close, ↑/↓ move.
 */
export function Select({ value, options, onChange, label, className }: SelectProps) {
  const [open, setOpen] = useState(false);
  const close = useCallback(() => setOpen(false), []);
  const current = options.find((o) => o.value === value);

  const onKeyDown = (e: KeyboardEvent<HTMLButtonElement>) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      setOpen(true);
    }
  };

  return (
    <span className={`select${className ? ` ${className}` : ''}`}>
      <Popover
        open={open}
        onClose={close}
        label={label}
        kind="menu"
        className="select-pop"
        anchor={
          <button
            type="button"
            className="field select-el"
            aria-label={current ? `${label}: ${current.label}` : label}
            aria-haspopup="menu"
            aria-expanded={open}
            title={current?.label ?? label}
            onClick={() => setOpen((o) => !o)}
            onKeyDown={onKeyDown}
          >
            <span className="select-value">{current?.short ?? current?.label ?? ''}</span>
          </button>
        }
      >
        <Menu
          label={label}
          mode="radio"
          onDone={close}
          items={options.map((o) => ({
            key: o.value,
            label: o.label,
            checked: o.value === value,
            onSelect: () => {
              if (o.value !== value) onChange(o.value);
            },
          }))}
        />
      </Popover>
      <Ico id="i-chev-down" size={14} className="select-chev" />
    </span>
  );
}
