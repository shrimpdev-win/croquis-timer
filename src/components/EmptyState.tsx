import { useEffect, useState } from 'react';
import { useT } from '../i18n';
import type { EmptyVariant } from '../types/croquis';
import { Ico } from './Icons';
import type { CroquisApp } from './shared';
import { Button } from './ui/Button';

const RESTORING_SPINNER_DELAY_MS = 400;
const MAX_RECENT = 3;

/** Canvas empty state — 5 variants on one drop-zone skeleton (spec §3.5.2). */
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
  // D11/D17: a 0-image result must explain why (corrupt / unsupported / unreadable folders).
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
  const clickable = variant === 'idle';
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
      <div
        className={`dropzone${clickable ? ' is-clickable' : ''}${app.dragOver ? ' is-over' : ''}`}
        role={clickable ? 'button' : 'status'}
        tabIndex={clickable ? 0 : undefined}
        aria-label={clickable ? t('empty.pickFolder') : undefined}
        onClick={clickable ? () => void app.pickFolder() : undefined}
        onKeyDown={
          clickable
            ? (e) => {
                // Only the drop zone itself — Enter/Space on a child button must not open the folder dialog (N03).
                if (e.target !== e.currentTarget) return;
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  void app.pickFolder();
                }
              }
            : undefined
        }
      >
        <span className={`empty-tile${variant === 'noImages' ? ' is-danger' : ''}`} aria-hidden="true">
          {busy ? (
            <span className="spinner" />
          ) : (
            <Ico id={variant === 'idle' ? 'i-folder' : 'i-alert'} size={20} />
          )}
        </span>
        <h1 className="empty-title">{title}</h1>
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
          <div className="empty-actions" onClick={(e) => e.stopPropagation()}>
            <Button variant="primary" size="lg" icon="i-folder" title="Ctrl+O" onClick={() => void app.pickFolder()}>
              {t('empty.pickFolder')}
            </Button>
            {variant === 'noImages' && !app.includeSubfolders ? (
              <Button
                variant="secondary"
                size="lg"
                onClick={() => app.setIncludeSubfolders(true)} /* controller rescans itself (N04) */
              >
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

        {/* ux-loop #13: picked files can't survive a reload in the browser build — say what was there and offer it back. */}
        {variant === 'idle' && app.lastSelection && (
          <Button
            variant="ghost"
            size="md"
            icon={app.lastSelection.kind === 'files' ? 'i-image' : 'i-folder'}
            onClick={(e) => {
              e.stopPropagation();
              void app.reselectLast();
            }}
          >
            {app.lastSelection.kind === 'files' || !app.lastSelection.name
              ? t('empty.lastSelection', { n: fmtNum(app.lastSelection.count) })
              : t('empty.lastFolder', { name: app.lastSelection.name, n: fmtNum(app.lastSelection.count) })}
          </Button>
        )}
        {variant === 'idle' && <p className="empty-formats">{t('empty.formats')}</p>}
      </div>

      {recent.length > 0 && (
        <div className="empty-recent">
          <div className="sb-subhead">
            <span>{t('empty.recent')}</span>
          </div>
          <ul className="list" role="list">
            {recent.map((rf) => (
              <li key={`${rf.kind}:${rf.paths.join('|')}`}>
                <button type="button" className="list-row" title={rf.paths.join('\n')} onClick={() => void app.openRecent(rf)}>
                  <Ico id={rf.kind === 'files' ? 'i-image' : 'i-folder'} size={16} />
                  <span className="list-label">{rf.name}</span>
                  <span className="list-meta num">{fmtNum(rf.count)}</span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
