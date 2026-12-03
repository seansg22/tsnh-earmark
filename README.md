# Earmark

<img src="assets/icon.svg" width="72" align="right" alt="Earmark logo">

A minimal desktop player for playlists. Make a playlist, drop in your audio files, and Earmark remembers exactly where you stopped.

![Earmark](docs/player.png)

## What it does

- **Create a playlist** with a name.
- **Add audio** with one button: choose files, or paste a link. You can also drag files in. They are sorted by file name, and file 1, 2, 3 become track 1, 2, 3.
- **Pick up where you left off.** Reopen the app and it returns to the last track at the exact second, paused.
- **Links** (video or playlist) are downloaded as audio and added as tracks. Only use links you have the right to download.
- **Right-click** a playlist or a track to rename it. Right-click a track to move it to another playlist or remove it.
- **Drag** tracks to reorder them, or drag a track onto another playlist in the sidebar to move it.
- **Repeat** (off, playlist, one track) and **shuffle**.
- Speed control, 15 second skips, and keyboard shortcuts (Space, left and right arrows).

## Run it

```bash
npm install
npm start
```

Needs Node 20 or newer. For the link download feature, also install the downloader: `brew install yt-dlp ffmpeg`. Your audio files are never copied; Earmark only remembers their paths.

## Built with

Electron, React 19, TypeScript and Vite. Lint and type checks run on every commit (husky).

Audio made with [tsnh-pdf-to-audio](https://github.com/seansg22/tsnh-pdf-to-audio) plays nicely here: its chapter files are named `00.mp3`, `01.mp3` and so on.
