import { useEffect, useRef, useState } from "react";

interface Props { value: string; onDone: (text: string | null) => void } // null = cancelled

// A text box that replaces a label while renaming. Enter or clicking away saves, Escape cancels.
export function InlineEdit({ value, onDone }: Props) {
  const [text, setText] = useState(value);
  const input = useRef<HTMLInputElement>(null);
  const done = useRef(false);
  useEffect(() => input.current?.select(), []);
  const finish = (save: boolean) => { if (done.current) return; done.current = true; onDone(save ? text.trim() : null); };
  return (
    <input
      ref={input}
      className="inline"
      autoFocus
      value={text}
      onChange={(e) => setText(e.target.value)}
      onKeyDown={(e) => { e.stopPropagation(); if (e.key === "Enter") finish(true); else if (e.key === "Escape") finish(false); }}
      onBlur={() => finish(true)}
      onClick={(e) => e.stopPropagation()}
      onDragStart={(e) => e.preventDefault()}
    />
  );
}
