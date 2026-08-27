import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { useExperience } from "./store/experience";
import { Experience } from "./components/Experience";
import { LoadingScreen } from "./components/ui/LoadingScreen";
import { Intro } from "./components/ui/Intro";
import { Navigation } from "./components/ui/Navigation";
import { Cursor } from "./components/ui/Cursor";
import { ProductPanel } from "./components/ui/ProductPanel";
import { Campaign } from "./components/ui/Campaign";
import { Collection } from "./components/ui/Collection";
import { Finale } from "./components/ui/Finale";
import { ROOM_COUNT } from "./data/rooms";
import { ASSETS } from "./lib/assets";

function webglAvailable(): boolean {
  try {
    const c = document.createElement("canvas");
    return !!(c.getContext("webgl2") || c.getContext("webgl"));
  } catch {
    return false;
  }
}

/** Cinema bars — a blink of black between rooms. */
function Letterbox() {
  const transition = useExperience((s) => s.transition);
  const reduced = useExperience((s) => s.reducedMotion);
  if (reduced || transition === 0) return null;
  return (
    <div key={transition} className="pointer-events-none fixed inset-0 z-[45]" aria-hidden="true">
      <motion.div
        initial={{ scaleY: 0 }}
        animate={{ scaleY: [0, 1, 1, 0] }}
        transition={{ duration: 1.25, times: [0, 0.3, 0.72, 1], ease: "power2.inOut" }}
        className="absolute inset-x-0 top-0 h-[9vh] origin-top bg-ink"
      />
      <motion.div
        initial={{ scaleY: 0 }}
        animate={{ scaleY: [0, 1, 1, 0] }}
        transition={{ duration: 1.25, times: [0, 0.3, 0.72, 1], ease: "power2.inOut" }}
        className="absolute inset-x-0 bottom-0 h-[9vh] origin-bottom bg-ink"
      />
    </div>
  );
}

/** Graceful path when WebGL is unavailable — the campaign survives as editorial. */
function StaticFallback() {
  const setOverlay = useExperience((s) => s.setOverlay);
  const phase = useExperience((s) => s.phase);
  const beginIntro = useExperience((s) => s.beginIntro);
  const startExperience = useExperience((s) => s.startExperience);

  useEffect(() => {
    if (phase === "loading") {
      const t = window.setTimeout(beginIntro, 1800);
      return () => window.clearTimeout(t);
    }
    if (phase === "intro") {
      const t = window.setTimeout(startExperience, 4200);
      return () => window.clearTimeout(t);
    }
  }, [phase, beginIntro, startExperience]);

  return (
    <div className="fixed inset-0 overflow-y-auto bg-ink">
      <img src={ASSETS.editorial.silhouette} alt="A figure holding a structured bag in a shaft of warm light" className="absolute inset-0 h-full w-full object-cover opacity-40" />
      <div className="relative flex min-h-full flex-col items-center justify-center px-6 text-center">
        <p className="tracking-mega font-body text-[11px] uppercase text-brass">Maison Élan — 2026</p>
        <h1 className="mt-6 font-display text-6xl font-light leading-[0.95] text-bone sm:text-8xl">
          Objects<br /><em className="italic text-brassl">of Desire</em>
        </h1>
        <p className="mt-6 max-w-md font-body text-sm leading-relaxed text-parch/80">
          Your browser could not open the 3D house, so the maison receives you in stills.
          The collection and the campaign remain.
        </p>
        <div className="mt-10 flex gap-4">
          <button onClick={() => setOverlay("collection")} className="border border-brass/60 px-8 py-3 font-body text-[10.5px] uppercase tracking-[0.28em] text-brassl hover:bg-brassl hover:text-ink transition-colors">
            The collection
          </button>
          <button onClick={() => setOverlay("campaign")} className="border border-umber px-8 py-3 font-body text-[10.5px] uppercase tracking-[0.28em] text-sand hover:border-brass hover:text-brassl transition-colors">
            The campaign
          </button>
        </div>
      </div>
    </div>
  );
}

export default function App() {
  const [webgl] = useState(webglAvailable);
  const phase = useExperience((s) => s.phase);
  const overlay = useExperience((s) => s.overlay);
  const reduced = useExperience((s) => s.reducedMotion);

  /* keyboard: walk the rooms, escape the frame */
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const s = useExperience.getState();
      if (s.phase !== "explore") return;
      if (e.key === "Escape") {
        if (s.focusId) s.unfocus();
        else if (s.menuOpen) s.setMenu(false);
        else if (s.overlay) s.setOverlay(null);
        return;
      }
      if (s.overlay || s.menuOpen || s.focusId) return;
      if (e.key === "ArrowRight" || e.key === "ArrowDown") s.goRoom(s.currentRoom + 1);
      if (e.key === "ArrowLeft" || e.key === "ArrowUp") s.goRoom(s.currentRoom - 1);
      const n = parseInt(e.key, 10);
      if (n >= 1 && n <= ROOM_COUNT) s.goRoom(n - 1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  /* wheel: scrolling walks the enfilade — one room per gesture, debounced */
  useEffect(() => {
    let acc = 0;
    let locked = false;
    let resetTimer = 0;
    const onWheel = (e: WheelEvent) => {
      const s = useExperience.getState();
      if (s.phase !== "explore" || s.overlay || s.menuOpen || s.focusId) return;
      if (locked) return;
      acc += e.deltaY;
      window.clearTimeout(resetTimer);
      resetTimer = window.setTimeout(() => { acc = 0; }, 420);
      if (Math.abs(acc) > 140) {
        locked = true;
        acc = 0;
        s.goRoom(s.currentRoom + (e.deltaY > 0 ? 1 : -1));
        window.setTimeout(() => { locked = false; }, s.reducedMotion ? 500 : 2100);
      }
    };
    window.addEventListener("wheel", onWheel, { passive: true });
    return () => {
      window.removeEventListener("wheel", onWheel);
      window.clearTimeout(resetTimer);
    };
  }, []);

  /* touch: horizontal swipe walks the enfilade */
  useEffect(() => {
    let startX = 0;
    let startY = 0;
    const onStart = (e: TouchEvent) => {
      startX = e.touches[0].clientX;
      startY = e.touches[0].clientY;
    };
    const onEnd = (e: TouchEvent) => {
      const s = useExperience.getState();
      if (s.phase !== "explore" || s.overlay || s.menuOpen || s.focusId) return;
      const dx = e.changedTouches[0].clientX - startX;
      const dy = e.changedTouches[0].clientY - startY;
      if (Math.abs(dx) > 70 && Math.abs(dx) > Math.abs(dy) * 1.6) {
        s.goRoom(s.currentRoom + (dx < 0 ? 1 : -1));
      }
    };
    window.addEventListener("touchstart", onStart, { passive: true });
    window.addEventListener("touchend", onEnd, { passive: true });
    return () => {
      window.removeEventListener("touchstart", onStart);
      window.removeEventListener("touchend", onEnd);
    };
  }, []);

  return (
    <div className="relative h-full w-full overflow-hidden bg-ink font-body text-bone">
      {webgl ? <Experience /> : <StaticFallback />}

      {/* atmosphere */}
      <div className="vignette pointer-events-none fixed inset-0 z-20" aria-hidden="true" />
      {!reduced && <div className="film-grain pointer-events-none fixed -inset-10 z-20 opacity-[0.055]" aria-hidden="true" />}
      <Letterbox />

      {/* sequences */}
      {phase === "loading" && <LoadingScreen />}
      {phase === "intro" && <Intro />}

      {/* interface */}
      <Navigation />
      <ProductPanel />
      <AnimatePresence>
        {overlay === "campaign" && <Campaign key="campaign" />}
        {overlay === "collection" && <Collection key="collection" />}
      </AnimatePresence>
      <Finale />
      <Cursor />
    </div>
  );
}
