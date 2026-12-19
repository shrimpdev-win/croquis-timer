import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { useT } from '../i18n';
import { moveSelection } from '../lib/spotlight';
import { Ico } from './Icons';
import type { CroquisApp } from './shared';
import { MOD_KEY } from './shared';
import { SPOT_GROUP_LABEL, buildSpotlightCommands, filterSpotlight, type SpotCommand, type SpotGroup } from './spotlightCommands';

/**
 * v5 signature — Spotlight command bar (Ctrl+K / ⌘K or the ribbon chip).
 * Emil's 100+/day rule: it opens and closes in 0ms (no transition, no keyframes). Korean 초성 + ko/en fuzzy
 * search; ↑/↓ move (wrapping), Enter runs, Esc closes. IME-safe: Enter mid-composition never fires a command.
 */
export function Spotlight({ app }: { app: CroquisApp }) {
  if (!app.spotlightOpen || app.mini) return null;
  return <SpotlightDialog app={app} />;
}

function SpotlightDialog({ app }: { app: CroquisApp }) {
  const i18n = useT();
  const { t, fmtNum } = i18n;
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const opener = useRef<Element | null>(null);

  const all = useMemo(() => buildSpotlightCommands(app, i18n), [app, i18n]);
  const results = useMemo(() => filterSpotlight(all, query), [all, query]);
  const grouped = !query.trim();
  const sel = results.length ? Math.min(selected, results.length - 1) : -1;

  useEffect(() => {
    opener.current = document.activeElement;
    inputRef.current?.focus();
    return () => {
      const el = opener.current;
      if (el instanceof HTMLElement && document.contains(el) && document.activeElement === document.body) el.focus();
    };
  }, []);
  useEffect(() => setSelected(0), [query]);
  useEffect(() => {
    if (sel < 0) return;
    listRef.current?.querySelector<HTMLElement>(`#spot-opt-${sel}`)?.scrollIntoView({ block: 'nearest' });
  }, [sel]);

  const close = () => app.setSpotlightOpen(false);
  const run = (cmd: SpotCommand | undefined) => {
    if (!cmd || cmd.disabled) return;
    opener.current = null; // the command decides where focus goes next (e.g. a popover)
    close();
    cmd.run();
  };

  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.nativeEvent.isComposing) return;
    switch (e.key) {
      case 'ArrowDown':
      case 'ArrowUp':
        e.preventDefault();
        setSelected(moveSelection(Math.max(0, sel), e.key === 'ArrowDown' ? 1 : -1, results.length));
        break;
      case 'Home':
      case 'End':
        if (!results.length) break;
        e.preventDefault();
        setSelected(e.key === 'Home' ? 0 : results.length - 1);
        break;
      case 'Enter':
        e.preventDefault();
        run(results[sel]);
        break;
      case 'Escape':
        e.preventDefault();
        e.stopPropagation();
        if (query) setQuery('');
        else close();
        break;
      case 'Tab':
        e.preventDefault(); // focus stays in the field; the list is driven by ↑/↓
        break;
    }
  };

  let lastGroup: SpotGroup | null = null;
  return (
    <div
      className="spotlight-backdrop"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) close();
      }}
    >
      <div className="spotlight" role="dialog" aria-modal="true" aria-label={t('spotlight.title')} onDoubleClick={(e) => e.stopPropagation()}>
        <div className="spotlight-field">
          <Ico id="i-search" size={18} className="spotlight-ico" />
          <input
            ref={inputRef}
            className="spotlight-input"
            type="text"
            role="combobox"
            aria-expanded="true"
            aria-controls="spot-list"
            aria-autocomplete="list"
            aria-activedescendant={sel >= 0 ? `spot-opt-${sel}` : undefined}
            aria-label={t('spotlight.title')}
            placeholder={t('spotlight.placeholder')}
            autoComplete="off"
            spellCheck={false}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={onKeyDown}
          />
          {query && (
            <button type="button" className="spotlight-clear" aria-label={t('spotlight.clear')} onClick={() => {
              setQuery('');
              inputRef.current?.focus();
            }}>
              <Ico id="i-x" size={12} />
            </button>
          )}
          <kbd className="keycap">Esc</kbd>
        </div>

        <div className="spotlight-list" id="spot-list" role="listbox" aria-label={t('spotlight.results')} ref={listRef}>
          {results.length === 0 ? (
            <div className="spotlight-empty" role="status">
              <Ico id="i-search" size={20} />
              <p>{t('spotlight.empty', { q: query.trim() })}</p>
              <span>{t('spotlight.emptyHint')}</span>
            </div>
          ) : (
            results.map((cmd, i) => {
              const head = grouped && cmd.group !== lastGroup;
              lastGroup = cmd.group;
              return (
                <div key={cmd.id} role="presentation">
                  {head && (
                    <div className="spotlight-group" role="presentation">
                      {t(SPOT_GROUP_LABEL[cmd.group])}
                    </div>
                  )}
                  <div
                    id={`spot-opt-${i}`}
                    role="option"
                    aria-selected={i === sel}
                    className={`spotlight-item${i === sel ? ' is-selected' : ''}`}
                    onPointerMove={() => {
                      if (i !== sel) setSelected(i);
                    }}
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => run(cmd)}
                  >
                    <span className="spotlight-item-ico" aria-hidden="true">
                      <Ico id={cmd.icon} size={14} />
                    </span>
                    <span className="spotlight-item-text">
                      <span className="spotlight-item-title">{cmd.title}</span>
                      {(cmd.subtitle || !grouped) && (
                        <span className="spotlight-item-sub">{cmd.subtitle ?? t(SPOT_GROUP_LABEL[cmd.group])}</span>
                      )}
                    </span>
                    <span className="spotlight-item-end">
                      {cmd.state && <span className={`state-pill${cmd.state.on ? ' is-on' : ''}`}>{cmd.state.label}</span>}
                      {cmd.shortcut && <kbd className="keycap">{cmd.shortcut}</kbd>}
                    </span>
                  </div>
                </div>
              );
            })
          )}
        </div>

        <div className="spotlight-foot">
          <span className="spotlight-keys" aria-hidden="true">
            <span><kbd className="keycap">↑</kbd><kbd className="keycap">↓</kbd>{t('spotlight.hintMove')}</span>
            <span><kbd className="keycap">↵</kbd>{t('spotlight.hintRun')}</span>
            <span><kbd className="keycap">Esc</kbd>{t('spotlight.hintClose')}</span>
          </span>
          <span className="num" aria-live="polite">
            {t('spotlight.count', { n: fmtNum(results.length) })} · {MOD_KEY} K
          </span>
        </div>
      </div>
    </div>
  );
}
