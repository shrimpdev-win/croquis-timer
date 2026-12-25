import type { CSSProperties, MouseEvent, ReactNode } from 'react';
import { useT, type MessageKey } from '../../i18n';
import type { GridColor, ZenTimerMode } from '../../types/croquis';
import { Ico, type IconId } from '../Icons';
import { GRID_IDS, MINI_OPACITY_MIN, VALUE_MODES, gridKey, nextValueMode, valueHintKey, valueModeKey, zoomToPct, type CroquisApp } from '../shared';
import { Kbd } from '../ui/Kbd';
import { Popover } from '../ui/Popover';
import { Segmented } from '../ui/Segmented';
import { tipAttrs } from '../ui/Tooltip';

const GRID_COLORS: ReadonlyArray<{ value: GridColor; key: MessageKey }> = [
  { value: 'white', key: 'view.gridColorWhite' },
  { value: 'dark', key: 'view.gridColorDark' },
  { value: 'accent', key: 'view.gridColorAccent' },
  { value: 'auto', key: 'view.gridColorAuto' },
];

/** Filled-track range: `--val` drives the accent fill declared as `--range-fill` in tokens.css. */
export function FilledRange({ value, min, max, step, label, disabled, onChange }: {
  value: number;
  min: number;
  max: number;
  step: number;
  label: string;
  disabled?: boolean;
  onChange: (v: number) => void;
}) {
  const pct = max > min ? ((value - min) / (max - min)) * 100 : 0;
  const style = { '--val': `${Math.max(0, Math.min(100, pct)).toFixed(1)}%` } as CSSProperties;
  return (
    <input
      type="range"
      className="range"
      min={min}
      max={max}
      step={step}
      value={value}
      disabled={disabled}
      aria-label={label}
      style={style}
      onChange={(e) => onChange(Number(e.target.value))}
    />
  );
}

function Tile({ icon, label, kbd, pressed, onClick, onContextMenu, children }: {
  icon: IconId;
  label: string;
  kbd?: string;
  pressed: boolean;
  onClick: () => void;
  onContextMenu?: (e: MouseEvent<HTMLButtonElement>) => void;
  children?: ReactNode;
}) {
  return (
    <button type="button" className="view-tile" aria-pressed={pressed} onClick={onClick} onContextMenu={onContextMenu}>
      <Ico id={icon} size={16} />
      <span className="view-tile-label">{label}</span>
      {children}
      {kbd && <Kbd>{kbd}</Kbd>}
    </button>
  );
}

/** View chip (ribbon right) → canvas view tools: transforms, value study, grid, zoom, mini opacity, zen. */
export function ViewPopover({ app }: { app: CroquisApp }) {
  const { t } = useT();
  const open = app.viewPopoverOpen;
  const pct = zoomToPct(app.zoom);
  const moved = pct !== 100 || app.panX !== 0 || app.panY !== 0 || app.rotation !== 0;
  const active = [app.gray, app.compare, app.flip, app.flipV, app.rotation !== 0, app.grid !== 'off', pct !== 100].filter(Boolean).length;
  const opacity = Math.round(app.miniOpacity * 100);
  const label = t('ribbon.viewTools');

  return (
    <Popover
      open={open}
      onClose={() => app.setViewPopoverOpen(false)}
      placement="bottom"
      align="end"
      label={label}
      className="pop-view"
      anchor={
        <button
          type="button"
          className={`rb-chip view-chip has-tip${active ? ' has-active' : ''}`}
          aria-haspopup="dialog"
          aria-expanded={open}
          aria-label={active ? `${label} · ${t('ribbon.activeCount', { n: active })}` : label}
          {...(open ? {} : tipAttrs({ label, align: 'end' }))}
          onClick={() => app.setViewPopoverOpen(!open)}
        >
          <Ico id="i-sliders" size={14} />
          <span className="view-chip-label">{t('view.section')}</span>
          {active > 0 && (
            <span className="count-badge num" aria-hidden="true">
              {active}
            </span>
          )}
        </button>
      }
    >
      <div className="pop-inner">
        <div className="pop-header">
          <div className="pop-heading">
            <h2 className="pop-title">{label}</h2>
          </div>
          <button type="button" className="pop-action is-quiet" disabled={!moved} onClick={app.resetView} {...tipAttrs({ label: t('control.panReset'), shortcut: '0', align: 'end' })}>
            {t('ribbon.reset')}
          </button>
        </div>

        <div className="tile-grid">
          <Tile icon="i-gray" label={t('control.gray')} kbd="G" pressed={app.gray} onClick={app.toggleGray} />
          <Tile
            icon="i-value"
            label={t('shortcuts.compare')}
            kbd="V"
            pressed={app.compare}
            onClick={app.toggleCompare}
            onContextMenu={(e) => {
              e.preventDefault();
              app.setValueMode(nextValueMode(app.valueMode));
              if (!app.compare) app.toggleCompare();
            }}
          />
          <Tile icon="i-flip" label={t('ribbon.flipH')} kbd="F" pressed={app.flip} onClick={app.toggleFlip} />
          <Tile icon="i-flip-v" label={t('control.flipV')} kbd="⇧F" pressed={app.flipV} onClick={app.toggleFlipV} />
          <Tile
            icon="i-rotate"
            label={t('control.rotate')}
            kbd="E"
            pressed={app.rotation !== 0}
            onClick={() => app.rotateBy(90)}
            onContextMenu={(e) => {
              e.preventDefault();
              app.rotateBy(-90);
            }}
          >
            {app.rotation !== 0 && <span className="view-tile-meta num">{app.rotation}°</span>}
          </Tile>
          <Tile icon="i-zen" label={t('shortcuts.zen')} kbd="Z" pressed={app.zen} onClick={app.toggleZen} />
        </div>

        <section className="pop-card" aria-labelledby="view-value">
          <span id="view-value" className="pop-section-label">
            {t('view.valueMode')}
          </span>
          <div className="pill-grid-2" role="radiogroup" aria-label={t('view.valueMode')}>
            {VALUE_MODES.map((m) => (
              <button
                key={m}
                type="button"
                role="radio"
                aria-checked={app.valueMode === m}
                className="pill"
                onClick={() => {
                  app.setValueMode(m);
                  // Picking a mode with compare off changed nothing on screen — show what was picked.
                  if (!app.compare) app.toggleCompare();
                }}
              >
                {t(valueModeKey(m))}
              </button>
            ))}
          </div>
          <p className="pop-hint">{t(valueHintKey(app.valueMode))}</p>
          {app.valueMode !== 'gray' && (
            <div className="slider-row">
              <div className="slider-head">
                <span>{t('view.toneThreshold')}</span>
                <span className="num">{Math.round(app.toneThreshold * 100)}%</span>
              </div>
              <FilledRange value={Math.round(app.toneThreshold * 100)} min={20} max={80} step={1} label={t('view.toneThreshold')} onChange={(v) => app.setToneThreshold(v / 100)} />
            </div>
          )}
        </section>

        <section className="pop-card" aria-labelledby="view-grid">
          <div className="slider-head">
            <span id="view-grid">{t('view.grid')}</span>
            <span className="kbd-hint">
              <Kbd>O</Kbd>
            </span>
          </div>
          <div className="grid-pills" role="radiogroup" aria-label={t('view.grid')}>
            {GRID_IDS.map((g) => (
              <button key={g} type="button" role="radio" aria-checked={app.grid === g} className="pill" title={t(gridKey(g))} onClick={() => app.setGrid(g)}>
                {t(gridKey(g))}
              </button>
            ))}
          </div>
          {app.grid !== 'off' && (
            <Segmented<GridColor>
              label={t('view.gridColor')}
              value={app.gridColor}
              onChange={app.setGridColor}
              options={GRID_COLORS.map((c) => ({ value: c.value, label: t(c.key) }))}
            />
          )}
        </section>

        <section className="pop-card" aria-label={t('view.zoom')}>
          <div className="slider-row">
            <div className="slider-head">
              <span>{t('view.zoom')}</span>
              <button type="button" className="slider-value num" aria-label={`${t('control.panReset')} (${pct}%)`} onClick={app.resetView}>
                {pct}%
              </button>
            </div>
            <FilledRange value={pct} min={50} max={800} step={5} label={t('view.zoom')} onChange={app.setZoom} />
          </div>
          <div className="slider-row">
            <div className="slider-head">
              <span>{t('ribbon.miniOpacity')}</span>
              <span className="num">{opacity}%</span>
            </div>
            <FilledRange value={opacity} min={Math.round(MINI_OPACITY_MIN * 100)} max={100} step={5} label={t('ribbon.miniOpacity')} onChange={(v) => app.setMiniOpacity(v / 100)} />
          </div>
        </section>

        <section className="pop-card" aria-label={t('view.zenTimer')}>
          <span className="pop-section-label">{t('view.zenTimer')}</span>
          <Segmented<ZenTimerMode>
            label={t('view.zenTimer')}
            value={app.zenTimerMode}
            onChange={app.setZenTimerMode}
            options={[
              { value: 'none', label: t('view.zenTimerNone') },
              { value: 'bar', label: t('view.zenTimerBar') },
              { value: 'bar_clock', label: t('view.zenTimerBarClock') },
            ]}
          />
        </section>
      </div>
    </Popover>
  );
}
