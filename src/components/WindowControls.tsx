import { useT } from '../i18n';
import { Ico } from './Icons';

interface WindowControlsProps {
  isMaximized: boolean;
  onMinimize: () => void;
  onToggleMaximize: () => void;
  onClose: () => void;
}

/** Windows caption buttons: 46×40, radius 0, close hover #E81123. */
export function WindowControls({ isMaximized, onMinimize, onToggleMaximize, onClose }: WindowControlsProps) {
  const { t } = useT();
  const maxLabel = isMaximized ? t('window.restore') : t('window.maximize');
  return (
    <div className="winctl">
      <button type="button" className="winbtn" aria-label={t('window.minimize')} title={t('window.minimize')} onClick={onMinimize}>
        <Ico id="i-win-min" size={10} />
      </button>
      <button type="button" className="winbtn" aria-label={maxLabel} title={maxLabel} onClick={onToggleMaximize}>
        <Ico id={isMaximized ? 'i-win-restore' : 'i-win-max'} size={10} />
      </button>
      <button type="button" className="winbtn winbtn-close" aria-label={t('window.close')} title={t('window.close')} onClick={onClose}>
        <Ico id="i-win-close" size={10} />
      </button>
    </div>
  );
}
