// Run with: npm test. Drives the real app (temp data dir) and checks sorting + exact-second resume.
import { app, BrowserWindow } from "electron";
import * as fs from "fs";
import * as os from "os";
import * as path from "path";

const dir = process.env.AUDIO_DIR ?? path.join(os.homedir(), "Downloads/ChuyenVoiThanh_audio");
app.setPath("userData", fs.mkdtempSync(path.join(os.tmpdir(), "earmark-test-")));
const files = fs.readdirSync(dir).filter((f) => f.endsWith(".mp3")).map((f) => path.join(dir, f)).slice(0, 12).reverse(); // reversed on purpose
process.env.EARMARK_TEST_FILES = JSON.stringify(files);
import "../main/main"; // registers IPC and opens the real window

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const check = (ok: boolean, msg: string) => { console.log(ok ? "PASS" : "FAIL", msg); if (!ok) process.exitCode = 1; };

void app.whenReady().then(async () => {
  await sleep(1500);
  const w = BrowserWindow.getAllWindows()[0];
  const js = <T>(code: string) => w.webContents.executeJavaScript(code) as Promise<T>;
  const shot = async (name: string) => { if (process.env.EARMARK_SHOTS) fs.writeFileSync(path.join(process.env.EARMARK_SHOTS, name), (await w.webContents.capturePage()).toPNG()); };
  await shot("empty.png");
  await js(`const i = document.getElementById("name"); Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set.call(i, "Test Book"); i.dispatchEvent(new Event("input", { bubbles: true })); document.getElementById("newbook").requestSubmit()`);
  await sleep(300);
  await js(`document.getElementById("add").click()`);
  await sleep(1500);
  const names = await js<string[]>(`[...document.querySelectorAll(".ch .f")].map((e) => e.textContent)`);
  check(names.join() === names.slice().sort((a, b) => a.localeCompare(b, undefined, { numeric: true })).join() && names.length === files.length, `${names.length} chapters in name order (${names.slice(0, 3)}...)`);
  await sleep(3000); // let it read the file lengths
  const lens = (JSON.parse(fs.readFileSync(path.join(app.getPath("userData"), "library.json"), "utf8")) as Library).books[0].durations ?? {};
  check(Object.keys(lens).length === files.length, `read ${Object.keys(lens).length} file lengths for the progress bar`);
  await js(`document.querySelectorAll(".ch")[2].click()`); // chapter 3
  await sleep(2500);
  await js(`const a = document.getElementById("audio"); a.currentTime = 42.5; a.pause()`);
  await sleep(500);
  const saved = (JSON.parse(fs.readFileSync(path.join(app.getPath("userData"), "library.json"), "utf8")) as Library).books[0];
  check(saved.chapter === 2 && Math.abs(saved.time - 42.5) < 1, `saved chapter ${saved.chapter + 1} at ${saved.time.toFixed(1)}s`);
  w.reload();
  await sleep(3000); // app "restarts" and reopens the last book on its own
  const r = await js<{ ch: string; t: number; paused: boolean }>(`({ ch: document.getElementById("chapter-no").textContent, t: document.getElementById("audio").currentTime, paused: document.getElementById("audio").paused })`);
  check(r.ch === "Chapter 3" && Math.abs(r.t - 42.5) < 1 && r.paused, `after restart: ${r.ch} at ${r.t.toFixed(1)}s, paused=${r.paused}`);
  await shot("player.png");
  app.quit();
});
