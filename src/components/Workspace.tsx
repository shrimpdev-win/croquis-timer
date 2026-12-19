import { DropOverlay } from './DropOverlay';
import { EmptyState } from './EmptyState';
import { ModeSwitchConfirm } from './ModeSwitchConfirm';
import { Notices } from './Notice';
import { PhotoMeta } from './PhotoMeta';
import { PrepOverlay, ZenProgress } from './PrepOverlay';
import { SessionRecapModal } from './SessionRecapModal';
import type { CroquisApp } from './shared';
import { StageCanvas } from './StageCanvas';
import { Toast } from './Toast';

/**
 * v5 zero-chrome canvas (Layer 1 — opaque, never glass). The photo owns the whole window under the
 * floating ribbon; no sidebar, no bottom bar. No folder → gallery-style onboarding.
 */
export function Workspace({ app }: { app: CroquisApp }) {
  const showStage = app.hasItems;
  return (
    <main className={`workspace${showStage ? ' has-stage' : ''}`}>
      <div className="canvas">
        <Notices app={app} />
        {showStage ? (
          <StageCanvas app={app} />
        ) : (
          <EmptyState app={app} variant={app.emptyVariant === 'restoring' ? 'restoring' : app.scanning ? 'scanning' : app.emptyVariant} />
        )}
        {showStage && <PhotoMeta app={app} />}
        {showStage && <PrepOverlay app={app} />}
        <DropOverlay active={app.dragOver} />
        <SessionRecapModal app={app} />
        <ModeSwitchConfirm app={app} />
        <Toast toast={app.toast} />
      </div>
      <ZenProgress app={app} />
    </main>
  );
}
