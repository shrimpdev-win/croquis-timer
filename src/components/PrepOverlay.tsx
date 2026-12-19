import { useT } from '../i18n';
import { fmtClock } from '../i18n/format';
import { STAGE_TONES, cardProgress, imageSrc, type CroquisApp } from './shared';
import { Ico } from './Icons';
import { Button } from './ui/Button';
import { Kbd } from './ui/Kbd';

/**
 * v4 B7 — everything that happens *between* drawings, layered over the photo:
 *  · 3·2·1 start countdown (big number + Skip)
 *  · prep break: next photo blurred behind a wash, big seconds, Skip
 *  · 2s stage banner "Next: Gesture · 1m × 6"
 *  · paused-and-fresh hint "Press Space to start" (non-blocking, no click target)
 */
export function PrepOverlay({ app }: { app: CroquisApp }) {
  const { t, fmtDur, fmtNum } = useT();
  const { frac } = cardProgress(app);
  const banner = app.stageBanner;

  let hold = null;
  if (app.startCountdown !== null) {
    hold = (
      <div className="prep" role="timer" aria-live="assertive">
        {/* ux-loop: a bare "3" did not say what was being counted. */}
        <span className="prep-label">{t('timer.startCountdown')}</span>
        <span key={app.startCountdown} className="prep-num num">
          {fmtNum(app.startCountdown)}
        </span>
        <Button variant="secondary" size="md" onClick={app.skipStartCountdown}>
          {t('timer.skipPrep')}
        </Button>
      </div>
    );
  } else if (app.prepRemaining !== null) {
    const next = imageSrc(app.prepNextItem, app.isNative);
    hold = (
      <div className="prep is-break" role="timer" aria-live="polite">
        {next && <img className="prep-peek" src={next} alt="" draggable={false} />}
        <span className="prep-label">{t('timer.prepNextLabel')}</span>
        <span className="prep-num num">{fmtNum(Math.max(1, Math.ceil(app.prepRemaining)))}</span>
        <Button variant="secondary" size="md" onClick={app.skipPrep}>
          {t('timer.skipPrep')}
        </Button>
      </div>
    );
  }

  const idle = !hold && !app.running && app.hasItems && app.usableCount > 0 && !app.recap && !app.pendingModeSwitch;
  const ready = idle && frac === 0;
  // ux-loop: a mid-card pause used to be visible only as a swapped button glyph.
  const paused = idle && frac > 0 && app.remaining > 0;

  return (
    <>
      {hold}
      {banner && (
        <div className={`stage-banner tone-${banner.colorIdx % STAGE_TONES}`} role="status">
          <span className="stage-banner-dot" aria-hidden="true" />
          <span className="stage-banner-text">
            {t('timer.nextStageBanner', { label: banner.label, dur: fmtDur(banner.sec), count: fmtNum(banner.count) })}
          </span>
        </div>
      )}
      {ready && !app.mini && (
        <div className="ready-hint" aria-hidden="true">
          {t('timer.readyHint')}
        </div>
      )}
      {paused && !app.mini && (
        <div className="ready-hint is-paused" aria-hidden="true">
          <Ico id="i-pause" size={14} />
          {t('timer.paused')}
          <Kbd>Space</Kbd>
        </div>
      )}
    </>
  );
}

/**
 * v4 B7 / review-1 P0-2: in Zen the control bar fades out, but time must not vanish.
 * A 3px line on the very bottom edge (stage colour in class mode, red in the last 5s) + optional corner clock.
 */
export function ZenProgress({ app }: { app: CroquisApp }) {
  const { frac, warn } = cardProgress(app);
  if (!app.zenHidden || app.zenTimerMode === 'none' || !app.hasItems) return null;
  const tone = app.timerMode === 'class' ? ` is-class tone-${app.stageIdx % STAGE_TONES}` : '';
  return (
    <>
      <div className={`zen-bar${tone}${warn ? ' is-warn' : ''}`} aria-hidden="true">
        <i style={{ transform: `scaleX(${frac.toFixed(4)})` }} />
      </div>
      {app.zenTimerMode === 'bar_clock' && (
        <span className={`zen-clock num${warn ? ' is-warn' : ''}`} aria-hidden="true">
          {fmtClock(app.remaining)}
        </span>
      )}
    </>
  );
}
