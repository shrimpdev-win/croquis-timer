import { useCallback, useEffect, useRef, useState } from 'react';
import { useT, type MessageKey } from '../i18n';
import { syncNativeGlobalShortcuts } from '../lib/tauriBridge';
import {
  DEFAULT_GLOBAL_SHORTCUTS,
  EXPRESSKEY_GLOBAL_SHORTCUTS,
  GLOBAL_SHORTCUT_ACTIONS,
  type GlobalShortcutAction,
  type GlobalShortcutBindings,
} from '../types/croquis';
import { MOD_KEY, type CroquisApp } from './shared';
import { Button } from './ui/Button';
import { IconButton } from './ui/IconButton';
import { Kbd } from './ui/Kbd';
import { Modal } from './ui/Modal';
import { Switch } from './ui/Switch';

/** In-app keys. Key caps are language-neutral; descriptions come from i18n. */
const APP_KEYS: ReadonlyArray<{ keys: string; desc: MessageKey }> = [
  { keys: `${MOD_KEY}+K`, desc: 'spotlight.title' },
  { keys: 'Space', desc: 'shortcuts.play' },
  { keys: '← →', desc: 'shortcuts.prevNext' },
  { keys: 'R', desc: 'shortcuts.reset' },
  { keys: '↑ ↓', desc: 'shortcuts.extend' },
  { keys: 'S', desc: 'shortcuts.bookmark' },
  { keys: 'X / Del', desc: 'shortcuts.exclude' },
  { keys: 'G', desc: 'shortcuts.gray' },
  { keys: 'V', desc: 'shortcuts.compare' },
  { keys: 'F / H', desc: 'shortcuts.flip' },
  { keys: 'Shift+F', desc: 'shortcuts.flipV' },
  { keys: 'Q / E', desc: 'shortcuts.rotate' },
  { keys: 'O', desc: 'shortcuts.grid' },
  { keys: '+ / −', desc: 'shortcuts.zoomKeys' },
  { keys: 'Ctrl + ↕', desc: 'shortcuts.zoom' },
  { keys: '1', desc: 'shortcuts.zoom100' },
  { keys: '0', desc: 'shortcuts.resetView' },
  { keys: 'Space', desc: 'shortcuts.panSpace' },
  { keys: '×2', desc: 'shortcuts.doubleClickPlay' },
  { keys: 'M', desc: 'shortcuts.mini' },
  { keys: 'Z', desc: 'shortcuts.zen' },
  { keys: 'B', desc: 'ribbon.timerSettings' },
  { keys: `${MOD_KEY}+O`, desc: 'shortcuts.open' },
  { keys: '?', desc: 'shortcuts.openSheet' },
  { keys: 'Esc', desc: 'shortcuts.esc' },
];

const MODIFIERS = new Set(['Control', 'Shift', 'Alt', 'Meta', 'AltGraph', 'OS']);
/** Keys that are safe to bind without a modifier (tablet ExpressKeys, rarely-used system keys). */
const BARE_OK = /^(?:F(?:[1-9]|1\d|2[0-4])|Pause|ScrollLock|MediaPlayPause|MediaStop|MediaTrackNext|MediaTrackPrevious)$/;

/** KeyboardEvent → accelerator string in the Rust parser's grammar ("Ctrl+Shift+F9", "F13", "Alt+Right"). */
/**
 * Mirrors `shortcuts.rs::parse_shortcut_str`: without Ctrl / Alt / Win only BARE_OK keys are allowed
 * (Shift alone would still steal typing in other apps). Returns null for a lone modifier or unknown key;
 * `valid: false` means "recognised, but the Rust side would refuse it" so the sheet can show why.
 */
export function accelFromEvent(e: KeyboardEvent): { accel: string; valid: boolean } | null {
  if (MODIFIERS.has(e.key)) return null;
  const c = e.code;
  let key: string | null = null;
  if (/^Key[A-Z]$/.test(c)) key = c.slice(3);
  else if (/^Digit\d$/.test(c)) key = c.slice(5);
  else if (/^F\d{1,2}$/.test(c)) key = c;
  else if (/^Numpad\d$/.test(c)) key = c;
  else if (c.startsWith('Arrow')) key = c.slice(5);
  else if (['Space', 'Pause', 'ScrollLock', 'Insert', 'Delete', 'Home', 'End', 'PageUp', 'PageDown', 'Enter', 'Backspace', 'Tab',
    'Minus', 'Equal', 'BracketLeft', 'BracketRight', 'Backslash', 'Semicolon', 'Quote', 'Comma', 'Period', 'Slash', 'Backquote',
    'NumpadAdd', 'NumpadSubtract', 'NumpadMultiply', 'NumpadDivide', 'NumpadDecimal',
    'MediaPlayPause', 'MediaStop', 'MediaTrackNext', 'MediaTrackPrevious'].includes(c)) key = c;
  if (!key) return null;
  const mods = [e.ctrlKey && 'Ctrl', e.altKey && 'Alt', e.shiftKey && 'Shift', e.metaKey && 'Super'].filter(Boolean) as string[];
  const strong = e.ctrlKey || e.altKey || e.metaKey;
  return { accel: [...mods, key].join('+'), valid: strong || BARE_OK.test(key) };
}

/**
 * v4 B8 — `?` sheet. Left: in-app keys. Right: the 7 OS-wide actions, each row click-to-capture.
 * Capture listens in the window CAPTURE phase and swallows the event, so the controller never sees it.
 */
export function ShortcutsModal({ app }: { app: CroquisApp }) {
  const { t } = useT();
  const [capturing, setCapturing] = useState<GlobalShortcutAction | null>(null);
  const [rejected, setRejected] = useState<string | null>(null);
  const failed = new Map(app.globalShortcutFailures.map((f) => [f.action, f]));
  const latest = useRef(app);
  latest.current = app;

  /*
   * A combo that is registered with the OS never reaches the webview (RegisterHotKey eats it), so while
   * capturing, the native keys are unregistered — without touching the saved preference or toasting.
   * Every exit that does not hand a NEW binding to the controller (which re-syncs itself) re-registers.
   */
  const suspended = useRef(false);
  const resume = useCallback(() => {
    if (!suspended.current) return;
    suspended.current = false;
    const a = latest.current;
    if (a.globalShortcuts) void syncNativeGlobalShortcuts(true, a.globalShortcutBindings).catch(() => undefined);
  }, []);
  const handOff = () => {
    suspended.current = false; // the controller call that follows syncs with the final bindings
    setCapturing(null);
  };
  const applyPreset = (preset: 'default' | 'expresskey', next: GlobalShortcutBindings) => {
    const cur = latest.current.globalShortcutBindings;
    // Same as now → the controller has nothing to save and will not re-sync, so `resume` must.
    if (GLOBAL_SHORTCUT_ACTIONS.some((a) => cur[a] !== next[a])) handOff();
    else setCapturing(null);
    void latest.current.applyGlobalShortcutPreset(preset);
  };

  useEffect(() => {
    if (!capturing || suspended.current || !latest.current.globalShortcuts) return;
    suspended.current = true;
    void syncNativeGlobalShortcuts(false, latest.current.globalShortcutBindings).catch(() => undefined);
  }, [capturing]);
  useEffect(() => {
    if (!capturing) resume();
  }, [capturing, resume]);
  useEffect(() => () => resume(), [resume]);
  // The sheet can close (×, scrim, `?`) mid-capture: never leave the capture listener running.
  useEffect(() => {
    if (!app.shortcutsModalOpen) setCapturing(null);
  }, [app.shortcutsModalOpen]);

  // Clear the struck-out combo only when the capture target changes — not on every controller re-render
  // (the toast tick re-rendered `app` and wiped it ~1s later; ux-loop re-score).
  useEffect(() => setRejected(null), [capturing]);
  useEffect(() => {
    if (!capturing) return;
    const onKey = (e: KeyboardEvent) => {
      e.preventDefault();
      e.stopImmediatePropagation();
      if (e.key === 'Escape') {
        setCapturing(null);
        return;
      }
      const got = accelFromEvent(e);
      if (!got) return; // lone modifier / unknown key: keep listening
      if (!got.valid) {
        setRejected(got.accel); // e.g. "Shift+K" — shown struck in red, still listening
        return;
      }
      const cur = latest.current.globalShortcutBindings;
      const changes =
        cur[capturing] !== got.accel &&
        !GLOBAL_SHORTCUT_ACTIONS.some((a) => a !== capturing && cur[a].toLowerCase() === got.accel.toLowerCase());
      if (changes) handOff();
      else setCapturing(null); // same key / clash: controller only toasts, so `resume` re-registers
      void latest.current.setGlobalShortcutBinding(capturing, got.accel);
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [capturing]);

  if (!app.shortcutsModalOpen) return null;
  const close = () => {
    if (capturing) setCapturing(null);
    else app.setShortcutsModalOpen(false);
  };

  return (
    <Modal fixed onClose={close} label={t('shortcuts.sheetTitle')} className="sheet">
      <header className="sheet-head">
        <h2 className="modal-title">{t('shortcuts.sheetTitle')}</h2>
        <IconButton icon="i-x" size={28} label={t('recap.close')} shortcut="Esc" tipAlign="end" onClick={() => app.setShortcutsModalOpen(false)} />
      </header>
      <div className="sheet-cols">
        <section className="sheet-col" aria-labelledby="sheet-app">
          <h3 id="sheet-app" className="sheet-section-title">
            {t('shortcuts.appSection')}
          </h3>
          <dl className="keys">
            {APP_KEYS.map((s) => (
              <div key={s.desc} className="keys-row">
                <dt>
                  <Kbd>{s.keys}</Kbd>
                </dt>
                <dd title={t(s.desc)}>{t(s.desc)}</dd>
              </div>
            ))}
          </dl>
        </section>
        <section className="sheet-col" aria-label={t('shortcuts.globalSection')}>
          <Switch
            label={t('shortcuts.globalToggle')}
            checked={app.globalShortcuts}
            onChange={(v) => {
              handOff();
              void app.setGlobalShortcuts(v);
            }}
          />
          {/* ux-loop #6: rows stay editable while the switch is off — say why nothing happens yet. */}
          {!app.globalShortcuts && <p className="sheet-hint" role="note">{t('shortcuts.globalOffHint')}</p>}
          <ul className="binds" aria-disabled={!app.globalShortcuts}>
            {GLOBAL_SHORTCUT_ACTIONS.map((a) => {
              const fail = failed.get(a);
              const on = capturing === a;
              return (
                <li key={a} className={`bind-row${fail ? ' is-failed' : ''}`}>
                  <span className="bind-label">{t(`shortcuts.action.${a}` as MessageKey)}</span>
                  <button
                    type="button"
                    className={`bind-key${on ? ' is-capturing' : ''}`}
                    aria-pressed={on}
                    title={fail ? t('toast.shortcutConflict', { shortcut: fail.shortcut }) : undefined}
                    onClick={() => setCapturing(on ? null : a)}
                  >
                    {on ? (
                      <>
                        {rejected && <Kbd className="is-rejected">{rejected}</Kbd>}
                        <span className="bind-wait" aria-live="polite">{t('shortcuts.pressKey')}</span>
                      </>
                    ) : (
                      <Kbd>{app.globalShortcutBindings[a]}</Kbd>
                    )}
                    {fail && !on && <span className="bind-fail" aria-label={fail.reason}>!</span>}
                  </button>
                </li>
              );
            })}
          </ul>
          {/* ux-loop #4: Shift+K was only struck through — give the rule. */}
          {capturing && rejected && (
            <p className="sheet-hint is-warn" role="alert">
              {t('shortcuts.needsModifier')}
            </p>
          )}
          <div className="sheet-presets">
            <Button size="sm" variant="secondary" onClick={() => applyPreset('default', DEFAULT_GLOBAL_SHORTCUTS)}>
              {t('shortcuts.presetDefault')}
            </Button>
            <Button size="sm" variant="secondary" onClick={() => applyPreset('expresskey', EXPRESSKEY_GLOBAL_SHORTCUTS)}>
              {t('shortcuts.presetExpress')}
            </Button>
          </div>
        </section>
      </div>
    </Modal>
  );
}
