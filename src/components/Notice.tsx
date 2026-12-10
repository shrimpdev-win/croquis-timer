import { useT } from '../i18n';
import { Ico } from './Icons';
import type { CroquisApp } from './shared';
import { Button } from './ui/Button';
import { IconButton } from './ui/IconButton';

/** 40 single-line canvas notices: skipped files (D11) and persistence warnings (D10). */
export function Notices({ app }: { app: CroquisApp }) {
  const { t, fmtNum } = useT();
  const issues = app.issues;
  const showIssues = Boolean(issues) && app.hasItems;
  if (!showIssues && !app.persistenceWarning) return null;

  let issueText = '';
  if (issues && showIssues) {
    const parts: string[] = [];
    if (issues.unsupported > 0) {
      const exts = issues.exts.length ? ` (${issues.exts.join(', ')})` : '';
      parts.push(`${t('notice.unsupported', { n: fmtNum(issues.unsupported) })}${exts}`);
    }
    if (issues.corrupt > 0) parts.push(t('notice.corrupt', { n: fmtNum(issues.corrupt) }));
    if (issues.unreadableDirs > 0) parts.push(t('notice.unreadableDirs', { n: fmtNum(issues.unreadableDirs) }));
    const remaining =
      app.usableCount > 0 ? t('notice.remaining', { n: fmtNum(app.usableCount) }) : t('notice.remainingZero');
    issueText = `${t('notice.skipped', { summary: parts.join(' · ') })} · ${remaining}`;
  }

  const ephemeral = Boolean(app.source?.ephemeral);

  return (
    <div className="notices">
      {showIssues && (
        <div className="notice" role="alert">
          <Ico id="i-alert" size={16} className="notice-icon" />
          <span className="notice-text" title={issueText}>
            {issueText}
          </span>
          {ephemeral ? (
            <Button
              size="sm"
              variant="ghost"
              onClick={() => void (app.source?.kind === 'files' ? app.pickFiles() : app.pickFolder())}
            >
              {t('notice.reselect')}
            </Button>
          ) : (
            <Button size="sm" variant="ghost" onClick={() => void app.rescanCurrent()}>
              {t('notice.rescan')}
            </Button>
          )}
          {app.usableCount > 0 && (
            <Button size="sm" variant="secondary" onClick={app.dismissIssues}>
              {t('notice.continue')}
            </Button>
          )}
          <IconButton icon="i-x" size={28} label={t('window.close')} tip={false} onClick={app.dismissIssues} />
        </div>
      )}
      {app.persistenceWarning && (
        <div className="notice notice-warn" role="status">
          <Ico id="i-alert" size={16} className="notice-icon" />
          <span className="notice-text" title={app.persistenceWarning}>
            {app.persistenceWarning}
          </span>
        </div>
      )}
    </div>
  );
}
