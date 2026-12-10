import { LANG_OPTIONS, useT } from '../i18n';
import type { Lang } from '../types/croquis';
import type { CroquisApp } from './shared';
import { ShortcutsSection } from './sidebar/ShortcutsSection';
import { SoundSection } from './sidebar/SoundSection';
import { IconButton } from './ui/IconButton';
import { Popover } from './ui/Popover';
import { Segmented } from './ui/Segmented';
import { Switch } from './ui/Switch';

type ThemeChoice = 'light' | 'dark';

/**
 * Titlebar ⚙ — one place for app-wide settings (user decision 2026-12-09): language, theme, sound,
 * shortcuts, display. Replaces the separate `KO ▾` menu and sun/moon toggle, and takes Sound/Shortcuts
 * out of the sidebar so the sidebar only holds practice + view.
 * Open state reuses the controller's titlebar-popover flag (`langMenuOpen`): Esc closes it, global keys
 * and Space-to-play stay off while it is open — the same contract the language menu had.
 */
export function SettingsMenu({ app }: { app: CroquisApp }) {
  const { t } = useT();
  const open = app.langMenuOpen;
  const close = () => app.setLangMenuOpen(false);
  return (
    <Popover
      open={open}
      onClose={close}
      placement="bottom"
      align="end"
      kind="panel"
      label={t('settings.open')}
      className="settings-pop"
      anchor={
        <IconButton
          icon="i-gear"
          size={28}
          label={t('settings.open')}
          tip={!open}
          tipAlign="end"
          pressed={open}
          aria-haspopup="dialog"
          aria-expanded={open}
          onClick={() => app.setLangMenuOpen(!open)}
        />
      }
    >
      <div className="settings">
        <section className="sb-section" aria-labelledby="set-general">
          <div className="sb-head">
            <h2 id="set-general" className="sb-title">
              {t('settings.open')}
            </h2>
          </div>
          <div className="sb-group">
            <div className="sb-subhead">
              <span>{t('titlebar.language')}</span>
            </div>
            <Segmented<Lang>
              label={t('titlebar.language')}
              className="seg-dense"
              value={app.lang}
              onChange={app.setLang}
              options={LANG_OPTIONS.map((o) => ({ value: o.code, label: o.nativeName }))}
            />
          </div>
          <div className="sb-group">
            <div className="sb-subhead">
              <span>{t('settings.theme')}</span>
            </div>
            <Segmented<ThemeChoice>
              label={t('settings.theme')}
              value={app.theme === 'dark' ? 'dark' : 'light'}
              onChange={(v) => {
                if (v !== app.theme) app.toggleTheme();
              }}
              options={[
                { value: 'light', label: t('settings.themeLight') },
                { value: 'dark', label: t('settings.themeDark') },
              ]}
            />
          </div>
        </section>
        <SoundSection app={app} />
        <ShortcutsSection app={app} />
        <section className="sb-section" aria-labelledby="set-display">
          <div className="sb-head">
            <h2 id="set-display" className="sb-title">
              {t('settings.display')}
            </h2>
          </div>
          <Switch label={t('timer.autoCollapse')} checked={app.autoCollapseOnPlay} onChange={app.setAutoCollapseOnPlay} />
        </section>
      </div>
    </Popover>
  );
}
