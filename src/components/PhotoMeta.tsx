import { useT } from '../i18n';
import { Ico } from './Icons';
import { MOD_KEY, zoomToPct, type CroquisApp } from './shared';
import { IconButton } from './ui/IconButton';
import { tipAttrs } from './ui/Tooltip';

/**
 * Whisper-quiet canvas footer (Layer 1, no glass): the photo's own actions live beside it, not in a bar.
 * Left: ★ bookmark · file name · hide · reveal · zoom chip. Right: the three keys worth knowing.
 */
export function PhotoMeta({ app }: { app: CroquisApp }) {
  const { t } = useT();
  const item = app.currentItem;
  if (!item) return null;
  const pct = zoomToPct(app.zoom);
  const moved = pct !== 100 || app.panX !== 0 || app.panY !== 0 || app.rotation !== 0;
  // When the centre ready/paused pill is on screen, omit Space here so the footer never says it twice.
  const readyVisible = !app.running && app.usableCount > 0 && !app.recap && !app.pendingModeSwitch && app.startCountdown === null && app.prepRemaining === null;
  return (
    <div className={`photo-meta${app.zenHidden ? ' is-zen-hidden' : ''}`}>
      <div className="photo-meta-left">
        <IconButton
          icon="i-star"
          size={28}
          tipPlacement="top"
          tipAlign="start"
          label={app.currentBookmarked ? t('control.bookmarkRemove') : t('control.bookmarkAdd')}
          shortcut="S"
          pressed={app.currentBookmarked}
          className={`meta-star${app.currentBookmarked ? ' is-on' : ''}`}
          onClick={app.toggleCurrentBookmark}
        />
        <span className="meta-file" title={item.rel || item.path}>
          {item.name}
        </span>
        <IconButton icon="i-eye-off" size={28} tipPlacement="top" label={t('control.exclude')} shortcut="X" className="meta-quiet" onClick={app.excludeCurrentItem} />
        {app.isNative && item.path && !app.source?.ephemeral && (
          <IconButton icon="i-reveal" size={28} tipPlacement="top" label={t('control.revealFile')} className="meta-quiet meta-wide" onClick={() => void app.revealCurrentInExplorer()} />
        )}
        {moved && (
          <button
            type="button"
            className="meta-zoom num has-tip"
            aria-label={t('control.panReset')}
            {...tipAttrs({ label: t('control.panReset'), shortcut: '0', placement: 'top' })}
            onClick={app.resetView}
          >
            {pct}%{app.rotation ? ` · ${app.rotation}°` : ''}
            <Ico id="i-reset" size={12} />
          </button>
        )}
        {app.scanning && (
          <span className="meta-scan" role="status">
            <span className="spinner spinner-sm" />
            {t('empty.scanning')}
          </span>
        )}
      </div>
      <p className="photo-meta-hint" aria-hidden="true">
        <span><kbd className="keycap">{MOD_KEY} K</kbd>{t('spotlight.chip')}</span>
        {!readyVisible && <span><kbd className="keycap">Space</kbd>{t('shortcuts.play')}</span>}
        <span><kbd className="keycap">Z</kbd>{t('shortcuts.zen')}</span>
      </p>
    </div>
  );
}
