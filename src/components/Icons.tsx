export type IconSize = 10 | 14 | 16 | 20;

export type IconId =
  | 'i-logo'
  | 'i-play'
  | 'i-pause'
  | 'i-prev'
  | 'i-next'
  | 'i-reset'
  | 'i-folder'
  | 'i-image'
  | 'i-gray'
  | 'i-value'
  | 'i-flip'
  | 'i-grid'
  | 'i-pin'
  | 'i-mini'
  | 'i-expand'
  | 'i-zen'
  | 'i-star'
  | 'i-reveal'
  | 'i-pass'
  | 'i-edit'
  | 'i-swap'
  | 'i-sun'
  | 'i-gear'
  | 'i-moon'
  | 'i-x'
  | 'i-alert'
  | 'i-clock'
  | 'i-shield'
  | 'i-frame'
  | 'i-panel-open'
  | 'i-panel-close'
  | 'i-chev-down'
  | 'i-check'
  | 'i-more'
  | 'i-plus'
  | 'i-opacity'
  | 'i-flip-v'
  | 'i-rotate'
  | 'i-eye-off'
  | 'i-keyboard'
  | 'i-download'
  | 'i-volume'
  | 'i-done'
  | 'i-win-min'
  | 'i-win-max'
  | 'i-win-restore'
  | 'i-win-close';

/** SVG sprite. Mounted once at the app root (tone filters live with the stage: they depend on the threshold). */
export function IconDefs() {
  return (
    <svg className="sprite" width="0" height="0" aria-hidden="true" focusable="false">
      <symbol id="i-logo" viewBox="0 0 24 24">
        <rect x="2" y="2" width="20" height="20" rx="5" className="logo-bg" />
        <circle cx="12" cy="12" r="6" className="logo-ring" />
        <path d="M12 8.5V12l2.2 1.4" className="logo-hand" />
      </symbol>
      <symbol id="i-play" viewBox="0 0 24 24">
        <path d="M8 5.5v13l10.5-6.5z" fill="currentColor" stroke="none" />
      </symbol>
      <symbol id="i-pause" viewBox="0 0 24 24">
        <rect x="6.5" y="5" width="4" height="14" rx="1" fill="currentColor" stroke="none" />
        <rect x="13.5" y="5" width="4" height="14" rx="1" fill="currentColor" stroke="none" />
      </symbol>
      <symbol id="i-prev" viewBox="0 0 24 24">
        <path d="M15 6l-6 6 6 6" />
      </symbol>
      <symbol id="i-next" viewBox="0 0 24 24">
        <path d="M9 6l6 6-6 6" />
      </symbol>
      <symbol id="i-reset" viewBox="0 0 24 24">
        <path d="M4 12a8 8 0 1 0 2.4-5.7" />
        <path d="M4 4v4h4" />
      </symbol>
      <symbol id="i-folder" viewBox="0 0 24 24">
        <path d="M3.5 7.5a2 2 0 0 1 2-2h4l2 2h7a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2z" />
      </symbol>
      <symbol id="i-image" viewBox="0 0 24 24">
        <rect x="3.5" y="4.5" width="17" height="15" rx="2" />
        <circle cx="9" cy="10" r="1.6" />
        <path d="M20.5 16l-5-5-8.5 8.5" />
      </symbol>
      <symbol id="i-gray" viewBox="0 0 24 24">
        <circle cx="12" cy="12" r="8" />
        <path d="M12 4a8 8 0 0 1 0 16z" fill="currentColor" />
      </symbol>
      {/* v4 A5: value = three stepped bands (light → mid → dark); never the grayscale half-disc. */}
      <symbol id="i-value" viewBox="0 0 24 24">
        <rect x="3.5" y="5.5" width="17" height="13" rx="1.5" />
        <path d="M9.17 5.5h5.66v13H9.17z" fill="currentColor" fillOpacity=".4" stroke="none" />
        <path d="M14.83 5.5H19a1.5 1.5 0 0 1 1.5 1.5v10a1.5 1.5 0 0 1-1.5 1.5h-4.17z" fill="currentColor" stroke="none" />
      </symbol>
      {/* v4 A5: flip = dotted mirror axis + two outlined triangles (flip-horizontal-2); no filled ⚠ shape. */}
      <symbol id="i-flip" viewBox="0 0 24 24">
        <path d="M3 7l5 5-5 5zM21 7l-5 5 5 5z" />
        <path d="M12 2v2M12 8v2M12 14v2M12 20v2" />
      </symbol>
      <symbol id="i-flip-v" viewBox="0 0 24 24">
        <path d="M17 3l-5 5-5-5zM17 21l-5-5-5 5z" />
        <path d="M2 12h2M8 12h2M14 12h2M20 12h2" />
      </symbol>
      <symbol id="i-rotate" viewBox="0 0 24 24">
        <path d="M20.5 12a8.5 8.5 0 1 1-2.5-6L20.5 8.5" />
        <path d="M20.5 3.5v5h-5" />
      </symbol>
      {/* Hide photo = photo frame struck through; must not echo the Zen eye. */}
      <symbol id="i-eye-off" viewBox="0 0 24 24">
        <path d="M20.5 16.5V6a1.5 1.5 0 0 0-1.5-1.5H8.5M3.5 7.5V18A1.5 1.5 0 0 0 5 19.5h12.5" />
        <path d="M3.5 15.5l4-4 3 3M14 11.5l1-1 5.5 5.5M3 3l18 18" />
      </symbol>
      <symbol id="i-keyboard" viewBox="0 0 24 24">
        <rect x="2.5" y="6" width="19" height="12" rx="2" />
        <path d="M6.5 10h.01M10 10h.01M14 10h.01M17.5 10h.01M7.5 14h9" />
      </symbol>
      <symbol id="i-download" viewBox="0 0 24 24">
        <path d="M12 4v11M7 10l5 5 5-5M5 20h14" />
      </symbol>
      <symbol id="i-volume" viewBox="0 0 24 24">
        <path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z" />
        <path d="M15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11" />
      </symbol>
      <symbol id="i-done" viewBox="0 0 24 24">
        <circle cx="12" cy="12" r="9" />
        <path d="M8 12.5l3 3 5-6" />
      </symbol>
      <symbol id="i-grid" viewBox="0 0 24 24">
        <rect x="4" y="4" width="16" height="16" rx="2" />
        <path d="M9.3 4v16M14.7 4v16M4 9.3h16M4 14.7h16" />
      </symbol>
      <symbol id="i-pin" viewBox="0 0 24 24">
        <path d="M15 4.5l4.5 4.5-1.5 1.5-2-.5-3.5 3.5.5 3.5-1.5 1.5-3.5-3.5L4 19l4-4-3.5-3.5L6 10l3.5.5L13 7l-.5-2z" />
      </symbol>
      <symbol id="i-mini" viewBox="0 0 24 24">
        <rect x="3" y="4" width="18" height="16" rx="2.5" />
        <rect x="12" y="12" width="7" height="6" rx="1.2" fill="currentColor" fillOpacity=".35" />
      </symbol>
      <symbol id="i-expand" viewBox="0 0 24 24">
        <path d="M14 4h6v6M10 20H4v-6M20 4l-7 7M4 20l7-7" />
      </symbol>
      {/* Zen = hide HUD (eye-off), not fullscreen corners (v3 §7) */}
      <symbol id="i-zen" viewBox="0 0 24 24">
        <path d="M10.6 5.1A9.7 9.7 0 0 1 12 5c5 0 8.5 4.3 9.5 7-.4 1-1.2 2.4-2.4 3.7M6.5 6.6C4.6 8 3.2 9.9 2.5 12c1 2.7 4.5 7 9.5 7 1.9 0 3.6-.6 5-1.5" />
        <path d="M9.9 9.9a3 3 0 0 0 4.2 4.2M3 3l18 18" />
      </symbol>
      <symbol id="i-star" viewBox="0 0 24 24">
        <path d="m12 3.5 2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8-4.3-4.1 5.9-.9Z" />
      </symbol>
      <symbol id="i-reveal" viewBox="0 0 24 24">
        <path d="M3 19V6a1 1 0 0 1 1-1h5l2 2h8a1 1 0 0 1 1 1v3" />
        <path d="M14 14h7v7M21 14l-8 8" />
      </symbol>
      <symbol id="i-pass" viewBox="0 0 24 24">
        <path d="M5 4l5.5 15 2.2-6.3L19 10.5Z" />
        <path d="M3 3l18 18" />
      </symbol>
      <symbol id="i-edit" viewBox="0 0 24 24">
        <path d="M4 20h4L19 9l-4-4L4 16Z" />
        <path d="M13.5 6.5l4 4" />
      </symbol>
      <symbol id="i-swap" viewBox="0 0 24 24">
        <path d="M7 4 3 8l4 4M3 8h14M17 20l4-4-4-4M21 16H7" />
      </symbol>
      <symbol id="i-sun" viewBox="0 0 24 24">
        <circle cx="12" cy="12" r="4" />
        <path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4" />
      </symbol>
      <symbol id="i-gear" viewBox="0 0 24 24">
        <circle cx="12" cy="12" r="3" />
        <path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z" />
      </symbol>
      <symbol id="i-moon" viewBox="0 0 24 24">
        <path d="M19.5 14.5A8 8 0 0 1 9.5 4.5a8 8 0 1 0 10 10z" />
      </symbol>
      <symbol id="i-x" viewBox="0 0 24 24">
        <path d="M6 6l12 12M18 6L6 18" />
      </symbol>
      <symbol id="i-alert" viewBox="0 0 24 24">
        <path d="M12 3.5l9.5 16.5h-19z" />
        <path d="M12 10v4.5M12 17.3v.2" />
      </symbol>
      <symbol id="i-clock" viewBox="0 0 24 24">
        <circle cx="12" cy="13" r="7.5" />
        <path d="M12 9v4l2.5 2M10 2.5h4" />
      </symbol>
      <symbol id="i-shield" viewBox="0 0 24 24">
        <path d="M12 3l7.5 3v5.5c0 4.5-3.2 8-7.5 9.5-4.3-1.5-7.5-5-7.5-9.5V6z" />
        <path d="M8.8 12l2.2 2.2 4.2-4.4" />
      </symbol>
      <symbol id="i-frame" viewBox="0 0 24 24">
        <rect x="3.5" y="4.5" width="17" height="15" rx="2" strokeDasharray="3 2.5" />
      </symbol>
      <symbol id="i-panel-open" viewBox="0 0 24 24">
        <rect x="3.5" y="4.5" width="17" height="15" rx="2" />
        <path d="M9 4.5v15M13 10l2 2-2 2" />
      </symbol>
      <symbol id="i-panel-close" viewBox="0 0 24 24">
        <rect x="3.5" y="4.5" width="17" height="15" rx="2" />
        <path d="M9 4.5v15M15 10l-2 2 2 2" />
      </symbol>
      <symbol id="i-chev-down" viewBox="0 0 24 24">
        <path d="M7 10l5 5 5-5" />
      </symbol>
      <symbol id="i-check" viewBox="0 0 24 24">
        <path d="M5 12.5l4.5 4.5L19 7.5" />
      </symbol>
      <symbol id="i-more" viewBox="0 0 24 24">
        <path d="M6 12h.01M12 12h.01M18 12h.01" strokeWidth="3" />
      </symbol>
      <symbol id="i-plus" viewBox="0 0 24 24">
        <path d="M12 5v14M5 12h14" />
      </symbol>
      {/* Opacity = transparency checkerboard; must not echo the grayscale half-disc (v3 polish #3). */}
      <symbol id="i-opacity" viewBox="0 0 24 24">
        <rect x="4" y="4" width="16" height="16" rx="1" />
        <path
          d="M4 4h4v4H4zM12 4h4v4h-4zM8 8h4v4H8zM16 8h4v4h-4zM4 12h4v4H4zM12 12h4v4h-4zM8 16h4v4H8zM16 16h4v4h-4z"
          fill="currentColor"
          fillOpacity=".5"
          stroke="none"
        />
      </symbol>
      {/* Windows 11 caption glyphs: 10×10 box, 1px strokes */}
      <symbol id="i-win-min" viewBox="0 0 10 10">
        <path d="M0 5.5h10" />
      </symbol>
      <symbol id="i-win-max" viewBox="0 0 10 10">
        <rect x="0.5" y="0.5" width="9" height="9" rx="1" />
      </symbol>
      <symbol id="i-win-restore" viewBox="0 0 10 10">
        <rect x="0.5" y="2.5" width="7" height="7" rx="1" />
        <path d="M2.5 2.5V1.5a1 1 0 0 1 1-1h5a1 1 0 0 1 1 1v5a1 1 0 0 1-1 1h-1" />
      </symbol>
      <symbol id="i-win-close" viewBox="0 0 10 10">
        <path d="M0.5 0.5l9 9M9.5 0.5l-9 9" />
      </symbol>
    </svg>
  );
}

export function Ico({ id, size = 16, className }: { id: IconId; size?: IconSize; className?: string }) {
  return (
    <svg className={`ico ico-${size}${className ? ` ${className}` : ''}`} aria-hidden="true" focusable="false">
      <use href={`#${id}`} />
    </svg>
  );
}
