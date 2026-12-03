export const AUDIO_EXT = /\.(mp3|m4a|wav|ogg|flac|aac)$/i;
export const MIN_SPEED = 0.5, MAX_SPEED = 3;
export const clampSpeed = (v: number) => Math.min(MAX_SPEED, Math.max(MIN_SPEED, Math.round(v * 10) / 10)); // steps of 0.1

export const base = (p: string) => p.split(/[\\/]/).pop() ?? p;
export const chapterTitle = (p: string) => base(p).replace(/\.[^.]+$/, "");
export const trackTitle = (b: Book, path: string) => b.names?.[path] || chapterTitle(path);
export const byName = (a: string, b: string) => base(a).localeCompare(base(b), undefined, { numeric: true, sensitivity: "base" });
// macOS/Linux paths; Windows would need drive-letter handling
export const fileUrl = (p: string) => "file://" + p.split("/").map(encodeURIComponent).join("/");

export function fmt(sec: number): string {
  const s = Math.max(0, Math.floor(sec || 0));
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), r = String(s % 60).padStart(2, "0");
  return h ? `${h}:${String(m).padStart(2, "0")}:${r}` : `${m}:${r}`;
}

export const fmtLeft = (sec: number) => {
  const m = Math.round(sec / 60), h = Math.floor(m / 60);
  return h ? `${h}h ${String(m % 60).padStart(2, "0")}m` : `${m}m`;
};

/** Progress through the whole book in listening time, or null until every file's length is known. */
export function progress(b: Book, time = b.time): { frac: number; left: number } | null {
  const d = b.durations;
  if (!d || !b.files.length || b.files.some((f) => !d[f])) return null;
  const total = b.files.reduce((n, f) => n + d[f], 0);
  const done = b.files.slice(0, b.chapter).reduce((n, f) => n + d[f], 0) + Math.min(time, d[b.files[b.chapter]]);
  return { frac: done / total, left: total - done };
}

export const fmtPct = (frac: number) => { const p = Math.max(0, Math.min(1, frac)) * 100; return `${p < 10 ? p.toFixed(1) : Math.round(p)}%`; };
