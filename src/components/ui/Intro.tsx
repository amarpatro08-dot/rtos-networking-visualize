import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { useExperience } from "../../store/experience";

/** Title sequence — typography rises out of black, then the house fades in behind it. */
export function Intro() {
  const startExperience = useExperience((s) => s.startExperience);
  const reduced = useExperience((s) => s.reducedMotion);
  const [gone, setGone] = useState(false);

  useEffect(() => {
    const hold = reduced ? 1400 : 4600;
    const t1 = window.setTimeout(() => setGone(true), hold);
    const t2 = window.setTimeout(startExperience, hold + (reduced ? 300 : 1300));
    return () => { window.clearTimeout(t1); window.clearTimeout(t2); };
  }, [reduced, startExperience]);

  const d = reduced ? 0.2 : 1;

  return (
    <motion.div
      className="fixed inset-0 z-40 flex flex-col items-center justify-center bg-ink"
      animate={gone ? { opacity: 0 } : { opacity: 1 }}
      transition={{ duration: reduced ? 0.3 : 1.4, ease: [0.4, 0, 0.2, 1] }}
      aria-hidden="true"
    >
      <motion.div
        initial={{ opacity: 0, y: 30 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: d, delay: 0.2, ease: [0.2, 0.7, 0.2, 1] }}
        className="flex flex-col items-center"
      >
        <span className="hairline mb-8 w-24" />
        <h2 className="tracking-mega font-body text-[12px] font-light uppercase text-brass">
          An interactive fashion film
        </h2>
        <p className="mt-10 text-center font-display text-[13vw] font-light leading-[0.95] text-bone sm:text-8xl">
          Objects
          <br />
          <em className="italic text-brassl">of Desire</em>
        </p>
        <span className="hairline mt-10 w-24" />
        <p className="tracking-hi mt-6 font-body text-[11px] uppercase text-smoke">
          Five rooms · Five objects · One house
        </p>
      </motion.div>
    </motion.div>
  );
}
