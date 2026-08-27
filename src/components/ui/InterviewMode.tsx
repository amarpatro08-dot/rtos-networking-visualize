import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { useExperience } from "../../store/experience";
import { INTERVIEW_QS, HOSTILE_QS } from "../../data/content";

/** Interview mode — design Q&A plus the hostile review.
 *  Reveals engineering considerations; fabricates no personal experience. */
export function InterviewMode() {
  const setOverlay = useExperience((s) => s.setOverlay);
  const reduced = useExperience((s) => s.reducedMotion);
  const [tab, setTab] = useState<"design" | "hostile">("design");
  const [open, setOpen] = useState<number | null>(0);

  return (
    <motion.div
      initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
      transition={{ duration: reduced ? 0.2 : 0.55 }}
      className="grid-bg fixed inset-0 z-40 bg-void/[0.97]"
      role="dialog" aria-modal="true" aria-label="Interview mode"
    >
      <div className="editorial-scroll h-full overflow-y-auto">
        <div className="mx-auto max-w-4xl px-6 pb-24 pt-20 sm:px-10">
          <header className="flex items-start justify-between">
            <div>
              <p className="tracking-data font-mono text-[10px] uppercase text-amber">Interview mode · defend the design</p>
              <h2 className="mt-3 font-display text-5xl font-bold text-phosphor sm:text-7xl">
                Ask the<br /><span className="text-steel">hard things</span>
              </h2>
            </div>
            <button
              data-cursor="Close"
              onClick={() => setOverlay(null)}
              className="group flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-seam text-steel transition-colors hover:border-amber hover:text-amber"
              aria-label="Close interview mode"
            >
              <svg viewBox="0 0 14 14" className="h-3 w-3 transition-transform duration-300 group-hover:rotate-90" stroke="currentColor" strokeWidth="1.2">
                <path d="M1 1l12 12M13 1L1 13" />
              </svg>
            </button>
          </header>

          <div className="mt-8 flex gap-2">
            {([["design", "Design questions"], ["hostile", "Hostile review"]] as const).map(([id, label]) => (
              <button
                key={id}
                onClick={() => { setTab(id); setOpen(0); }}
                className={`border px-5 py-2.5 font-mono text-[10px] uppercase tracking-data transition-colors ${
                  tab === id ? "border-amber bg-amber/10 text-amber" : "border-seam text-steel hover:border-steel"
                }`}
                aria-pressed={tab === id}
              >
                {label}
              </button>
            ))}
          </div>

          {tab === "design" && (
            <div className="mt-8 space-y-3">
              {INTERVIEW_QS.map((q, i) => (
                <motion.div
                  key={q.q}
                  initial={{ opacity: 0, y: reduced ? 0 : 18 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true }}
                  transition={{ duration: reduced ? 0.15 : 0.5, delay: i * 0.04 }}
                  className="border border-seam bg-shell"
                >
                  <button
                    onClick={() => setOpen(open === i ? null : i)}
                    className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left"
                    aria-expanded={open === i}
                  >
                    <span className="font-display text-xl font-semibold text-phosphor">{q.q}</span>
                    <span className={`font-mono text-amber transition-transform duration-300 ${open === i ? "rotate-45" : ""}`}>+</span>
                  </button>
                  <AnimatePresence>
                    {open === i && (
                      <motion.div
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: "auto", opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        transition={{ duration: reduced ? 0.1 : 0.35 }}
                        className="overflow-hidden"
                      >
                        <div className="grid gap-4 border-t border-seam px-5 py-4 sm:grid-cols-2">
                          {([["Design decision", q.decision], ["Trade-off", q.tradeoff], ["Failure mode", q.failure], ["Test strategy", q.test]] as const).map(([k, v]) => (
                            <div key={k}>
                              <div className="mb-1 font-mono text-[9px] tracking-data uppercase text-amber">{k}</div>
                              <p className="font-body text-[12.5px] leading-relaxed text-steel">{v}</p>
                            </div>
                          ))}
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </motion.div>
              ))}
            </div>
          )}

          {tab === "hostile" && (
            <div className="mt-8 space-y-3">
              <p className="mb-4 border border-alert/40 bg-alert/5 px-4 py-2.5 font-mono text-[9.5px] tracking-data uppercase text-alert">
                the hostile interviewer — expected engineering considerations, not rehearsed answers
              </p>
              {HOSTILE_QS.map((q, i) => (
                <motion.div
                  key={q.q}
                  initial={{ opacity: 0, y: reduced ? 0 : 18 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true }}
                  transition={{ duration: reduced ? 0.15 : 0.5, delay: i * 0.04 }}
                  className="border border-seam bg-shell"
                >
                  <button
                    onClick={() => setOpen(open === i ? null : i)}
                    className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left"
                    aria-expanded={open === i}
                  >
                    <span className="font-display text-lg font-semibold text-phosphor">“{q.q}”</span>
                    <span className={`font-mono text-alert transition-transform duration-300 ${open === i ? "rotate-45" : ""}`}>+</span>
                  </button>
                  <AnimatePresence>
                    {open === i && (
                      <motion.div
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: "auto", opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        transition={{ duration: reduced ? 0.1 : 0.35 }}
                        className="overflow-hidden"
                      >
                        <div className="border-t border-seam px-5 py-4">
                          <div className="mb-2 font-mono text-[9px] tracking-data uppercase text-dim">expected engineering considerations</div>
                          <ul className="space-y-2">
                            {q.considerations.map((c) => (
                              <li key={c} className="flex gap-3 font-body text-[12.5px] leading-relaxed text-steel">
                                <span className="text-amber">▸</span>{c}
                              </li>
                            ))}
                          </ul>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </motion.div>
              ))}
            </div>
          )}
        </div>
      </div>
    </motion.div>
  );
}
