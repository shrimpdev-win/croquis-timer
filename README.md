<div align="center">

<img src="docs/icon.svg" width="112" alt="Croquis Timer icon">

# Croquis Timer

A free, offline desktop timer for gesture and figure drawing practice with reference photos from your own folders.

[![Download — shrimpdev.win](https://img.shields.io/badge/Download-shrimpdev.win-FF7A59)](https://shrimpdev.win/en/programs/croquis-timer/)
[![Checks](https://github.com/shrimpdev-win/croquis-timer/actions/workflows/check.yml/badge.svg)](https://github.com/shrimpdev-win/croquis-timer/actions/workflows/check.yml)
[![License: GPL-3.0-only](https://img.shields.io/badge/license-GPL--3.0--only-blue)](LICENSE)
[![Version](https://img.shields.io/badge/version-1.0.0-informational)](https://shrimpdev.win/en/programs/croquis-timer/)
![Platform](https://img.shields.io/badge/platform-Windows%2010%20%7C%2011-lightgrey)
![Stack](https://img.shields.io/badge/stack-Tauri%202%20%C2%B7%20React%2019-24C8DB)
![Languages](https://img.shields.io/badge/UI-%ED%95%9C%EA%B5%AD%EC%96%B4%20%C2%B7%20English%20%C2%B7%20%E6%97%A5%E6%9C%AC%E8%AA%9E%20%C2%B7%20%E7%AE%80%E4%BD%93%E4%B8%AD%E6%96%87-lightgrey)

**[Official Website & Windows Download (shrimpdev.win)](https://shrimpdev.win/en/programs/croquis-timer/)**

**English** | [한국어](README.ko.md)

</div>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/main-dark.png">
  <img src="docs/screenshots/main-light.png" alt="Croquis Timer running the 27-minute standard class">
</picture>

<sub>The wooden mannequin images in the screenshots are original sample artwork made for this project.</sub>

## Download and install

Get the Windows 10/11 installer from the official site:

- English: https://shrimpdev.win/en/programs/croquis-timer/
- 한국어: https://shrimpdev.win/ko/programs/croquis-timer/
- 日本語: https://shrimpdev.win/ja/programs/croquis-timer/
- 简体中文: https://shrimpdev.win/zh/programs/croquis-timer/

The installer sets the app up for the current user (no administrator rights needed). On first launch you see an empty canvas with the sidebar open. Choose a folder or drop image files on the window, then press play.

| Value comparison | ⚙ Settings |
|---|---|
| ![Original and grayscale side by side](docs/screenshots/value-compare.png) | ![Language, theme, sound and shortcuts in one panel](docs/screenshots/settings.png) |

## Features

- **Your own photos, nothing uploaded.** Pick a whole folder (with or without subfolders) or individual files. JPEG, PNG, WebP, GIF, BMP and AVIF are supported. Natural sort puts `pose_2.jpg` before `pose_10.jpg`.
- **Single timer or class.** 30 s / 1 min / 2 min / 5 min presets or any custom time from 5 s to 99:59. A class chains up to six stages; the built-in 27-minute standard class runs 30 s × 6 → 1 min × 6 → 2 min × 4 → 5 min × 2 (18 cards).
- **Breathing room.** A 3-second start countdown, optional prep time between cards with a blurred preview of the next photo, a stage-change banner, and ↑ / ↓ to add or remove 15 s on the current card.
- **See the values.** Press **V** to put the original next to a value study that cycles grayscale → 2-tone notan → 3-tone → 5-tone, with an adjustable threshold. Grayscale, horizontal/vertical flip, 90° rotation, four grid overlays and zoom up to 800 % are one key away.
- **Unseen first.** In shuffle mode, photos you have not seen in the last 7 days come first. Press **X** to hide a photo from the folder without deleting the file.
- **Mini window.** **M** switches to a small always-on-top window (default 304 × 424) you can park next to your drawing app, with opacity, frameless mode and click-through lock on Windows.
- **Session recap.** Finishing a class shows time, cards, stage bars, favorites, a 7-day practice strip and your streak. Save a 1080 × 1080 share card that contains no photos.
- **Tablet-friendly global shortcuts.** Optional system-wide keys work while your drawing app has focus. A **Tablet F13–F19** preset maps directly to ExpressKeys-style buttons.
- **Four UI languages.** 한국어, English, 日本語 and 简体中文, chosen in ⚙ Settings and remembered.

## Shortcuts

Press **?** (or **Shortcuts** in ⚙ Settings) to see every in-app and global shortcut.

| Key | Action |
|---|---|
| Space / double-click canvas | Play / pause |
| ← / → | Previous / next card |
| ↑ / ↓ | +15 s / −15 s on this card |
| R | Restart this card |
| X / Delete | Hide this photo from the folder |
| G / V / F / O | Grayscale / value compare / flip / cycle grid |
| Shift+F / Q / E | Flip vertical / rotate left / rotate right |
| + / − / Ctrl+wheel | Zoom (50–800 %) |
| 1 / 0 | 100 % / reset zoom and position |
| B / M / Z | Sidebar / mini window / focus mode |
| S | Favorite this photo |
| Ctrl+O | Choose folder |

Global shortcuts are off by default. Turn them on in ⚙ Settings.

| Action | Default | Tablet F13–F19 |
|---|---|---|
| Play / pause | Ctrl+Shift+F9 | F13 |
| Previous card | Ctrl+Shift+F10 | F14 |
| Next card | Ctrl+Shift+F11 | F15 |
| Mini window click-through | Ctrl+Shift+F12 | F16 |
| Favorite | Ctrl+Shift+S | F17 |
| Restart card | Ctrl+Shift+R | F18 |
| +30 s | Ctrl+Shift+Up | F19 |

## Build from source

Built with React 19, TypeScript, Vite, Vitest and Tauri 2.

- Node.js 22+ and npm
- Rust stable (MSVC toolchain) and Microsoft WebView2 on Windows
- Edge or Chromium for the browser-based regression checks (`CHROMIUM_PATH` overrides the path)

```powershell
npm ci
npm run dev          # browser preview
npm run tauri dev    # desktop app
```

```powershell
npm run lint:tokens
npm test
npm run build
cargo test --manifest-path src-tauri/Cargo.toml --lib
npm run tauri build  # NSIS and MSI installers
```

## Privacy

Photos are read on your PC and never uploaded. Settings, recent sources and practice history stay in the local app data folder. The app makes no network requests.

## License

Copyright © 2026 shrimpdev.

Released under the [GNU General Public License v3.0 only](LICENSE). The bundled Pretendard typeface is licensed under the [SIL Open Font License 1.1](src/assets/fonts/OFL.txt).
