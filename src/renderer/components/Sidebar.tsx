import { useState } from "react";
import { fmtLeft, fmtPct, progress } from "../lib";

interface Props {
  books: Book[];
  currentId?: string;
  onOpen: (id: string) => void;
  onCreate: (name: string) => void;
  onDelete: (book: Book) => void;
}

export function Sidebar({ books, currentId, onOpen, onCreate, onDelete }: Props) {
  const [name, setName] = useState("");
  return (
    <aside>
      <div className="titlebar" /> {/* keeps room for the macOS window buttons and lets you drag the window */}
      <form
        id="newbook"
        autoComplete="off"
        onSubmit={(e) => {
          e.preventDefault();
          if (name.trim()) { onCreate(name.trim()); setName(""); }
        }}
      >
        <input id="name" type="text" placeholder="New audiobook" aria-label="New audiobook name" value={name} onChange={(e) => setName(e.target.value)} />
        <button type="submit" className="add" disabled={!name.trim()} aria-label="Create audiobook">+</button>
      </form>
      <nav id="books" aria-label="Audiobooks">
        {books.map((b) => {
          const p = progress(b);
          const frac = p ? p.frac : b.files.length ? b.chapter / b.files.length : 0; // before lengths are known: by chapters
          return (
            <div key={b.id} className={"book" + (b.id === currentId ? " on" : "")} onClick={() => onOpen(b.id)}>
              <div className="t">
                <span>{b.name}</span>
                <span className="x" title="Delete audiobook" onClick={(e) => { e.stopPropagation(); onDelete(b); }}>✕</span>
              </div>
              {b.files.length ? (
                <>
                  <div className="s">
                    <span>Chapter {b.chapter + 1}/{b.files.length}</span>
                    <span>{p ? `${fmtPct(p.frac)} · ${fmtLeft(p.left)} left` : ""}</span>
                  </div>
                  <div className="bar"><i style={{ width: `${frac * 100}%` }} /></div>
                </>
              ) : (
                <div className="s"><span>No files yet</span></div>
              )}
            </div>
          );
        })}
      </nav>
    </aside>
  );
}
