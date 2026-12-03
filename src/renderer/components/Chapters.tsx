import { useEffect, useRef, useState } from "react";
import { fmt, trackTitle } from "../lib";
import { ContextMenu } from "./ContextMenu";
import { InlineEdit } from "./InlineEdit";

interface Props {
  book: Book;
  missing: Set<string>;
  onSelect: (index: number) => void;
  onRename: (path: string, name: string) => void;
  onRemove: (path: string) => void;
  onReorder: (from: number, to: number) => void;
  others: { id: string; name: string }[]; // the other playlists a track can be moved to
  onMove: (path: string, toId: string) => void;
}

// Dragging a track onto a playlist in the sidebar moves it there.
export const TRACK_MIME = "application/x-earmark-track";

export function Chapters({ book, missing, onSelect, onRename, onRemove, onReorder, others, onMove }: Props) {
  const current = useRef<HTMLDivElement>(null);
  const [menu, setMenu] = useState<{ x: number; y: number; path: string } | null>(null);
  const [editing, setEditing] = useState<string | null>(null);
  const [dragFrom, setDragFrom] = useState<number | null>(null);
  const [over, setOver] = useState<{ index: number; after: boolean } | null>(null);
  useEffect(() => current.current?.scrollIntoView({ block: "nearest" }), [book.id, book.chapter]);

  const drop = (i: number, after: boolean) => {
    if (dragFrom === null) return;
    let to = i + (after ? 1 : 0);
    if (dragFrom < to) to -= 1;
    if (to !== dragFrom) onReorder(dragFrom, to);
    setDragFrom(null); setOver(null);
  };

  return (
    <div id="chapters" role="list">
      {book.files.map((f, i) => {
        const on = i === book.chapter;
        const cls = "ch" + (on ? " on" : "") + (i < book.chapter ? " done" : "") + (missing.has(f) ? " miss" : "")
          + (dragFrom === i ? " dragging" : "") + (over?.index === i && dragFrom !== null ? (over.after ? " drop-after" : " drop-before") : "");
        return (
          <div
            key={f}
            ref={on ? current : undefined}
            className={cls}
            role="listitem"
            draggable={editing !== f}
            onClick={() => onSelect(i)}
            onContextMenu={(e) => { e.preventDefault(); setMenu({ x: e.clientX, y: e.clientY, path: f }); }}
            onDragStart={(e) => { setDragFrom(i); e.dataTransfer.effectAllowed = "move"; e.dataTransfer.setData("text/plain", String(i)); e.dataTransfer.setData(TRACK_MIME, f); }}
            onDragOver={(e) => {
              if (dragFrom === null) return;
              e.preventDefault();
              const r = e.currentTarget.getBoundingClientRect();
              setOver({ index: i, after: e.clientY > r.top + r.height / 2 });
            }}
            onDrop={(e) => {
              if (dragFrom === null) return;
              e.preventDefault();
              const r = e.currentTarget.getBoundingClientRect();
              drop(i, e.clientY > r.top + r.height / 2);
            }}
            onDragEnd={() => { setDragFrom(null); setOver(null); }}
          >
            <span className="n">{i + 1}</span>
            {editing === f ? (
              <InlineEdit value={trackTitle(book, f)} onDone={(t) => { setEditing(null); if (t !== null) onRename(f, t); }} />
            ) : (
              <span className="f">{trackTitle(book, f)}</span>
            )}
            {on && book.time > 1 && editing !== f && <span className="tag">earmarked {fmt(book.time)}</span>}
          </div>
        );
      })}
      {menu && (
        <ContextMenu
          x={menu.x}
          y={menu.y}
          onClose={() => setMenu(null)}
          items={[
            { label: "Rename", onClick: () => setEditing(menu.path) },
            ...others.map((o) => ({ label: `Move to \u201C${o.name}\u201D`, onClick: () => onMove(menu.path, o.id) })),
            { label: "Remove from playlist", danger: true, onClick: () => onRemove(menu.path) },
          ]}
        />
      )}
    </div>
  );
}
