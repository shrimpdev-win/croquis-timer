import { useT } from '../../i18n';
import type { SoundMode } from '../../types/croquis';
import type { CroquisApp } from '../shared';
import { Button } from '../ui/Button';
import { Segmented } from '../ui/Segmented';

/** v4 B10: one 3-way choice replaces the alert/mute switch pair; volume + preview underneath. */
export function SoundSection({ app }: { app: CroquisApp }) {
  const { t } = useT();
  const vol = Math.round(app.soundVolume * 100);
  const off = app.soundMode === 'off';
  return (
    <section className="sb-section" aria-labelledby="sb-sound">
      <div className="sb-head">
        <h2 id="sb-sound" className="sb-title">
          {t('sound.section')}
        </h2>
      </div>
      <div className="sb-group">
        <div className="sb-subhead">
          <span>{t('sound.mode')}</span>
        </div>
        <Segmented<SoundMode>
          label={t('sound.mode')}
          className="seg-dense"
          value={app.soundMode}
          onChange={app.setSoundMode}
          options={[
            { value: 'off', label: t('sound.off') },
            { value: 'transition', label: t('sound.transition') },
            { value: 'full', label: t('sound.full') },
          ]}
        />
      </div>
      <div className="sb-group">
        <div className="sb-subhead">
          <span>{t('sound.volume')}</span>
          <span className="sb-meta num">{vol}%</span>
        </div>
        <div className="range-row">
          <input
            type="range"
            className="range"
            min={0}
            max={100}
            step={5}
            value={vol}
            disabled={off}
            aria-label={t('sound.volumeValue', { n: vol })}
            onChange={(e) => app.setSoundVolume(Number(e.target.value) / 100)}
          />
          <Button size="sm" variant="secondary" icon="i-volume" disabled={off} onClick={app.previewSound}>
            {t('sound.preview')}
          </Button>
        </div>
      </div>
    </section>
  );
}
