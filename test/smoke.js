// run: npx electron test/smoke.js   (uses a temp data dir and the audio files in AUDIO_DIR)
const { app, BrowserWindow } = require("electron");
const fs = require("fs"), os = require("os"), path = require("path");
const dir = process.env.AUDIO_DIR || path.join(os.homedir(), "Downloads/ChuyenVoiThanh_audio");
app.setPath("userData", fs.mkdtempSync(path.join(os.tmpdir(), "audiobook-test-")));
require("../main.js");  // registers IPC + opens the real window
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const check = (ok, msg) => { console.log(ok ? "PASS" : "FAIL", msg); if (!ok) process.exitCode = 1; };

app.whenReady().then(async () => {
  await sleep(1500);
  let w = BrowserWindow.getAllWindows()[0];
  const files = fs.readdirSync(dir).filter((f) => f.endsWith(".mp3")).map((f) => path.join(dir, f)).slice(0, 12).reverse();  // shuffled input
  await w.webContents.executeJavaScript(`
    window.api.pick = async () => ${JSON.stringify(files)};
    document.getElementById("name").value = "Test Book"; document.getElementById("create").click();`);
  await sleep(300);
  await w.webContents.executeJavaScript(`document.getElementById("add").click()`);
  await sleep(1500);
  const names = await w.webContents.executeJavaScript(`cur.files.map(base)`);
  check(JSON.stringify(names) === JSON.stringify([...names].sort((a, b) => a.localeCompare(b, undefined, { numeric: true }))), "files sorted by name: " + names.slice(0, 3) + "...");
  await w.webContents.executeJavaScript(`cur.time = 0; play(2)`);  // chapter 3
  await sleep(2500);
  await w.webContents.executeJavaScript(`audio.currentTime = 42.5; audio.pause()`);
  await sleep(500);
  const saved = JSON.parse(fs.readFileSync(path.join(app.getPath("userData"), "library.json"), "utf8")).books[0];
  check(saved.chapter === 2 && Math.abs(saved.time - 42.5) < 1, `saved chapter ${saved.chapter + 1}, time ${saved.time.toFixed(1)}`);
  w.reload(); await sleep(2500);  // "restart"
  await w.webContents.executeJavaScript(`openBook(lib.books[0])`);
  await sleep(2500);
  const r = await w.webContents.executeJavaScript(`({ch: cur.chapter, t: audio.currentTime, paused: audio.paused})`);
  check(r.ch === 2 && Math.abs(r.t - 42.5) < 1 && r.paused, `after restart: chapter ${r.ch + 1}, ${r.t.toFixed(1)}s, paused=${r.paused}`);
  app.quit();
});
