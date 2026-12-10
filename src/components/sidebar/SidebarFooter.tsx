import { useT } from '../../i18n';
import { Ico } from '../Icons';

/** 48 footer — shares the control bar's bottom baseline (DA verdict §5). */
export function SidebarFooter() {
  const { t } = useT();
  return (
    <footer className="sb-footer">
      <Ico id="i-shield" size={14} />
      <span className="sb-footer-text" title={t('footer.privacy')}>
        {t('footer.privacy')}
      </span>
      <span className="sb-footer-ver num">{t('footer.version')}</span>
    </footer>
  );
}
