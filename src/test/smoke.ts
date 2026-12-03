// Run with: npm test. Drives the real app (temp data dir) and checks sorting + exact-second resume.
import { app, BrowserWindow } from "electron";
import * as fs from "fs";
import * as http from "http";
import * as os from "os";
import * as path from "path";

const dir = process.env.AUDIO_DIR ?? path.join(os.homedir(), "Downloads/ChuyenVoiThanh_audio");
app.setPath("userData", fs.mkdtempSync(path.join(os.tmpdir(), "earmark-test-")));
const files = fs.readdirSync(dir).filter((f) => f.endsWith(".mp3")).map((f) => path.join(dir, f)).slice(0, 12).reverse(); // reversed on purpose
process.env.EARMARK_TEST_FILES = JSON.stringify(files);
if (process.env.YTDLP) process.env.EARMARK_YTDLP = process.env.YTDLP; // optional: use this yt-dlp instead of the one the app downloads
import "../main/main"; // registers IPC and opens the real window

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const check = (ok: boolean, msg: string) => { console.log(ok ? "PASS" : "FAIL", msg); if (!ok) process.exitCode = 1; };

void app.whenReady().then(async () => {
  await sleep(1500);
  const w = BrowserWindow.getAllWindows()[0];
  w.webContents.on("console-message", (_e, _l, m) => { if (process.env.EARMARK_DEBUG) console.log("PAGE:", m); });
  const js = <T>(code: string) => (w.webContents.executeJavaScript(code) as Promise<T>).catch((e: Error) => { console.log("SCRIPT ERROR:", e.message, "\n  in:", code.slice(0, 160)); throw e; });
  const shot = async (name: string) => { // screenshots only when EARMARK_SHOTS is set
     if (process.env.EARMARK_SHOTS) fs.writeFileSync(path.join(process.env.EARMARK_SHOTS, name), (await w.webContents.capturePage()).toPNG()); };
  await shot("empty.png");
  await js(`(() => { const i = document.getElementById("name"); Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set.call(i, "Test Book"); i.dispatchEvent(new Event("input", { bubbles: true })); document.getElementById("newbook").requestSubmit(); })()`);
  await sleep(300);
  await js(`document.getElementById("add").click()`); await sleep(200);
  await js(`document.getElementById("add-files").click()`);
  await sleep(1500);
  const names = await js<string[]>(`[...document.querySelectorAll(".ch .f")].map((e) => e.textContent)`);
  check(names.join() === names.slice().sort((a, b) => a.localeCompare(b, undefined, { numeric: true })).join() && names.length === files.length, `${names.length} tracks in name order (${names.slice(0, 3)}...)`);
  await sleep(3000); // let it read the file lengths
  const lens = (JSON.parse(fs.readFileSync(path.join(app.getPath("userData"), "library.json"), "utf8")) as Library).books[0].durations ?? {};
  check(Object.keys(lens).length === files.length, `read ${Object.keys(lens).length} file lengths for the progress bar`);
  await js(`document.querySelectorAll(".ch")[2].click()`); // chapter 3
  await sleep(2500);
  await js(`(() => { const a = document.getElementById("audio"); a.currentTime = 42.5; a.pause(); })()`);
  await sleep(500);
  const saved = (JSON.parse(fs.readFileSync(path.join(app.getPath("userData"), "library.json"), "utf8")) as Library).books[0];
  check(saved.chapter === 2 && Math.abs(saved.time - 42.5) < 1, `saved track ${saved.chapter + 1} at ${saved.time.toFixed(1)}s`);
  w.reload();
  await sleep(3000); // app "restarts" and reopens the last book on its own
  const r = await js<{ ch: string; t: number; paused: boolean }>(`({ ch: document.getElementById("chapter-no").textContent, t: document.getElementById("audio").currentTime, paused: document.getElementById("audio").paused })`);
  check(r.ch === "Track 3" && Math.abs(r.t - 42.5) < 1 && r.paused, `after restart: ${r.ch} at ${r.t.toFixed(1)}s, paused=${r.paused}`);
  // download from a link (a local direct-mp3 URL, so no internet or YouTube is needed)
  const srv = http.createServer((_q, r) => { r.setHeader("Content-Type", "audio/mpeg"); r.end(fs.readFileSync(files[0])); }).listen(0);
  const port = (srv.address() as { port: number }).port;
  // right-click rename (playlist and track) and drag to reorder
  const setText = (sel: string, text: string) => js(`(() => { const i = document.querySelector(${JSON.stringify(sel)}); Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set.call(i, ${JSON.stringify(text)}); i.dispatchEvent(new Event("input", { bubbles: true })); i.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true })); })()`);
  const rightClick = (sel: string, index: number) => js(`document.querySelectorAll(${JSON.stringify(sel)})[${index}].dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, clientX: 300, clientY: 200 }))`);
  const clickMenu = (label: string) => js(`[...document.querySelectorAll(".ctx button")].find((b) => b.textContent === ${JSON.stringify(label)}).click()`);
  await rightClick(".book", 0); await sleep(200); await shot("context.png");
  await clickMenu("Rename"); await sleep(200);
  await setText(".book input.inline", "Renamed playlist"); await sleep(400);
  const lib1 = () => (JSON.parse(fs.readFileSync(path.join(app.getPath("userData"), "library.json"), "utf8")) as Library).books[0];
  check((await js<string>(`document.querySelector(".book .t span").textContent`)) === "Renamed playlist" && lib1().name === "Renamed playlist", "right-click renamed the playlist");
  await rightClick(".ch", 5); await sleep(200);
  await clickMenu("Rename"); await sleep(200);
  await setText(".ch input.inline", "My custom track"); await sleep(400);
  const n5 = await js<string>(`document.querySelectorAll(".ch .f")[5].textContent`);
  check(n5 === "My custom track" && Object.values(lib1().names ?? {}).includes("My custom track"), `right-click renamed a track (${n5})`);
  const order0 = await js<string[]>(`[...document.querySelectorAll(".ch .f")].map((e) => e.textContent)`);
  await js(`window.__dt = new DataTransfer(); document.querySelectorAll(".ch")[0].dispatchEvent(new DragEvent("dragstart", { bubbles: true, dataTransfer: window.__dt }))`); await sleep(150);
  await js(`(() => { const r = document.querySelectorAll(".ch")[3]; const b = r.getBoundingClientRect(); const o = { bubbles: true, cancelable: true, dataTransfer: window.__dt, clientY: b.top + b.height * 0.9 }; r.dispatchEvent(new DragEvent("dragover", o)); r.dispatchEvent(new DragEvent("drop", o)); })()`); await sleep(500);
  const order1 = await js<string[]>(`[...document.querySelectorAll(".ch .f")].map((e) => e.textContent)`);
  const want = [order0[1], order0[2], order0[3], order0[0], ...order0.slice(4)];
  const label = await js<string>(`document.getElementById("chapter-no").textContent`);
  check(order1.join() === want.join() && lib1().files.map((f) => path.basename(f, ".mp3")).slice(0, 4).join() === "01,02,03,00", "drag moved track 1 below track 4 and saved the order");
  check(label === "Track 2", `the playing track kept playing after the move (${label})`);

  // repeat and shuffle
  const click = (id: string) => js(`document.getElementById(${JSON.stringify(id)}).click()`);
  const ended = () => js(`document.getElementById("audio").dispatchEvent(new Event("ended"))`);
  const trackLabel = () => js<string>(`document.getElementById("chapter-no").textContent`);
  await click("repeat"); await sleep(300);
  const r1 = lib1().repeat;
  await click("repeat"); await sleep(300);
  check(r1 === "all" && lib1().repeat === "one", `repeat button cycles off > playlist > track (${r1} > ${lib1().repeat})`);
  const before1 = await trackLabel();
  await ended(); await sleep(300);
  check((await trackLabel()) === before1, "repeat track: the same track starts again when it ends");
  await click("repeat"); await click("repeat"); await sleep(300); // one > off > all
  await js(`document.querySelectorAll(".ch")[11].click()`); await sleep(500);
  await ended(); await sleep(400);
  check((await trackLabel()) === "Track 1" && lib1().repeat === "all", "repeat playlist: after the last track it wraps to track 1");
  await click("repeat"); await click("repeat"); await sleep(300); // all > one > off
  await js(`document.querySelectorAll(".ch")[0].click()`); await sleep(500);
  await click("shuffle"); await sleep(300);
  const seen = new Set<string>([await trackLabel()]);
  for (let i = 0; i < 11; i++) { await ended(); await sleep(250); seen.add(await trackLabel()); }
  check(seen.size === 12 && lib1().shuffle === true, `shuffle: all 12 tracks played once each, no repeats (${seen.size} different)`);
  await click("shuffle"); await sleep(300);

  // move audio between playlists (right-click menu, and dragging onto the sidebar)
  await js(`(() => { const i = document.getElementById("name"); Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set.call(i, "Second"); i.dispatchEvent(new Event("input", { bubbles: true })); document.getElementById("newbook").requestSubmit(); })()`);
  await sleep(500);
  await js(`document.querySelectorAll(".book")[0].click()`); await sleep(800); // back to the first playlist
  const libAll = () => JSON.parse(fs.readFileSync(path.join(app.getPath("userData"), "library.json"), "utf8")) as Library;
  const n0 = await js<number>(`document.querySelectorAll(".ch").length`);
  const moved = (await js<string[]>(`[...document.querySelectorAll(".ch .f")].map((e) => e.textContent)`))[4];
  await rightClick(".ch", 4); await sleep(200);
  await clickMenu("Move to \u201CSecond\u201D"); await sleep(600);
  const n1 = await js<number>(`document.querySelectorAll(".ch").length`);
  check(n1 === n0 - 1 && libAll().books[1].files.length === 1 && libAll().books[0].files.length === n0 - 1, `right-click moved "${moved}" to the other playlist (${n0} -> ${n1} tracks)`);
  await js(`window.__dt = new DataTransfer(); document.querySelectorAll(".ch")[0].dispatchEvent(new DragEvent("dragstart", { bubbles: true, dataTransfer: window.__dt }))`); await sleep(150);
  await js(`(() => { const t = document.querySelectorAll(".book")[1]; const o = { bubbles: true, cancelable: true, dataTransfer: window.__dt }; t.dispatchEvent(new DragEvent("dragover", o)); t.dispatchEvent(new DragEvent("drop", o)); })()`); await sleep(600);
  check(libAll().books[1].files.length === 2 && libAll().books[0].files.length === n0 - 2, "dragging a track onto a playlist in the sidebar moved it");

  // the real UI flow: Add audio > From a link > paste > Add (a local direct-mp3 URL, so no internet or YouTube is needed)
  const before = await js<number>(`document.querySelectorAll(".ch").length`);
  await js(`document.getElementById("add").click()`); await sleep(200);
  await sleep(300);
  await shot("menu.png");
  await js(`document.getElementById("add-link").click()`); await sleep(200);
  await shot("link.png");
  await js(`(() => { const i = document.querySelector("#linkbox input"); Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set.call(i, "http://127.0.0.1:${port}/link-test.mp3"); i.dispatchEvent(new Event("input", { bubbles: true })); })()`);
  await sleep(200);
  await js(`document.getElementById("linkbox").requestSubmit()`);
  let after = before;
  for (let i = 0; i < 90 && after === before; i++) { await sleep(1000); after = await js<number>(`document.querySelectorAll(".ch").length`); }
  check(after === before + 1, `Add audio > link added a track (${before} -> ${after})`);
  const bad = await js<string[]>(`window.api.download("not a link", "smoke").then((x) => x, (e) => ["ERR " + e.message])`);
  check(bad[0].startsWith("ERR") && bad[0].includes("http"), "bad link gives a friendly error");
  srv.close();
  if (process.env.EARMARK_TEST_YT) { // optional, needs internet: EARMARK_TEST_YT=<link you have the right to download>
    const t0 = Date.now();
    const yt = await js<string[]>(`window.api.download(${JSON.stringify(process.env.EARMARK_TEST_YT)}, "smoke-yt").then((x) => x, (e) => ["ERR " + e.message])`);
    check(yt[0] !== undefined && !yt[0].startsWith("ERR") && fs.statSync(yt[0]).size > 100000, `real link downloaded in ${Math.round((Date.now() - t0) / 1000)}s: ${yt[0]?.split("/").pop()}`);
  }
  await shot("player.png");
  app.quit();
});
