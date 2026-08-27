import { useEffect, useRef, useState } from "react";
import { motion } from "framer-motion";
import { useExperience } from "../../store/experience";
import { preloadAssets } from "../../lib/assets";

/** Cinematic load — typography first, percentage whisper, no spinner. */
export function LoadingScreen() {
  const progress = useExperience((s) => s.progress);
  const setProgress = useExperience((s) => s.setProgress);
  const beginIntro = useExperience((s) => s.beginIntro);
  const [leaving, setLeaving] = useState(false);
  const started = useRef(false);

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    // give the title a beat of screen time even on a warm cache
    const min = new Promise((r) => window.setTimeout(r, 1600));
    const assets = preloadAssets(setProgress);
    Promise.all([min, assets]).then(() => {
      setProgress(1);
      window.setTimeout(() => setLeaving(true), 350);
    });
  }, [setProgress]);

  useEffect(() => {
    if (!leaving) return;
    const t = window.setTimeout(beginIntro, 900);
    return () => window.clearTimeout(t);
  }, [leaving, beginIntro]);

  return (
    <motion.div
      className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-ink"
      animate={leaving ? { opacity: 0 } : { opacity: 1 }}
      transition={{ duration: 0.9, ease: [0.4, 0, 0.2, 1] }}
      aria-label="Loading the experience"
      role="status"
    >
      <motion.p
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 1, delay: 0.2 }}
        className="tracking-hi font-body text-[11px] font-light uppercase text-brass"
      >
        Maison Élan presents
      </motion.p>
      <motion.h1
        initial={{ opacity: 0, y: 26, letterSpacing: "0.08em" }}
        animate={{ opacity: 1, y: 0, letterSpacing: "0.02em" }}
        transition={{ duration: 1.4, delay: 0.45, ease: [0.2, 0.7, 0.2, 1] }}
        className="mt-6 font-display text-6xl font-light text-bone sm:text-8xl"
      >
        MAISON <em className="font-normal italic text-brassl">ÉLAN</em>
      </motion.h1>
      <motion.p
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 1.2, delay: 1.1 }}
        className="tracking-mega mt-5 font-body text-[12px] font-light uppercase text-sand"
      >
        Objects of Desire
      </motion.p>
      <motion.p
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 1.2, delay: 1.5 }}
        className="mt-2 font-display text-xl italic text-smoke"
      >
        2026
      </motion.p>

      <div className="absolute bottom-14 left-1/2 w-56 -translate-x-1/2">
        <div className="h-px w-full bg-umber">
          <div
            className="h-px bg-brass transition-[width] duration-500 ease-out"
            style={{ width: `${Math.round(progress * 100)}%` }}
          />
        </div>
        <div className="mt-3 flex justify-between font-body text-[10px] tracking-hi uppercase text-smoke">
          <span>entering the house</span>
          <span className="tabular-nums text-brass">{Math.round(progress * 100)}%</span>
        </div>
      </div>
    </motion.div>
  );
}
