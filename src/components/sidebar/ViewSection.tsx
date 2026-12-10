import { useT } from '../../i18n';
import type { GridColor, ZenTimerMode } from '../../types/croquis';
import { GRID_IDS, VALUE_MODES, gridKey, valueHintKey, valueModeKey, zoomToPct, type CroquisApp } from '../shared';
import { Segmented } from '../ui/Segmented';

const GRID_COLORS: ReadonlyArray<{ value: GridColor; key: 'view.gridColorWhite' | 'view.gridColorDark' | 'view.gridColorAccent' | 'view.gridColorAuto' }> = [
  { value: 'white', key: 'view.gridColorWhite' },
  { value: 'dark', key: 'view.gridColorDark' },
  { value: 'accent', key: 'view.gridColorAccent' },
  { value: 'auto', key: 'view.gridColorAuto' },
];

/** Every sub-label sits above its control (12/500/text-2); chips share one 32 height (v4 A4). */
export function ViewSection({ app }: { app: CroquisApp }) {
  const { t } = useT();
  const pct = zoomToPct(app.zoom);
  const tone = app.valueMode !== 'gray';

  return (
    <section className="sb-section" aria-labelledby="sb-view">
      <div className="sb-head">
        <h2 id="sb-view" className="sb-title">
          {t('view.section')}
        </h2>
      </div>

      <div className="sb-group">
        <div className="sb-subhead">
          <span>{t('view.grid')}</span>
        </div>
        <div className="grid-chips" role="radiogroup" aria-label={t('view.grid')}>
          {GRID_IDS.map((g) => (
            <button
              key={g}
              type="button"
              role="radio"
              aria-checked={app.grid === g}
              className="chip chip-32"
              title={t(gridKey(g))}
              onClick={() => app.setGrid(g)}
            >
              <span className="chip-label">{t(gridKey(g))}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="sb-group">
        <div className="sb-subhead">
          <span>{t('view.gridColor')}</span>
        </div>
        <Segmented<GridColor>
          label={t('view.gridColor')}
          className="seg-dense"
          value={app.gridColor}
          onChange={app.setGridColor}
          options={GRID_COLORS.map((c) => ({ value: c.value, label: t(c.key) }))}
        />
      </div>

      <div className="sb-group">
        <div className="sb-subhead">
          <span>{t('view.valueMode')}</span>
        </div>
        {/* Four long labels ("2-Tone Notan", "グレースケール") never fit one row of 240: 2×2 radio chips. */}
        <div className="chip-grid-2" role="radiogroup" aria-label={t('view.valueMode')}>
          {VALUE_MODES.map((m) => (
            <button
              key={m}
              type="button"
              role="radio"
              aria-checked={app.valueMode === m}
              className="chip chip-32"
              title={t(valueModeKey(m))}
              onClick={() => {
                app.setValueMode(m);
                // ux-loop: picking a mode with compare off changed nothing on screen — show what was picked.
                if (!app.compare) app.toggleCompare();
              }}
            >
              <span className="chip-label">{t(valueModeKey(m))}</span>
            </button>
          ))}
        </div>
        {/* ux-loop #1: beginners didn't know what 명도 / 노탄 do — one line for the picked mode. */}
        <p className="sb-hint">{t(valueHintKey(app.valueMode))}</p>
      </div>

      {tone && (
        <div className="sb-group">
          <div className="sb-subhead">
            <span>{t('view.toneThreshold')}</span>
            <span className="sb-meta num">{Math.round(app.toneThreshold * 100)}%</span>
          </div>
          <div className="range-row">
            <input
              type="range"
              className="range"
              min={20}
              max={80}
              step={1}
              value={Math.round(app.toneThreshold * 100)}
              aria-label={t('view.toneThreshold')}
              onChange={(e) => app.setToneThreshold(Number(e.target.value) / 100)}
            />
          </div>
        </div>
      )}

      <div className="sb-group">
        <div className="sb-subhead">
          <span>{t('view.zoom')}</span>
          <button
            type="button"
            className="range-value num"
            title={t('control.panReset')}
            aria-label={`${t('control.panReset')} (${pct}%)`}
            onClick={app.resetView}
          >
            {pct}%
          </button>
        </div>
        <input
          type="range"
          className="range"
          min={50}
          max={800}
          step={5}
          value={pct}
          aria-label={t('view.zoom')}
          onChange={(e) => app.setZoom(Number(e.target.value))}
        />
        {/* C5: at 960 with the sidebar open, flip-V / rotate leave the control bar — keep a visible path here. */}
        <div className="chip-grid-2" role="group" aria-label={t('control.flip')}>
          <button type="button" className="chip chip-32" aria-pressed={app.flip} title={t('control.flip')} onClick={app.toggleFlip}>
            <span className="chip-label">{t('control.flip')}</span>
          </button>
          <button type="button" className="chip chip-32" aria-pressed={app.flipV} title={t('control.flipV')} onClick={app.toggleFlipV}>
            <span className="chip-label">{t('control.flipV')}</span>
          </button>
          <button
            type="button"
            className="chip chip-32 is-wide"
            aria-pressed={app.rotation !== 0}
            title={`${t('control.rotate')}${app.rotation ? ` · ${app.rotation}°` : ''}`}
            onClick={() => app.rotateBy(90)}
          >
            <span className="chip-label">{t('control.rotate')}</span>
          </button>
        </div>
      </div>

      <div className="sb-group">
        <div className="sb-subhead">
          <span>{t('view.zenTimer')}</span>
        </div>
        <Segmented<ZenTimerMode>
          label={t('view.zenTimer')}
          className="seg-dense"
          value={app.zenTimerMode}
          onChange={app.setZenTimerMode}
          options={[
            { value: 'none', label: t('view.zenTimerNone') },
            { value: 'bar', label: t('view.zenTimerBar') },
            { value: 'bar_clock', label: t('view.zenTimerBarClock') },
          ]}
        />
      </div>
    </section>
  );
}
