import { useEffect } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { useExperience } from "../../store/experience";

/** End of the walk — the lab states its thesis and offers the next doors. */
export function Finale() {
  const overlay = useExperience((s) => s.overlay);
  const setOverlay = useExperience((s) => s.setOverlay);
  const currentZone = useExperience((s) => s.currentZone);
  const phase = useExperience((s) => s.phase);
  const focusId = useExperience((s) => s.focusId);
  const reduced = useExperience((s) => s.reducedMotion);
  const [seen, setSeen] = useEffectOnce();

  useEffect(() => {
    if (phase === "explore" && currentZone === 4 && !seen && !focusId && overlay === null) {
      const t = window.setTimeout(() => {
        setSeen();
        setOverlay("finale");
      }, reduced ? 400 : 2000);
      return () => window.clearTimeout(t);
    }
  }, [phase, currentZone, seen, focusId, overlay, reduced, setSeen, setOverlay]);

  const open = overlay === "finale";

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
          transition={{ duration: reduced ? 0.2 : 1.1, ease: [0.4, 0, 0.2, 1] }}
          className="fixed inset-0 z-40 flex flex-col items-center justify-center bg-void/60 px-6 text-center"
          role="dialog" aria-modal="true" aria-label="End of the walk"
        >
          <motion.p
            initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }}
            transition={{ duration: reduced ? 0.2 : 0.9, delay: 0.3 }}
            className="tracking-mega font-mono text-[10px] uppercase text-amber"
          >
            You have walked the machine
          </motion.p>
          <motion.h2
            initial={{ opacity: 0, y: 34, letterSpacing: "0.1em" }}
            animate={{ opacity: 1, y: 0, letterSpacing: "0.01em" }}
            transition={{ duration: reduced ? 0.25 : 1.3, delay: 0.5, ease: [0.2, 0.7, 0.2, 1] }}
            className="mt-8 font-display text-6xl font-bold leading-[0.98] text-phosphor sm:text-8xl"
          >
            Show the<br /><span className="text-steel">engineering.</span>
          </motion.h2>
          <motion.p
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.9, delay: 1.2 }}
            className="tracking-data mt-8 font-mono text-[10px] uppercase text-mist"
          >
            five zones · fifteen subsystems · one deterministic simulation
          </motion.p>

          <motion.div
            initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }}
            transition={{ duration: reduced ? 0.2 : 0.8, delay: 1.5 }}
            className="mt-12 flex flex-col items-center gap-4 sm:flex-row"
          >
            <button
              data-cursor="Map"
              onClick={() => setOverlay("system")}
              className="group relative overflow-hidden border border-amber/70 px-10 py-4 font-mono text-[10.5px] uppercase tracking-data text-amber transition-colors hover:text-void"
            >
              <span className="absolute inset-0 -translate-x-full bg-amber transition-transform duration-500 ease-out group-hover:translate-x-0" />
              <span className="relative">Open the system map</span>
            </button>
            <button
              data-cursor="Interview"
              onClick={() => setOverlay("interview")}
              className="border border-seam px-10 py-4 font-mono text-[10.5px] uppercase tracking-data text-steel transition-colors hover:border-amber hover:text-amber"
            >
              Enter interview mode
            </button>
            <button
              data-cursor="Stay"
              onClick={() => setOverlay(null)}
              className="font-mono text-[9.5px] uppercase tracking-data text-dim transition-colors hover:text-phosphor"
            >
              stay in the fault lab
            </button>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

import { useState } from "react";
function useEffectOnce(): [boolean, () => void] {
  const [seen, setSeen] = useState(false);
  return [seen, () => setSeen(true)];
}
