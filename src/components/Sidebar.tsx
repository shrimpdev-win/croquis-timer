import { useCallback, useEffect, useRef, useState } from 'react';
import { useT } from '../i18n';
import type { CroquisApp } from './shared';
import { LibrarySection } from './sidebar/LibrarySection';
import { SidebarFooter } from './sidebar/SidebarFooter';
import { ViewSection } from './sidebar/ViewSection';
import { TimerPanel } from './TimerPanel';
import { IconButton } from './ui/IconButton';
import { Segmented } from './ui/Segmented';

type SidebarTab = 'practice' | 'view';
const TAB_KEY = 'croquis_sidebar_tab';
const readTab = (): SidebarTab => {
  try {
    return localStorage.getItem(TAB_KEY) === 'view' ? 'view' : 'practice';
  } catch {
    return 'practice';
  }
};

interface SidebarProps {
  app: CroquisApp;
  /** docked = grid column (≥880); overlay = floating panel + scrim (720–879) */
  mode: 'docked' | 'overlay';
  visible: boolean;
  onDismiss: () => void;
}

/**
 * v4 A3: no mask fade (it half-erased headers). Instead the footer "covers" the list with a shadow
 * whenever content continues underneath it — `.sb-scroll.is-more-bottom + .sb-footer`.
 */
function useMoreBelow() {
  const ref = useRef<HTMLDivElement>(null);
  const [more, setMore] = useState(false);
  const measure = useCallback(() => {
    const el = ref.current;
    if (el) setMore(el.scrollTop + el.clientHeight < el.scrollHeight - 2);
  }, []);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    measure();
    const ro = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(measure);
    ro?.observe(el);
    // Content height changes (class steps, conditional rows) without the box resizing.
    const mo = typeof MutationObserver === 'undefined' ? null : new MutationObserver(measure);
    mo?.observe(el, { childList: true, subtree: true });
    let raf = 0;
    const onScroll = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(measure);
    };
    el.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      cancelAnimationFrame(raf);
      el.removeEventListener('scroll', onScroll);
      ro?.disconnect();
      mo?.disconnect();
    };
  }, [measure]);
  return { ref, more };
}

/** Zone 2 — 272 workspace sidebar. Never auto-closes after picking a folder. */
export function Sidebar({ app, mode, visible, onDismiss }: SidebarProps) {
  const { t } = useT();
  return (
    <>
      {mode === 'overlay' && visible && <div className="scrim" onClick={onDismiss} aria-hidden="true" />}
      <aside
        className={`sidebar sidebar-${mode}${visible ? ' is-visible' : ''}`}
        aria-label={t('a11y.sidebar')}
        aria-hidden={!visible}
        inert={!visible}
      >
        {/* D18: a hidden sidebar renders nothing, so no per-tick work (path compare, routine totals). */}
        {visible && <SidebarBody app={app} overlay={mode === 'overlay'} onDismiss={onDismiss} />}
      </aside>
    </>
  );
}

function SidebarBody({ app, overlay, onDismiss }: { app: CroquisApp; overlay: boolean; onDismiss: () => void }) {
  const { t } = useT();
  const { ref, more } = useMoreBelow();
  // 2026-12-09 (시안 4 + ⚙): two tabs — practice (photos + timer) and view. App-wide settings moved to ⚙.
  const [tab, setTabState] = useState<SidebarTab>(readTab);
  const setTab = useCallback((next: SidebarTab) => {
    setTabState(next);
    try {
      localStorage.setItem(TAB_KEY, next);
    } catch {
      /* private mode: tab just isn't remembered */
    }
  }, []);
  // "Edit stages" from elsewhere must land on the class editor even when the View tab is showing.
  const focusTick = app.classEditorFocusTick;
  const seenTick = useRef(focusTick); // only a NEW request switches tabs, not a remount
  useEffect(() => {
    if (focusTick === seenTick.current) return;
    seenTick.current = focusTick;
    setTab('practice');
  }, [focusTick, setTab]);
  useEffect(() => {
    ref.current?.scrollTo({ top: 0 });
  }, [tab, ref]);
  return (
    <>
      {overlay && (
        <div className="sb-overlay-head">
          <span className="sb-title">{t('a11y.sidebar')}</span>
          <IconButton icon="i-x" size={28} label={t('titlebar.closeSidebar')} shortcut="Esc" tipAlign="end" onClick={onDismiss} />
        </div>
      )}
      <div className="sb-tabs">
        <Segmented<SidebarTab>
          label={t('a11y.sidebar')}
          value={tab}
          onChange={setTab}
          options={[
            { value: 'practice', label: t('sidebar.tabPractice') },
            { value: 'view', label: t('sidebar.tabView') },
          ]}
        />
      </div>
      <div ref={ref} className={`sb-scroll${more ? ' is-more-bottom' : ''}`} data-tab={tab}>
        {tab === 'practice' ? (
          <>
            <LibrarySection app={app} />
            <section className="sb-section" aria-labelledby="sb-timer" data-section="timer">
              <div className="sb-head">
                <h2 id="sb-timer" className="sb-title">
                  {t('timer.section')}
                </h2>
              </div>
              <TimerPanel app={app} variant="sidebar" />
            </section>
          </>
        ) : (
          <ViewSection app={app} />
        )}
      </div>
      <SidebarFooter />
    </>
  );
}

