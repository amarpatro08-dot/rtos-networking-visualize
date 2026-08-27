import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { useExperience } from "../../store/experience";

/** Title card — the lab states what it is, then the doors open. */
export function Intro() {
  const startExperience = useExperience((s) => s.startExperience);
  const reduced = useExperience((s) => s.reducedMotion);
  const [gone, setGone] = useState(false);

  useEffect(() => {
    const hold = reduced ? 1200 : 4200;
    const t1 = window.setTimeout(() => setGone(true), hold);
    const t2 = window.setTimeout(startExperience, hold + (reduced ? 250 : 1200));
    return () => { window.clearTimeout(t1); window.clearTimeout(t2); };
  }, [reduced, startExperience]);

  const states = ["BOOT", "SELF TEST", "INITIALIZING", "READY"];

  return (
    <motion.div
      className="fixed inset-0 z-40 flex flex-col items-center justify-center bg-void"
      animate={gone ? { opacity: 0 } : { opacity: 1 }}
      transition={{ duration: reduced ? 0.3 : 1.4, ease: [0.4, 0, 0.2, 1] }}
      aria-hidden="true"
    >
      <motion.div
        initial={{ opacity: 0, y: 28 }} animate={{ opacity: 1, y: 0 }}
        transition={{ duration: reduced ? 0.2 : 1, delay: 0.2, ease: [0.2, 0.7, 0.2, 1] }}
        className="flex flex-col items-center px-6"
      >
        <span className="hairline mb-8 w-24" />
        <h2 className="tracking-mega text-center font-mono text-[11px] uppercase text-amber">
          An interactive digital twin
        </h2>
        <p className="mt-8 text-center font-display text-6xl font-bold leading-[0.98] text-phosphor sm:text-8xl">
          Embedded RTOS<br />
          <span className="text-steel">Networking System</span>
        </p>
        <span className="hairline mt-10 w-24" />
        <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
          {states.map((s, i) => (
            <motion.span
              key={s}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.9 + i * 0.5, duration: 0.5 }}
              className="flex items-center gap-3 font-mono text-[10px] tracking-data uppercase text-mist"
            >
              <span className={`h-1.5 w-1.5 ${i === 3 ? "bg-signal" : "bg-amber"}`} />
              {s}
            </motion.span>
          ))}
        </div>
        <p className="tracking-data mt-6 font-mono text-[9.5px] uppercase text-dim">
          five zones · fifteen subsystems · one deterministic simulation
        </p>
      </motion.div>
    </motion.div>
  );
}
