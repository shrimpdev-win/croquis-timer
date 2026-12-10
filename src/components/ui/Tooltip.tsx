import type { ReactNode } from 'react';

export type TipPlacement = 'top' | 'bottom';
export type TipAlign = 'center' | 'start' | 'end';

export interface TipOptions {
  label: string;
  shortcut?: string;
  placement?: TipPlacement;
  align?: TipAlign;
}

/**
 * CSS-only tooltip attributes (500ms delay, 28, see `.has-tip` in app.css).
 * Text comes from i18n — never hard-coded.
 */
export function tipAttrs({ label, shortcut, placement = 'bottom', align = 'center' }: TipOptions) {
  return {
    'data-tip': shortcut ? `${label}  ${shortcut}` : label,
    'data-tip-pos': placement,
    'data-tip-align': align,
  } as const;
}

export function Tooltip({ children, ...opts }: TipOptions & { children: ReactNode }) {
  return (
    <span className="has-tip" {...tipAttrs(opts)}>
      {children}
    </span>
  );
}
