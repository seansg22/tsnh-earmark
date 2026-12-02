import { useState } from "react";
import { fmt } from "../lib";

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
      <div className="brand"><img src="./icon.svg" alt="" width={22} height={22} /><span>Earmark</span></div>
      <form
        id="newbook"
        autoComplete="off"
        onSubmit={(e) => {
          e.preventDefault();
          if (name.trim()) { onCreate(name.trim()); setName(""); }
        }}
      >
        <input id="name" type="text" placeholder="New audiobook" aria-label="New audiobook name" value={name} onChange={(e) => setName(e.target.value)} />
        <button type="submit" className="icon" aria-label="Create audiobook">+</button>
      </form>
      <nav id="books" aria-label="Audiobooks">
        {books.map((b) => (
          <div key={b.id} className={"book" + (b.id === currentId ? " on" : "")} onClick={() => onOpen(b.id)}>
            <div className="t">
              <span>{b.name}</span>
              <span className="x" title="Delete audiobook" onClick={(e) => { e.stopPropagation(); onDelete(b); }}>✕</span>
            </div>
            <div className="s">{b.files.length ? `Chapter ${b.chapter + 1} of ${b.files.length} · ${fmt(b.time)}` : "No files yet"}</div>
            <div className="bar"><i style={{ width: b.files.length ? `${(b.chapter / b.files.length) * 100}%` : 0 }} /></div>
          </div>
        ))}
      </nav>
    </aside>
  );
}
