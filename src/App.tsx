import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { useExperience } from "./store/experience";
import { Experience } from "./components/Experience";
import { LoadingScreen } from "./components/ui/LoadingScreen";
import { Intro } from "./components/ui/Intro";
import { Navigation } from "./components/ui/Navigation";
import { Cursor } from "./components/ui/Cursor";
import { SubsystemPanel } from "./components/ui/SubsystemPanel";
import { SystemMap } from "./components/ui/SystemMap";
import { ArchitectureView } from "./components/ui/ArchitectureView";
import { TelemetryPanel } from "./components/ui/TelemetryPanel";
import { FaultConsole } from "./components/ui/FaultConsole";
import { CommandConsole } from "./components/ui/CommandConsole";
import { InterviewMode } from "./components/ui/InterviewMode";
import { Finale } from "./components/ui/Finale";
import { ZONE_COUNT } from "./data/zones";
import { sim } from "./lib/simEngine";

function webglAvailable(): boolean {
  try {
    const c = document.createElement("canvas");
    return !!(c.getContext("webgl2") || c.getContext("webgl"));
  } catch {
    return false;
  }
}

/** Cinema bars — a blink of black between zones. */
function Letterbox() {
  const transition = useExperience((s) => s.transition);
  const reduced = useExperience((s) => s.reducedMotion);
  if (reduced || transition === 0) return null;
  return (
    <div key={transition} className="pointer-events-none fixed inset-0 z-[45]" aria-hidden="true">
      <motion.div
        initial={{ scaleY: 0 }}
        animate={{ scaleY: [0, 1, 1, 0] }}
        transition={{ duration: 1.2, times: [0, 0.3, 0.72, 1], ease: "power2.inOut" }}
        className="absolute inset-x-0 top-0 h-[9vh] origin-top bg-void"
      />
      <motion.div
        initial={{ scaleY: 0 }}
        animate={{ scaleY: [0, 1, 1, 0] }}
        transition={{ duration: 1.2, times: [0, 0.3, 0.72, 1], ease: "power2.inOut" }}
        className="absolute inset-x-0 bottom-0 h-[9vh] origin-bottom bg-void"
      />
    </div>
  );
}

/** Honest refusal — hardware mode needs a real backend. */
function HardwareNotice() {
  const hwNotice = useExperience((s) => s.hwNotice);
  const dismiss = useExperience((s) => s.dismissHwNotice);
  return (
    <AnimatePresence>
      {hwNotice && (
        <motion.div
          initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
          className="fixed inset-0 z-[60] flex items-center justify-center bg-void/80 px-6"
          role="alertdialog" aria-modal="true" aria-label="Hardware backend not connected"
        >
          <motion.div
            initial={{ y: 24, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 24, opacity: 0 }}
            className="w-full max-w-md border border-alert/50 bg-shell p-7"
          >
            <p className="font-mono text-[9.5px] tracking-data uppercase text-alert">hardware backend not connected</p>
            <h3 className="mt-3 font-display text-2xl font-semibold text-phosphor">This twin runs on simulation.</h3>
            <p className="mt-3 font-body text-[13px] leading-relaxed text-steel">
              No probe is attached, so hardware mode cannot arm — this page will not pretend otherwise.
              On the real project, <span className="font-mono text-[12px] text-amber">tools/orctl.py --backend hw</span> bridges
              this interface to the device over UDP:4210; the panels, protocol and camera are already wired for it.
            </p>
            <button
              data-cursor="OK"
              onClick={dismiss}
              className="mt-5 border border-seam px-6 py-2.5 font-mono text-[10px] uppercase tracking-data text-steel transition-colors hover:border-amber hover:text-amber"
            >
              stay in simulation
            </button>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/** Graceful path when WebGL is unavailable — the engineering survives as documents. */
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
      const t = window.setTimeout(startExperience, 4000);
      return () => window.clearTimeout(t);
    }
  }, [phase, beginIntro, startExperience]);

  return (
    <div className="grid-bg fixed inset-0 overflow-y-auto bg-void">
      <div className="relative flex min-h-full flex-col items-center justify-center px-6 py-20 text-center">
        <p className="tracking-mega font-mono text-[10px] uppercase text-amber">Embedded Systems Laboratory</p>
        <h1 className="mt-6 font-display text-5xl font-bold leading-[0.98] text-phosphor sm:text-7xl">
          Network<br />Controller <span className="text-steel">· P01</span>
        </h1>
        <p className="mt-6 max-w-md font-body text-sm leading-relaxed text-steel">
          Your browser could not open the 3D laboratory, so the machine meets you in documents.
          The architecture, the subsystems and the interview material remain.
        </p>
        <div className="mt-10 flex flex-wrap justify-center gap-4">
          <button onClick={() => setOverlay("system")} className="border border-amber/60 px-8 py-3 font-mono text-[10.5px] uppercase tracking-data text-amber transition-colors hover:bg-amber hover:text-void">
            System map
          </button>
          <button onClick={() => setOverlay("architecture")} className="border border-seam px-8 py-3 font-mono text-[10.5px] uppercase tracking-data text-steel transition-colors hover:border-amber hover:text-amber">
            Architecture
          </button>
          <button onClick={() => setOverlay("interview")} className="border border-seam px-8 py-3 font-mono text-[10.5px] uppercase tracking-data text-steel transition-colors hover:border-amber hover:text-amber">
            Interview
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

  /* the simulation boots when the lab opens */
  useEffect(() => {
    if (phase === "explore") sim.start();
  }, [phase]);

  /* keyboard: walk zones, escape the frame */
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
      if (e.key === "ArrowRight" || e.key === "ArrowDown") s.goZone(s.currentZone + 1);
      if (e.key === "ArrowLeft" || e.key === "ArrowUp") s.goZone(s.currentZone - 1);
      const n = parseInt(e.key, 10);
      if (n >= 1 && n <= ZONE_COUNT) s.goZone(n - 1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  /* wheel: one zone per deliberate gesture */
  useEffect(() => {
    let last = 0;
    const onWheel = (e: WheelEvent) => {
      const s = useExperience.getState();
      if (s.phase !== "explore" || s.overlay || s.menuOpen || s.focusId) return;
      if (Math.abs(e.deltaY) < 24) return;
      const now = Date.now();
      if (now - last < 1300) return;
      last = now;
      s.goZone(s.currentZone + (e.deltaY > 0 ? 1 : -1));
    };
    window.addEventListener("wheel", onWheel, { passive: true });
    return () => window.removeEventListener("wheel", onWheel);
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
        s.goZone(s.currentZone + (dx < 0 ? 1 : -1));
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
    <div className="relative h-full w-full overflow-hidden bg-void font-body text-phosphor">
      {webgl ? <Experience /> : <StaticFallback />}

      {/* atmosphere */}
      <div className="vignette pointer-events-none fixed inset-0 z-20" aria-hidden="true" />
      {!reduced && <div className="film-grain pointer-events-none fixed -inset-10 z-20 opacity-[0.05]" aria-hidden="true" />}
      <Letterbox />

      {/* sequences */}
      {phase === "loading" && <LoadingScreen />}
      {phase === "intro" && <Intro />}

      {/* interface */}
      <Navigation />
      <SubsystemPanel />
      <AnimatePresence>
        {overlay === "system" && <SystemMap key="system" />}
        {overlay === "architecture" && <ArchitectureView key="architecture" />}
        {overlay === "telemetry" && <TelemetryPanel key="telemetry" />}
        {overlay === "faults" && <FaultConsole key="faults" />}
        {overlay === "console" && <CommandConsole key="console" />}
        {overlay === "interview" && <InterviewMode key="interview" />}
      </AnimatePresence>
      <Finale />
      <HardwareNotice />
      <Cursor />
    </div>
  );
}
