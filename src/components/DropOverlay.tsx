import { useT } from '../i18n';
import { Ico } from './Icons';

/** Canvas drag-over overlay (replaces the untranslatable CSS ::after content). */
export function DropOverlay({ active }: { active: boolean }) {
  const { t } = useT();
  if (!active) return null;
  return (
    <div className="drop-overlay" aria-hidden="true">
      <Ico id="i-folder" size={20} />
      <span>{t('empty.dropActive')}</span>
    </div>
  );
}
