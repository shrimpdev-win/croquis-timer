import { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { useT } from '../../i18n';
import type { ImageItem } from '../../types/croquis';
import { Ico } from '../Icons';
import { imageSrc, type CroquisApp } from '../shared';
import { Button } from '../ui/Button';
import { IconButton } from '../ui/IconButton';

const GALLERY_PAGE_SIZE = 24;

interface GalleryEntry {
  orderPos: number;
  itemIdx: number;
  item: ImageItem;
  key: string;
}

function itemBookmarkKey(item: ImageItem): string {
  return item.path || item.url || '';
}

let brokenCacheSource: CroquisApp['source'] = null;
let brokenCacheKeys: Record<string, true> = {};

function pageForPos(pos: number, total: number): number {
  if (total <= 0) return 0;
  const clamped = Math.min(Math.max(0, pos), total - 1);
  return Math.floor(clamped / GALLERY_PAGE_SIZE);
}

/** Lightweight mini gallery inside LibraryPopover: O(1) sliding page grid, preview panel, and stage jump. */
export function LibraryGallery({ app, onJump }: { app: CroquisApp; onJump?: () => void }) {
  const { t, fmtNum } = useT();
  const rootRef = useRef<HTMLElement>(null);

  const entries = useMemo<GalleryEntry[]>(
    () =>
      app.order
        .map((itemIdx, orderPos) => {
          const item = app.items[itemIdx];
          if (!item) return null;
          return {
            orderPos,
            itemIdx,
            item,
            key: item.path || item.url || String(itemIdx),
          };
        })
        .filter((e): e is GalleryEntry => e !== null),
    [app.order, app.items]
  );

  const bookmarkSet = useMemo(() => new Set(app.bookmarks), [app.bookmarks]);

  const [selectedPos, setSelectedPos] = useState<number | null>(() =>
    app.hasItems && app.order.length > 0 ? Math.min(Math.max(0, app.pos), app.order.length - 1) : null
  );
  const [pageIdx, setPageIdx] = useState<number>(() => pageForPos(app.pos, app.order.length));
  const [brokenMap, setBrokenMap] = useState<Record<string, true>>(() =>
    brokenCacheSource === app.source ? { ...brokenCacheKeys } : {}
  );

  const pageCount = Math.max(1, Math.ceil(entries.length / GALLERY_PAGE_SIZE));
  const safePageIdx = Math.min(pageIdx, pageCount - 1);
  const pageStart = safePageIdx * GALLERY_PAGE_SIZE;
  const pageEnd = Math.min(entries.length, pageStart + GALLERY_PAGE_SIZE);

  const prevSyncRef = useRef<{ source: CroquisApp['source']; order: CroquisApp['order'] } | null>(null);
  useEffect(() => {
    const prev = prevSyncRef.current;
    const sourceOrOrderChanged = !prev || prev.source !== app.source || prev.order !== app.order;
    prevSyncRef.current = { source: app.source, order: app.order };

    if (entries.length === 0 || !app.hasItems) {
      setSelectedPos(null);
      setPageIdx(0);
    } else if (sourceOrOrderChanged) {
      const clamped = Math.min(Math.max(0, app.pos), entries.length - 1);
      setSelectedPos(clamped);
      setPageIdx(pageForPos(clamped, entries.length));
    } else {
      setSelectedPos((cur) => (cur === null ? null : Math.min(cur, entries.length - 1)));
      setPageIdx((cur) => Math.min(cur, Math.max(0, Math.ceil(entries.length / GALLERY_PAGE_SIZE) - 1)));
    }
  }, [app.source, app.order, app.hasItems, app.pos, entries.length]);

  useEffect(() => {
    if (brokenCacheSource !== app.source) {
      brokenCacheSource = app.source;
      brokenCacheKeys = {};
      setBrokenMap({});
    }
  }, [app.source]);

  const markBroken = useCallback(
    (key: string) => {
      if (brokenCacheSource !== app.source) {
        brokenCacheSource = app.source;
        brokenCacheKeys = {};
      }
      brokenCacheKeys[key] = true;
      setBrokenMap((prev) => (prev[key] ? prev : { ...prev, [key]: true }));
    },
    [app.source]
  );

  const visibleEntries = useMemo(() => entries.slice(pageStart, pageEnd), [entries, pageStart, pageEnd]);
  const selectedEntry = selectedPos !== null ? entries[selectedPos] ?? null : null;
  const selectedSrc = selectedEntry ? imageSrc(selectedEntry.item, app.isNative) : '';
  const isSelectedBroken = selectedEntry ? Boolean(selectedEntry.item.broken || brokenMap[selectedEntry.key] || !selectedSrc) : false;
  const isSelectedBookmarked = selectedEntry ? bookmarkSet.has(itemBookmarkKey(selectedEntry.item)) : false;

  const jumpTo = useCallback(
    (orderPos: number) => {
      app.jumpToOrderPos(orderPos);
      onJump?.();
    },
    [app, onJump]
  );

  const selectAndScroll = useCallback(
    (nextPos: number, focusThumb: boolean) => {
      setSelectedPos(nextPos);
      setPageIdx(pageForPos(nextPos, entries.length));
      requestAnimationFrame(() => {
        const btn = rootRef.current?.querySelector<HTMLButtonElement>(`[data-gallery-pos="${nextPos}"]`);
        btn?.scrollIntoView({ block: 'nearest' });
        if (focusThumb) btn?.focus();
      });
    },
    [entries.length]
  );

  const movePreview = useCallback(
    (delta: -1 | 1, focusThumb = false) => {
      if (entries.length <= 1) return;
      const base = selectedPos === null ? (app.pos >= 0 && app.pos < entries.length ? app.pos : 0) : selectedPos;
      const nextPos = (base + delta + entries.length) % entries.length;
      selectAndScroll(nextPos, focusThumb);
    },
    [entries.length, selectedPos, app.pos, selectAndScroll]
  );

  const handleKeyDown = (e: KeyboardEvent<HTMLElement>) => {
    if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    const target = e.target as HTMLElement | null;
    if (target?.closest('input, textarea, select, [role="radiogroup"]')) return;
    if (entries.length === 0) return;

    e.preventDefault();
    e.stopPropagation();

    const delta: -1 | 1 = e.key === 'ArrowRight' ? 1 : -1;
    const base = selectedPos === null ? (app.pos >= 0 && app.pos < entries.length ? app.pos : 0) : selectedPos;
    const nextPos = (base + delta + entries.length) % entries.length;
    const wasThumbFocused = Boolean(target?.closest('[data-gallery-pos]'));
    selectAndScroll(nextPos, wasThumbFocused);
  };

  const countBadge =
    entries.length > 0
      ? app.hasItems
        ? t('titlebar.folderCount', { cur: fmtNum((selectedPos ?? app.pos) + 1), total: fmtNum(entries.length) })
        : t('library.count', { n: fmtNum(entries.length) })
      : fmtNum(0);

  return (
    <section
      ref={rootRef}
      className="pop-card lib-gallery"
      aria-labelledby="lib-gallery-title"
      onKeyDown={handleKeyDown}
    >
      <div className="lib-gallery-head">
        <h3 id="lib-gallery-title" className="pop-section-label">
          {t('library.gallery')}
        </h3>
        <div className="lib-gallery-badges">
          {app.bookmarkedOnly && (
            <span className="lib-gallery-badge is-starred">
              <Ico id="i-star" size={10} />
              <span>{t('library.bookmarksOnly')}</span>
            </span>
          )}
          <span className="lib-gallery-badge num">{countBadge}</span>
        </div>
      </div>

      {app.scanning && (
        <div className="lib-gallery-state" role="status">
          <span className="spinner spinner-sm" aria-hidden="true" />
          <span>{t('empty.scanning')}</span>
        </div>
      )}

      {!app.scanning && entries.length === 0 && (
        <div className="lib-gallery-state">{t('library.galleryEmpty')}</div>
      )}

      {!app.scanning && selectedEntry && (
        <div className="lib-gallery-preview" role="region" aria-label={t('library.galleryPreview')}>
          <div className="lib-gallery-stage">
            {isSelectedBroken ? (
              <div className="lib-gallery-broken">
                <Ico id="i-alert" size={20} />
                <span>{t('library.galleryBroken')}</span>
              </div>
            ) : (
              <img
                src={selectedSrc}
                alt={selectedEntry.item.name}
                decoding="async"
                draggable={false}
                onError={() => markBroken(selectedEntry.key)}
              />
            )}
          </div>

          <div className="lib-gallery-preview-bar">
            <div className="lib-gallery-meta">
              <div className="lib-gallery-name-row">
                <span className="lib-gallery-name" title={selectedEntry.item.name}>
                  {selectedEntry.item.name}
                </span>
                {isSelectedBookmarked && (
                  <span className="lib-gallery-star" aria-label={t('library.bookmarks')}>
                    <Ico id="i-star" size={12} />
                  </span>
                )}
              </div>
              <div className="lib-gallery-sub">
                {selectedEntry.item.rel && (
                  <span className="lib-gallery-rel" title={selectedEntry.item.rel}>
                    {selectedEntry.item.rel}
                  </span>
                )}
                <span className="lib-gallery-pos num">
                  {t('titlebar.folderCount', { cur: fmtNum(selectedEntry.orderPos + 1), total: fmtNum(entries.length) })}
                </span>
              </div>
            </div>
            <IconButton
              icon="i-x"
              size={28}
              label={t('library.galleryClosePreview')}
              tip={false}
              onClick={() => setSelectedPos(null)}
            />
          </div>

          <div className="lib-gallery-preview-actions">
            <div className="lib-gallery-nav">
              <IconButton
                icon="i-prev"
                size={28}
                label={t('library.galleryPrev')}
                tip={false}
                disabled={entries.length <= 1}
                onClick={() => movePreview(-1)}
              />
              <IconButton
                icon="i-next"
                size={28}
                label={t('library.galleryNext')}
                tip={false}
                disabled={entries.length <= 1}
                onClick={() => movePreview(1)}
              />
            </div>
            <Button
              variant="primary"
              size="sm"
              icon="i-arrow-right"
              disabled={isSelectedBroken || selectedEntry.orderPos === app.pos}
              onClick={() => jumpTo(selectedEntry.orderPos)}
            >
              {t('library.galleryOpenOnStage')}
            </Button>
          </div>
        </div>
      )}

      {!app.scanning && visibleEntries.length > 0 && (
        <div className="lib-gallery-grid-wrap">
          <ul className="lib-gallery-grid" role="list">
            {visibleEntries.map((entry) => {
              const src = imageSrc(entry.item, app.isNative);
              const isBroken = Boolean(entry.item.broken || brokenMap[entry.key] || !src);
              const isStageCurrent = app.hasItems && entry.orderPos === app.pos;
              const isSelected = entry.orderPos === selectedPos;
              const isStarred = bookmarkSet.has(itemBookmarkKey(entry.item));
              const cls = [
                'lib-gallery-thumb',
                isBroken ? 'is-broken' : '',
                isStageCurrent ? 'is-stage-current' : '',
                isSelected ? 'is-selected' : '',
              ]
                .filter(Boolean)
                .join(' ');
              const label = `${entry.item.name} (${fmtNum(entry.orderPos + 1)}/${fmtNum(entries.length)})`;

              return (
                <li key={entry.key} className="lib-gallery-item">
                  <button
                    type="button"
                    className={cls}
                    data-gallery-pos={entry.orderPos}
                    aria-label={label}
                    aria-pressed={isSelected}
                    aria-current={isStageCurrent ? 'true' : undefined}
                    title={entry.item.name}
                    onClick={() => setSelectedPos(entry.orderPos)}
                    onDoubleClick={() => {
                      if (!isBroken && entry.orderPos !== app.pos) jumpTo(entry.orderPos);
                    }}
                  >
                    {isBroken ? (
                      <Ico id="i-alert" size={16} />
                    ) : (
                      <img
                        src={src}
                        alt=""
                        loading="lazy"
                        decoding="async"
                        draggable={false}
                        onError={() => markBroken(entry.key)}
                      />
                    )}
                    {isStarred && (
                      <span className="lib-gallery-thumb-star" aria-hidden="true">
                        <Ico id="i-star" size={10} />
                      </span>
                    )}
                    {isStageCurrent && <span className="lib-gallery-thumb-stage" aria-hidden="true" />}
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      )}

      {!app.scanning && pageCount > 1 && (
        <div className="lib-gallery-pager" role="navigation" aria-label={t('library.gallery')}>
          <IconButton
            icon="i-prev"
            size={28}
            label={t('control.prev')}
            tip={false}
            disabled={safePageIdx <= 0}
            onClick={() => setPageIdx((p) => Math.max(0, p - 1))}
          />
          <span className="lib-gallery-page-meta num">
            {fmtNum(pageStart + 1)}–{fmtNum(pageEnd)} / {fmtNum(entries.length)}
          </span>
          <IconButton
            icon="i-next"
            size={28}
            label={t('control.next')}
            tip={false}
            disabled={safePageIdx >= pageCount - 1}
            onClick={() => setPageIdx((p) => Math.min(pageCount - 1, p + 1))}
          />
        </div>
      )}
    </section>
  );
}
