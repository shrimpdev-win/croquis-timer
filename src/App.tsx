import { useCallback, useEffect, useRef } from 'react';
import { EmptyState } from './components/EmptyState';
import { IconDefs } from './components/Icons';
import { MiniControlBar } from './components/mini/MiniControlBar';
import { MiniTitleBar } from './components/mini/MiniTitleBar';
import { ModeSwitchConfirm } from './components/ModeSwitchConfirm';
import { PrepOverlay } from './components/PrepOverlay';
import { SessionRecapModal } from './components/SessionRecapModal';
import { useMediaQuery, type CroquisApp } from './components/shared';
import { ShortcutsModal } from './components/ShortcutsModal';
import { Sidebar } from './components/Sidebar';
import { StageCanvas } from './components/StageCanvas';
import { TitleBar } from './components/TitleBar';
import { Toast } from './components/Toast';
import { Workspace } from './components/Workspace';
import { useCroquisApp } from './hooks/useCroquisApp';
import { I18nProvider, useT } from './i18n';

/** Must match the scanner's supported set (D25: no image/* wildcard). */
const IMAGE_ACCEPT = '.jpg,.jpeg,.png,.webp,.gif,.bmp,.avif';
/** Below this viewport width the sidebar becomes an overlay (spec §6.3). */
const NARROW_QUERY = '(width < 55rem)';

export function App() {
  const app = useCroquisApp();
  return (
    <I18nProvider lang={app.lang} pseudo={app.pseudoLocale}>
      <Shell app={app} />
    </I18nProvider>
  );
}

function Shell({ app }: { app: CroquisApp }) {
  const { t } = useT();
  const narrow = useMediaQuery(NARROW_QUERY);
  const dirInputRef = useRef<HTMLInputElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Browser-preview pickers: the controller decides when to open them.
  const { registerBrowserPickers } = app;
  useEffect(() => {
    registerBrowserPickers({
      openFolder: () => dirInputRef.current?.click(),
      openFiles: () => fileInputRef.current?.click(),
    });
  }, [registerBrowserPickers]);

  // Theme + language attributes on <html> (tokens and :lang() font stacks key off these).
  useEffect(() => {
    document.documentElement.dataset.theme = app.theme;
  }, [app.theme]);
  useEffect(() => {
    document.documentElement.lang = app.lang;
  }, [app.lang]);

  // Leaving the narrow range closes any open overlay sidebar (the docked preference is untouched).
  const { narrowOverlayOpen, setNarrowOverlayOpen } = app;
  useEffect(() => {
    if (!narrow && narrowOverlayOpen) setNarrowOverlayOpen(false);
  }, [narrow, narrowOverlayOpen, setNarrowOverlayOpen]);

  const sidebarVisible = narrow ? app.narrowOverlayOpen : app.sidebarOpen;
  const toggleSidebar = useCallback(() => {
    if (narrow) app.setNarrowOverlayOpen(!app.narrowOverlayOpen);
    else app.toggleSidebar();
  }, [narrow, app]);

  const pickers = (
    <>
      <input
        ref={dirInputRef}
        className="sr-only"
        type="file"
        multiple
        accept={IMAGE_ACCEPT}
        tabIndex={-1}
        aria-hidden="true"
        {...({ webkitdirectory: '', directory: '' } as Record<string, string>)}
        onChange={(e) => {
          app.handleBrowserFolderInput(e.target.files);
          e.target.value = '';
        }}
      />
      <input
        ref={fileInputRef}
        className="sr-only"
        type="file"
        multiple
        accept={IMAGE_ACCEPT}
        tabIndex={-1}
        aria-hidden="true"
        onChange={(e) => {
          app.handleBrowserFilesInput(e.target.files);
          e.target.value = '';
        }}
      />
    </>
  );

  if (app.mini) {
    return (
      <div className={`app app-mini${app.miniFrameless ? ' is-frameless' : ''}${app.clickThrough ? ' is-click-through' : ''}`}>
        <IconDefs />
        {pickers}
        <MiniTitleBar app={app} />
        <main className="mini-canvas">
          {/* v3 §9: the window ignores the mouse now — say how to get it back. */}
          {app.clickThrough && (
            <div className="mini-banner" role="status">
              {t('mini.clickThroughBanner')}
            </div>
          )}
          {app.hasItems ? (
            <StageCanvas app={app} />
          ) : (
            <EmptyState app={app} variant={app.emptyVariant === 'restoring' ? 'restoring' : app.scanning ? 'scanning' : app.emptyVariant} />
          )}
          {app.hasItems && <PrepOverlay app={app} />}
          <SessionRecapModal app={app} />
          <ModeSwitchConfirm app={app} />
          <Toast toast={app.toast} />
        </main>
        <MiniControlBar app={app} />
        <ShortcutsModal app={app} />
      </div>
    );
  }

  const docked = !narrow && app.sidebarOpen;
  return (
    <div className={`app${docked ? ' is-sidebar-docked' : ''}${narrow ? ' is-narrow' : ''}${app.hasItems ? ' has-stage' : ''}`}>
      <IconDefs />
      {pickers}
      <TitleBar app={app} sidebarVisible={sidebarVisible} overlayOpen={narrow && app.narrowOverlayOpen} onToggleSidebar={toggleSidebar} />
      <Sidebar
        app={app}
        mode={narrow ? 'overlay' : 'docked'}
        visible={sidebarVisible}
        onDismiss={() => app.setNarrowOverlayOpen(false)}
      />
      <Workspace app={app} />
      <ShortcutsModal app={app} />
    </div>
  );
}
