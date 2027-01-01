# XtMapper browser prototype

The browser prototype is being migrated to React, TypeScript and Vite. The Android application remains Kotlin; this toolchain applies only to the browser prototype.

## Development

From the repository root:

```bash
cd prototypes
npm install
npm run dev
```

## Validation and production build

```bash
npm run typecheck
npm run build
npm run test:e2e
```

Vite builds the Workbench and Main Activity entry points into `dist/`. GitHub Actions publishes that output to GitHub Pages.

## Structure

- `src/xtr/keymapper/activity/`: app-like screens and Activity entry components.
- `src/xtr/keymapper/data/`: app catalog, models and repositories.
- `src/xtr/keymapper/service/`: browser-side service simulations.
- `src/xtr/keymapper/desktop/`: Virtual Desktop window state and interactions.
- `src/xtr/keymapper/hardware/`: browser-visible HID and Gamepad APIs.
- `src/xtr/keymapper/prototype/`: Workbench and simulation controls.
- `public/legacy/`: the previous HTML/JavaScript prototype preserved during migration.
- `tests/`: browser regression tests.

The React Workbench now uses the full device catalog, portrait/landscape mockup frames with a CSS fallback, responsive viewport fitting, parent/iframe touch-gesture cancellation, and configurable App Picker loading/error/empty states. Main Activity screens are split into lazy-loaded route chunks. The previous HTML/JavaScript prototype remains available at `/legacy/` as a regression reference and fallback while remaining legacy-only test utilities are retired.

### Performance guardrails

The production build splits Main Activity destinations into on-demand chunks and loads only the selected device mockup asset. The build also enforces a JavaScript bundle budget of 70 KB gzip per chunk and 140 KB gzip total, so future UI additions cannot silently turn the prototype back into a monolithic page.

### Device preview and Virtual Desktop behavior

- Device mockup artwork is loaded from its original Mobile FIRST source page. The Workbench links to the source and displays a labelled CSS fallback if the remote image is unavailable; the image files are not redistributed in this repository.
- The embedded Main Activity remains mounted when a mockup image loads or fails, preserving its state.
- Virtual Desktop windows are clamped and resized when the workspace changes. Re-launching an app restores its existing minimized window instead of creating a duplicate.
- Playwright regression coverage includes mobile profile launch, workspace resize, window move/resize, maximize/restore, fullscreen/escape and mockup image failure.
