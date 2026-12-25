import { LANG_OPTIONS, useT } from '../../i18n';
import type { Lang, SoundMode } from '../../types/croquis';
import { Ico } from '../Icons';
import { MOD_KEY, type CroquisApp } from '../shared';
import { Button } from '../ui/Button';
import { IconButton } from '../ui/IconButton';
import { Kbd } from '../ui/Kbd';
import { Popover } from '../ui/Popover';
import { Segmented } from '../ui/Segmented';
import { Switch } from '../ui/Switch';
import { FilledRange } from './ViewPopover';

type ThemeChoice = 'light' | 'dark';

/**
 * Ribbon ⚙ → app-wide settings: language, theme, sound, display, shortcuts.
 * Open state reuses the controller's `langMenuOpen` flag: Esc closes it and single-key shortcuts stay off
 * while it is open (its segmented controls own ←/→).
 */
export function SettingsPopover({ app }: { app: CroquisApp }) {
  const { t } = useT();
  const open = app.langMenuOpen;
  const vol = Math.round(app.soundVolume * 100);
  const soundOff = app.soundMode === 'off';
  return (
    <Popover
      open={open}
      onClose={() => app.setLangMenuOpen(false)}
      placement="bottom"
      align="end"
      label={t('settings.open')}
      className="pop-settings"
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
      <div className="pop-inner">
        <div className="pop-header">
          <div className="pop-heading">
            <h2 className="pop-title">{t('settings.open')}</h2>
            <p className="pop-subtitle">
              {t('app.name')} · {t('footer.version')}
            </p>
          </div>
        </div>

        <section className="pop-card" aria-label={t('settings.theme')}>
          <div className="pop-field">
            <span className="pop-section-label">{t('settings.theme')}</span>
            <Segmented<ThemeChoice>
              label={t('settings.theme')}
              value={app.theme === 'dark' ? 'dark' : 'light'}
              onChange={(v) => {
                if (v !== app.theme) app.toggleTheme();
              }}
              options={[
                { value: 'dark', label: t('settings.themeDark') },
                { value: 'light', label: t('settings.themeLight') },
              ]}
            />
          </div>
          <div className="pop-field">
            <span className="pop-section-label">{t('titlebar.language')}</span>
            <Segmented<Lang>
              label={t('titlebar.language')}
              value={app.lang}
              onChange={app.setLang}
              options={LANG_OPTIONS.map((o) => ({ value: o.code, label: o.nativeName }))}
            />
          </div>
        </section>

        <section className="pop-card" aria-label={t('sound.section')}>
          <div className="pop-field">
            <span className="pop-section-label">{t('sound.mode')}</span>
            <Segmented<SoundMode>
              label={t('sound.mode')}
              value={app.soundMode}
              onChange={app.setSoundMode}
              options={[
                { value: 'off', label: t('sound.off') },
                { value: 'transition', label: t('sound.transition') },
                { value: 'full', label: t('sound.full') },
              ]}
            />
          </div>
          <div className="slider-row">
            <div className="slider-head">
              <span>{t('sound.volume')}</span>
              <span className="num">{vol}%</span>
            </div>
            <div className="range-row">
              <FilledRange value={vol} min={0} max={100} step={5} disabled={soundOff} label={t('sound.volumeValue', { n: vol })} onChange={(v) => app.setSoundVolume(v / 100)} />
              <Button size="sm" variant="secondary" icon="i-volume" disabled={soundOff} onClick={app.previewSound}>
                {t('sound.preview')}
              </Button>
            </div>
          </div>
        </section>

        <section className="pop-card" aria-label={t('settings.display')}>
          <Switch label={t('mini.pin')} checked={app.pinned} onChange={() => app.togglePinned()} />
          <Switch label={t('ribbon.autoClosePanels')} checked={app.autoCollapseOnPlay} onChange={app.setAutoCollapseOnPlay} />
          <Switch label={t('shortcuts.doubleClickPlay')} checked={app.doubleClickPlay} onChange={app.setDoubleClickPlay} />
        </section>

        <section className="pop-card" aria-label={t('shortcuts.section')}>
          <Switch
            label={t('shortcuts.globalToggle')}
            hint={t('shortcuts.globalHint')}
            checked={app.globalShortcuts}
            onChange={(v) => void app.setGlobalShortcuts(v)}
          />
          {app.globalShortcuts && app.globalShortcutFailures.length > 0 && (
            <p className="pop-hint is-warn" role="status">
              {t('toast.globalShortcutsPartial', { keys: app.globalShortcutFailures.map((f) => f.shortcut).join(', ') })}
            </p>
          )}
          <div className="shortcut-grid" aria-hidden="true">
            <span className="shortcut-pair">
              <span>{t('spotlight.chip')}</span>
              <Kbd>{MOD_KEY} K</Kbd>
            </span>
            <span className="shortcut-pair">
              <span>{t('control.play')}</span>
              <Kbd>Space</Kbd>
            </span>
            <span className="shortcut-pair">
              <span>{t('control.prev')} / {t('control.next')}</span>
              <Kbd>← →</Kbd>
            </span>
            <span className="shortcut-pair">
              <span>{t('shortcuts.zen')}</span>
              <Kbd>Z</Kbd>
            </span>
          </div>
          <Button size="md" variant="secondary" icon="i-keyboard" block onClick={() => app.setShortcutsModalOpen(true)}>
            {t('shortcuts.openSheet')} <Kbd>?</Kbd>
          </Button>
        </section>

        <p className="pop-foot">
          <Ico id="i-shield" size={14} />
          {t('footer.privacy')}
        </p>
      </div>
    </Popover>
  );
}
