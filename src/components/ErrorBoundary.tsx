import { Component, type ErrorInfo, type ReactNode } from 'react';
import { detectSystemLang, translate, type MessageKey } from '../i18n';
import { Ico, IconDefs } from './Icons';

interface State {
  error: Error | null;
}

function safeT(key: MessageKey): string {
  try {
    const attr = document.documentElement.lang;
    const lang = attr === 'ko' || attr === 'en' || attr === 'ja' || attr === 'zh' ? attr : detectSystemLang();
    return translate(lang, key);
  } catch {
    return '';
  }
}

/** Top-level safety net: never a blank window. Renders outside I18nProvider on purpose. */
export class ErrorBoundary extends Component<{ children: ReactNode }, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('[croquis] render failure', error, info.componentStack);
  }

  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div className="crash" role="alert">
        <IconDefs />
        <span className="empty-tile is-danger" aria-hidden="true">
          <Ico id="i-alert" size={20} />
        </span>
        <h1 className="empty-title">{safeT('app.name')}</h1>
        <p className="empty-body crash-detail">{this.state.error.message}</p>
        <div className="empty-actions">
          <button type="button" className="btn btn-primary btn-lg" onClick={() => window.location.reload()}>
            <Ico id="i-reset" size={16} />
            <span className="btn-label">{safeT('notice.continue')}</span>
          </button>
        </div>
      </div>
    );
  }
}
