import { useT } from '../i18n';
import { ControlBar } from './ControlBar';
import { DropOverlay } from './DropOverlay';
import { EmptyState } from './EmptyState';
import { ModeSwitchConfirm } from './ModeSwitchConfirm';
import { Notices } from './Notice';
import { PrepOverlay, ZenProgress } from './PrepOverlay';
import { SessionRecapModal } from './SessionRecapModal';
import type { CroquisApp } from './shared';
import { StageCanvas } from './StageCanvas';
import { Toast } from './Toast';

/**
 * Zone 3 — canvas container (`container: canvas / inline-size`).
 * No folder → EmptyState (no control bar). Folder → stage + 48 control bar.
 */
export function Workspace({ app }: { app: CroquisApp }) {
  const { t } = useT();
  const showStage = app.hasItems;

  return (
    <main className={`workspace${showStage ? ' has-stage' : ''}`}>
      <div className="canvas">
        <Notices app={app} />
        {showStage ? <StageCanvas app={app} /> : <EmptyState app={app} variant={app.emptyVariant === 'restoring' ? 'restoring' : app.scanning ? 'scanning' : app.emptyVariant} />}
        {showStage && app.scanning && (
          <div className="scan-chip" role="status">
            <span className="spinner spinner-sm" />
            <span>{t('empty.scanning')}</span>
          </div>
        )}
        {showStage && <PrepOverlay app={app} />}
        <DropOverlay active={app.dragOver} />
        <SessionRecapModal app={app} />
        <ModeSwitchConfirm app={app} />
        <Toast toast={app.toast} />
      </div>
      {showStage && <ControlBar app={app} />}
      <ZenProgress app={app} />
    </main>
  );
}
