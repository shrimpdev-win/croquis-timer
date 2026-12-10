import type { ReactNode } from 'react';

/** Inline typographic key cap (20, not a component height tier). */
export function Kbd({ children, className }: { children: ReactNode; className?: string }) {
  return <kbd className={className ? `kbd ${className}` : 'kbd'}>{children}</kbd>;
}
