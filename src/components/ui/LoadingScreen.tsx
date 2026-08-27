import { useEffect, useRef, useState } from "react";
import { motion } from "framer-motion";
import { useExperience } from "../../store/experience";
import { preloadAssets } from "../../lib/assets";
import { BOOT_LINES } from "../../data/content";

/** Boot-style load — POST lines land in order, progress is the preload. */
export function LoadingScreen() {
  const progress = useExperience((s) => s.progress);
  const setProgress = useExperience((s) => s.setProgress);
  const beginIntro = useExperience((s) => s.beginIntro);
  const reduced = useExperience((s) => s.reducedMotion);
  const [leaving, setLeaving] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const started = useRef(false);

  useEffect(() => {
    const iv = window.setInterval(() => setElapsed((e) => e + 0.1), 100);
    return () => window.clearInterval(iv);
  }, []);

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    const min = new Promise((r) => window.setTimeout(r, 1700));
    Promise.all([min, preloadAssets(setProgress)]).then(() => {
      setProgress(1);
      window.setTimeout(() => setLeaving(true), 420);
    });
  }, [setProgress]);

  useEffect(() => {
    if (!leaving) return;
    const t = window.setTimeout(beginIntro, reduced ? 300 : 950);
    return () => window.clearTimeout(t);
  }, [leaving, beginIntro, reduced]);

  const visibleLines = BOOT_LINES.filter((l) => elapsed >= l.at);

  return (
    <motion.div
      className="fixed inset-0 z-50 flex flex-col bg-void"
      animate={leaving ? { opacity: 0 } : { opacity: 1 }}
      transition={{ duration: 0.9, ease: [0.4, 0, 0.2, 1] }}
      role="status"
      aria-label="Initializing the laboratory"
    >
      <div className="flex flex-1 flex-col items-center justify-center px-6">
        <motion.p
          initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.9, delay: 0.15 }}
          className="tracking-mega font-mono text-[10px] uppercase text-steel"
        >
          Embedded Systems Laboratory
        </motion.p>
        <motion.h1
          initial={{ opacity: 0, y: 26, letterSpacing: "0.12em" }}
          animate={{ opacity: 1, y: 0, letterSpacing: "0.02em" }}
          transition={{ duration: 1.3, delay: 0.4, ease: [0.2, 0.7, 0.2, 1] }}
          className="mt-6 text-center font-display text-5xl font-bold text-phosphor sm:text-7xl"
        >
          NETWORK CONTROLLER
        </motion.h1>
        <motion.p
          initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 1, delay: 1 }}
          className="mt-3 font-display text-xl italic text-amber"
        >
          Platform 01
        </motion.p>
        <motion.p
          initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 1, delay: 1.3 }}
          className="tracking-data mt-5 font-mono text-[10px] uppercase text-mist"
        >
          RTOS / ARM / Networking / Telemetry
        </motion.p>
      </div>

      {/* boot log + progress */}
      <div className="mx-auto mb-12 w-full max-w-md px-6">
        <div className="h-40 overflow-hidden font-mono text-[10.5px] leading-[1.9] text-mist">
          {visibleLines.map((l) => (
            <div key={l.text} className="fade-in flex gap-3">
              <span className="text-dim">[{l.at.toFixed(2).padStart(5, "0")}]</span>
              <span className={l.text === "SYSTEM READY" ? "text-signal" : "text-steel"}>{l.text}</span>
            </div>
          ))}
        </div>
        <div className="mt-4 h-px w-full bg-seam">
          <div className="h-px bg-amber transition-[width] duration-500 ease-out" style={{ width: `${Math.round(progress * 100)}%` }} />
        </div>
        <div className="mt-3 flex justify-between font-mono text-[9.5px] tracking-data uppercase text-mist">
          <span>system initializing…</span>
          <span className="tabular-nums text-amber">{Math.round(progress * 100)}%</span>
        </div>
      </div>
    </motion.div>
  );
}
