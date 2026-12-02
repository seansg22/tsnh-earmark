import { useEffect, useRef } from "react";
import { chapterTitle, fmt } from "../lib";

interface Props {
  book: Book;
  missing: Set<string>;
  onSelect: (index: number) => void;
}

export function Chapters({ book, missing, onSelect }: Props) {
  const current = useRef<HTMLDivElement>(null);
  useEffect(() => current.current?.scrollIntoView({ block: "nearest" }), [book.id, book.chapter]);

  return (
    <div id="chapters" role="list">
      {book.files.map((f, i) => {
        const on = i === book.chapter;
        const cls = "ch" + (on ? " on" : "") + (i < book.chapter ? " done" : "") + (missing.has(f) ? " miss" : "");
        return (
          <div key={f} ref={on ? current : undefined} className={cls} role="listitem" onClick={() => onSelect(i)}>
            <span className="n">{i + 1}</span>
            <span className="f">{chapterTitle(f)}</span>
            {on && book.time > 1 && <span className="tag">earmarked {fmt(book.time)}</span>}
          </div>
        );
      })}
    </div>
  );
}
