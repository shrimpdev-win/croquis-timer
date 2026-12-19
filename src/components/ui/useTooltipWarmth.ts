import { useEffect } from 'react';

/** How long the tooltip system stays "warm" after the pointer leaves a tipped control. */
const COOL_DOWN_MS = 450;
/** Matches `--tip-delay-cold`: after the first tooltip has shown, neighbours appear at once. */
const WARM_UP_MS = 400;

/**
 * Smart instant-chaining tooltips (Emil Kowalski / macOS): the first tooltip waits 400ms, but while the
 * pointer keeps moving across tipped controls the next ones appear in 0ms. The CSS reads
 * `:root[data-tip-warm]` to drop `--tip-delay` to 0 and skip the fade.
 */
export function useTooltipWarmth(): void {
  useEffect(() => {
    const root = document.documentElement;
    let warmTimer: ReturnType<typeof setTimeout> | undefined;
    let coolTimer: ReturnType<typeof setTimeout> | undefined;
    const tipOf = (target: EventTarget | null) => (target instanceof Element ? target.closest('.has-tip[data-tip]') : null);
    const over = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse' && e.pointerType !== 'pen') return;
      if (!tipOf(e.target)) return;
      clearTimeout(coolTimer);
      if (root.dataset.tipWarm) return;
      clearTimeout(warmTimer);
      warmTimer = setTimeout(() => {
        root.dataset.tipWarm = '1';
      }, WARM_UP_MS);
    };
    const out = (e: PointerEvent) => {
      if (!tipOf(e.target) || tipOf(e.relatedTarget)) return;
      clearTimeout(warmTimer);
      clearTimeout(coolTimer);
      coolTimer = setTimeout(() => {
        delete root.dataset.tipWarm;
      }, COOL_DOWN_MS);
    };
    const reset = () => {
      clearTimeout(warmTimer);
      clearTimeout(coolTimer);
      delete root.dataset.tipWarm;
    };
    document.addEventListener('pointerover', over, true);
    document.addEventListener('pointerout', out, true);
    document.addEventListener('pointerdown', reset, true);
    window.addEventListener('blur', reset);
    return () => {
      reset();
      document.removeEventListener('pointerover', over, true);
      document.removeEventListener('pointerout', out, true);
      document.removeEventListener('pointerdown', reset, true);
      window.removeEventListener('blur', reset);
    };
  }, []);
}
