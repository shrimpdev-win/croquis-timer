import { useState } from 'react';
import { useT } from '../../i18n';
import { fmtClock } from '../../i18n/format';
import { Ico } from '../Icons';
import { MINI_OPACITY_MIN, MINI_OPACITY_STEPS, STAGE_TONES, cardProgress, stepLabel, type CroquisApp } from '../shared';
import { IconButton } from '../ui/IconButton';
import { Menu } from '../ui/Menu';
import { Popover } from '../ui/Popover';
import { tipAttrs } from '../ui/Tooltip';

/**
 * v4 B11 — 32 mini titlebar, five targets with 4px rhythm and 600ms tooltips:
 *   [● 01:00]  ·  [▦ 92%]  ·  [pin]  ·  [⋯ frameless / click-through]  ·  [⤢ │ ×]
 * Time: click = play/pause; wheel / right-click = next preset (cycleMiniPreset).
 */
export function MiniTitleBar({ app }: { app: CroquisApp }) {
  const { t, fmtNum, fmtDur } = useT();
  const { warn } = cardProgress(app);
  const [moreOpen, setMoreOpen] = useState(false);
  const pct = Math.round(app.miniOpacity * 100);
  const nextOpacity = () => {
    const idx = MINI_OPACITY_STEPS.findIndex((v) => Math.abs(v - app.miniOpacity) < 0.025);
    app.setMiniOpacity(MINI_OPACITY_STEPS[(idx + 1) % MINI_OPACITY_STEPS.length]);
  };
  const wheelOpacity = (deltaY: number) =>
    app.setMiniOpacity(Math.max(MINI_OPACITY_MIN, Math.min(1, app.miniOpacity + (deltaY < 0 ? 0.05 : -0.05))));
  const playLabel = app.running ? t('control.pause') : t('control.play');
  // ux-loop: in a class the routine owns the times, so wheel/right-click do nothing — don't promise "change time".
  const timeTip = app.timerMode === 'class' ? playLabel : `${playLabel} · ${t('mini.quickTime')}`;
  const step = app.timerMode === 'class' && !app.classDone ? app.activeRoutine?.steps[app.stageIdx] : undefined;
  // B4: "1/6" alone didn't say which stage — tooltip names it (+ stage n/N) and, like the full-window
  // stepper, the next stage with its countdown.
  const steps = app.activeRoutine?.steps ?? [];
  const nextStep = steps[app.stageIdx + 1];
  const untilNext = step ? Math.max(0, app.remaining) + Math.max(0, step.count - app.stageDone - 1) * step.sec : 0;
  const stage = step && app.hasItems
    ? {
        tone: app.stageIdx % STAGE_TONES,
        label: `${stepLabel(step, t)} · ${fmtNum(app.stageIdx + 1)}/${fmtNum(steps.length)}`,
        next: nextStep
          ? `${t('timer.nextStageBanner', { label: stepLabel(nextStep, t), dur: fmtDur(nextStep.sec), count: fmtNum(nextStep.count) })}  −${fmtClock(untilNext)}`
          : undefined,
        text: `${fmtNum(Math.min(app.stageDone + 1, step.count))}/${fmtNum(step.count)}`,
      }
    : null;

  return (
    <header className="mini-titlebar" data-tauri-drag-region aria-label={t('a11y.titlebar')}>
      <span className={`mini-dot${app.running ? ' is-running' : ''}`} aria-hidden="true" data-tauri-drag-region />
      <button
        type="button"
        className={`mini-time mini-time-btn num has-tip${warn ? ' is-warn' : ''}`}
        aria-label={timeTip}
        {...tipAttrs({ label: timeTip, shortcut: 'Space', align: 'start' })}
        disabled={!app.hasItems}
        onClick={app.togglePlay}
        onWheel={(e) => app.cycleMiniPreset(e.deltaY < 0 ? -1 : 1)}
        onContextMenu={(e) => {
          e.preventDefault();
          app.cycleMiniPreset(1);
        }}
      >
        {fmtClock(app.remaining)}
      </button>
      {stage && (
        <span
          className={`mini-stage num has-tip tone-${stage.tone}`}
          aria-label={stage.next ? `${stage.label} · ${stage.next}` : stage.label}
          {...tipAttrs({ label: stage.next ? `${stage.label}
${stage.next}` : stage.label, align: 'start' })}
          data-tauri-drag-region
        >
          {stage.text}
        </span>
      )}
      <span className="mini-drag" data-tauri-drag-region />
      <button
        type="button"
        className="mini-opacity-chip num has-tip"
        aria-label={`${t('mini.opacity')} ${pct}%`}
        {...tipAttrs({ label: t('mini.opacity'), shortcut: `${pct}%`, align: 'end' })}
        onClick={nextOpacity}
        onWheel={(e) => wheelOpacity(e.deltaY)}
      >
        <Ico id="i-opacity" size={14} />
        <span className="mini-opacity-val">{pct}%</span>
      </button>
      <IconButton icon="i-pin" size={28} tipAlign="end" label={t('mini.pin')} pressed={app.pinned} onClick={app.togglePinned} />
      <Popover
        open={moreOpen}
        onClose={() => setMoreOpen(false)}
        placement="bottom"
        align="end"
        kind="menu"
        label={t('mini.moreMenu')}
        anchor={
          <IconButton
            icon="i-more"
            size={28}
            tipAlign="end"
            label={t('mini.moreMenu')}
            pressed={app.miniFrameless || app.clickThrough}
            aria-haspopup="menu"
            aria-expanded={moreOpen}
            onClick={() => setMoreOpen((v) => !v)}
          />
        }
      >
        <Menu
          mode="check"
          label={t('mini.moreMenu')}
          onDone={() => setMoreOpen(false)}
          items={[
            { key: 'frameless', label: t('mini.frameless'), checked: app.miniFrameless, onSelect: app.toggleMiniFrameless },
            {
              key: 'ct',
              label: t('mini.clickThrough'),
              meta: app.globalShortcutBindings.toggleClickThrough,
              checked: app.clickThrough,
              onSelect: () => void app.toggleClickThrough(),
            },
          ]}
        />
      </Popover>
      <IconButton icon="i-expand" size={28} tipAlign="end" label={t('mini.restore')} shortcut="M" onClick={() => void app.toggleMini()} />
      {/* Hairline keeps "restore" and "close" from reading as one target. */}
      <span className="mini-sep" aria-hidden="true" />
      <IconButton icon="i-x" size={28} tipAlign="end" tone="danger-hover" label={t('mini.close')} onClick={app.closeWindow} />
    </header>
  );
}
