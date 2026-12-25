import { useEffect, useRef, type ReactNode } from 'react';

interface PopoverProps {
  open: boolean;
  onClose: () => void;
  /** The trigger element(s); clicks inside the wrapper never count as "outside". */
  anchor: ReactNode;
  children: ReactNode;
  placement?: 'top' | 'bottom';
  align?: 'start' | 'center' | 'end';
  label: string;
  kind?: 'panel' | 'menu';
  className?: string;
  /** Optional selector for external trigger(s) whose clicks should not be treated as outside clicks. */
  ignoreOutsideSelector?: string;
}

/**
 * Anchored overlay (r12, overlay bg, single overlay shadow).
 * Outside-click closes. Esc is owned by the controller's priority handler,
 * but we also close locally for robustness.
 */
export function Popover({
  open,
  onClose,
  anchor,
  children,
  placement = 'bottom',
  align = 'start',
  label,
  kind = 'panel',
  className,
  ignoreOutsideSelector,
}: PopoverProps) {
  const wrapRef = useRef<HTMLSpanElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const wasOpen = useRef(open);

  // N03: on close (Esc, item pick, commit) hand focus back to the trigger — unless the user
  // already moved focus elsewhere (e.g. outside click on another control).
  useEffect(() => {
    if (wasOpen.current && !open) {
      const active = document.activeElement;
      const lost = !active || active === document.body;
      if (lost || wrapRef.current?.contains(active)) {
        wrapRef.current?.querySelector<HTMLElement>('button, [tabindex]:not([tabindex="-1"])')?.focus();
      }
    }
    wasOpen.current = open;
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      const target = e.target as Node | null;
      if (ignoreOutsideSelector && target instanceof Element && target.closest(ignoreOutsideSelector)) return;
      if (wrapRef.current && target && !wrapRef.current.contains(target)) onClose();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      // Move focus to the trigger before the panel unmounts so it is never dropped to <body>.
      if (panelRef.current?.contains(document.activeElement)) {
        wrapRef.current?.querySelector<HTMLElement>('button')?.focus();
      }
      onClose();
    };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open, onClose, ignoreOutsideSelector]);

  return (
    <span className="pop-anchor" ref={wrapRef}>
      {anchor}
      {open && (
        <div
          ref={panelRef}
          className={`pop pop-${kind} pop-${placement} pop-align-${align}${className ? ` ${className}` : ''}`}
          role={kind === 'menu' ? undefined : 'dialog'}
          aria-label={label}
        >
          {children}
        </div>
      )}
    </span>
  );
}
