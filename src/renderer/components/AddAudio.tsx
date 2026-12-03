import { useEffect, useRef, useState } from "react";

interface Props {
  bookId: string;
  primary: boolean; // empty playlist: make the button stand out
  onAdd: (paths: string[]) => void;
}

// One button, two ways in: pick files, or paste a link (video or playlist) to download.
export function AddAudio({ bookId, primary, onAdd }: Props) {
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<"menu" | "link">("menu");
  const [url, setUrl] = useState("");
  const [busy, setBusy] = useState(false);
  const [pct, setPct] = useState(0);
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => window.api.onDownloadProgress(setPct), []);
  useEffect(() => window.api.onDownloadStatus(setStatus), []);

  const close = () => { setOpen(false); if (!busy) setMode("menu"); };
  useEffect(() => {
    if (!open) return;
    const away = (e: MouseEvent) => { if (!root.current?.contains(e.target as Node)) { setOpen(false); if (!busy) setMode("menu"); } };
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") { setOpen(false); if (!busy) setMode("menu"); } };
    document.addEventListener("mousedown", away);
    document.addEventListener("keydown", esc);
    return () => { document.removeEventListener("mousedown", away); document.removeEventListener("keydown", esc); };
  }, [open, busy]);

  const pickFiles = () => { close(); void window.api.pick().then(onAdd); };

  const download = async () => {
    setBusy(true); setError(""); setStatus(""); setPct(0);
    try {
      onAdd(await window.api.download(url.trim(), bookId));
      setUrl(""); setOpen(false); setMode("menu");
    } catch (e) {
      setError(e instanceof Error ? e.message.replace(/^Error invoking remote method '[^']+': (Error: )?/, "") : "Download failed");
    } finally { setBusy(false); setStatus(""); }
  };

  return (
    <div className="addwrap" ref={root}>
      <button id="add" className={primary ? "solid" : "ghost"} onClick={() => setOpen((o) => !o)} aria-haspopup="true" aria-expanded={open}>
        {busy && !open ? `Downloading ${Math.round(pct)}%` : "Add audio"}
      </button>
      {open && (
        <div className="pop" role="menu">
          {mode === "menu" ? (
            <>
              <button id="add-files" role="menuitem" onClick={pickFiles}><b>From files</b><span>Choose audio files on your Mac</span></button>
              <button id="add-link" role="menuitem" onClick={() => setMode("link")}><b>From a link</b><span>Paste a video or playlist link</span></button>
            </>
          ) : (
            <form id="linkbox" onSubmit={(e) => { e.preventDefault(); if (url.trim() && !busy) void download(); }}>
              <div className="row">
                <input autoFocus type="text" placeholder="Paste a link" value={url} onChange={(e) => setUrl(e.target.value)} disabled={busy} aria-label="Link to download" />
                <button type="submit" className="solid" disabled={!url.trim() || busy}>{busy ? `${Math.round(pct)}%` : "Add"}</button>
              </div>
              <p className={error ? "err" : ""}>{error || status || "Only use links you have the right to download."}</p>
              {!busy && <button type="button" className="back" onClick={() => { setMode("menu"); setError(""); }}>← Back</button>}
            </form>
          )}
        </div>
      )}
    </div>
  );
}
