import { useCallback, useEffect, useRef, useState } from "react";
import { Chapters } from "./components/Chapters";
import { Dock } from "./components/Dock";
import { AddAudio } from "./components/AddAudio";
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
  // Shuffle remembers which tracks were already heard this round, and the order played (for Previous).
  const heard = useRef(new Set<string>());
  const history = useRef<string[]>([]);
  const select = (i: number, play: boolean, remember = true) => {
    if (!book || i < 0 || i >= book.files.length) return;
    if (remember && file) history.current.push(file);
    heard.current.add(book.files[i]);
    resume.current = { at: 0, play };
    patch(book.id, { chapter: i, time: 0 });
  };
  // Which track comes next? null = end of the playlist (nothing to play).
  const pickNext = (): number | null => {
    if (!book) return null;
    const n = book.files.length;
    if (book.shuffle) {
      const pool = () => book.files.map((_, i) => i).filter((i) => i !== book.chapter && !heard.current.has(book.files[i]));
      let left = pool();
      if (!left.length && book.repeat === "all") { heard.current = new Set(file ? [file] : []); left = pool(); } // new round
      if (left.length) return left[Math.floor(Math.random() * left.length)];
      return book.repeat === "all" && n === 1 ? 0 : null;
    }
    if (book.chapter + 1 < n) return book.chapter + 1;
    return book.repeat === "all" ? 0 : null;
  };
  const step = (d: 1 | -1) => {
    const a = audio.current;
    if (!book) return;
    if (d === 1) { const next = pickNext(); if (next !== null) select(next, true); return; }
    if (a && a.currentTime > 3) { a.currentTime = 0; return; } // like most players: Previous first restarts the track
    const back = history.current.pop();
    const i = back !== undefined ? book.files.indexOf(back) : book.shuffle ? -1 : book.chapter - 1;
    if (i >= 0) select(i, true, false); else if (a) a.currentTime = 0;
  };
  const toggleShuffle = () => { if (!book) return; heard.current = new Set(file ? [file] : []); patch(book.id, { shuffle: !book.shuffle }); };
  const cycleRepeat = () => { if (book) patch(book.id, { repeat: ({ off: "all", all: "one", one: "off" } as const)[book.repeat ?? "off"] }); };
  const seek = (t: number) => { if (audio.current) audio.current.currentTime = t; };
  const skip = (s: number) => { const a = audio.current; if (a) a.currentTime = Math.max(0, Math.min(a.duration || 0, a.currentTime + s)); };
  const toggle = useCallback(() => { const a = audio.current; if (a?.src) { if (a.paused) void a.play(); else a.pause(); } }, []);
  const renameBook = (id: string, name: string) => patch(id, { name });
  const renameTrack = (path: string, name: string) => {
    if (!book) return;
    const names = { ...book.names };
    if (name) names[path] = name; else delete names[path]; // empty name = back to the file name
    patch(book.id, { names });
  };
  const reorder = (from: number, to: number) => {
    if (!book) return;
    const files = [...book.files];
    files.splice(to, 0, files.splice(from, 1)[0]);
    patch(book.id, { files, chapter: files.indexOf(book.files[book.chapter]) }); // the playing track keeps playing
  };
  const removeTrack = (path: string) => {
    if (!book) return;
    const i = book.files.indexOf(path), files = book.files.filter((f) => f !== path);
    if (i === book.chapter) { audio.current?.pause(); resume.current = { at: 0, play: false }; patch(book.id, { files, chapter: Math.min(i, Math.max(0, files.length - 1)), time: 0 }); }
    else patch(book.id, { files, chapter: i < book.chapter ? book.chapter - 1 : book.chapter });
  };
  // Move a track from the open playlist to another one (it keeps its custom name and length).
  const moveTrack = (path: string, toId: string) => {
    const to = lib.books.find((b) => b.id === toId);
    if (!book || !to || to.id === book.id || !book.files.includes(path)) return;
    const names = book.names?.[path] ? { ...to.names, [path]: book.names[path] } : to.names;
    const durations = book.durations?.[path] ? { ...to.durations, [path]: book.durations[path] } : to.durations;
    patch(to.id, { files: to.files.includes(path) ? to.files : [...to.files, path], names, durations });
    removeTrack(path);
  };
  const setSpeed = (v: number) => { if (book) patch(book.id, { speed: clampSpeed(v) }); };

  useEffect(() => { speedRef.current = (d) => { if (book) patch(book.id, { speed: clampSpeed((book.speed ?? 1) + d / 10) }); }; });

  const addFiles = useCallback((paths: string[]) => {
    const found = paths.filter((p) => AUDIO_EXT.test(p));
    if (!found.length) return;
    setLib((l) => {
      const cur = l.books.find((b) => b.id === l.last);
      const folder = found[0].split(/[\\/]/).slice(-2, -1)[0] || "New playlist"; // no book open: name it after the folder
      const b: Book = cur ?? { id: crypto.randomUUID(), name: folder, files: [], chapter: 0, time: 0 };
      const playing = b.files[b.chapter];
      const added = [...new Set(found.filter((f) => !b.files.includes(f)))].sort(byName); // new files go to the end, in name order
      const files = [...b.files, ...added]; // the existing order (including drag-to-reorder) is kept
      const next = { ...b, files, chapter: playing ? b.chapter : 0 };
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

  // Keep the sound output open. Plain <audio> restarts the audio device on every chapter change
  // (~250 ms before sound); routing through Web Audio keeps it warm (~60 ms).
  const output = useRef<AudioContext | null>(null);
  useEffect(() => {
    if (output.current || !audio.current) return;
    const ctx = new AudioContext();
    ctx.createMediaElementSource(audio.current).connect(ctx.destination);
    output.current = ctx;
  }, []);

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
      <Sidebar books={lib.books} currentId={book?.id} onOpen={open} onCreate={create} onDelete={remove} onRename={renameBook} onMoveTrack={moveTrack} />
      <main>
        {!book && (
          <section id="empty" className="center">
            <img src="./icon.svg" alt="" width={72} height={72} />
            <h1>Earmark your place.</h1>
            <p>Name a playlist on the left,<br />then drop your audio files here.</p>
          </section>
        )}
        {book && (
          <section id="view">
            <header>
              <div>
                <h1 id="title">{book.name}</h1>
                <p id="meta">{book.files.length ? `${book.files.length} tracks${progress(book) ? ` · ${fmtLeft(progress(book)!.left)} left` : ""}` : ""}</p>
              </div>
              <AddAudio bookId={book.id} primary={book.files.length === 0} onAdd={addFiles} />
            </header>
            {book.files.length === 0 ? (
              <div id="hint" className="center"><p>Drop audio files here, or click <b>Add audio</b> to choose files or paste a link.<br />They become tracks in name order.</p></div>
            ) : (
              <>
                <Chapters book={book} missing={missing} onSelect={(i) => select(i, true)} onRename={renameTrack} onRemove={removeTrack} onReorder={reorder} others={lib.books.filter((b) => b.id !== book.id).map((b) => ({ id: b.id, name: b.name }))} onMove={moveTrack} />
                <Dock book={book} audio={audio} playing={playing} onToggle={toggle} onStep={(d) => step(d < 0 ? -1 : 1)} onSkip={skip} onSeek={seek} onSpeed={setSpeed} onShuffle={toggleShuffle} onRepeat={cycleRepeat} />
              </>
            )}
          </section>
        )}
      </main>

      <div id="dropzone" className={dragging ? "on" : ""}><p>Drop to add tracks</p></div>
      <audio
        id="audio"
        ref={audio}
        preload="auto"
        src={file ? fileUrl(file) : undefined}
        onLoadedMetadata={(e) => {
          const a = e.currentTarget, r = resume.current;
          if (r.at > 0) a.currentTime = Math.min(r.at, a.duration || r.at); // no seek needed when starting from 0
          if (r.play) void a.play();
          resume.current = { at: 0, play: false };
        }}
        onError={() => { if (file) setMissing((m) => new Set(m).add(file)); }}
        onPlay={() => { void output.current?.resume(); setPlaying(true); }}
        onPause={() => { setPlaying(false); flush(); }}
        onTimeUpdate={() => { if (Date.now() - lastSave.current > 2000) { lastSave.current = Date.now(); flush(); } }}
        onEnded={() => {
          const a = audio.current;
          if (!book || !a) return;
          if (book.repeat === "one") { a.currentTime = 0; void a.play(); return; }
          const next = pickNext();
          if (next !== null) select(next, true);
          else patch(book.id, { chapter: 0, time: 0 }); // reached the end: stop and go back to the start
        }}
      />
    </>
  );
}
