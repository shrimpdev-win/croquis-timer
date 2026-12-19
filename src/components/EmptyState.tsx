import { useEffect, useState } from 'react';
import { useT } from '../i18n';
import type { EmptyVariant } from '../types/croquis';
import { Ico } from './Icons';
import { MOD_KEY, type CroquisApp } from './shared';
import { Button } from './ui/Button';

const RESTORING_SPINNER_DELAY_MS = 400;
const MAX_RECENT = 3;

/**
 * v5 gallery onboarding (Layer 1 — opaque content surface, no glass). One prominent action (choose folder),
 * a quiet secondary, the drag-and-drop promise and the Ctrl+K hint; recent folders as an inset grouped list.
 * Same five variants as before: idle · restoring · scanning · noImages · restoreFailed.
 */
export function EmptyState({ app, variant }: { app: CroquisApp; variant: EmptyVariant }) {
  const { t, fmtNum } = useT();
  const [showRestoring, setShowRestoring] = useState(false);

  useEffect(() => {
    if (variant !== 'restoring') {
      setShowRestoring(false);
      return;
    }
    const id = window.setTimeout(() => setShowRestoring(true), RESTORING_SPINNER_DELAY_MS);
    return () => window.clearTimeout(id);
  }, [variant]);

  // Draw nothing for the first 400ms of a restore to avoid an empty-state flash.
  if (variant === 'restoring' && !showRestoring) return <div className="empty" aria-busy="true" />;

  const busy = variant === 'restoring' || variant === 'scanning';
  const failed = variant === 'noImages' || variant === 'restoreFailed';
  // A 0-image result must explain why (corrupt / unsupported / unreadable folders).
  const issues = variant === 'noImages' ? app.issues : null;
  const issueLines: string[] = [];
  if (issues) {
    if (issues.unsupported > 0) {
      const exts = issues.exts.length ? ` (${issues.exts.join(', ')})` : '';
      issueLines.push(`${t('notice.unsupported', { n: fmtNum(issues.unsupported) })}${exts}`);
    }
    if (issues.corrupt > 0) issueLines.push(t('notice.corrupt', { n: fmtNum(issues.corrupt) }));
    if (issues.unreadableDirs > 0) issueLines.push(t('notice.unreadableDirs', { n: fmtNum(issues.unreadableDirs) }));
  }
  const recent = variant === 'idle' || variant === 'restoreFailed' ? app.recentFolders.slice(0, MAX_RECENT) : [];

  let title = '';
  let body = '';
  if (variant === 'idle') {
    title = t('empty.title');
    body = t('empty.body');
  } else if (variant === 'restoring') {
    title = t('empty.restoring');
  } else if (variant === 'scanning') {
    title = t('empty.scanning');
  } else if (variant === 'noImages') {
    title = t('empty.noImages.title');
    body = t('empty.noImages.body');
  } else {
    title = t('empty.restoreFailed.title');
    body = t('empty.restoreFailed.body');
  }

  return (
    <div className="empty" aria-busy={busy}>
      <section className={`onboard${app.dragOver ? ' is-over' : ''}${failed ? ' is-failed' : ''}`} aria-labelledby="onboard-title" role={busy ? 'status' : undefined}>
        {busy || failed ? (
          <span className={`onboard-mark${failed ? ' is-danger' : ''}`} aria-hidden="true">
            {busy ? <span className="spinner" /> : <Ico id="i-alert" size={20} />}
          </span>
        ) : (
          <span className="onboard-brand" aria-hidden="true">
            <Ico id="i-logo" size={20} className="onboard-logo" />
          </span>
        )}
        <h1 id="onboard-title" className="empty-title">
          {title}
        </h1>
        {body && <p className="empty-body">{body}</p>}
        {variant === 'noImages' && app.source && <p className="empty-path">{app.source.name}</p>}
        {issueLines.length > 0 && (
          <ul className="empty-issues" role="list" aria-label={t('empty.noImages.title')}>
            {issueLines.map((line) => (
              <li key={line} className="empty-issue">
                <Ico id="i-alert" size={14} />
                <span>{line}</span>
              </li>
            ))}
          </ul>
        )}
        {variant === 'restoreFailed' && app.failedRestorePath && (
          <p className="empty-path" title={app.failedRestorePath}>
            {app.failedRestorePath}
          </p>
        )}

        {!busy && (
          <div className="empty-actions">
            <Button variant="primary" size="lg" icon="i-folder" title={`${MOD_KEY}+O`} onClick={() => void app.pickFolder()}>
              {t('empty.pickFolder')}
            </Button>
            {variant === 'noImages' && !app.includeSubfolders ? (
              <Button variant="secondary" size="lg" onClick={() => app.setIncludeSubfolders(true)} /* controller rescans itself (N04) */>
                {t('library.subfolders')}
              </Button>
            ) : variant === 'restoreFailed' ? (
              <Button variant="secondary" size="lg" onClick={app.removeFailedRestore}>
                {t('empty.restoreFailed.remove')}
              </Button>
            ) : (
              <Button variant="secondary" size="lg" icon="i-image" onClick={() => void app.pickFiles()}>
                {t('empty.pickFiles')}
              </Button>
            )}
          </div>
        )}

        {/* Picked files can't survive a reload in the browser build — say what was there and offer it back. */}
        {variant === 'idle' && app.lastSelection && (
          <Button variant="ghost" size="md" icon={app.lastSelection.kind === 'files' ? 'i-image' : 'i-folder'} onClick={() => void app.reselectLast()}>
            {app.lastSelection.kind === 'files' || !app.lastSelection.name
              ? t('empty.lastSelection', { n: fmtNum(app.lastSelection.count) })
              : t('empty.lastFolder', { name: app.lastSelection.name, n: fmtNum(app.lastSelection.count) })}
          </Button>
        )}

        {variant === 'idle' && (
          <div className="onboard-hints">
            <span className="onboard-hint">
              <Ico id="i-image" size={14} />
              {t('empty.dropHint')}
            </span>
            <span className="onboard-hint">
              <kbd className="keycap">{MOD_KEY} K</kbd>
              {t('empty.spotlightHint')}
            </span>
          </div>
        )}
        {variant === 'idle' && <p className="empty-formats">{t('empty.formats')}</p>}
      </section>

      {recent.length > 0 && (
        <section className="empty-recent" aria-labelledby="empty-recent">
          <h2 id="empty-recent" className="pop-section-label">
            {t('empty.recent')}
          </h2>
          <ul className="grouped" role="list">
            {recent.map((rf) => (
              <li key={`${rf.kind}:${rf.paths.join('|')}`}>
                <button type="button" className="grouped-row" title={rf.paths.join('\n')} onClick={() => void app.openRecent(rf)}>
                  <Ico id={rf.kind === 'files' ? 'i-image' : 'i-folder'} size={16} />
                  <span className="grouped-label">{rf.name}</span>
                  <span className="grouped-meta num">{t('library.count', { n: fmtNum(rf.count) })}</span>
                  <Ico id="i-chev-right" size={14} className="grouped-chev" />
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
