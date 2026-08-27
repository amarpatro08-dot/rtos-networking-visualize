import { motion } from "framer-motion";
import { useExperience } from "../../store/experience";
import { useSimulation } from "../../store/simulation";
import { sim } from "../../lib/simEngine";
import { FAULTS } from "../../data/content";

/** Fault injection console — six scripted, reproducible fault arcs. */
export function FaultConsole() {
  const setOverlay = useExperience((s) => s.setOverlay);
  const reduced = useExperience((s) => s.reducedMotion);
  const s = useSimulation((x) => x.snap);

  return (
    <motion.div
      initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
      transition={{ duration: reduced ? 0.2 : 0.55 }}
      className="grid-bg fixed inset-0 z-40 bg-void/[0.97]"
      role="dialog" aria-modal="true" aria-label="Fault injection console"
    >
      <div className="editorial-scroll h-full overflow-y-auto">
        <div className="mx-auto max-w-5xl px-6 pb-24 pt-20 sm:px-10">
          <header className="flex items-start justify-between">
            <div>
              <p className="tracking-data font-mono text-[10px] uppercase text-amber">Fault injection · controlled · deterministic</p>
              <h2 className="mt-3 font-display text-5xl font-bold text-phosphor sm:text-6xl">
                Break it<br /><span className="text-steel">on purpose</span>
              </h2>
              <p className="mt-4 max-w-xl font-body text-sm leading-relaxed text-steel">
                Every fault below is a scripted scenario with a fixed arc — detect, handle, recover, re-state.
                Same seed, same timeline: anything you see here can be reproduced in an interview.
              </p>
            </div>
            <button
              data-cursor="Close"
              onClick={() => setOverlay(null)}
              className="group flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-seam text-steel transition-colors hover:border-amber hover:text-amber"
              aria-label="Close fault console"
            >
              <svg viewBox="0 0 14 14" className="h-3 w-3 transition-transform duration-300 group-hover:rotate-90" stroke="currentColor" strokeWidth="1.2">
                <path d="M1 1l12 12M13 1L1 13" />
              </svg>
            </button>
          </header>

          <div className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {FAULTS.map((f, i) => {
              const active = s.activeFault === f.simKey;
              return (
                <motion.div
                  key={f.id}
                  initial={{ opacity: 0, y: reduced ? 0 : 22 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true }}
                  transition={{ duration: reduced ? 0.15 : 0.5, delay: 0.05 + i * 0.05 }}
                  className={`flex flex-col border p-4 ${active ? "border-alert/70 bg-alert/5" : "border-seam bg-shell"}`}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-[9.5px] tracking-data text-dim">{f.id}</span>
                    {active && <span className="h-1.5 w-1.5 led-blink bg-alert" />}
                  </div>
                  <div className="mt-1.5 font-mono text-sm font-semibold text-phosphor">{f.name}</div>
                  <p className="mt-2 flex-1 font-body text-[11.5px] leading-snug text-steel/85">{f.brief}</p>
                  <div className="mt-3 border-t border-seam/70 pt-2.5 font-mono text-[9.5px] leading-relaxed text-mist">
                    {f.arc.split("→").map((step, j) => (
                      <span key={j}>
                        {j > 0 && <span className="text-amber"> → </span>}
                        {step.trim()}
                      </span>
                    ))}
                  </div>
                  <button
                    data-cursor="Inject"
                    disabled={active}
                    onClick={() => sim.injectFault(f.simKey)}
                    className={`mt-3 border py-2 font-mono text-[10px] uppercase tracking-data transition-colors ${
                      active
                        ? "cursor-not-allowed border-alert/50 text-alert"
                        : "border-seam text-steel hover:border-alert hover:text-alert"
                    }`}
                  >
                    {active ? "running…" : "inject fault"}
                  </button>
                </motion.div>
              );
            })}
          </div>

          {/* live arc readout */}
          <div className="mt-6 border border-seam bg-shell p-5">
            <div className="mb-2 flex items-center justify-between">
              <span className="font-mono text-[9px] tracking-data uppercase text-dim">active sequence</span>
              <span className={`font-mono text-[9px] tracking-data uppercase ${s.state === "FAULT" ? "text-alert" : "text-mist"}`}>
                device state: {s.state}{s.faultCode ? ` · ${s.faultCode}` : ""}
              </span>
            </div>
            {s.faultSeq ? (
              <div className="space-y-1.5 font-mono text-[11px]">
                {s.faultSeq.lines.map((l, i) => (
                  <div key={i} className={`flex gap-3 ${i === s.faultSeq!.lines.length - 1 ? "text-amber" : "text-steel"}`}>
                    <span className="text-dim">[{String(i + 1).padStart(2, "0")}]</span>{l}
                  </div>
                ))}
              </div>
            ) : (
              <p className="font-mono text-[11px] text-mist">no fault active — the system is {s.state.toLowerCase()}.</p>
            )}
          </div>
        </div>
      </div>
    </motion.div>
  );
}
