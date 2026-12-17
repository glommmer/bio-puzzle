# Bio Puzzle v2.1

TypeScript + Vite + Capacitor mobile puzzle roguelike.

## Commands

```bash
npm install --legacy-peer-deps
npm run dev
npm test
npm run build
npm run bundle:preview
npx cap add android
npx cap add ios
npx cap sync
```

- App ID: `com.biopuzzle.game`
- Capacitor webDir: `dist`
- Single-file preview: `dist-preview/bio-puzzle-v2.1.html`

## Architecture

- `src/data`: tiles, recipes, stages, upgrades
- `src/core`: deterministic pure engine and types, no DOM/browser APIs
- `src/platform`: Web Audio SFX, Capacitor haptics, storage adapter
- `src/ui`: mobile vertical UI, pointer drag, step animation
