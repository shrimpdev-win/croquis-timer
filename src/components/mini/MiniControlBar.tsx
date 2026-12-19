import { useT } from '../../i18n';
import { STAGE_TONES, cardProgress, nextValueMode, type CroquisApp } from '../shared';
import { IconButton } from '../ui/IconButton';

/**
 * v4 B11 — 40 mini control bar. Grid `1fr auto 1fr`: ‹ ▶ › sit exactly on the window's centre axis;
 * ★ F on the left, G V O on the right. A 2px progress line rides the top edge.
 */
export function MiniControlBar({ app }: { app: CroquisApp }) {
  const { t } = useT();
  const { frac, warn } = cardProgress(app);
  const disabled = !app.hasItems;
  const tone = app.timerMode === 'class' ? ` is-class tone-${app.stageIdx % STAGE_TONES}` : '';
  return (
    <div className="mini-controlbar" role="toolbar" aria-label={t('a11y.controls')}>
      {app.hasItems && (
        <div className={`mini-progress${tone}${warn ? ' is-warn' : ''}`} aria-hidden="true">
          <i style={{ transform: `scaleX(${frac.toFixed(4)})` }} />
        </div>
      )}
      <div className="mini-cb-side">
        <IconButton
          icon="i-star"
          size={28}
          tipPlacement="top"
          tipAlign="start"
          label={app.currentBookmarked ? t('control.bookmarkRemove') : t('control.bookmarkAdd')}
          shortcut="S"
          pressed={app.currentBookmarked}
          className={`mini-star cb-star${app.currentBookmarked ? ' is-on' : ''}`}
          disabled={disabled}
          onClick={app.toggleCurrentBookmark}
        />
        <IconButton icon="i-flip" size={28} tipPlacement="top" tipAlign="start" label={t('ribbon.flipH')} shortcut="F" pressed={app.flip} onClick={app.toggleFlip} />
      </div>
      <div className="mini-cb-center">
        <IconButton icon="i-prev" size={28} tipPlacement="top" label={t('control.prev')} shortcut="←" disabled={disabled} onClick={() => app.stepCard(-1)} />
        <IconButton
          icon={app.running ? 'i-pause' : 'i-play'}
          size={32}
          tone="accent"
          tipPlacement="top"
          className={`mini-play${app.running ? '' : ' is-play-glyph'}`}
          label={app.running ? t('control.pause') : t('control.play')}
          shortcut="Space"
          disabled={disabled}
          onClick={app.togglePlay}
        />
        <IconButton icon="i-next" size={28} tipPlacement="top" label={t('control.next')} shortcut="→" disabled={disabled} onClick={() => app.stepCard(1)} />
      </div>
      <div className="mini-cb-side mini-cb-end">
        <IconButton icon="i-gray" size={28} tipPlacement="top" tipAlign="end" className="mini-gray" label={t('control.gray')} shortcut="G" pressed={app.gray} onClick={app.toggleGray} />
        <IconButton
          icon="i-value"
          size={28}
          tipPlacement="top"
          tipAlign="end"
          label={t('shortcuts.compare')}
          shortcut="V"
          pressed={app.compare}
          onClick={app.toggleCompare}
          onContextMenu={(e) => {
            e.preventDefault();
            app.setValueMode(nextValueMode(app.valueMode));
          }}
        />
        <IconButton icon="i-grid" size={28} tipPlacement="top" tipAlign="end" label={t('control.grid')} shortcut="O" pressed={app.grid !== 'off'} onClick={app.cycleGrid} />
      </div>
    </div>
  );
}
