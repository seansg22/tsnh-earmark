import { useEffect, useRef, type RefObject } from "react";
import { MAX_SPEED, MIN_SPEED, fmt, fmtPct, progress, trackTitle } from "../lib";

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

const PlayIcon = () => <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M8 5.5v13l11-6.5z" fill="currentColor" /></svg>;
const PauseIcon = () => <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><rect x="6.5" y="5" width="4" height="14" rx="1.2" fill="currentColor" /><rect x="13.5" y="5" width="4" height="14" rx="1.2" fill="currentColor" /></svg>;

// "5% of track · 0.4% of playlist", refreshed every frame straight on the DOM like the scrubber.
function Percent({ audio, book }: { audio: RefObject<HTMLAudioElement | null>; book: Book }) {
  const out = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    let raf = 0, last = "";
    const tick = () => {
      const a = audio.current;
      if (a && out.current && a.duration) {
        const p = progress(book, a.currentTime);
        const text = `${fmtPct(a.currentTime / a.duration)} of track${p ? ` · ${fmtPct(p.frac)} of playlist` : ""}`;
        if (text !== last) { last = text; out.current.textContent = text; }
      }
      raf = requestAnimationFrame(tick);
    };
    tick();
    return () => cancelAnimationFrame(raf);
  }, [audio, book]);
  return <span id="pct" ref={out} />;
}

const icon = { viewBox: "0 0 24 24", width: 18, height: 18, fill: "none", stroke: "currentColor", strokeWidth: 2, strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": true } as const;
const ShuffleIcon = () => <svg {...icon}><path d="M3 7h3.5c2 0 3.2 1 4.3 2.7l2.4 3.6c1.1 1.7 2.3 2.7 4.3 2.7H21M3 17h3.5c2 0 3.2-1 4.3-2.7M13.2 8.7C14.3 7.4 15.4 7 17.5 7H21M18 4l3 3-3 3M18 14l3 3-3 3" /></svg>;
const RepeatIcon = ({ one }: { one: boolean }) => <svg {...icon}><path d="M17 3l3 3-3 3M4 11V9a3 3 0 013-3h13M7 21l-3-3 3-3M20 13v2a3 3 0 01-3 3H4" />{one && <path d="M11 10l1.5-1v6" strokeWidth={1.8} />}</svg>;

interface Props {
  book: Book;
  audio: RefObject<HTMLAudioElement | null>;
  playing: boolean;
  onToggle: () => void;
  onStep: (delta: number) => void;
  onSkip: (seconds: number) => void;
  onSeek: (t: number) => void;
  onSpeed: (value: number) => void;
  onShuffle: () => void;
  onRepeat: () => void;
}

export function Dock({ book, audio, playing, onToggle, onStep, onSkip, onSeek, onSpeed, onShuffle, onRepeat }: Props) {
  const speed = book.speed ?? 1;
  const repeat = book.repeat ?? "off";
  return (
    <footer id="dock">
      <div id="now">
        <span id="chapter-no">Track {book.chapter + 1}</span>
        <span id="chapter-name">{trackTitle(book, book.files[book.chapter])}</span>
        <Percent audio={audio} book={book} />
      </div>
      <Scrubber audio={audio} onSeek={onSeek} />
      <div className="controls">
        <div className="speed" role="group" aria-label="Playback speed">
          <button className="icon tiny" onClick={() => onSpeed(speed - 0.1)} disabled={speed <= MIN_SPEED} aria-label="Slower">−</button>
          <button className="ghost small" onClick={() => onSpeed(1)} title="Reset to 1×" aria-label="Reset speed">{speed.toFixed(1)}×</button>
          <button className="icon tiny" onClick={() => onSpeed(speed + 0.1)} disabled={speed >= MAX_SPEED} aria-label="Faster">+</button>
        </div>
        <button className="icon" onClick={() => onSkip(-15)} aria-label="Back 15 seconds">−15</button>
        <button className="icon" onClick={() => onStep(-1)} aria-label="Previous track">⏮</button>
        <button id="play" className="play" onClick={onToggle} aria-label={playing ? "Pause" : "Play"}>{playing ? <PauseIcon /> : <PlayIcon />}</button>
        <button className="icon" onClick={() => onStep(1)} aria-label="Next track">⏭</button>
        <button className="icon" onClick={() => onSkip(15)} aria-label="Forward 15 seconds">+15</button>
        <div className="modes">
          <button id="shuffle" className={"icon" + (book.shuffle ? " on" : "")} onClick={onShuffle} aria-pressed={!!book.shuffle} title={book.shuffle ? "Shuffle: on" : "Shuffle: off"} aria-label="Shuffle"><ShuffleIcon /></button>
          <button id="repeat" className={"icon" + (repeat !== "off" ? " on" : "")} onClick={onRepeat} title={repeat === "off" ? "Repeat: off" : repeat === "all" ? "Repeat: playlist" : "Repeat: this track"} aria-label={`Repeat ${repeat}`}><RepeatIcon one={repeat === "one"} /></button>
        </div>
      </div>
    </footer>
  );
}
