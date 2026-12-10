import { useMemo } from 'react';
import { useT } from '../../i18n';
import { Ico } from '../Icons';
import type { CroquisApp } from '../shared';
import { Button } from '../ui/Button';
import { Segmented } from '../ui/Segmented';
import { Switch } from '../ui/Switch';

const MAX_RECENT = 5;

export function LibrarySection({ app }: { app: CroquisApp }) {
  const { t, fmtNum } = useT();
  const src = app.source;
  // D18: derive the recent list + active key only when source/recents change, not on every timer tick.
  const recent = useMemo(() => app.recentFolders.slice(0, MAX_RECENT), [app.recentFolders]);
  const activeKey = useMemo(() => (src ? `${src.kind}:${src.paths.join('|')}` : ''), [src]);
  const rowKey = (kind: string, paths: string[]) => `${kind}:${paths.join('|')}`;

  return (
    <section className="sb-section" aria-labelledby="sb-library">
      <div className="sb-head">
        <h2 id="sb-library" className="sb-title">
          {t('library.section')}
        </h2>
      </div>

      <div className="card lib-card">
        {src ? (
          <>
            <div className="lib-name-row">
              <Ico id={src.kind === 'files' ? 'i-image' : 'i-folder'} size={16} />
              <span className="lib-name" title={src.name}>
                {src.name}
              </span>
              <span className="lib-count num">{fmtNum(src.count)}</span>
            </div>
            {/* ux-loop: for picked files the name already reads "12 selected images" — no second copy. */}
            {src.kind !== 'files' && (
              <div className="lib-path" title={src.paths.join('\n')}>
                {src.path}
              </div>
            )}
          </>
        ) : (
          // v4 A4: before any folder the canvas drop zone is the ONE primary action — here only a quiet hint + link.
          <div className="lib-empty-row">
            <span className="lib-empty">{t('library.noneHint')}</span>
            <button type="button" className="link-btn is-quiet" title={t('library.pickFolder')} onClick={() => void app.pickFolder()}>
              {t('library.pickFolderShort')}
            </button>
          </div>
        )}
        {src && (
          <div className="lib-actions">
            <Button variant="secondary" size="md" onClick={() => void app.pickFolder()} title={t('library.pickFolder')}>
              {t('library.pickFolderShort')}
            </Button>
            <Button variant="secondary" size="md" onClick={() => void app.pickFiles()} title={t('library.pickFiles')}>
              {t('library.pickFilesShort')}
            </Button>
          </div>
        )}
      </div>

      {recent.length > 0 && (
        <div className="sb-group">
          <div className="sb-subhead">
            <span>{t('library.recent')}</span>
            <span className="sb-meta num">{fmtNum(app.recentFolders.length)}</span>
          </div>
          <ul className="list" role="list">
            {recent.map((rf) => {
              const key = rowKey(rf.kind, rf.paths);
              const on = key === activeKey;
              return (
                <li key={key}>
                  <button
                    type="button"
                    className={`list-row${on ? ' is-active' : ''}`}
                    aria-current={on ? 'true' : undefined}
                    title={rf.paths.join('\n')}
                    onClick={() => void app.openRecent(rf)}
                  >
                    <Ico id={rf.kind === 'files' ? 'i-image' : 'i-folder'} size={16} />
                    <span className="list-label">{rf.name}</span>
                    <span className="list-meta num">{fmtNum(rf.count)}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      )}

      {/* v3 §2: bookmark filter appears once this folder has at least one starred photo. */}
      {(app.sessionBookmarkCount > 0 || app.bookmarkedOnly) && (
        <div className="bm-row">
          <Ico id="i-star" size={14} className="bm-ico is-filled" />
          <Switch
            label={`${t('library.bookmarksOnly')} (${t('library.bookmarksCount', { n: fmtNum(app.sessionBookmarkCount) })})`}
            hint={t('library.bookmarks')}
            checked={app.bookmarkedOnly}
            onChange={app.setBookmarkedOnly}
          />
        </div>
      )}

      <Switch
        label={t('library.subfolders')}
        hint={t('library.subfoldersHint')}
        checked={app.includeSubfolders}
        onChange={app.setIncludeSubfolders}
      />

      <div className="sb-group">
        <div className="sb-subhead">
          <span>{t('library.order')}</span>
        </div>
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

      {/* v4 B10: daily-use folder hygiene — unseen first, seen count, hidden photos. */}
      <Switch label={t('library.prioritizeUnseen')} checked={app.prioritizeUnseen} onChange={app.setPrioritizeUnseen} />
      {src && (
        <div className="lib-stat">
          <span className="num">{t('library.seenRecent', { seen: fmtNum(app.seenInCurrentFolder), total: fmtNum(src.count) })}</span>
          {app.seenInCurrentFolder > 0 && (
            <button type="button" className="link-btn is-quiet" onClick={app.clearSeenHistory}>
              {t('library.resetSeen')}
            </button>
          )}
        </div>
      )}
      {app.excludedInCurrentFolder > 0 && (
        <div className="lib-stat">
          <span className="num">{t('library.excludedCount', { n: fmtNum(app.excludedInCurrentFolder) })}</span>
          <button type="button" className="link-btn" onClick={app.restoreAllExcluded}>
            {t('library.restoreExcluded')}
          </button>
        </div>
      )}
      {/* ux-loop: the line used to appear after the first finished card and push the whole sidebar down 24px
          mid-session; with photos loaded its slot is reserved from the start (empty until there is a record). */}
      {(app.practiceStats.totalDrawn > 0 || app.hasItems) && (
        <p className={`lib-streak num${app.practiceStats.totalDrawn > 0 ? '' : ' is-reserved'}`} aria-hidden={app.practiceStats.totalDrawn > 0 ? undefined : true}>
          {t('library.drawnSummary', {
            days: fmtNum(app.streakDays),
            week: fmtNum(app.weekDrawnCount),
            total: fmtNum(app.practiceStats.totalDrawn),
          })}
        </p>
      )}
    </section>
  );
}
