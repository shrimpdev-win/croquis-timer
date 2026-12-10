import { useT } from '../i18n';
import type { CroquisApp } from './shared';
import { Button } from './ui/Button';
import { Modal } from './ui/Modal';

/**
 * v4 B9: a single-preset click during an active class asks first.
 * The safe choice ("keep drawing") holds the initial focus, so a stray Enter never ends the class.
 */
export function ModeSwitchConfirm({ app }: { app: CroquisApp }) {
  const { t, fmtDur } = useT();
  const pending = app.pendingModeSwitch;
  if (!pending) return null;
  return (
    <Modal onClose={app.cancelModeSwitch} label={t('timer.confirmSwitchTitle')} role="alertdialog" className="confirm">
      <h2 className="modal-title">{t('timer.confirmSwitchTitle')}</h2>
      <p className="modal-body">{t('timer.confirmSwitchBody', { dur: fmtDur(pending.targetSec) })}</p>
      <div className="modal-actions">
        <Button variant="secondary" size="md" onClick={app.confirmModeSwitch}>
          {t('timer.confirmSwitchOk')}
        </Button>
        <Button variant="primary" size="md" data-autofocus onClick={app.cancelModeSwitch}>
          {t('timer.confirmSwitchCancel')}
        </Button>
      </div>
    </Modal>
  );
}
