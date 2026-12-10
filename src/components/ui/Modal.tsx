import { useEffect, useRef, type KeyboardEvent, type ReactNode } from 'react';

interface ModalProps {
  onClose: () => void;
  label: string;
  children: ReactNode;
  className?: string;
  /** fixed = over the whole window (shortcuts sheet); otherwise centred in the nearest positioned canvas. */
  fixed?: boolean;
  role?: 'dialog' | 'alertdialog';
}

const FOCUSABLE = 'button:not(:disabled), [href], input:not(:disabled), select, [tabindex]:not([tabindex="-1"])';

/**
 * Centred card on a scrim (r12, overlay bg, modal shadow). Esc / scrim click close; Tab is trapped;
 * keys never leak to the controller's global handler (Space must not toggle play behind a dialog).
 * Initial focus: `[data-autofocus]`, else the first control. Focus returns to the opener on unmount.
 */
export function Modal({ onClose, label, children, className, fixed, role = 'dialog' }: ModalProps) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    const el = ref.current;
    // No explicit target → focus the dialog itself (no stray tooltip on the first control; Tab enters it).
    (el?.querySelector<HTMLElement>('[data-autofocus]') ?? el)?.focus();
    return () => {
      if (opener && document.contains(opener)) opener.focus();
    };
  }, []);

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    e.stopPropagation();
    if (e.key === 'Escape') {
      e.preventDefault();
      onClose();
      return;
    }
    if (e.key !== 'Tab') return;
    const items = Array.from(ref.current?.querySelectorAll<HTMLElement>(FOCUSABLE) ?? []);
    if (!items.length) return;
    const first = items[0];
    const last = items[items.length - 1];
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  };

  return (
    <div
      className={`modal-scrim${fixed ? ' is-fixed' : ''}`}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={ref}
        className={`modal${className ? ` ${className}` : ''}`}
        role={role}
        aria-modal="true"
        aria-label={label}
        tabIndex={-1}
        onKeyDown={onKeyDown}
        onDoubleClick={(e) => e.stopPropagation()}
      >
        {children}
      </div>
    </div>
  );
}
