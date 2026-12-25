import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { useT } from '../../i18n';
import { fmtClock } from '../../i18n/format';
import type { PrepSeconds, TimerMode } from '../../types/croquis';
import { Ico } from '../Icons';
import {
  PRESET_SECONDS,
  STAGE_TONES,
  STEP_TIME_OPTIONS,
  routineCardCount,
  routineName,
  routineTotalSec,
  stepLabel,
  type CroquisApp,
} from '../shared';
import { Button } from '../ui/Button';
import { NumberField } from '../ui/NumberField';
import { Popover } from '../ui/Popover';
import { Segmented } from '../ui/Segmented';
import { Switch } from '../ui/Switch';
import { tipAttrs } from '../ui/Tooltip';

const PREP_OPTIONS: ReadonlyArray<PrepSeconds> = [0, 3, 5, 10];
const MAX_CLASS_STEPS = 6;
/** Focus requests already acted on, so a remount never re-steals focus. */
let handledFocusTick = 0;

/**
 * Mode chip (ribbon left) → master timer · class popover.
 * `[Single | Class]` sliding segment; single = presets + custom time; class = routine pills, proportional
 * stage bar and an Apple inset-grouped stage list whose one-line rows expand inline into an editor.
 */
export function MasterPopover({ app }: { app: CroquisApp }) {
  const { t, fmtDur, fmtNum } = useT();
  const open = app.timerPopoverOpen;
  const isClass = app.timerMode === 'class';
  const step = isClass ? app.activeRoutine?.steps?.[app.stageIdx] : undefined;
  const chipLabel = step
    ? app.classDone
      ? t('toast.classDone')
      : `${stepLabel(step, t)} ${fmtNum(Math.min(app.stageDone + 1, step.count))}/${fmtNum(step.count)}`
    : (PRESET_SECONDS as ReadonlyArray<number>).includes(app.duration)
      ? fmtDur(app.duration)
      : fmtClock(app.duration);
  const chipTip = `${t('ribbon.timerSettings')} · ${isClass ? t('timer.class') : t('timer.single')}`;

  return (
    <Popover
      open={open}
      onClose={() => app.setTimerPopoverOpen(false)}
      placement="bottom"
      align="start"
      label={t('ribbon.timerSettings')}
      className="pop-master"
      ignoreOutsideSelector=".timer-readout"
      anchor={
        <button
          type="button"
          className={`rb-chip mode-chip has-tip${step ? ` is-class tone-${app.stageIdx % STAGE_TONES}` : ''}`}
          aria-haspopup="dialog"
          aria-expanded={open}
          aria-label={`${chipTip}: ${chipLabel}`}
          {...(open ? {} : tipAttrs({ label: chipTip, shortcut: 'B', align: 'start' }))}
          onClick={() => app.setTimerPopoverOpen(!open)}
        >
          {step ? <span className="stage-dot" aria-hidden="true" /> : <Ico id="i-timer" size={14} />}
          <span className="mode-label num">{chipLabel}</span>
          <Ico id="i-chev-down" size={12} className="chip-chev" />
        </button>
      }
    >
      <MasterBody app={app} />
    </Popover>
  );
}

function MasterBody({ app }: { app: CroquisApp }) {
  const { t, fmtDur, fmtTotal, fmtNum } = useT();
  const [tab, setTab] = useState<TimerMode>(app.timerMode);
  const [expanded, setExpanded] = useState<number | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  useEffect(() => setTab(app.timerMode), [app.timerMode]);

  // "Edit stages" (Spotlight, `openSidebarToClassEditor`) lands on the class tab with stage 1 open and focused.
  const tick = app.classEditorFocusTick;
  useEffect(() => {
    if (!tick || tick === handledFocusTick) return;
    handledFocusTick = tick;
    setTab('class');
    setExpanded(0);
    const id = window.setTimeout(() => rootRef.current?.querySelector<HTMLInputElement>('.stage-name-input')?.focus(), 0);
    return () => window.clearTimeout(id);
  }, [tick]);

  const routine = app.activeRoutine;
  const totals = useMemo(() => ({ sec: routineTotalSec(routine), cards: routineCardCount(routine) }), [routine]);
  const chooseTab = (mode: TimerMode) => {
    // Leaving a running class asks first (pendingModeSwitch); keep the tab until the user confirms.
    if (mode === 'class' || !app.isClassActive) setTab(mode);
    app.setTimerMode(mode);
  };
  const summary = tab === 'class'
    ? `${t('library.count', { n: fmtNum(totals.cards) })} · ${fmtTotal(totals.sec)}`
    : t('timer.perCard', { dur: (PRESET_SECONDS as ReadonlyArray<number>).includes(app.duration) ? fmtDur(app.duration) : fmtClock(app.duration) });

  return (
    <div className="pop-inner" ref={rootRef}>
      <div className="pop-header">
        <div className="pop-heading">
          <h2 className="pop-title">{t('ribbon.timerSettings')}</h2>
          <p className="pop-subtitle num">{summary}</p>
        </div>
      </div>

      <Segmented<TimerMode>
        label={t('timer.section')}
        value={tab}
        onChange={chooseTab}
        options={[
          { value: 'single', label: t('timer.single') },
          { value: 'class', label: t('timer.class') },
        ]}
      />

      {tab === 'single' ? (
        <SinglePane app={app} />
      ) : (
        <ClassPane app={app} expanded={expanded} setExpanded={setExpanded} totals={totals} />
      )}

      <section className="pop-card" aria-label={t('timer.prepTime')}>
        <div className="pop-field">
          <span className="pop-section-label">{t('timer.prepTime')}</span>
          <Segmented<`${PrepSeconds}`>
            label={t('timer.prepTime')}
            value={`${app.prepSeconds}`}
            onChange={(v) => app.setPrepSeconds(Number(v) as PrepSeconds)}
            options={PREP_OPTIONS.map((s) => ({ value: `${s}` as const, label: s ? fmtDur(s) : t('timer.prepOff') }))}
          />
        </div>
        <Switch label={t('timer.startCountdown')} hint={t('ribbon.countdownHint')} checked={app.startCountdownEnabled} onChange={app.setStartCountdownEnabled} />
      </section>

      <div className="pop-actions-2">
        <button type="button" className="pop-action num" disabled={!app.hasItems || app.prepRemaining !== null} onClick={() => app.extendTimer(15)}>
          <Ico id="i-plus" size={12} />
          {t('ribbon.extend15')}
        </button>
        <button type="button" className="pop-action" disabled={!app.hasItems} onClick={app.restartCard} {...tipAttrs({ label: t('control.reset'), shortcut: 'R' })}>
          <Ico id="i-reset" size={12} />
          {t('control.reset')}
        </button>
      </div>
    </div>
  );
}

function SinglePane({ app }: { app: CroquisApp }) {
  const { t, fmtDur } = useT();
  const [min, setMin] = useState(Math.floor(app.duration / 60));
  const [sec, setSec] = useState(app.duration % 60);
  useEffect(() => {
    setMin(Math.floor(app.duration / 60));
    setSec(app.duration % 60);
  }, [app.duration]);
  const singleActive = app.timerMode === 'single';
  // No [Apply]: a field commits on blur / Enter and the new time applies at once.
  const applyCustom = (m: number, s: number) => {
    const total = m * 60 + s;
    const clamped = total > 0 ? total : 5;
    const nextMin = Math.floor(clamped / 60);
    const nextSec = clamped % 60;
    setMin(nextMin);
    setSec(nextSec);
    if (clamped !== app.duration || app.timerMode !== 'single') app.setDuration(clamped);
    return { nextMin, nextSec };
  };
  return (
    <section className="pop-card" aria-label={t('timer.single')}>
      <span className="pop-section-label">{t('ribbon.presets')}</span>
      <div className="preset-grid" role="group" aria-label={t('ribbon.presets')}>
        {PRESET_SECONDS.map((s) => (
          <button
            key={s}
            type="button"
            className="preset-chip num"
            aria-pressed={singleActive && app.duration === s}
            onClick={() => app.setDuration(s)}
          >
            {fmtDur(s)}
          </button>
        ))}
      </div>
      <span className="pop-section-label">{t('timer.custom')}</span>
      <div className="custom-row" role="group" aria-label={t('timer.custom')}>
        <label className="unit-field">
          <NumberField value={min} min={0} max={99} pad={2} label={t('timer.minutes')} onCommit={(n) => applyCustom(n, sec).nextMin} />
          <span className="unit-label" aria-hidden="true">
            {t('timer.customMinUnit')}
          </span>
        </label>
        <label className="unit-field">
          <NumberField value={sec} min={min === 0 ? 5 : 0} max={59} pad={2} label={t('timer.seconds')} onCommit={(n) => applyCustom(min, n).nextSec} />
          <span className="unit-label" aria-hidden="true">
            {t('timer.customSecUnit')}
          </span>
        </label>
      </div>
      <Switch label={t('timer.autoAdvance')} checked={app.autoAdvance} onChange={app.setAutoAdvance} />
    </section>
  );
}

interface ClassPaneProps {
  app: CroquisApp;
  expanded: number | null;
  setExpanded: (idx: number | null) => void;
  totals: { sec: number; cards: number };
}

function ClassPane({ app, expanded, setExpanded, totals }: ClassPaneProps) {
  const { t, fmtDur, fmtNum, fmtTotal } = useT();
  const routine = app.activeRoutine;
  const active = app.timerMode === 'class' && app.hasItems;
  const cur = active ? routine.steps[app.stageIdx] : undefined;
  const deckCount = app.order.length;
  const canAddStep = routine.steps.length < MAX_CLASS_STEPS;

  return (
    <>
      <section className="pop-card" aria-label={t('timer.routine')}>
        <div className="routine-pills" role="radiogroup" aria-label={t('timer.routine')}>
          {app.routines.map((r, i) => {
            const on = app.routineIndex === i;
            return (
              <button
                key={r.id ?? i}
                type="button"
                role="radio"
                aria-checked={on}
                className="routine-pill"
                onClick={() => {
                  app.selectRoutine(i);
                  setExpanded(null);
                }}
              >
                {routineName(r, t, fmtTotal)}
              </button>
            );
          })}
        </div>
        <div className="stage-bar" aria-hidden="true">
          {routine.steps.map((s, i) => (
            <i
              key={i}
              className={`tone-${i % STAGE_TONES}${cur && i === app.stageIdx ? ' is-current' : ''}`}
              style={{ flexGrow: Math.max(1, s.sec * s.count) } as CSSProperties}
            />
          ))}
        </div>
        <div className="class-summary">
          <span className="class-summary-now">
            {app.classDone
              ? t('toast.classDone')
              : cur
                ? t('ribbon.classNow', { label: stepLabel(cur, t), done: fmtNum(Math.min(app.stageDone + 1, cur.count)), count: fmtNum(cur.count) })
                : t('timer.classHint')}
          </span>
          <b className="num">
            {t('timer.stageCount', { n: fmtNum(routine.steps.length) })} · {fmtTotal(totals.sec)}
          </b>
        </div>
      </section>

      <ul className="grouped stage-list" role="list" aria-label={t('timer.routine')}>
        {routine.steps.map((st, idx) => {
          const open = expanded === idx;
          const current = !!cur && idx === app.stageIdx;
          return (
            <li key={idx} className={`stage-item tone-${idx % STAGE_TONES}${open ? ' is-open' : ''}`}>
              <button
                type="button"
                className={`grouped-row stage-row${current ? ' is-current' : ''}`}
                aria-expanded={open}
                aria-controls={`stage-editor-${idx}`}
                onClick={() => setExpanded(open ? null : idx)}
              >
                <span className="stage-dot" aria-hidden="true" />
                <span className="grouped-label">{stepLabel(st, t)}</span>
                <span className="grouped-meta num">
                  {fmtDur(st.sec)} × {fmtNum(st.count)}
                </span>
                <Ico id="i-chev-right" size={14} className="stage-chev" />
              </button>
              {open && <StageEditor app={app} idx={idx} onRemoved={() => setExpanded(null)} />}
            </li>
          );
        })}
      </ul>

      <div className="pop-actions-2">
        <button type="button" className="pop-action" disabled={!canAddStep} onClick={() => {
          if (!canAddStep) return;
          app.addStep();
          setExpanded(routine.steps.length);
        }}>
          <Ico id="i-plus" size={12} />
          {t('timer.addStep')}
        </button>
        <button type="button" className="pop-action" onClick={() => {
          app.resetRoutine();
          setExpanded(null);
        }}>
          <Ico id="i-reset" size={12} />
          {t('timer.resetRoutine')}
        </button>
      </div>

      {app.hasItems && deckCount > 0 && deckCount < totals.cards && (
        <p className="pop-hint" role="note">
          {t('timer.repeatHint', { folder: fmtNum(deckCount), routine: fmtNum(totals.cards) })}
        </p>
      )}

      {app.isClassActive ? (
        <Button size="md" variant="secondary" block icon="i-reset" onClick={() => {
          app.startClass();
          app.setTimerPopoverOpen(false);
        }}>
          {t('timer.restartRoutine')}
        </Button>
      ) : (
        <Button size="lg" variant="primary" block icon="i-play" disabled={!app.hasItems} onClick={() => {
          app.startClass();
          app.setTimerPopoverOpen(false);
        }}>
          {t('timer.startRoutine')}
        </Button>
      )}
    </>
  );
}

/** Inline stage editor (no nested popover): name, duration pills, count stepper, delete. */
function StageEditor({ app, idx, onRemoved }: { app: CroquisApp; idx: number; onRemoved: () => void }) {
  const { t, fmtDur } = useT();
  const routine = app.activeRoutine;
  const st = routine.steps[idx];
  if (!st) return null;
  const times = (STEP_TIME_OPTIONS as ReadonlyArray<number>).includes(st.sec)
    ? [...STEP_TIME_OPTIONS]
    : [...STEP_TIME_OPTIONS, st.sec].sort((a, b) => a - b);
  return (
    <div className="stage-editor" id={`stage-editor-${idx}`}>
      <input
        className="field stage-name-input"
        type="text"
        spellCheck={false}
        value={stepLabel(st, t)}
        aria-label={`${t('timer.stepName')} ${idx + 1}`}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && !e.nativeEvent.isComposing) e.currentTarget.blur();
        }}
        onChange={(e) => app.editStep(idx, 'label', e.target.value)}
        onBlur={(e) => {
          if (!e.target.value.trim()) app.editStep(idx, 'label', t('timer.defaultStepName'));
        }}
      />
      <div className="time-pills" role="radiogroup" aria-label={`${t('timer.stepTime')} ${idx + 1}`}>
        {times.map((s) => (
          <button key={s} type="button" role="radio" aria-checked={st.sec === s} className="time-pill num" onClick={() => app.editStep(idx, 'sec', s)}>
            {fmtDur(s)}
          </button>
        ))}
      </div>
      <div className="stage-editor-foot">
        <div className="stepper" role="group" aria-label={`${t('timer.stepCount')} ${idx + 1}`}>
          <button type="button" className="stepper-btn" aria-label={`${t('timer.stepCount')} −1`} disabled={st.count <= 1} onClick={() => app.editStep(idx, 'count', st.count - 1)}>
            <Ico id="i-minus" size={12} />
          </button>
          <NumberField className="stepper-val" value={st.count} min={1} max={99} label={`${t('timer.stepCount')} ${idx + 1}`} onCommit={(n) => app.editStep(idx, 'count', n)} />
          <button type="button" className="stepper-btn" aria-label={`${t('timer.stepCount')} +1`} disabled={st.count >= 99} onClick={() => app.editStep(idx, 'count', st.count + 1)}>
            <Ico id="i-plus" size={12} />
          </button>
        </div>
        <span className="stepper-unit">{t('ribbon.cardsUnit')}</span>
        <button type="button" className="stage-del" disabled={routine.steps.length <= 1} onClick={() => {
          app.removeStep(idx);
          onRemoved();
        }}>
          <Ico id="i-trash" size={12} />
          {t('timer.removeStep')}
        </button>
      </div>
    </div>
  );
}
