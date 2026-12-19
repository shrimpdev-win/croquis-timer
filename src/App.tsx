import { useEffect, useRef } from 'react';
import { EmptyState } from './components/EmptyState';
import { IconDefs } from './components/Icons';
import { MiniControlBar } from './components/mini/MiniControlBar';
import { MiniTitleBar } from './components/mini/MiniTitleBar';
import { ModeSwitchConfirm } from './components/ModeSwitchConfirm';
import { PrepOverlay } from './components/PrepOverlay';
import { SessionRecapModal } from './components/SessionRecapModal';
import type { CroquisApp } from './components/shared';
import { ShortcutsModal } from './components/ShortcutsModal';
import { Spotlight } from './components/Spotlight';
import { StageCanvas } from './components/StageCanvas';
import { TitleBar } from './components/TitleBar';
import { Toast } from './components/Toast';
import { useTooltipWarmth } from './components/ui/useTooltipWarmth';
import { Workspace } from './components/Workspace';
import { useCroquisApp } from './hooks/useCroquisApp';
import { I18nProvider, useT } from './i18n';

/** Must match the scanner's supported set (D25: no image/* wildcard). */
const IMAGE_ACCEPT = '.jpg,.jpeg,.png,.webp,.gif,.bmp,.avif';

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
  const dirInputRef = useRef<HTMLInputElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  useTooltipWarmth();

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
          {/* The window ignores the mouse now — say how to get it back. */}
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

  // v5: one floating 48px ribbon over a zero-chrome, full-window canvas.
  return (
    <div className={`app app-v5${app.hasItems ? ' has-stage' : ''}${app.zen ? ' is-zen' : ''}${app.zenHidden ? ' is-zen-hidden' : ''}`}>
      <IconDefs />
      {pickers}
      <Workspace app={app} />
      <TitleBar app={app} />
      <Spotlight app={app} />
      <ShortcutsModal app={app} />
    </div>
  );
}
