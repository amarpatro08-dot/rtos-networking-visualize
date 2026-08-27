import { useEffect } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { useExperience } from "../../store/experience";

/**
 * The end of the walk. When the visitor reaches room V, the house
 * states its title one last time — over the scene, not instead of it.
 */
export function Finale() {
  const overlay = useExperience((s) => s.overlay);
  const setOverlay = useExperience((s) => s.setOverlay);
  const currentRoom = useExperience((s) => s.currentRoom);
  const phase = useExperience((s) => s.phase);
  const focusId = useExperience((s) => s.focusId);
  const finaleSeen = useExperience((s) => s.finaleSeen);
  const markFinaleSeen = useExperience((s) => s.markFinaleSeen);
  const reduced = useExperience((s) => s.reducedMotion);

  useEffect(() => {
    if (phase === "explore" && currentRoom === 4 && !finaleSeen && !focusId && overlay === null) {
      const t = window.setTimeout(() => {
        markFinaleSeen();
        setOverlay("finale");
      }, reduced ? 500 : 2200);
      return () => window.clearTimeout(t);
    }
  }, [phase, currentRoom, finaleSeen, focusId, overlay, reduced, markFinaleSeen, setOverlay]);

  const open = overlay === "finale";

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: reduced ? 0.2 : 1.1, ease: [0.4, 0, 0.2, 1] }}
          className="fixed inset-0 z-40 flex flex-col items-center justify-center bg-ink/55 px-6 text-center"
          role="dialog"
          aria-modal="true"
          aria-label="End of the experience"
        >
          <motion.p
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: reduced ? 0.2 : 0.9, delay: 0.3 }}
            className="tracking-mega font-body text-[11px] uppercase text-brass"
          >
            You have walked the house
          </motion.p>
          <motion.h2
            initial={{ opacity: 0, y: 34, letterSpacing: "0.1em" }}
            animate={{ opacity: 1, y: 0, letterSpacing: "0.01em" }}
            transition={{ duration: reduced ? 0.25 : 1.3, delay: 0.5, ease: [0.2, 0.7, 0.2, 1] }}
            className="mt-8 font-display text-6xl font-light leading-[0.95] text-bone sm:text-8xl lg:text-9xl"
          >
            Objects<br /><em className="italic text-brassl">of Desire</em>
          </motion.h2>
          <motion.p
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.9, delay: 1.2 }}
            className="tracking-hi mt-8 font-body text-[12px] uppercase text-sand"
          >
            Maison Élan — 2026
          </motion.p>

          <motion.div
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: reduced ? 0.2 : 0.8, delay: 1.6 }}
            className="mt-12 flex flex-col items-center gap-4"
          >
            <button
              data-cursor="Collection"
              onClick={() => setOverlay("collection")}
              className="group relative overflow-hidden border border-brass/70 px-12 py-4 font-body text-[11px] uppercase tracking-[0.3em] text-brassl transition-colors hover:text-ink"
            >
              <span className="absolute inset-0 -translate-x-full bg-brassl transition-transform duration-500 ease-out group-hover:translate-x-0" />
              <span className="relative">Discover the collection</span>
            </button>
            <button
              data-cursor="Stay"
              onClick={() => setOverlay(null)}
              className="font-body text-[10px] uppercase tracking-[0.26em] text-smoke transition-colors hover:text-bone"
            >
              Stay in the room a while longer
            </button>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
