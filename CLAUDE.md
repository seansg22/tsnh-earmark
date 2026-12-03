# Earmark

Minimal desktop playlist player (Electron + React 19 + TypeScript). Files in a playlist become tracks in natural name order; the app resumes at the exact track and second. UI says "playlist" and "track"; the code and saved data still use `Book` and `chapter` (kept to avoid migrating library.json).

## Commands
- `npm install` (also sets up husky hooks)
- `npm start` builds and launches the app
- `npm run lint` / `npm run typecheck` (both run on pre-commit, keep them clean)
- `npm test` builds and runs the Electron smoke test (sort + exact-second resume). Needs mp3s: set `AUDIO_DIR`, default `~/Downloads/ChuyenVoiThanh_audio`. `EARMARK_SHOTS=<dir>` also saves screenshots.

## Layout
- `src/main/` Electron main + preload (compiled by `tsc -p tsconfig.node.json` to `dist/main`)
- `src/renderer/` React UI (built by Vite to `dist/renderer`)
- `src/shared/types.d.ts` global `Book`, `Library`, `window.api` types used by both sides
- `src/test/smoke.ts` end-to-end test; `assets/` logo; `docs/` README screenshots

- Link download: `yt:download` IPC in `src/main/main.ts` runs `yt-dlp` (+ ffmpeg) into `userData/downloads/<bookId>/`. Override the binary with `EARMARK_YTDLP`. The smoke test uses a local mp3 URL (no internet); set `YTDLP=/path/to/yt-dlp` if the default one is broken.

- Track order is `Book.files`. Adding files appends new ones in name order; drag reorder rewrites the array. Custom track names live in `Book.names` (the file on disk is never renamed). Repeat and shuffle are per playlist (`repeat`, `shuffle`); shuffle plays each track once per round (`heard` in `App.tsx`).

## Rules
- Data: one `library.json` in Electron's userData dir. Store file paths only, never copy audio.
- Position saves: `flush()` in `App.tsx` writes `chapter` + `time`; it must skip when `audio.readyState < 1` or a chapter switch can overwrite the saved second with 0.
- The scrubber updates from `requestAnimationFrame` straight on the DOM (see `Dock.tsx`). Do not move per-frame time into React state.
- Style: monochrome, one muted gold accent (`--accent`), transitions only on color/opacity (~150ms), no keyframe animations. Respect `prefers-reduced-motion`.
- Use the name "Earmark" everywhere user-facing. No em dashes in docs or UI text.
- Keep it small: no new dependency unless the platform or React cannot do it.
