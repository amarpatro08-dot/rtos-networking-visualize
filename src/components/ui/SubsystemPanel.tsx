import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { useExperience } from "../../store/experience";
import { subsystemById } from "../../data/subsystems";
import { SOURCES } from "../../data/sources";
import { ZONES } from "../../data/zones";

/** Subsystem detail — slides in as the camera settles on the object.
 *  VIEW IMPLEMENTATION opens the corresponding firmware module. */
export function SubsystemPanel() {
  const focusId = useExperience((s) => s.focusId);
  const unfocus = useExperience((s) => s.unfocus);
  const setOverlay = useExperience((s) => s.setOverlay);
  const reduced = useExperience((s) => s.reducedMotion);
  const interviewMode = useExperience((s) => s.interviewMode);
  const [showSource, setShowSource] = useState(false);
  const sub = focusId ? subsystemById(focusId) : null;
  const source = sub ? SOURCES[sub.implementation.sourceKey] : null;

  return (
    <AnimatePresence>
      {sub && (
        <>
          <motion.button
            key="backdrop"
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            transition={{ duration: reduced ? 0.15 : 0.6 }}
            onClick={() => { setShowSource(false); unfocus(); }}
            className="fixed inset-0 z-40 bg-void/50"
            aria-label="Return to the zone"
          />
          <motion.aside
            key="panel"
            role="dialog" aria-modal="true"
            aria-label={`${sub.name} — ${sub.layer}`}
            initial={{ x: "100%" }} animate={{ x: 0 }} exit={{ x: "100%" }}
            transition={{ duration: reduced ? 0.2 : 0.8, ease: [0.2, 0.7, 0.2, 1] }}
            className="editorial-scroll fixed inset-y-0 right-0 z-50 flex w-full flex-col overflow-y-auto border-l border-seam bg-void/[0.97] sm:w-[460px]"
          >
            <div className="flex items-start justify-between px-7 pt-6">
              <span className="font-mono text-sm tracking-data text-dim">{sub.code}</span>
              <button
                data-cursor="Close"
                onClick={() => { setShowSource(false); unfocus(); }}
                className="group mt-1 flex h-9 w-9 items-center justify-center rounded-full border border-seam text-steel transition-colors hover:border-amber hover:text-amber"
                aria-label="Close subsystem panel"
              >
                <svg viewBox="0 0 14 14" className="h-3 w-3 transition-transform duration-300 group-hover:rotate-90" stroke="currentColor" strokeWidth="1.2">
                  <path d="M1 1l12 12M13 1L1 13" />
                </svg>
              </button>
            </div>

            <div className="px-7 pb-10">
              <p className="tracking-data mt-4 font-mono text-[10px] uppercase text-amber">{sub.layer}</p>
              <h2 className="mt-2 font-display text-4xl font-bold text-phosphor sm:text-5xl">{sub.name}</h2>
              <p className="mt-1 font-display text-lg italic text-steel">“{sub.tagline}”</p>

              <p className="mt-5 font-body text-[13.5px] leading-relaxed text-steel">{sub.role}</p>

              {sub.flow && (
                <div className="mt-5 border border-seam bg-shell p-4">
                  <div className="mb-2 font-mono text-[9px] tracking-data uppercase text-dim">signal path</div>
                  {sub.flow.map((f, i) => (
                    <div key={i} className="font-mono text-[11px] leading-relaxed text-steel">
                      <span className="text-amber">{String(i + 1).padStart(2, "0")}</span> {f}
                    </div>
                  ))}
                </div>
              )}

              <div className="mt-6 space-y-3 border-t border-seam pt-5">
                {sub.specs.map(([k, v]) => (
                  <div key={k} className="flex items-baseline justify-between gap-6">
                    <span className="tracking-data font-mono text-[9px] uppercase text-mist">{k}</span>
                    <span className="text-right font-mono text-[11px] text-steel">{v}</span>
                  </div>
                ))}
              </div>

              {/* interview mode: the design defence */}
              {interviewMode && (
                <div className="mt-6 border border-amber/40 bg-amber/5 p-4">
                  <div className="mb-2 font-mono text-[9px] tracking-data uppercase text-amber">design defence · interview mode</div>
                  <div className="space-y-2.5 font-body text-[12px] leading-relaxed text-steel">
                    <p><span className="text-phosphor">Decision — </span>{sub.why.decision}</p>
                    <p><span className="text-phosphor">Trade-off — </span>{sub.why.tradeoff}</p>
                    <p><span className="text-phosphor">Failure mode — </span>{sub.why.failure}</p>
                    <p><span className="text-phosphor">Test — </span>{sub.why.test}</p>
                  </div>
                </div>
              )}

              <div className="mt-7 flex flex-col gap-3">
                <button
                  data-cursor="Source"
                  onClick={() => setShowSource(!showSource)}
                  className="group relative overflow-hidden border border-amber/60 py-3.5 font-mono text-[10.5px] uppercase tracking-data text-amber transition-colors hover:text-void"
                >
                  <span className="absolute inset-0 -translate-x-full bg-amber transition-transform duration-500 ease-out group-hover:translate-x-0" />
                  <span className="relative">{showSource ? "Hide implementation" : "View implementation"}</span>
                </button>
                <button
                  data-cursor="Map"
                  onClick={() => { setShowSource(false); setOverlay("system"); }}
                  className="font-mono text-[10px] uppercase tracking-data text-mist transition-colors hover:text-phosphor"
                >
                  ← Open system map · {ZONES[sub.zone].name} zone
                </button>
              </div>

              <AnimatePresence>
                {showSource && source && (
                  <motion.div
                    key="src"
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: "auto" }}
                    exit={{ opacity: 0, height: 0 }}
                    transition={{ duration: reduced ? 0.15 : 0.4 }}
                    className="overflow-hidden"
                  >
                    <div className="mt-5 border border-seam bg-shell">
                      <div className="flex items-center justify-between border-b border-seam px-4 py-2">
                        <span className="font-mono text-[10.5px] text-amber">{sub.implementation.file}</span>
                        <span className="font-mono text-[8.5px] tracking-data uppercase text-dim">{source.note}</span>
                      </div>
                      <pre className="editorial-scroll max-h-80 overflow-auto p-4 font-mono text-[10.5px] leading-[1.7] text-steel">
                        <code>{source.code}</code>
                      </pre>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </motion.aside>
        </>
      )}
    </AnimatePresence>
  );
}
