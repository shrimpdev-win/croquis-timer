import { useEffect, useRef, type CSSProperties } from 'react';
import { useT } from '../i18n';
import { fmtClock } from '../i18n/format';
import { Ico } from './Icons';
import { LibraryPopover } from './ribbon/LibraryPopover';
import { MasterPopover } from './ribbon/MasterPopover';
import { SettingsPopover } from './ribbon/SettingsPopover';
import { ViewPopover } from './ribbon/ViewPopover';
import { STAGE_TONES, MOD_KEY, cardProgress, nextValueMode, type CroquisApp } from './shared';
import { IconButton } from './ui/IconButton';
import { tipAttrs } from './ui/Tooltip';
import { WindowControls } from './WindowControls';

/**
 * v5 — 48px precision top ribbon (Regular Glass + inset specular + 2px GPU scaleX hairline).
 *   left   · app mark · folder chip (library popover) · mode chip (timer · class popover)
 *   centre · optically aligned tabular timer · ← ▶ → · Ctrl K Spotlight chip
 *   right  · quick view toggles · view popover · mini · pin · settings · Windows 11 captions
 * Every non-interactive element carries `data-tauri-drag-region` (drag + double-click maximise, native).
 */
export function TitleBar({ app }: { app: CroquisApp }) {
  const { t } = useT();
  const { frac, warn } = cardProgress(app);
  const disabled = !app.hasItems;
  const paused = !app.running && app.hasItems && frac > 0 && app.remaining > 0;
  const tone = app.timerMode === 'class' ? ` is-class tone-${app.stageIdx % STAGE_TONES}` : '';
  const timerState = warn ? ' is-warn' : app.running ? ' is-running' : paused ? ' is-paused' : '';

  return (
    <header
      className={`ribbon${app.zenHidden ? ' is-zen-hidden' : ''}${app.source ? '' : ' is-empty'}`}
      data-tauri-drag-region
      aria-label={t('a11y.titlebar')}
    >
      <div className="rb-left" data-tauri-drag-region>
        <span className="app-mark" data-tauri-drag-region aria-hidden="true">
          <Ico id="i-logo" size={20} />
        </span>
        <LibraryPopover app={app} />
        <MasterPopover app={app} />
      </div>

      <div className="rb-center" data-tauri-drag-region>
        <div className={`timer-group${tone}`} role="group" aria-label={t('a11y.controls')}>
          <button
            type="button"
            className={`timer-readout has-tip${timerState}`}
            aria-label={`${app.running ? t('timer.running') : t('timer.paused')} · ${fmtClock(app.remaining)} — ${t('ribbon.timerSettings')}`}
            aria-haspopup="dialog"
            aria-expanded={app.timerPopoverOpen}
            {...tipAttrs({ label: t('ribbon.timerSettings'), shortcut: 'B' })}
            onClick={() => app.setTimerPopoverOpen(!app.timerPopoverOpen)}
          >
            {/* State lives in the dot, never in a shifting glyph — the digits keep one horizontal axis. */}
            <span className="timer-dot" aria-hidden="true" />
            <span className="timer-digits num" role="timer">
              {fmtClock(app.remaining)}
            </span>
          </button>
          <IconButton icon="i-prev" size={28} label={t('control.prev')} shortcut="←" disabled={disabled} onClick={() => app.stepCard(-1)} />
          <button
            type="button"
            className={`play-btn has-tip${app.running ? ' is-running' : ''}`}
            aria-label={app.running ? t('control.pause') : t('control.play')}
            {...tipAttrs({ label: app.running ? t('control.pause') : t('control.play'), shortcut: 'Space' })}
            disabled={disabled}
            onClick={app.togglePlay}
          >
            <Ico id={app.running ? 'i-pause' : 'i-play'} size={14} className={app.running ? 'ico-pause' : 'ico-play'} />
          </button>
          <IconButton icon="i-next" size={28} label={t('control.next')} shortcut="→" disabled={disabled} onClick={() => app.stepCard(1)} />
        </div>
        <button
          type="button"
          className="cmd-chip has-tip"
          aria-haspopup="dialog"
          aria-expanded={app.spotlightOpen}
          aria-label={`${t('spotlight.title')} (${MOD_KEY}+K)`}
          {...tipAttrs({ label: t('spotlight.title'), shortcut: `${MOD_KEY}+K` })}
          onClick={() => app.setSpotlightOpen(!app.spotlightOpen)}
        >
          <Ico id="i-search" size={14} />
          <span className="cmd-chip-text">{t('spotlight.chip')}</span>
          <kbd className="keycap">{MOD_KEY} K</kbd>
        </button>
      </div>

      <div className="rb-right" data-tauri-drag-region>
        <div className="rb-quick" role="group" aria-label={t('view.section')}>
          <IconButton icon="i-gray" size={28} label={t('control.gray')} shortcut="G" pressed={app.gray} onClick={app.toggleGray} />
          <IconButton
            icon="i-value"
            size={28}
            label={t('shortcuts.compare')}
            shortcut="V"
            pressed={app.compare}
            onClick={app.toggleCompare}
            onContextMenu={(e) => {
              e.preventDefault();
              app.setValueMode(nextValueMode(app.valueMode));
              if (!app.compare) app.toggleCompare();
            }}
          />
          <IconButton icon="i-flip" size={28} label={t('ribbon.flipH')} shortcut="F" pressed={app.flip} onClick={app.toggleFlip} />
          <IconButton icon="i-grid" size={28} label={t('control.grid')} shortcut="O" pressed={app.grid !== 'off'} onClick={app.cycleGrid} />
        </div>
        <ViewPopover app={app} />
        <IconButton icon="i-zen" size={28} label={t('shortcuts.zen')} shortcut="Z" tipAlign="end" pressed={app.zen} className="rb-zen" onClick={app.toggleZen} />
        <IconButton icon="i-mini" size={28} label={t('titlebar.mini')} shortcut="M" tipAlign="end" pressed={app.mini} onClick={() => void app.toggleMini()} />
        <IconButton
          icon="i-pin"
          size={28}
          label={app.pinned ? t('titlebar.pinOff') : t('titlebar.pinOn')}
          tipAlign="end"
          pressed={app.pinned}
          className="rb-pin"
          onClick={app.togglePinned}
        />
        <SettingsPopover app={app} />
        {/* Always rendered so browser QA matches the desktop chrome; controller no-ops outside Tauri. */}
        <WindowControls
          isMaximized={app.isMaximized}
          onMinimize={app.minimizeWindow}
          onToggleMaximize={app.toggleMaximizeWindow}
          onClose={app.closeWindow}
        />
      </div>

      <RibbonProgress frac={frac} warn={warn} tone={tone} label={t('a11y.progress')} visible={app.hasItems} />
    </header>
  );
}

/** 2px hairline on the ribbon's bottom edge — `transform: scaleX()` only (no width reflow); snaps back on a new card. */
function RibbonProgress({ frac, warn, tone, label, visible }: { frac: number; warn: boolean; tone: string; label: string; visible: boolean }) {
  const prevRef = useRef(frac);
  const rewind = frac < prevRef.current - 0.001;
  useEffect(() => {
    prevRef.current = frac;
  }, [frac]);
  const style = { transform: `scaleX(${frac.toFixed(4)})` } as CSSProperties;
  return (
    <div
      className={`rb-progress${tone}${warn ? ' is-warn' : ''}${visible ? '' : ' is-idle'}`}
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(frac * 100)}
    >
      <i className={rewind ? 'is-rewind' : undefined} style={style} />
    </div>
  );
}
