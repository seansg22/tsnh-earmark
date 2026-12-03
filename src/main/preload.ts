import { contextBridge, ipcRenderer, webUtils } from "electron";

const dropListeners: Array<(paths: string[]) => void> = [];
// File objects cannot cross the context bridge, so resolve dropped files to paths here.
document.addEventListener("drop", (e) => {
  e.preventDefault();
  const paths = Array.from(e.dataTransfer?.files ?? []).map((f) => webUtils.getPathForFile(f));
  if (paths.length) dropListeners.forEach((cb) => cb(paths));
});

contextBridge.exposeInMainWorld("api", {
  load: () => ipcRenderer.invoke("library:load"),
  save: (lib: Library) => ipcRenderer.invoke("library:save", lib),
  pick: () => ipcRenderer.invoke("files:pick"),
  download: (url: string, bookId: string) => ipcRenderer.invoke("yt:download", url, bookId),
  onDownloadProgress: (cb: (percent: number) => void) => {
    const h = (_e: unknown, pct: number) => cb(pct);
    ipcRenderer.on("yt:progress", h);
    return () => void ipcRenderer.removeListener("yt:progress", h);
  },
  onDownloadStatus: (cb: (text: string) => void) => {
    const h = (_e: unknown, t: string) => cb(t);
    ipcRenderer.on("yt:status", h);
    return () => void ipcRenderer.removeListener("yt:status", h);
  },
  onDrop: (cb: (paths: string[]) => void) => void dropListeners.push(cb),
} satisfies EarmarkApi);
