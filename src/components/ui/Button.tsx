import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { Ico, type IconId } from '../Icons';

export type ButtonVariant = 'primary' | 'secondary' | 'ghost';
export type ButtonSize = 'sm' | 'md' | 'lg';

interface ButtonProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'type'> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  icon?: IconId;
  pressed?: boolean;
  block?: boolean;
  children?: ReactNode;
}

/** The only text-button primitive. Heights: sm 28 · md 32 · lg 36. */
export function Button({
  variant = 'secondary',
  size = 'md',
  icon,
  pressed,
  block,
  className,
  children,
  ...rest
}: ButtonProps) {
  const cls = ['btn', `btn-${variant}`, `btn-${size}`, block ? 'btn-block' : '', className ?? '']
    .filter(Boolean)
    .join(' ');
  return (
    <button type="button" className={cls} aria-pressed={pressed} {...rest}>
      {icon && <Ico id={icon} size={size === 'sm' ? 14 : 16} />}
      {children !== undefined && <span className="btn-label">{children}</span>}
    </button>
  );
}
