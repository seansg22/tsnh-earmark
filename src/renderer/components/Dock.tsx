import { useEffect, useRef, type RefObject } from "react";
import { chapterTitle, fmt } from "../lib";

// The scrubber is driven straight from the audio element every frame (no React state),
// so it glides smoothly without re-rendering the app 60 times a second.
function Scrubber({ audio, onSeek }: { audio: RefObject<HTMLAudioElement | null>; onSeek: (t: number) => void }) {
  const range = useRef<HTMLInputElement>(null);
  const cur = useRef<HTMLSpanElement>(null);
  const dur = useRef<HTMLSpanElement>(null);
  const dragging = useRef(false);

  useEffect(() => {
    let raf = 0;
    const tick = () => {
      const a = audio.current, r = range.current;
      if (a && r && cur.current && dur.current) {
        const d = a.duration || 0;
        const t = dragging.current ? +r.value : a.currentTime;
        r.max = String(d || 1);
        if (!dragging.current) r.value = String(t);
        r.style.setProperty("--p", d ? `${(t / d) * 100}%` : "0%");
        cur.current.textContent = fmt(t);
        dur.current.textContent = fmt(d);
      }
      raf = requestAnimationFrame(tick);
    };
    tick();
    return () => cancelAnimationFrame(raf);
  }, [audio]);

  return (
    <div className="scrub">
      <span ref={cur}>0:00</span>
      <input
        ref={range}
        id="seek"
        type="range"
        min={0}
        step={0.01}
        defaultValue={0}
        aria-label="Seek"
        onPointerDown={() => { dragging.current = true; }}
        onPointerUp={() => { dragging.current = false; }}
        onChange={(e) => onSeek(+e.target.value)}
      />
      <span ref={dur}>0:00</span>
    </div>
  );
}

interface Props {
  book: Book;
  audio: RefObject<HTMLAudioElement | null>;
  playing: boolean;
  onToggle: () => void;
  onStep: (delta: number) => void;
  onSkip: (seconds: number) => void;
  onSeek: (t: number) => void;
  onSpeed: () => void;
}

export function Dock({ book, audio, playing, onToggle, onStep, onSkip, onSeek, onSpeed }: Props) {
  return (
    <footer id="dock">
      <div id="now">
        <span id="chapter-no">Chapter {book.chapter + 1}</span>
        <span id="chapter-name">{chapterTitle(book.files[book.chapter])}</span>
      </div>
      <Scrubber audio={audio} onSeek={onSeek} />
      <div className="controls">
        <button className="ghost small" onClick={onSpeed} aria-label="Playback speed">{book.speed ?? 1}×</button>
        <button className="icon" onClick={() => onSkip(-15)} aria-label="Back 15 seconds">−15</button>
        <button className="icon" onClick={() => onStep(-1)} aria-label="Previous chapter">⏮</button>
        <button id="play" className="play" onClick={onToggle} aria-label={playing ? "Pause" : "Play"}>{playing ? "⏸" : "▶"}</button>
        <button className="icon" onClick={() => onStep(1)} aria-label="Next chapter">⏭</button>
        <button className="icon" onClick={() => onSkip(15)} aria-label="Forward 15 seconds">+15</button>
        <span className="spacer" />
      </div>
    </footer>
  );
}
