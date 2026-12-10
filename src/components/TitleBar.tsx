import { useT } from '../i18n';
import { ClassStepper } from './ClassStepper';
import { Ico } from './Icons';
import { SettingsMenu } from './SettingsMenu';
import type { CroquisApp } from './shared';
import { IconButton } from './ui/IconButton';
import { WindowControls } from './WindowControls';

interface TitleBarProps {
  app: CroquisApp;
  sidebarVisible: boolean;
  /** Narrow layout with the overlay sidebar open: the toggle shows a pressed state (v4 A5). */
  overlayOpen: boolean;
  onToggleSidebar: () => void;
}

/**
 * Zone 1 — 40 integrated titlebar.
 * Every non-interactive element carries `data-tauri-drag-region`
 * (drag + double-click maximize handled natively by Tauri).
 */
export function TitleBar({ app, sidebarVisible, overlayOpen, onToggleSidebar }: TitleBarProps) {
  const { t, fmtNum } = useT();
  const showClass = app.timerMode === 'class' && app.hasItems;

  return (
    <header className={`titlebar${showClass ? ' has-stepper' : ''}${app.source ? '' : ' is-empty'}`} data-tauri-drag-region aria-label={t('a11y.titlebar')}>
      <div className="tb-left" data-tauri-drag-region>
        {/* v3 §8: when docked this zone is exactly sidebar-wide, so the folder name starts on the canvas edge. */}
        <div className="tb-brandzone" data-tauri-drag-region>
          <span className="tb-brand" data-tauri-drag-region>
            <Ico id="i-logo" size={16} className="tb-logo" />
            <span className="tb-name" data-tauri-drag-region>
              {t('app.name')}
            </span>
          </span>
          <IconButton
            icon={sidebarVisible ? 'i-panel-close' : 'i-panel-open'}
            size={28}
            label={t('titlebar.toggleSidebar')}
            shortcut="B"
            tipAlign="start"
            aria-expanded={sidebarVisible}
            pressed={overlayOpen}
            className="tb-sb-toggle"
            onClick={onToggleSidebar}
          />
        </div>
        {app.source && (
          <>
            <span className="tb-divider" aria-hidden="true" data-tauri-drag-region />
            <span className="tb-folder" data-tauri-drag-region title={app.source.path}>
              <Ico id={app.source.kind === 'files' ? 'i-image' : 'i-folder'} size={14} />
              <span className="tb-folder-name" data-tauri-drag-region>
                {app.source.name}
              </span>
            </span>
            {/* Class mode: the stepper's "1/6" is the only fraction on screen (v4 A5). */}
            {app.hasItems && !showClass && (
              <span className="tb-count num" data-tauri-drag-region>
                {t('titlebar.folderCount', { cur: fmtNum(app.pos + 1), total: fmtNum(app.items.length) })}
              </span>
            )}
          </>
        )}
      </div>

      <div className="tb-drag" data-tauri-drag-region />
      {showClass && (
        <div className="tb-center" data-tauri-drag-region>
          <ClassStepper app={app} />
        </div>
      )}

      <div className="tb-right">
        {/* 2026-12-09: language + theme (+ sound, shortcuts, display) live behind one ⚙. */}
        <SettingsMenu app={app} />
        <IconButton
          icon="i-mini"
          size={28}
          label={t('titlebar.mini')}
          shortcut="M"
          tipAlign="end"
          pressed={app.mini}
          onClick={() => void app.toggleMini()}
        />
        <IconButton
          icon="i-pin"
          size={28}
          label={app.pinned ? t('titlebar.pinOn') : t('titlebar.pinOff')}
          tipAlign="end"
          pressed={app.pinned}
          onClick={app.togglePinned}
        />
        {/* Always rendered so browser QA matches the desktop chrome; controller no-ops outside Tauri. */}
        <WindowControls
          isMaximized={app.isMaximized}
          onMinimize={app.minimizeWindow}
          onToggleMaximize={app.toggleMaximizeWindow}
          onClose={app.closeWindow}
        />
      </div>
    </header>
  );
}
