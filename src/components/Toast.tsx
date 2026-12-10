import type { ToastMessage } from '../types/croquis';
import { Ico } from './Icons';

/** 32 pill toast above the control bar. Text is already localized by the controller. */
export function Toast({ toast }: { toast: ToastMessage | null }) {
  const tone = toast?.tone ?? 'default';
  return (
    <div className="toast-host" role="status" aria-live="polite">
      {toast && (
        <div key={toast.id} className={`toast toast-${tone}`}>
          {tone !== 'default' && <Ico id="i-alert" size={16} />}
          <span className="toast-text">{toast.text}</span>
        </div>
      )}
    </div>
  );
}
