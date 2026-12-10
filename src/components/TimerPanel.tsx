import { useEffect, useMemo, useRef, useState } from 'react';
import { useT } from '../i18n';
import type { PrepSeconds, TimerMode } from '../types/croquis';
import {
  PRESET_SECONDS,
  STAGE_TONES,
  STEP_TIME_OPTIONS,
  routineCardCount,
  routineName,
  routineTotalSec,
  stepLabel,
  type CroquisApp,
} from './shared';
import { Ico } from './Icons';
import { Button } from './ui/Button';
import { IconButton } from './ui/IconButton';
import { NumberField } from './ui/NumberField';
import { Segmented } from './ui/Segmented';
import { Select } from './ui/Select';
import { Switch } from './ui/Switch';
import { tipAttrs } from './ui/Tooltip';

interface TimerPanelProps {
  app: CroquisApp;
  /** sidebar = full editor; quick = slim control-bar popover (presets + routine pick only, v3 §5). */
  variant: 'sidebar' | 'quick';
  /** Called after a choice that should dismiss a popover (preset / routine pick). */
  onCommitted?: () => void;
}

/** Ticks already acted on, so remounting the sidebar never re-steals focus. */
let handledFocusTick = 0;

export function TimerPanel(props: TimerPanelProps) {
  return props.variant === 'quick' ? <QuickTimer {...props} /> : <TimerEditor {...props} />;
}

function PresetGrid({ app, onCommitted }: Pick<TimerPanelProps, 'app' | 'onCommitted'>) {
  const { t, fmtDur } = useT();
  const singleActive = app.timerMode === 'single';
  return (
    <div className="preset-grid" role="group" aria-label={t('timer.perCard', { dur: fmtDur(app.duration) })}>
      {PRESET_SECONDS.map((s) => (
        <button
          key={s}
          type="button"
          className="chip chip-32"
          aria-pressed={singleActive && app.duration === s}
          title={fmtDur(s)}
          onClick={() => {
            app.setDuration(s); // controller switches to single mode
            onCommitted?.();
          }}
        >
          <span className="chip-label">{fmtDur(s)}</span>
        </button>
      ))}
    </div>
  );
}

/** Control-bar popover: never duplicates the step table over the photo. */
function QuickTimer({ app, onCommitted }: TimerPanelProps) {
  const { t, fmtTotal, fmtNum } = useT();
  return (
    <div className="timer-panel timer-panel-quick">
      <div className="sb-subhead">
        <span>{t('timer.single')}</span>
      </div>
      <PresetGrid app={app} onCommitted={onCommitted} />
      <div className="sb-subhead quick-sep">
        <span>{t('timer.class')}</span>
      </div>
      <ul className="list" role="radiogroup" aria-label={t('timer.routine')}>
        {app.routines.map((r, i) => {
          const on = app.timerMode === 'class' && app.routineIndex === i;
          return (
            <li key={i}>
              <button
                type="button"
                role="radio"
                aria-checked={on}
                className={`list-row${on ? ' is-active' : ''}`}
                onClick={() => {
                  app.selectRoutine(i);
                  app.setTimerMode('class');
                  onCommitted?.();
                }}
              >
                {/* v4 A5: the leading 16 column means "selected" and nothing else. */}
                <span className="menu-check" aria-hidden="true">
                  {on && <Ico id="i-check" size={14} />}
                </span>
                <span className="list-label">{routineName(r, t)}</span>
                <span className="list-meta num">
                  {t('timer.total', { count: fmtNum(routineCardCount(r)), time: fmtTotal(routineTotalSec(r)) })}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
      <Button size="sm" variant="ghost" icon="i-edit" block onClick={app.openSidebarToClassEditor}>
        {t('timer.editInSidebar')}
      </Button>
    </div>
  );
}

/** Sidebar timer section: single presets + custom time, or the class routine editor. */
function TimerEditor({ app }: TimerPanelProps) {
  const { t, fmtDur, fmtTotal, fmtNum } = useT();
  const [tab, setTab] = useState<TimerMode>(app.timerMode);
  const [min, setMin] = useState(Math.floor(app.duration / 60));
  const [sec, setSec] = useState(app.duration % 60);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => setTab(app.timerMode), [app.timerMode]);
  useEffect(() => {
    setMin(Math.floor(app.duration / 60));
    setSec(app.duration % 60);
  }, [app.duration]);

  // v3 §5: "Edit steps in sidebar" from the popover lands here with the first step focused.
  // Two phases: the tick switches to the class tab; focus happens once that tab is on screen.
  const tick = app.classEditorFocusTick;
  const pendingFocus = useRef(false);
  useEffect(() => {
    if (!tick || tick === handledFocusTick) return;
    handledFocusTick = tick;
    pendingFocus.current = true;
    setTab('class');
  }, [tick]);
  useEffect(() => {
    if (!pendingFocus.current || tab !== 'class') return;
    pendingFocus.current = false;
    const id = window.setTimeout(() => {
      const root = rootRef.current;
      root?.closest('.sb-section')?.scrollIntoView({ block: 'start' });
      root?.querySelector<HTMLInputElement>('.step-name')?.focus();
    }, 0);
    return () => window.clearTimeout(id);
  }, [tab, tick]);

  const routine = app.activeRoutine;
  // D18: totals only recompute when the routine object changes, never per tick.
  const totals = useMemo(() => ({ sec: routineTotalSec(routine), cards: routineCardCount(routine) }), [routine]);
  const folderCount = app.items.length;

  const chooseTab = (mode: TimerMode) => {
    // Leaving a running class asks first (pendingModeSwitch); keep the tab until the user confirms.
    if (mode === 'class' || !app.isClassActive) setTab(mode);
    app.setTimerMode(mode);
    // C5: at 640 tall the stage list + Start sat below the fold after picking Class — bring them in.
    if (mode === 'class') {
      window.setTimeout(() => rootRef.current?.querySelector('.steps')?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }), 0);
    }
  };

  // v4 A4: no [Apply] — a field commits on blur / Enter and the new time applies at once.
  const applyCustom = (m: number, s: number) => {
    setMin(m);
    setSec(s);
    const total = m * 60 + s;
    if (total !== app.duration || app.timerMode !== 'single') app.setDuration(total > 0 ? total : 5);
  };

  return (
    <div ref={rootRef} className="timer-panel timer-panel-sidebar">
      <Segmented<TimerMode>
        label={t('timer.section')}
        value={tab}
        onChange={chooseTab}
        options={[
          { value: 'single', label: t('timer.single') },
          { value: 'class', label: t('timer.class') },
        ]}
      />
      {/* ux-loop #8: "Class" meant nothing to a first-time / English user. */}
      {tab === 'class' && <p className="sb-hint">{t('timer.classHint')}</p>}

      {tab === 'single' ? (
        <>
          <PresetGrid app={app} />

          {/* v3 §8: [01] m [00] s [Apply] on the same 4-column rhythm as the presets. */}
          <div className="custom-row" role="group" aria-label={t('timer.custom')}>
            <label className="unit-field">
              <NumberField value={min} min={0} max={99} pad={2} label={t('timer.minutes')} onCommit={(n) => applyCustom(n, sec)} />
              <span className="unit-label" aria-hidden="true">
                {t('timer.customMinUnit')}
              </span>
            </label>
            <label className="unit-field">
              <NumberField value={sec} min={0} max={59} pad={2} label={t('timer.seconds')} onCommit={(n) => applyCustom(min, n)} />
              <span className="unit-label" aria-hidden="true">
                {t('timer.customSecUnit')}
              </span>
            </label>
          </div>

          <Switch label={t('timer.autoAdvance')} checked={app.autoAdvance} onChange={app.setAutoAdvance} />
          <SessionOptions app={app} />
        </>
      ) : (
        <>
          <Select
            label={t('timer.routine')}
            value={String(app.routineIndex)}
            onChange={(v) => app.selectRoutine(Number(v))}
            options={app.routines.map((r, i) => ({ value: String(i), label: routineName(r, t, fmtTotal) }))}
          />

          <div className="steps" role="table" aria-label={t('timer.routine')}>
            {/* v3 §5: column headers so "6" reads as a count, not minutes. */}
            <div className="step-row step-head" role="row">
              <span role="columnheader">{t('timer.colStage')}</span>
              {/* 시안 4: icon headers buy the name column ~10px; the words stay in tooltip + aria. */}
              <span role="columnheader" aria-label={t('timer.colTime')} className="step-head-ico has-tip" {...tipAttrs({ label: t('timer.colTime') })}>
                <Ico id="i-clock" size={14} />
              </span>
              <span role="columnheader" aria-label={t('timer.colCount')} className="step-head-count has-tip" {...tipAttrs({ label: t('timer.colCount'), align: 'end' })}>
                #
              </span>
              <span aria-hidden="true" />
            </div>
            {routine.steps.map((st, idx) => {
              const opts = (STEP_TIME_OPTIONS as ReadonlyArray<number>).includes(st.sec)
                ? [...STEP_TIME_OPTIONS]
                : [...STEP_TIME_OPTIONS, st.sec].sort((a, b) => a - b);
              const current = app.timerMode === 'class' && idx === app.stageIdx && app.hasItems;
              return (
                <div key={idx} role="row" className={`step-row tone-${idx % STAGE_TONES}${current ? ' is-current' : ''}`}>
                  <textarea
                    className="field step-name"
                    rows={1}
                    spellCheck={false}
                    value={stepLabel(st, t)}
                    aria-label={`${t('timer.stepName')} ${idx + 1}`}
                    title={stepLabel(st, t)}
                    // One-line value that may WRAP: Enter commits instead of adding a newline.
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        e.currentTarget.blur();
                      }
                    }}
                    onChange={(e) => app.editStep(idx, 'label', e.target.value.replace(/\s*\n\s*/g, ' '))}
                    onBlur={(e) => {
                      if (!e.target.value.trim()) app.editStep(idx, 'label', t('timer.defaultStepName'));
                    }}
                  />
                  <Select
                    className="step-time"
                    label={`${t('timer.stepTime')} ${idx + 1}`}
                    value={String(st.sec)}
                    onChange={(v) => app.editStep(idx, 'sec', Number(v))}
                    // Sweep: zh "1分钟" didn't fit the 60px column — the trigger shows m:ss, the menu the words.
                    options={opts.map((s) => ({ value: String(s), label: fmtDur(s), short: `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}` }))}
                  />
                  <NumberField
                    className="step-count"
                    value={st.count}
                    min={1}
                    max={99}
                    label={`${t('timer.stepCount')} ${idx + 1}`}
                    onCommit={(n) => app.editStep(idx, 'count', n)}
                  />
                  <IconButton
                    icon="i-x"
                    size={28}
                    label={t('timer.removeStep')}
                    tipAlign="end"
                    disabled={routine.steps.length <= 1}
                    onClick={() => app.removeStep(idx)}
                  />
                </div>
              );
            })}
          </div>

          <div className="step-actions">
            <Button size="sm" variant="ghost" icon="i-plus" onClick={app.addStep}>
              {t('timer.addStep')}
            </Button>
            <Button size="sm" variant="ghost" icon="i-reset" onClick={app.resetRoutine}>
              {t('timer.resetRoutine')}
            </Button>
          </div>

          {/* v3 §5: "4 stages · 18" | "27m" — the total time appears exactly once. */}
          <div className="total-row">
            <span className="total-meta num">
              {t('timer.stageCount', { n: fmtNum(routine.steps.length) })} · {t('library.count', { n: fmtNum(totals.cards) })}
            </span>
            <b className="total-value num">{fmtTotal(totals.sec)}</b>
          </div>
          {app.hasItems && folderCount < totals.cards && (
            <p className="sb-hint" role="note">
              {t('timer.repeatHint', { folder: fmtNum(folderCount), routine: fmtNum(totals.cards) })}
            </p>
          )}

          <SessionOptions app={app} />

          {/* v4 A5: while a class runs, the CTA is no longer "start" — it is a quiet restart. */}
          {app.isClassActive ? (
            <Button size="md" variant="secondary" block icon="i-reset" onClick={app.startClass}>
              {t('timer.restartRoutine')}
            </Button>
          ) : (
            <Button size="lg" variant="primary" block icon="i-play" disabled={!app.hasItems} onClick={app.startClass}>
              {t('timer.startRoutine')}
            </Button>
          )}
        </>
      )}
    </div>
  );
}

const PREP_OPTIONS: ReadonlyArray<PrepSeconds> = [0, 3, 5, 10];

/** v4 B10: rhythm options shared by both tabs — prep break, 3·2·1 start, auto-collapse. */
function SessionOptions({ app }: { app: CroquisApp }) {
  const { t, fmtDur } = useT();
  return (
    <div className="sb-group">
      <div className="sb-subhead">
        <span>{t('timer.prepTime')}</span>
      </div>
      <Segmented<`${PrepSeconds}`>
        label={t('timer.prepTime')}
        value={`${app.prepSeconds}`}
        onChange={(v) => app.setPrepSeconds(Number(v) as PrepSeconds)}
        options={PREP_OPTIONS.map((s) => ({ value: `${s}` as const, label: s ? fmtDur(s) : t('timer.prepOff') }))}
      />
      <Switch label={t('timer.startCountdown')} checked={app.startCountdownEnabled} onChange={app.setStartCountdownEnabled} />
    </div>
  );
}
