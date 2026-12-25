import { useMemo } from 'react';
import { useT } from '../../i18n';
import { Ico } from '../Icons';
import { MOD_KEY, type CroquisApp } from '../shared';
import { Button } from '../ui/Button';
import { Popover } from '../ui/Popover';
import { Segmented } from '../ui/Segmented';
import { Switch } from '../ui/Switch';
import { tipAttrs } from '../ui/Tooltip';
import { LibraryGallery } from './LibraryGallery';

const MAX_RECENT = 5;

/** Folder chip (ribbon left) → library popover: source, recent folders, order and folder hygiene. */
export function LibraryPopover({ app }: { app: CroquisApp }) {
  const { t, fmtNum } = useT();
  const src = app.source;
  const open = app.libraryPopoverOpen;
  const close = () => app.setLibraryPopoverOpen(false);
  const recent = useMemo(() => app.recentFolders.slice(0, MAX_RECENT), [app.recentFolders]);
  const activeKey = useMemo(() => (src ? `${src.kind}:${src.paths.join('|')}` : ''), [src]);
  const chipTip = src ? `${src.name} — ${t('library.section')}` : t('library.pickFolder');

  return (
    <Popover
      open={open}
      onClose={close}
      placement="bottom"
      align="start"
      label={t('library.section')}
      className="pop-library"
      anchor={
        <button
          type="button"
          className={`rb-chip folder-chip has-tip${src ? '' : ' is-empty'}`}
          aria-haspopup="dialog"
          aria-expanded={open}
          aria-label={chipTip}
          {...(open ? {} : tipAttrs({ label: chipTip, shortcut: src ? undefined : `${MOD_KEY}+O`, align: 'start' }))}
          onClick={() => app.setLibraryPopoverOpen(!open)}
        >
          <Ico id={src?.kind === 'files' ? 'i-image' : 'i-folder'} size={14} />
          <span className="folder-name">{src ? src.name : t('library.pickFolder')}</span>
          {app.hasItems && (
            <>
              <span className="chip-sep" aria-hidden="true">
                ·
              </span>
              <span className="chip-meta num">{t('titlebar.folderCount', { cur: fmtNum(app.pos + 1), total: fmtNum(app.order.length || app.items.length) })}</span>
            </>
          )}
          <Ico id="i-chev-down" size={12} className="chip-chev" />
        </button>
      }
    >
      <div className="pop-inner">
        <div className="pop-header">
          <div className="pop-heading">
            <h2 className="pop-title">{t('library.section')}</h2>
            <p className="pop-subtitle num">{src ? t('library.count', { n: fmtNum(src.count) }) : t('library.noneHint')}</p>
          </div>
          {app.sessionDrawnCount > 0 && (
            <button type="button" className="pop-action is-quiet" onClick={app.showRecap}>
              <Ico id="i-recap" size={14} />
              {t('spotlight.cmd.recap')}
            </button>
          )}
        </div>

        {src && (
          <div className="pop-card source-card">
            <div className="source-row">
              <Ico id={src.kind === 'files' ? 'i-image' : 'i-folder'} size={16} />
              <span className="source-name" title={src.name}>
                {src.name}
              </span>
            </div>
            {src.kind !== 'files' && (
              <p className="source-path" title={src.paths.join('\n')}>
                {src.path}
              </p>
            )}
          </div>
        )}

        <div className="pop-actions-2">
          <Button variant={src ? 'secondary' : 'primary'} size="md" icon="i-folder" onClick={() => void app.pickFolder()} title={`${MOD_KEY}+O`}>
            {t('library.pickFolder')}
          </Button>
          <Button variant="secondary" size="md" icon="i-image" onClick={() => void app.pickFiles()}>
            {t('library.pickFiles')}
          </Button>
        </div>

        {(src !== null || app.scanning) && <LibraryGallery app={app} onJump={close} />}

        {recent.length > 0 && (
          <section className="pop-section" aria-labelledby="lib-recent">
            <h3 id="lib-recent" className="pop-section-label">
              {t('library.recent')}
            </h3>
            <ul className="grouped" role="list">
              {recent.map((rf) => {
                const key = `${rf.kind}:${rf.paths.join('|')}`;
                const on = key === activeKey;
                return (
                  <li key={key}>
                    <button
                      type="button"
                      className={`grouped-row${on ? ' is-active' : ''}`}
                      aria-current={on ? 'true' : undefined}
                      title={rf.paths.join('\n')}
                      onClick={() => {
                        close();
                        void app.openRecent(rf);
                      }}
                    >
                      <Ico id={rf.kind === 'files' ? 'i-image' : 'i-folder'} size={16} />
                      <span className="grouped-label">{rf.name}</span>
                      <span className="grouped-meta num">{fmtNum(rf.count)}</span>
                      {on && <Ico id="i-check" size={14} className="grouped-check" />}
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>
        )}

        <section className="pop-card" aria-label={t('library.order')}>
          <div className="pop-field">
            <span className="pop-section-label">{t('library.order')}</span>
            <Segmented<'shuffle' | 'sequential'>
              label={t('library.order')}
              value={app.shuffle ? 'shuffle' : 'sequential'}
              onChange={(v) => app.setShuffle(v === 'shuffle')}
              options={[
                { value: 'shuffle', label: t('library.shuffle') },
                { value: 'sequential', label: t('library.sequential') },
              ]}
            />
          </div>
          <Switch label={t('library.subfolders')} hint={t('library.subfoldersHint')} checked={app.includeSubfolders} onChange={app.setIncludeSubfolders} />
          <Switch label={t('library.prioritizeUnseen')} checked={app.prioritizeUnseen} onChange={app.setPrioritizeUnseen} />
          {(app.sessionBookmarkCount > 0 || app.bookmarkedOnly) && (
            <Switch
              label={`${t('library.bookmarksOnly')} (${t('library.bookmarksCount', { n: fmtNum(app.sessionBookmarkCount) })})`}
              hint={t('library.bookmarks')}
              checked={app.bookmarkedOnly}
              onChange={app.setBookmarkedOnly}
            />
          )}
        </section>

        {src && (
          <div className="pop-stats">
            <div className="pop-stat">
              <span className="num">{t('library.seenRecent', { seen: fmtNum(app.seenInCurrentFolder), total: fmtNum(src.count) })}</span>
              {app.seenInCurrentFolder > 0 && (
                <button type="button" className="link-btn is-quiet" onClick={app.clearSeenHistory}>
                  {t('library.resetSeen')}
                </button>
              )}
            </div>
            {app.excludedInCurrentFolder > 0 && (
              <div className="pop-stat">
                <span className="num">{t('library.excludedCount', { n: fmtNum(app.excludedInCurrentFolder) })}</span>
                <button type="button" className="link-btn" onClick={app.restoreAllExcluded}>
                  {t('library.restoreExcluded')}
                </button>
              </div>
            )}
            {app.practiceStats.totalDrawn > 0 && (
              <p className="pop-foot num">
                {t('library.drawnSummary', {
                  days: fmtNum(app.streakDays),
                  week: fmtNum(app.weekDrawnCount),
                  total: fmtNum(app.practiceStats.totalDrawn),
                })}
              </p>
            )}
          </div>
        )}
      </div>
    </Popover>
  );
}
