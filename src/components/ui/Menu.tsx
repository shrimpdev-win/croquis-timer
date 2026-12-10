import { useEffect, useRef, type KeyboardEvent } from 'react';
import { Ico, type IconId } from '../Icons';

export interface MenuItem {
  key: string;
  label: string;
  meta?: string;
  icon?: IconId;
  checked?: boolean;
  onSelect: () => void;
}

interface MenuProps {
  items: ReadonlyArray<MenuItem>;
  label: string;
  /** radio = single choice (language menu); check = independent toggles; both show the check column. */
  mode?: 'radio' | 'check' | 'action';
  onDone: () => void;
}

/** 32 menu items, ↑/↓/Home/End navigation, Enter/Space select. */
export function Menu({ items, label, mode = 'action', onDone }: MenuProps) {
  const listRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = listRef.current;
    if (!el) return;
    const target =
      el.querySelector<HTMLButtonElement>('[aria-checked="true"]') ?? el.querySelector<HTMLButtonElement>('button');
    target?.focus();
  }, []);

  /** N03: hand focus back to the popover trigger (first button of the enclosing anchor). */
  const returnFocus = () => {
    const anchor = listRef.current?.closest('.pop-anchor');
    anchor?.querySelector<HTMLElement>('button')?.focus();
  };

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      returnFocus();
      onDone();
      return;
    }
    const btns = Array.from(listRef.current?.querySelectorAll<HTMLButtonElement>('button') ?? []);
    const idx = btns.indexOf(document.activeElement as HTMLButtonElement);
    let next = -1;
    if (e.key === 'ArrowDown') next = (idx + 1) % btns.length;
    else if (e.key === 'ArrowUp') next = (idx - 1 + btns.length) % btns.length;
    else if (e.key === 'Home') next = 0;
    else if (e.key === 'End') next = btns.length - 1;
    if (next >= 0) {
      e.preventDefault();
      btns[next]?.focus();
    }
  };

  return (
    <div className="menu" role="menu" aria-label={label} ref={listRef} onKeyDown={onKeyDown}>
      {items.map((it) => (
        <button
          key={it.key}
          type="button"
          className="menu-item"
          role={mode === 'radio' ? 'menuitemradio' : mode === 'check' ? 'menuitemcheckbox' : 'menuitem'}
          aria-checked={mode === 'action' ? undefined : Boolean(it.checked)}
          onClick={() => {
            it.onSelect();
            returnFocus();
            onDone();
          }}
        >
          {mode !== 'action' ? (
            <span className="menu-check">{it.checked && <Ico id="i-check" size={16} />}</span>
          ) : (
            it.icon && <Ico id={it.icon} size={16} />
          )}
          <span className="menu-label">{it.label}</span>
          {it.meta && <span className="menu-meta">{it.meta}</span>}
        </button>
      ))}
    </div>
  );
}
