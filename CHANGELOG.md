# Changelog

All notable changes to Croquis Timer are listed here. Installers are published on [shrimpdev.win](https://shrimpdev.win/en/programs/croquis-timer/).

## [1.1.0] - 2026-12-26

Apple-grade V5 interface redesign, new Artist Nib × Chronometer app icon, and Modern Custom WebView2 Setup.

### Added
- **48px Precision Top Ribbon & zero-chrome Deference canvas**: Replaced the permanent 272px sidebar and bottom control bar with a compact Regular Glass top ribbon, live 2px GPU `scaleX` progress bar, and full-window reference photo canvas.
- **`0ms` Spotlight command bar (`Ctrl+K` / `⌘K`)**: Instant zero-delay command palette supporting Hangul initial-consonant search (`ㅎㅂ`, `ㄱㄹㄷ`, `ㅈㅇ`) and bilingual Korean/English fuzzy search across library, timer/class, view tools, and settings.
- **On-demand Liquid Glass popovers & lightweight Library mini gallery**: Library popover with a bounded 24-card sliding-window thumbnail grid, preview panel, broken-image isolation, and instant stage jump; Master Timer & Class popover (sliding `[Single | Class]` segment, proportional stage bar, Apple Inset Grouped inline stage editor); View Tools popover (20px HIG hit-target filled-track sliders); and consolidated Settings popover with Always-on-Top access on narrow windows.
- **Redesigned v2 app icon & brand mark**: Artist nib × terracotta chronometer arc on a beveled obsidian squircle (`docs/icon.svg`, 7-layer `icon.ico`, and dedicated small-size optical master for ≤44px clarity).
- **Modern Custom WebView2 Setup builder (`installer/` + `scripts/build-windows-setup.ps1`)**: PerMonitorV2 DPI-aware, dark/light-adaptive, Korean/English setup wizard wrapping the SHA-256 and `FileId`-verified NSIS payload with optional Windows sign-in autostart and Desktop shortcut controls, automatic NSIS fallback when WebView2 is unavailable, and strict allowlisted silent flags.

### Changed
- **2-Layer Liquid Glass & WCAG AA color system**: Updated Dark Obsidian Studio (`#0B0C0E`) and Light Warm Alabaster (`#F5F5F7`) themes with Sanguine Terracotta accents, concentric corner radii, `prefers-reduced-transparency` / `prefers-reduced-motion` / `forced-colors` support, and stricter `npm run lint:tokens` motion/blur checks.
- **Gallery-style onboarding & unified mini window**: Streamlined empty state with the new brand mark and Inset Grouped recent folders; aligned mini PiP window, prep overlay, and warmed tooltips (`400ms` → `0ms`) with V5 visual and motion language.
- **Updated multilingual UI & documentation**: Synced V5 and mini-gallery strings across 한국어, English, 日本語, and 简体中文 and refreshed optimized bilingual README screenshots including the mini gallery and cogwheel settings icon.

### Fixed
- **Settings cogwheel icon & tooltip polish**: Replaced the radial `#i-gear` icon with a distinct closed 8-tooth cogwheel, fixed inverted `Pin` tooltip labels, and added `:focus-visible` alignment for edge-anchored tooltips.
- **Popover, shortcut, and modal reliability**: Fixed `.timer-readout` second-click toggle conflict, closed `MasterPopover` cleanly before opening the class-to-single confirmation modal, eliminated `00:00` custom-duration input desync, disabled `Add stage` at the 6-stage cap, isolated single-key stage shortcuts while popovers are open, restored v5 modal CSS classes for Recap/Shortcuts dialogs, and added transient lock retries for installer temp-payload cleanup while preserving `InvalidData` TOCTOU aborts.

## [1.0.0] - 2026-12-11

First public release.

### Added
- Practice with photos from your own folders or selected files (JPEG, PNG, WebP, GIF, BMP, AVIF), shuffle or natural-order, with "unseen first" and per-folder hiding.
- Single timer presets (30 s, 1, 2, 5 min) and custom times; classes of up to six stages, including the 27-minute standard class (18 cards) and a 10-minute warm-up.
- Start countdown, prep time between cards, stage-change banner and ±15 s adjustments.
- Value comparison (grayscale, 2-tone notan, 3-tone, 5-tone), grayscale view, flips, 90° rotation, grid overlays and zoom.
- Always-on-top mini window with opacity, frameless mode and click-through lock on Windows.
- Session recap with streaks and a photo-free share card.
- Optional global shortcuts with a Tablet F13–F19 preset.
- ⚙ Settings panel for language (한국어, English, 日本語, 简体中文), theme, sound and shortcuts; sidebar with Practice and View tabs.
