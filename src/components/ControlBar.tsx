import { useT } from '../i18n';
import { fmtClock } from '../i18n/format';
import { Ico, type IconId } from './Icons';
import { PRESET_SECONDS, STAGE_TONES, cardProgress, gridKey, nextValueMode, stepLabel, zoomToPct, type CroquisApp } from './shared';
import { TimerPanel } from './TimerPanel';
import { IconButton } from './ui/IconButton';
import { Kbd } from './ui/Kbd';
import { Popover } from './ui/Popover';
import { tipAttrs } from './ui/Tooltip';

interface ToolProps {
  icon: IconId;
  label: string;
  tipLabel: string;
  tipAlign?: 'start' | 'center' | 'end';
  shortcut: string;
  pressed: boolean;
  onClick: () => void;
  onContextMenu?: () => void;
}

/** 32 toggle: icon + label (label/kbd visibility driven by @container canvas). */
function Tool({ icon, label, tipLabel, tipAlign = 'center', shortcut, pressed, onClick, onContextMenu }: ToolProps) {
  return (
    <button
      type="button"
      className="tool has-tip"
      aria-pressed={pressed}
      aria-label={tipLabel}
      {...tipAttrs({ label: tipLabel, shortcut, placement: 'top', align: tipAlign })}
      onClick={onClick}
      onContextMenu={
        onContextMenu
          ? (e) => {
              e.preventDefault();
              onContextMenu();
            }
          : undefined
      }
    >
      <Ico id={icon} size={16} />
      <span className="tool-label">{label}</span>
      <span className="tool-kbd">
        <Kbd>{shortcut}</Kbd>
      </span>
    </button>
  );
}

/**
 * Zone 3 bottom — 48 control bar.
 * Grid `1fr auto 1fr`: the centre column holds only ← ▶ → so ▶ sits exactly on the canvas axis (v3 §4).
 * A 3px full-width progress line rides the top edge in both single and class mode.
 */
export function ControlBar({ app }: { app: CroquisApp }) {
  const { t, fmtDur } = useT();
  const { frac, warn } = cardProgress(app);
  const isClass = app.timerMode === 'class';
  const step = isClass ? app.activeRoutine?.steps?.[app.stageIdx] : undefined;
  // v4 A5: class mode names the stage ("Warm-up 30s") — the stepper owns the only fraction.
  // Narrow canvas drops the stage name ("● 30s ▾"); the dot keeps the stage colour.
  const durText = step ? (
    <>
      <span className="cb-dur-name">{stepLabel(step, t)} </span>
      {fmtDur(step.sec)}
    </>
  ) : (PRESET_SECONDS as ReadonlyArray<number>).includes(app.duration)
      ? fmtDur(app.duration)
      : fmtClock(app.duration);
  const zoomPct = zoomToPct(app.zoom);
  const viewMoved = zoomPct !== 100 || app.panX !== 0 || app.panY !== 0 || app.rotation !== 0;
  const gridLabel = app.grid === 'off' ? t('control.grid') : t(gridKey(app.grid));
  const item = app.currentItem;
  const tone = isClass ? ` tone-${app.stageIdx % STAGE_TONES} is-class` : '';
  const holding = app.prepRemaining !== null || app.startCountdown !== null;

  return (
    <div
      className={`controlbar${app.zenHidden ? ' is-zen-hidden' : ''}`}
      role="toolbar"
      aria-label={t('a11y.controls')}
    >
      <div
        className={`cb-progress${tone}${warn ? ' is-warn' : ''}`}
        role="progressbar"
        aria-label={t('control.duration')}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(frac * 100)}
      >
        <i style={{ width: `${(frac * 100).toFixed(2)}%` }} />
      </div>

      <div className="cb-left">
        <span
          className={`cb-timer cb-time num${warn ? ' is-warn' : ''}${app.running ? ' is-running' : ''}${!app.running && app.hasItems && app.remaining > 0 && frac > 0 ? ' is-paused' : ''}`}
          role="timer"
          aria-label={app.running ? t('timer.running') : t('timer.paused')}
        >
          {/* A5: grey digits alone didn't read as "paused" at a glance. */}
          {/* Slot always reserved so pausing never shifts the bar; only visible while paused. */}
          <Ico id="i-pause" size={14} className="cb-paused-ico" />
          {fmtClock(app.remaining)}
        </span>
        <Popover
          open={app.timerPopoverOpen}
          onClose={() => app.setTimerPopoverOpen(false)}
          placement="top"
          align="start"
          label={t('control.duration')}
          className="pop-timer"
          anchor={
            <button
              type="button"
              className={`btn btn-secondary btn-md cb-dur${tone}`}
              aria-haspopup="dialog"
              aria-expanded={app.timerPopoverOpen}
              title={t('control.duration')}
              onClick={() => app.setTimerPopoverOpen(!app.timerPopoverOpen)}
            >
              {isClass ? (
                <span className="cb-dur-dot" aria-hidden="true" />
              ) : (
                <Ico id="i-clock" size={16} className="cb-dur-icon" />
              )}
              <span className="btn-label num">{durText}</span>
              <Ico id="i-chev-down" size={14} />
            </button>
          }
        >
          <TimerPanel app={app} variant="quick" onCommitted={() => app.setTimerPopoverOpen(false)} />
        </Popover>
        <IconButton icon="i-reset" size={32} label={t('control.reset')} shortcut="R" tipPlacement="top" onClick={app.restartCard} />
        <button
          type="button"
          className="btn btn-ghost btn-sm cb-extend cb-roomy num has-tip"
          aria-label={t('shortcuts.extend')}
          {...tipAttrs({ label: t('shortcuts.extend'), shortcut: '↑ ↓', placement: 'top' })}
          disabled={holding}
          onClick={() => app.extendTimer(15)}
        >
          {t('control.extendPlus')}
        </button>
        {item && (
          <span className="cb-file-group">
            <span className="cb-file" title={item.rel || item.path}>
              {item.name}
            </span>
            <IconButton
              icon="i-star"
              size={28}
              label={app.currentBookmarked ? t('control.bookmarkRemove') : t('control.bookmarkAdd')}
              shortcut="S"
              tipPlacement="top"
              pressed={app.currentBookmarked}
              className={`cb-star${app.currentBookmarked ? ' is-on' : ''}`}
              onClick={app.toggleCurrentBookmark}
            />
            <IconButton
              icon="i-eye-off"
              size={28}
              label={t('control.exclude')}
              shortcut="X"
              tipPlacement="top"
              className="cb-mid-only"
              onClick={app.excludeCurrentItem}
            />
            {app.isNative && item.path && (
              <IconButton
                icon="i-reveal"
                size={28}
                label={t('control.revealFile')}
                tipPlacement="top"
                className="cb-wide-only"
                onClick={() => void app.revealCurrentInExplorer()}
              />
            )}
          </span>
        )}
      </div>

      <div className="cb-center">
        <IconButton icon="i-prev" size={32} label={t('control.prev')} shortcut="←" tipPlacement="top" onClick={() => app.stepCard(-1)} />
        <IconButton
          icon={app.running ? 'i-pause' : 'i-play'}
          size={36}
          tone="accent"
          label={app.running ? t('control.pause') : t('control.play')}
          shortcut="Space"
          tipPlacement="top"
          className={`cb-play${app.running ? '' : ' is-play-glyph'}`}
          onClick={app.togglePlay}
        />
        <IconButton icon="i-next" size={32} label={t('control.next')} shortcut="→" tipPlacement="top" onClick={() => app.stepCard(1)} />
      </div>

      <div className="cb-right">
        {viewMoved && (
          <button
            type="button"
            className="chip chip-28 cb-zoom num has-tip"
            aria-label={t('control.panReset')}
            {...tipAttrs({ label: t('control.panReset'), shortcut: '0', placement: 'top' })}
            onClick={app.resetView}
          >
            {zoomPct}%
            <Ico id="i-reset" size={14} />
          </button>
        )}
        <Tool icon="i-gray" label={t('control.gray')} tipLabel={`${t('control.gray')} · ${t('control.grayHint')}`} tipAlign="end" shortcut="G" pressed={app.gray} onClick={app.toggleGray} />
        <Tool
          icon="i-value"
          label={t('control.compare')}
          tipLabel={`${t('shortcuts.compare')} · ${t('control.compareHint')}`}
          tipAlign="end"
          shortcut="V"
          pressed={app.compare}
          onClick={app.toggleCompare}
          onContextMenu={() => app.setValueMode(nextValueMode(app.valueMode))}
        />
        <Tool icon="i-flip" label={t('control.flip')} tipLabel={t('control.flip')} shortcut="F" pressed={app.flip} onClick={app.toggleFlip} />
        {/* Secondary view transforms stay icon-only and drop out first when the canvas narrows. */}
        <IconButton
          icon="i-flip-v"
          size={32}
          label={t('control.flipV')}
          shortcut="Shift+F"
          tipPlacement="top"
          pressed={app.flipV}
          className="cb-wide-only"
          onClick={app.toggleFlipV}
        />
        <IconButton
          icon="i-rotate"
          size={32}
          label={`${t('control.rotate')}${app.rotation ? ` · ${app.rotation}°` : ''}`}
          shortcut="Q / E"
          tipPlacement="top"
          pressed={app.rotation !== 0}
          className="cb-wide-only"
          onClick={() => app.rotateBy(90)}
          onContextMenu={(e) => {
            e.preventDefault();
            app.rotateBy(-90);
          }}
        />
        <Tool icon="i-grid" label={gridLabel} tipLabel={t('control.grid')} shortcut="O" pressed={app.grid !== 'off'} onClick={app.cycleGrid} />
        <span className="cb-sep" aria-hidden="true" />
        <IconButton
          icon="i-zen"
          size={32}
          label={t('control.zen')}
          shortcut="Z"
          tipPlacement="top"
          tipAlign="end"
          pressed={app.zen}
          onClick={app.toggleZen}
        />
      </div>
    </div>
  );
}
