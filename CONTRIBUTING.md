# Contributing to ImgLingo

Thank you for considering contributing to **ImgLingo**! We welcome bug reports, feature suggestions, language/OCR improvements, and pull requests.

## Quick Setup

```bash
git clone https://github.com/caTTo1in/imglingo.git
cd imglingo
npm install
npm run dev
```

Load `.output/chrome-mv3-dev` (or run `npm run build` and load `.output/chrome-mv3`) in `chrome://extensions/` with Developer Mode enabled.

## Codebase Guidelines

- **`src/core/`** must remain framework-agnostic (no `chrome.*` extension APIs) so it can be unit tested cleanly with Vitest and reused outside the browser extension.
- **`src/entrypoints/`** contains the Chrome/Firefox MV3 extension shell (`background.ts`, `offscreen/`, `content/`, `popup/`).
- Keep user-facing strings localized in **`src/utils/i18n.ts`** (both English and Chinese).

## Before Submitting a Pull Request

Please verify all checks pass locally:

```bash
npm run typecheck
npm run test
npm run build
```

If you add a new visual rendering heuristic, OCR filter rule, or language helper, please include unit tests in `tests/core.test.ts`.
