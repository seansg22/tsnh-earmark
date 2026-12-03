// Earmark keeps its own copy of the official yt-dlp program, so downloads work even when
// the system one is missing or broken. It is checked against the published SHA-256 before use.
import { app } from "electron";
import { spawn } from "child_process";
import * as crypto from "crypto";
import * as fs from "fs";
import * as os from "os";
import * as path from "path";

const ASSET: Record<string, string> = { darwin: "yt-dlp_macos", win32: "yt-dlp.exe", linux: "yt-dlp_linux" };
const BASE = "https://github.com/yt-dlp/yt-dlp/releases/latest/download/";

export const binPath = () => path.join(app.getPath("userData"), "bin", process.platform === "win32" ? "yt-dlp.exe" : "yt-dlp");
export const binAgeHours = () => (fs.existsSync(binPath()) ? (Date.now() - fs.statSync(binPath()).mtimeMs) / 36e5 : Infinity);

async function get(url: string): Promise<Buffer> {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  return Buffer.from(await r.arrayBuffer());
}

/** Download the latest official yt-dlp (replaces the old one). */
export async function install(): Promise<string> {
  const asset = ASSET[process.platform];
  if (!asset) throw new Error("Link download is not supported on this system yet.");
  let bin: Buffer, sums: Buffer;
  try { [bin, sums] = await Promise.all([get(BASE + asset), get(BASE + "SHA2-256SUMS")]); }
  catch { throw new Error("Could not set up the downloader. Check your internet connection."); }
  const want = sums.toString().split("\n").map((l) => l.trim().split(/\s+/)).find((p) => p[1]?.replace(/^\*/, "") === asset)?.[0];
  if (!want || want !== crypto.createHash("sha256").update(bin).digest("hex")) throw new Error("The downloader failed its safety check, so it was not installed.");
  const dest = binPath(), tmp = dest + ".tmp";
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  fs.writeFileSync(tmp, bin, { mode: 0o755 });
  fs.renameSync(tmp, dest);
  return dest;
}

export async function ensure(onStatus: (s: string) => void): Promise<string> {
  if (process.env.EARMARK_YTDLP) return process.env.EARMARK_YTDLP; // custom path (tests, power users)
  if (!fs.existsSync(binPath())) { onStatus("Setting up the downloader (one time)…"); await install(); }
  return binPath();
}

/** Run yt-dlp: best small audio, converted to mp3 (needs ffmpeg). Resolves to the mp3 files made. */
export function run(bin: string, url: string, dir: string, onProgress: (pct: number) => void): Promise<string[]> {
  return new Promise((resolve, reject) => {
    // apps started from Finder have a short PATH; ffmpeg and a JS runtime (deno/node) live in these places
    const extra = ["/opt/homebrew/bin", "/usr/local/bin", path.join(os.homedir(), ".deno", "bin")];
    const env = { ...process.env, PATH: [...extra, process.env.PATH ?? ""].join(path.delimiter) };
    const args = ["-f", "bestaudio[abr<=130]/worstaudio/bestaudio", "-x", "--audio-format", "mp3", "--audio-quality", "6", // speech does not need high quality
      "--newline", "--progress", "--no-warnings", "--print", "after_move:filepath",
      "-o", path.join(dir, "%(playlist_index|00)02d - %(title)s.%(ext)s"), "--", url];
    const child = spawn(bin, args, { env });
    const files: string[] = [];
    let err = "", buf = "";
    const take = (l: string) => {
      const m = /\[download\]\s+([\d.]+)%/.exec(l);
      if (m) onProgress(parseFloat(m[1]));
      else if (path.isAbsolute(l.trim()) && l.trim().endsWith(".mp3")) files.push(l.trim());
    };
    child.stdout.on("data", (d: Buffer) => {
      buf += d.toString();
      const lines = buf.split("\n"); buf = lines.pop() ?? "";
      lines.forEach(take);
    });
    child.stderr.on("data", (d: Buffer) => { err += d.toString(); });
    child.on("error", (ex) => reject(new Error(ex.message)));
    child.on("close", (code) => {
      take(buf);
      if (code === 0 && files.length) return resolve(files);
      if (/ffmpeg|ffprobe/i.test(err) && /not found|not installed|Postprocessing/i.test(err)) return reject(new Error("ffmpeg is needed to make mp3 files. Run: brew install ffmpeg"));
      reject(new Error(err.split("\n").filter((l) => l.startsWith("ERROR")).pop()?.replace(/^ERROR:\s*(\[[^\]]+\]\s*[\w-]+:\s*)?/, "") || "Download failed"));
    });
  });
}
