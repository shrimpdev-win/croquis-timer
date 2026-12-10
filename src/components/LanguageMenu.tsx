import { LANG_OPTIONS, useT } from '../i18n';
import type { Lang } from '../types/croquis';
import { Ico } from './Icons';
import { Menu } from './ui/Menu';
import { Popover } from './ui/Popover';
import { tipAttrs } from './ui/Tooltip';

interface LanguageMenuProps {
  lang: Lang;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSelect: (lang: Lang) => void;
}

/** Titlebar `KO ▾` trigger (44×28) + radio menu with native language names. */
export function LanguageMenu({ lang, open, onOpenChange, onSelect }: LanguageMenuProps) {
  const { t } = useT();
  const current = LANG_OPTIONS.find((o) => o.code === lang) ?? LANG_OPTIONS[0];
  return (
    <Popover
      open={open}
      onClose={() => onOpenChange(false)}
      placement="bottom"
      align="end"
      kind="menu"
      label={t('titlebar.language')}
      anchor={
        <button
          type="button"
          className="lang-trigger has-tip"
          aria-haspopup="menu"
          aria-expanded={open}
          aria-label={`${t('titlebar.language')}: ${current.nativeName}`}
          {...(open ? {} : tipAttrs({ label: t('titlebar.language'), align: 'end' }))}
          onClick={() => onOpenChange(!open)}
        >
          <span className="lang-code">{current.shortCode}</span>
          <Ico id="i-chev-down" size={14} />
        </button>
      }
    >
      <Menu
        label={t('titlebar.language')}
        mode="radio"
        onDone={() => onOpenChange(false)}
        items={LANG_OPTIONS.map((o) => ({
          key: o.code,
          label: o.nativeName,
          meta: o.shortCode,
          checked: o.code === lang,
          onSelect: () => onSelect(o.code),
        }))}
      />
    </Popover>
  );
}
