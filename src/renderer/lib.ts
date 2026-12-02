export const AUDIO_EXT = /\.(mp3|m4a|wav|ogg|flac|aac)$/i;
export const SPEEDS = [1, 1.25, 1.5, 2, 0.75];

export const base = (p: string) => p.split(/[\\/]/).pop() ?? p;
export const chapterTitle = (p: string) => base(p).replace(/\.[^.]+$/, "");
export const byName = (a: string, b: string) => base(a).localeCompare(base(b), undefined, { numeric: true, sensitivity: "base" });
// macOS/Linux paths; Windows would need drive-letter handling
export const fileUrl = (p: string) => "file://" + p.split("/").map(encodeURIComponent).join("/");

export function fmt(sec: number): string {
  const s = Math.max(0, Math.floor(sec || 0));
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), r = String(s % 60).padStart(2, "0");
  return h ? `${h}:${String(m).padStart(2, "0")}:${r}` : `${m}:${r}`;
}
