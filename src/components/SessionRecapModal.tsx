import { useState } from 'react';
import { useT } from '../i18n';
import { Ico } from './Icons';
import { STAGE_TONES, imageSrc, type CroquisApp } from './shared';
import { Button } from './ui/Button';
import { Modal } from './ui/Modal';

const MAX_THUMBS = 8;

/**
 * v4 B6 — session recap, centred on the canvas when a class completes.
 * Count + time, stage-coloured breakdown bar, this session's bookmarks, 7-day streak dots,
 * then: Run again (primary) · Bookmarks only · Save 1080² card · Close.
 * The saved card never contains photos (privacy) — the controller draws it (`saveRecapCard` → lib/engine).
 */
export function SessionRecapModal({ app }: { app: CroquisApp }) {
  const { t, fmtTotal, fmtNum } = useT();
  const [saved, setSaved] = useState(false);
  const recap = app.recap;
  if (!recap) return null;

  // A short folder repeats photos inside one class: show each starred photo once.
  const marked = recap.entries.filter((e, i, all) => e.bookmarked && all.findIndex((x) => x.path === e.path) === i);
  const totalSec = Math.max(1, recap.stageBreakdown.reduce((a, s) => a + s.sec, 0));
  const streak = t('library.drawnSummary', {
    days: fmtNum(app.streakDays),
    week: fmtNum(app.weekDrawnCount),
    total: fmtNum(app.practiceStats.totalDrawn),
  });
  const subtitle = t('recap.subtitle', { time: fmtTotal(recap.totalSeconds), count: fmtNum(recap.totalDrawn) });

  // One save path (controller): blob download → WebView2 default download flow (Downloads folder) + toast.
  const saveCard = async () => {
    await app.saveRecapCard();
    setSaved(true);
  };

  return (
    <Modal onClose={app.dismissRecap} label={t('recap.title')} className="recap">
      <header className="recap-head">
        <span className="recap-badge" aria-hidden="true">
          <Ico id="i-done" size={20} />
        </span>
        <div className="recap-head-text">
          <h2 className="modal-title">{t('recap.title')}</h2>
          <p className="modal-body">{recap.routineName}</p>
        </div>
      </header>

      {/* Only the summary scrolls: head and the three actions stay on screen at any window height. */}
      <div className="recap-scroll">
        <div className="recap-hero">
          <span className="recap-num num">{fmtNum(recap.totalDrawn)}</span>
          <span className="recap-hero-meta">
            <span>{t('recap.countCaption')}</span>
            <span className="num">{subtitle}</span>
          </span>
        </div>

        {recap.stageBreakdown.length > 0 && (
          <div className="recap-stages">
            <div className="recap-bar" aria-hidden="true">
              {recap.stageBreakdown.map((s, i) => (
                <i key={i} className={`tone-${s.colorIdx % STAGE_TONES}`} style={{ flexGrow: Math.max(1, s.sec) / totalSec }} />
              ))}
            </div>
            <ul className="recap-legend">
              {recap.stageBreakdown.map((s, i) => (
                <li key={i} className={`tone-${s.colorIdx % STAGE_TONES}`}>
                  <span className="recap-dot" aria-hidden="true" />
                  <span className="recap-legend-label">{s.label}</span>
                  <span className="num">
                    {t('library.count', { n: fmtNum(s.count) })} · {fmtTotal(s.sec)}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        )}

        <section className="recap-block" aria-label={t('recap.bookmarksTitle')}>
          <div className="recap-subhead">
            <span>{t('recap.bookmarksTitle')}</span>
            {marked.length > 0 && <span className="recap-meta num">{fmtNum(marked.length)}</span>}
          </div>
          {marked.length ? (
            <ul className="recap-thumbs">
              {marked.slice(0, MAX_THUMBS).map((e) => {
                const src = imageSrc(e, app.isNative);
                return (
                  <li key={e.path} title={e.name}>
                    {src ? <img src={src} alt={e.name} draggable={false} /> : <Ico id="i-image" size={16} />}
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="recap-hint">{t('recap.noBookmarks')}</p>
          )}
        </section>

        <section className="recap-block recap-streak">
          <ol className="streak-dots" aria-label={streak}>
            {app.recent7Days.map((d) => (
              <li key={d.date} className={d.count > 0 ? 'is-on' : ''} title={`${d.date} · ${fmtNum(d.count)}`} />
            ))}
          </ol>
          <span className="recap-streak-text num">{streak}</span>
        </section>
      </div>

      <div className="recap-actions">
        {/* B4: no autofocus here — a habitual Space would restart a 27-minute class. The dialog itself takes focus. */}
        <Button variant="primary" size="lg" icon="i-play" onClick={app.restartFromRecap}>
          {t('recap.runAgain')}
        </Button>
        <Button variant="secondary" size="lg" icon="i-star" disabled={!marked.length} onClick={app.startBookmarksFromRecap}>
          {t('recap.drawBookmarks')}
        </Button>
      </div>
      <div className="recap-foot">
        <Button variant="ghost" size="md" icon={saved ? 'i-check' : 'i-download'} onClick={() => void saveCard()}>
          {saved ? t('recap.cardSaved') : t('recap.saveCard')}
        </Button>
        <Button variant="ghost" size="md" onClick={app.dismissRecap}>
          {t('recap.close')}
        </Button>
      </div>
    </Modal>
  );
}
