import { app, BrowserWindow, dialog, ipcMain } from "electron";
import * as fs from "fs";
import * as path from "path";
import * as ytdlp from "./ytdlp";

const libFile = () => path.join(app.getPath("userData"), "library.json");

function load(): Library {
  try {
    return JSON.parse(fs.readFileSync(libFile(), "utf8")) as Library;
  } catch {
    return { books: [] };
  }
}

ipcMain.handle("library:load", load);
ipcMain.handle("library:save", (_e, lib: Library) => {
  const tmp = libFile() + ".tmp"; // write then rename so a crash never leaves a half-written file
  fs.writeFileSync(tmp, JSON.stringify(lib));
  fs.renameSync(tmp, libFile());
});
ipcMain.handle("files:pick", async (): Promise<string[]> => {
  if (process.env.EARMARK_TEST_FILES) return JSON.parse(process.env.EARMARK_TEST_FILES) as string[]; // test hook: skip the native dialog
  const r = await dialog.showOpenDialog({
    properties: ["openFile", "multiSelections"],
    filters: [{ name: "Audio", extensions: ["mp3", "m4a", "wav", "ogg", "flac", "aac"] }],
  });
  return r.canceled ? [] : r.filePaths;
});

// Download audio from a link. Playlists become one file per item, numbered so they sort in order.
ipcMain.handle("yt:download", async (e, url: string, bookId: string): Promise<string[]> => {
  if (!/^https?:\/\//i.test(url)) throw new Error("Please paste a full link starting with http:// or https://");
  const dir = path.join(app.getPath("userData"), "downloads", bookId.replace(/[^\w-]/g, ""));
  fs.mkdirSync(dir, { recursive: true });
  const status = (s: string) => e.sender.send("yt:status", s);
  const progress = (p: number) => e.sender.send("yt:progress", p);
  const bin = await ytdlp.ensure(status);
  try {
    return await ytdlp.run(bin, url, dir, progress);
  } catch (ex) {
    // YouTube changes often: if our copy is over a day old, update it once and try again
    if (process.env.EARMARK_YTDLP || ytdlp.binAgeHours() < 24) throw ex;
    status("Updating the downloader…");
    return ytdlp.run(await ytdlp.install(), url, dir, progress);
  }
});

void app.whenReady().then(() => {
  const icon = path.join(__dirname, "../../assets/icon.png");
  if (process.platform === "darwin") app.dock?.setIcon(icon);
  const win = new BrowserWindow({
    width: 980,
    height: 660,
    minWidth: 720,
    minHeight: 480,
    title: "Earmark",
    icon,
    titleBarStyle: "hiddenInset",
    backgroundColor: "#141416",
    acceptFirstMouse: true, // a click on an unfocused window works right away instead of only focusing it
    webPreferences: { preload: path.join(__dirname, "preload.js") },
  });
  void win.loadFile(path.join(__dirname, "../renderer/index.html"));
});
app.on("window-all-closed", () => app.quit());
