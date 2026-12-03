import { useState } from "react";
import { TRACK_MIME } from "./Chapters";
import { ContextMenu } from "./ContextMenu";
import { InlineEdit } from "./InlineEdit";
import { fmtLeft, fmtPct, progress } from "../lib";

interface Props {
  books: Book[];
  currentId?: string;
  onOpen: (id: string) => void;
  onCreate: (name: string) => void;
  onDelete: (book: Book) => void;
  onRename: (id: string, name: string) => void;
  onMoveTrack: (path: string, toId: string) => void;
}

export function Sidebar({ books, currentId, onOpen, onCreate, onDelete, onRename, onMoveTrack }: Props) {
  const [name, setName] = useState("");
  const [menu, setMenu] = useState<{ x: number; y: number; book: Book } | null>(null);
  const [editing, setEditing] = useState<string | null>(null);
  const [dropId, setDropId] = useState<string | null>(null); // playlist a track is being dragged over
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
        <input id="name" type="text" placeholder="New playlist" aria-label="New playlist name" value={name} onChange={(e) => setName(e.target.value)} />
        <button type="submit" className="add" disabled={!name.trim()} aria-label="Create playlist">+</button>
      </form>
      <nav id="books" aria-label="Playlists">
        {books.map((b) => {
          const p = progress(b);
          const frac = p ? p.frac : b.files.length ? b.chapter / b.files.length : 0; // before lengths are known: by chapters
          return (
            <div
              key={b.id}
              className={"book" + (b.id === currentId ? " on" : "") + (dropId === b.id ? " drop" : "")}
              onClick={() => onOpen(b.id)}
              onDragOver={(e) => { if (b.id !== currentId && e.dataTransfer.types.includes(TRACK_MIME)) { e.preventDefault(); setDropId(b.id); } }}
              onDragLeave={() => setDropId((d) => (d === b.id ? null : d))}
              onDrop={(e) => {
                const path = e.dataTransfer.getData(TRACK_MIME);
                setDropId(null);
                if (path && b.id !== currentId) { e.preventDefault(); onMoveTrack(path, b.id); }
              }}
              onContextMenu={(e) => { e.preventDefault(); setMenu({ x: e.clientX, y: e.clientY, book: b }); }}>
              <div className="t">
                {editing === b.id ? (
                  <InlineEdit value={b.name} onDone={(t) => { setEditing(null); if (t) onRename(b.id, t); }} />
                ) : (
                  <span>{b.name}</span>
                )}
                <span className="x" title="Delete playlist" onClick={(e) => { e.stopPropagation(); onDelete(b); }}>✕</span>
              </div>
              {b.files.length ? (
                <>
                  <div className="s">
                    <span>Track {b.chapter + 1}/{b.files.length}</span>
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
      {menu && (
        <ContextMenu
          x={menu.x}
          y={menu.y}
          onClose={() => setMenu(null)}
          items={[
            { label: "Rename", onClick: () => setEditing(menu.book.id) },
            { label: "Delete playlist", danger: true, onClick: () => onDelete(menu.book) },
          ]}
        />
      )}
    </aside>
  );
}
