import { useEffect, useRef, useState } from "react";
import { useExperience } from "../../store/experience";

/**
 * Editorial cursor: a bone dot + a brass ring that listens for
 * hovered objects (3D markers and DOM [data-cursor] elements)
 * and answers with the object's name. Yields to the native
 * cursor on touch devices and under reduced motion.
 */
export function Cursor() {
  const reduced = useExperience((s) => s.reducedMotion);
  const hoveredLabel = useExperience((s) => s.hoveredLabel);
  const [domLabel, setDomLabel] = useState<string | null>(null);
  const [down, setDown] = useState(false);
  const dot = useRef<HTMLDivElement>(null);
  const ring = useRef<HTMLDivElement>(null);
  const pos = useRef({ x: -100, y: -100, rx: -100, ry: -100 });
  const [coarse] = useState(
    () => typeof window !== "undefined" && window.matchMedia("(pointer: coarse)").matches,
  );

  useEffect(() => {
    if (reduced || coarse) return;
    document.body.classList.add("has-cursor");

    const move = (e: PointerEvent) => {
      pos.current.x = e.clientX;
      pos.current.y = e.clientY;
      if (dot.current) dot.current.style.transform = `translate(${e.clientX}px, ${e.clientY}px)`;
    };
    const over = (e: MouseEvent) => {
      const t = (e.target as HTMLElement).closest?.("[data-cursor]");
      setDomLabel(t ? t.getAttribute("data-cursor") : null);
    };
    const dn = () => setDown(true);
    const up = () => setDown(false);

    let raf = 0;
    const loop = () => {
      pos.current.rx += (pos.current.x - pos.current.rx) * 0.14;
      pos.current.ry += (pos.current.y - pos.current.ry) * 0.14;
      if (ring.current) {
        ring.current.style.transform = `translate(${pos.current.rx}px, ${pos.current.ry}px) translate(-50%, -50%)`;
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);

    window.addEventListener("pointermove", move, { passive: true });
    window.addEventListener("mouseover", over, { passive: true });
    window.addEventListener("pointerdown", dn);
    window.addEventListener("pointerup", up);
    return () => {
      document.body.classList.remove("has-cursor");
      cancelAnimationFrame(raf);
      window.removeEventListener("pointermove", move);
      window.removeEventListener("mouseover", over);
      window.removeEventListener("pointerdown", dn);
      window.removeEventListener("pointerup", up);
    };
  }, [reduced, coarse]);

  if (reduced || coarse) return null;

  const label = hoveredLabel ?? domLabel;
  const active = label !== null || down;

  return (
    <>
      <div
        ref={ring}
        className="pointer-events-none fixed left-0 top-0 z-[60] -translate-x-1/2 -translate-y-1/2"
        style={{ transform: "translate(-100px,-100px)" }}
        aria-hidden="true"
      >
        <div
          className={`flex items-center justify-center rounded-full border transition-all duration-300 ${
            active ? "h-20 w-20 border-brassl/80 bg-ink/60" : "h-9 w-9 border-bone/40"
          }`}
        >
          <span
            className={`whitespace-nowrap px-2 text-center font-body text-[9px] uppercase tracking-[0.2em] text-brassl transition-opacity duration-200 ${label ? "opacity-100" : "opacity-0"}`}
          >
            {label ?? ""}
          </span>
        </div>
      </div>
      <div
        ref={dot}
        className="pointer-events-none fixed left-0 top-0 z-[61]"
        aria-hidden="true"
      >
        <div className={`-translate-x-1/2 -translate-y-1/2 rounded-full transition-all duration-200 ${down ? "h-1 w-1 bg-brassl" : "h-1.5 w-1.5 bg-bone"}`} />
      </div>
    </>
  );
}
