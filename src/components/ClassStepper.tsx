import { useT } from '../i18n';
import { fmtClock } from '../i18n/format';
import { STAGE_TONES, stepLabel, type CroquisApp } from './shared';
import { tipAttrs } from './ui/Tooltip';

/**
 * Titlebar class progress chip (28), absolutely centred on the CANVAS axis — the same vertical as ▶ (v4 A5).
 * One fraction only: "Warm-up 1/6 · 30s". Time on the right counts DOWN like every other clock: "−27:00".
 */
export function ClassStepper({ app }: { app: CroquisApp }) {
  const { t, fmtDur, fmtNum } = useT();
  const routine = app.activeRoutine;
  const steps = routine?.steps ?? [];
  if (!steps.length) return null;
  const idx = Math.min(app.stageIdx, steps.length - 1);
  const cur = steps[idx];
  const left = Math.max(0, app.classTotalSec - Math.min(app.classElapsed, app.classTotalSec));
  // ux-loop: "how long until the next stage?" — next stage + its countdown, on hover / focus.
  const next = steps[idx + 1];
  const untilNext = Math.max(0, app.remaining) + Math.max(0, cur.count - app.stageDone - 1) * cur.sec;
  const tip = app.classDone
    ? t('toast.classDone')
    : next
      ? `${t('timer.nextStageBanner', { label: stepLabel(next, t), dur: fmtDur(next.sec), count: fmtNum(next.count) })}  −${fmtClock(untilNext)}`
      : `${stepLabel(cur, t)} · ${fmtDur(cur.sec)} × ${fmtNum(cur.count)}  −${fmtClock(left)}`;

  return (
    <div className="stepper-tip has-tip" {...tipAttrs({ label: tip })} data-tauri-drag-region>
      <div className="stepper" data-tauri-drag-region role="group" aria-label={`${t('timer.class')} · ${tip}`}>
        <span className="stepper-bar" data-tauri-drag-region aria-hidden="true">
          {steps.map((s, i) => {
            let p = 0;
            if (app.classDone || i < idx) p = 1;
            else if (i === idx) {
              p = (app.stageDone * s.sec + (s.sec - Math.max(0, app.remaining))) / Math.max(1, s.sec * s.count);
            }
            const pct = Math.round(Math.max(0, Math.min(1, p)) * 100);
            return (
              <span
                key={i}
                className={`stepper-seg tone-${i % STAGE_TONES}${i === idx && !app.classDone ? ' is-current' : ''}`}
                style={{ flexGrow: s.sec * s.count }}
                data-tauri-drag-region
              >
                <i style={{ width: `${pct}%` }} />
              </span>
            );
          })}
        </span>
        <span className={`stepper-text${app.classDone ? ' is-done' : ''}`} data-tauri-drag-region>
          {app.classDone ? (
            t('toast.classDone')
          ) : (
            <b data-tauri-drag-region className="num">
              <span className="stepper-name">{stepLabel(cur, t)} </span>
              {fmtNum(Math.min(app.stageDone + 1, cur.count))}/{fmtNum(cur.count)}
              <span className="stepper-name"> · {fmtDur(cur.sec)}</span>
            </b>
          )}
        </span>
        {!app.classDone && (
          <span className="stepper-time num" data-tauri-drag-region>
            −{fmtClock(left)}
          </span>
        )}
      </div>
    </div>
  );
}
