import { useCallback, useEffect, useRef, useState } from "react";
import { Chapters } from "./components/Chapters";
import { Dock } from "./components/Dock";
import { Sidebar } from "./components/Sidebar";
import { AUDIO_EXT, byName, clampSpeed, fileUrl, fmtLeft, progress } from "./lib";

export default function App() {
  const [lib, setLib] = useState<Library>({ books: [] });
  const [ready, setReady] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [missing, setMissing] = useState<Set<string>>(new Set());
  const [dragging, setDragging] = useState(false);
  const audio = useRef<HTMLAudioElement>(null);
  const resume = useRef({ at: 0, play: false }); // where the next loaded chapter should start
  const lastSave = useRef(0);
  const speedRef = useRef<(d: number) => void>(() => {}); // keyboard: ] faster, [ slower

  const book = lib.books.find((b) => b.id === lib.last) ?? null;
  const file = book ? book.files[book.chapter] : undefined;

  const patch = useCallback((id: string, p: Partial<Book>) => setLib((l) => ({ ...l, books: l.books.map((b) => (b.id === id ? { ...b, ...p } : b)) })), []);

  // ----- persistence -----
  useEffect(() => {
    void window.api.load().then((l) => {
      const last = l.books.find((b) => b.id === l.last) ?? l.books[0];
      if (last) { resume.current = { at: last.time, play: false }; l.last = last.id; } // reopen paused at the earmark
      setLib(l);
      setReady(true);
    });
  }, []);
  useEffect(() => { if (ready) void window.api.save(lib); }, [lib, ready]);

  // Remember the exact second: every 2s while playing, and on pause / chapter change / quit.
  const flush = () => {
    const a = audio.current;
    if (book && a && a.readyState >= 1) patch(book.id, { time: a.currentTime });
  };
  const flushRef = useRef(flush);
  useEffect(() => { flushRef.current = flush; });
  useEffect(() => {
    const onQuit = () => flushRef.current();
    window.addEventListener("beforeunload", onQuit);
    return () => window.removeEventListener("beforeunload", onQuit);
  }, []);

  // ----- actions -----
  const open = (id: string) => {
    flush();
    const b = lib.books.find((x) => x.id === id);
    if (!b) return;
    resume.current = { at: b.time, play: false };
    setLib((l) => ({ ...l, last: id }));
  };
  const create = (name: string) => {
    flush();
    resume.current = { at: 0, play: false };
    setLib((l) => {
      const b: Book = { id: crypto.randomUUID(), name, files: [], chapter: 0, time: 0 };
      return { ...l, last: b.id, books: [...l.books, b] };
    });
  };
  const remove = (b: Book) => {
    if (!confirm(`Delete "${b.name}"? Your audio files stay on disk.`)) return;
    if (b.id === book?.id) audio.current?.pause();
    setLib((l) => ({ ...l, last: l.last === b.id ? undefined : l.last, books: l.books.filter((x) => x.id !== b.id) }));
  };
  const select = (i: number, play: boolean) => {
    if (!book || i < 0 || i >= book.files.length) return;
    resume.current = { at: 0, play };
    patch(book.id, { chapter: i, time: 0 });
  };
  const seek = (t: number) => { if (audio.current) audio.current.currentTime = t; };
  const skip = (s: number) => { const a = audio.current; if (a) a.currentTime = Math.max(0, Math.min(a.duration || 0, a.currentTime + s)); };
  const toggle = useCallback(() => { const a = audio.current; if (a?.src) { if (a.paused) void a.play(); else a.pause(); } }, []);
  const setSpeed = (v: number) => { if (book) patch(book.id, { speed: clampSpeed(v) }); };

  useEffect(() => { speedRef.current = (d) => { if (book) patch(book.id, { speed: clampSpeed((book.speed ?? 1) + d / 10) }); }; });

  const addFiles = useCallback((paths: string[]) => {
    const found = paths.filter((p) => AUDIO_EXT.test(p));
    if (!found.length) return;
    setLib((l) => {
      const cur = l.books.find((b) => b.id === l.last);
      const folder = found[0].split(/[\\/]/).slice(-2, -1)[0] || "New audiobook"; // no book open: name it after the folder
      const b: Book = cur ?? { id: crypto.randomUUID(), name: folder, files: [], chapter: 0, time: 0 };
      const playing = b.files[b.chapter];
      const files = [...new Set([...b.files, ...found])].sort(byName); // natural order: file N = chapter N
      const next = { ...b, files, chapter: playing ? Math.max(0, files.indexOf(playing)) : 0 }; // stay on the same file after re-sorting
      return { ...l, last: next.id, books: cur ? l.books.map((x) => (x.id === next.id ? next : x)) : [...l.books, next] };
    });
  }, []);

  // Read each file's length once (for the book progress bar). Runs again only when new files appear.
  const bookId = book?.id, fileKey = book?.files.join("|");
  useEffect(() => {
    if (!bookId) return;
    const b = lib.books.find((x) => x.id === bookId);
    const todo = b ? b.files.filter((f) => !b.durations?.[f]) : [];
    if (!todo.length) return;
    let cancelled = false;
    void (async () => {
      const found: Record<string, number> = {};
      for (const f of todo) {
        const d = await new Promise<number>((resolve) => {
          const a = new Audio();
          a.preload = "metadata";
          a.onloadedmetadata = () => resolve(a.duration);
          a.onerror = () => resolve(0);
          a.src = fileUrl(f);
        });
        if (cancelled) return;
        if (d > 0 && isFinite(d)) found[f] = d;
      }
      setLib((l) => ({ ...l, books: l.books.map((x) => (x.id === bookId ? { ...x, durations: { ...x.durations, ...found } } : x)) }));
    })();
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bookId, fileKey]);

  // ----- audio element -----
  useEffect(() => { if (audio.current) audio.current.playbackRate = book?.speed ?? 1; }, [book?.speed, file]);

  // ----- keyboard + drag and drop -----
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target;
      if (t instanceof HTMLInputElement && t.type === "text") return;
      if (e.code === "Space" && !(t instanceof HTMLButtonElement)) { e.preventDefault(); toggle(); }
      else if (e.code === "ArrowLeft") skip(-10);
      else if (e.code === "ArrowRight") skip(10);
      else if (e.key === "]") speedRef.current(1);
      else if (e.key === "[") speedRef.current(-1);
    };
    let depth = 0;
    const enter = (e: DragEvent) => { if (e.dataTransfer?.types.includes("Files")) { depth++; setDragging(true); } };
    const leave = () => { if (--depth <= 0) { depth = 0; setDragging(false); } };
    const over = (e: DragEvent) => e.preventDefault();
    const drop = () => { depth = 0; setDragging(false); };
    document.addEventListener("keydown", onKey);
    document.addEventListener("dragenter", enter);
    document.addEventListener("dragleave", leave);
    document.addEventListener("dragover", over);
    document.addEventListener("drop", drop);
    window.api.onDrop(addFiles);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("dragenter", enter);
      document.removeEventListener("dragleave", leave);
      document.removeEventListener("dragover", over);
      document.removeEventListener("drop", drop);
    };
  }, [toggle, addFiles]);

  return (
    <>
      <Sidebar books={lib.books} currentId={book?.id} onOpen={open} onCreate={create} onDelete={remove} />
      <main>
        {!book && (
          <section id="empty" className="center">
            <img src="./icon.svg" alt="" width={72} height={72} />
            <h1>Earmark your place.</h1>
            <p>Name an audiobook on the left,<br />then drop your audio files here.</p>
          </section>
        )}
        {book && (
          <section id="view">
            <header>
              <div>
                <h1 id="title">{book.name}</h1>
                <p id="meta">{book.files.length ? `${book.files.length} chapters${progress(book) ? ` · ${fmtLeft(progress(book)!.left)} left` : ""}` : ""}</p>
              </div>
              <button id="add" className="ghost" onClick={() => void window.api.pick().then(addFiles)}>Add files</button>
            </header>
            {book.files.length === 0 ? (
              <div id="hint" className="center"><p>Drop audio files here, or click <b>Add files</b>.<br />They become chapters in name order.</p></div>
            ) : (
              <>
                <Chapters book={book} missing={missing} onSelect={(i) => select(i, true)} />
                <Dock book={book} audio={audio} playing={playing} onToggle={toggle} onStep={(d) => select(book.chapter + d, true)} onSkip={skip} onSeek={seek} onSpeed={setSpeed} />
              </>
            )}
          </section>
        )}
      </main>

      <div id="dropzone" className={dragging ? "on" : ""}><p>Drop to add chapters</p></div>
      <audio
        id="audio"
        ref={audio}
        preload="metadata"
        src={file ? fileUrl(file) : undefined}
        onLoadedMetadata={(e) => {
          const a = e.currentTarget, r = resume.current;
          a.currentTime = Math.min(r.at, a.duration || r.at);
          if (r.play) void a.play();
          resume.current = { at: 0, play: false };
        }}
        onError={() => { if (file) setMissing((m) => new Set(m).add(file)); }}
        onPlay={() => setPlaying(true)}
        onPause={() => { setPlaying(false); flush(); }}
        onTimeUpdate={() => { if (Date.now() - lastSave.current > 2000) { lastSave.current = Date.now(); flush(); } }}
        onEnded={() => {
          if (!book) return;
          if (book.chapter + 1 < book.files.length) select(book.chapter + 1, true);
          else patch(book.id, { chapter: 0, time: 0 });
        }}
      />
    </>
  );
}
