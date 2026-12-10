import type { ButtonHTMLAttributes } from 'react';
import { Ico, type IconId } from '../Icons';
import { tipAttrs, type TipAlign, type TipPlacement } from './Tooltip';

interface IconButtonProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'type' | 'aria-label'> {
  icon: IconId;
  /** Required: used as aria-label and tooltip. */
  label: string;
  size?: 28 | 32 | 36;
  shortcut?: string;
  pressed?: boolean;
  tone?: 'default' | 'accent' | 'danger-hover';
  tip?: boolean;
  tipPlacement?: TipPlacement;
  tipAlign?: TipAlign;
}

export function IconButton({
  icon,
  label,
  size = 32,
  shortcut,
  pressed,
  tone = 'default',
  tip = true,
  tipPlacement = 'bottom',
  tipAlign = 'center',
  className,
  ...rest
}: IconButtonProps) {
  const cls = ['ibtn', `ibtn-${size}`, tone !== 'default' ? `ibtn-${tone}` : '', className ?? '']
    .filter(Boolean)
    .join(' ');
  return (
    <button
      type="button"
      className={`${cls}${tip ? ' has-tip' : ''}`}
      aria-label={label}
      aria-pressed={pressed}
      {...(tip ? tipAttrs({ label, shortcut, placement: tipPlacement, align: tipAlign }) : { title: label })}
      {...rest}
    >
      <Ico id={icon} size={size === 28 ? 14 : 16} />
    </button>
  );
}
