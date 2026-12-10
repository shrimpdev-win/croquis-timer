# Contributing

Thanks for your interest in Croquis Timer.

- **Bugs and ideas:** open an issue with the app version, Windows version and steps to reproduce. Screenshots help; please do not attach personal photos.
- **Pull requests:** keep each change focused. Before opening one, run:

  ```powershell
  npm ci
  npm run lint:tokens
  npm test
  npm run build
  cargo test --manifest-path src-tauri/Cargo.toml --lib
  ```

- **UI text:** every string lives in `src/i18n/locales/` for all four languages (ko, en, ja, zh). Add new keys to all of them.
- **Styling:** use the design tokens in `src/styles/tokens.css`; `npm run lint:tokens` rejects raw pixel and color values.

By contributing you agree that your contribution is licensed under GPL-3.0-only.
