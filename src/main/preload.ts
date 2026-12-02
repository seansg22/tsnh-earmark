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
  onDrop: (cb: (paths: string[]) => void) => void dropListeners.push(cb),
} satisfies EarmarkApi);
