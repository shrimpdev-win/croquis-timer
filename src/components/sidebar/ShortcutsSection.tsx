import { useT } from '../../i18n';
import type { CroquisApp } from '../shared';
import { Button } from '../ui/Button';
import { Kbd } from '../ui/Kbd';
import { Switch } from '../ui/Switch';

/**
 * v4 B8: the 15-row key list moved into ShortcutsModal (`?`). The sidebar keeps one entry button
 * plus the OS-wide switch, so the sidebar barely scrolls any more.
 */
export function ShortcutsSection({ app }: { app: CroquisApp }) {
  const { t } = useT();
  const failed = app.globalShortcutFailures;
  return (
    <section className="sb-section" aria-labelledby="sb-shortcuts">
      <div className="sb-head">
        <h2 id="sb-shortcuts" className="sb-title">
          {t('shortcuts.section')}
        </h2>
      </div>
      <Button size="md" variant="secondary" icon="i-keyboard" block onClick={() => {
          app.setLangMenuOpen(false); // opened from the ⚙ panel — the sheet replaces it
          app.setShortcutsModalOpen(true);
        }}>
        {t('shortcuts.openSheet')} <Kbd>?</Kbd>
      </Button>
      <Switch
        label={t('shortcuts.globalToggle')}
        hint={t('shortcuts.globalHint')}
        checked={app.globalShortcuts}
        onChange={(v) => void app.setGlobalShortcuts(v)}
      />
      {app.globalShortcuts && failed.length > 0 && (
        <p className="sb-hint is-warn" role="status">
          {t('toast.globalShortcutsPartial', { keys: failed.map((f) => f.shortcut).join(', ') })}
        </p>
      )}
    </section>
  );
}
