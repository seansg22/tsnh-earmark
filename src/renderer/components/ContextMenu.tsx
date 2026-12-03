import { useEffect } from "react";

export interface MenuItem { label: string; onClick: () => void; danger?: boolean }
interface Props { x: number; y: number; items: MenuItem[]; onClose: () => void }

// Small right-click menu. Closes on outside click, Escape, scroll or window blur.
export function ContextMenu({ x, y, items, onClose }: Props) {
  useEffect(() => {
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("mousedown", onClose);
    window.addEventListener("keydown", esc);
    window.addEventListener("blur", onClose);
    window.addEventListener("wheel", onClose, { passive: true });
    return () => {
      window.removeEventListener("mousedown", onClose);
      window.removeEventListener("keydown", esc);
      window.removeEventListener("blur", onClose);
      window.removeEventListener("wheel", onClose);
    };
  }, [onClose]);

  const left = Math.min(x, window.innerWidth - 190), top = Math.min(y, window.innerHeight - items.length * 34 - 16);
  return (
    <div className="ctx" role="menu" style={{ left, top }} onMouseDown={(e) => e.stopPropagation()} onContextMenu={(e) => e.preventDefault()}>
      {items.map((it) => (
        <button key={it.label} role="menuitem" className={it.danger ? "danger" : ""} onClick={() => { onClose(); it.onClick(); }}>{it.label}</button>
      ))}
    </div>
  );
}
