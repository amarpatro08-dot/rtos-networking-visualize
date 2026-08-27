import { motion } from "framer-motion";
import { useExperience } from "../../store/experience";
import { SUBSYSTEMS } from "../../data/subsystems";
import { ZONES } from "../../data/zones";

/** System map — the registry of every inspectable subsystem, grouped by zone.
 *  Selecting one walks the camera there and focuses the object. */
export function SystemMap() {
  const setOverlay = useExperience((s) => s.setOverlay);
  const goZone = useExperience((s) => s.goZone);
  const focus = useExperience((s) => s.focus);
  const discovered = useExperience((s) => s.discovered);
  const reduced = useExperience((s) => s.reducedMotion);

  return (
    <motion.div
      initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
      transition={{ duration: reduced ? 0.2 : 0.55 }}
      className="grid-bg fixed inset-0 z-40 bg-void/[0.97]"
      role="dialog" aria-modal="true" aria-label="System map"
    >
      <div className="editorial-scroll h-full overflow-y-auto">
        <div className="mx-auto max-w-5xl px-6 pb-24 pt-20 sm:px-10">
          <header className="flex items-start justify-between">
            <div>
              <p className="tracking-data font-mono text-[10px] uppercase text-amber">System map · {SUBSYSTEMS.length} subsystems</p>
              <h2 className="mt-3 font-display text-5xl font-bold text-phosphor sm:text-7xl">
                The machine,<br /><span className="text-steel">itemized</span>
              </h2>
              <p className="mt-4 max-w-xl font-body text-sm leading-relaxed text-steel">
                Every reticle in the laboratory corresponds to a module in the firmware. Open one and the
                camera walks you to it — each carries its specs, its signal path, and the source it traces to.
              </p>
            </div>
            <button
              data-cursor="Close"
              onClick={() => setOverlay(null)}
              className="group flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-seam text-steel transition-colors hover:border-amber hover:text-amber"
              aria-label="Close the system map"
            >
              <svg viewBox="0 0 14 14" className="h-3 w-3 transition-transform duration-300 group-hover:rotate-90" stroke="currentColor" strokeWidth="1.2">
                <path d="M1 1l12 12M13 1L1 13" />
              </svg>
            </button>
          </header>

          {ZONES.map((zone, zi) => {
            const subs = SUBSYSTEMS.filter((s) => s.zone === zone.id);
            return (
              <section key={zone.id} className="mt-14">
                <motion.div
                  initial={{ opacity: 0, y: 20 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true }}
                  transition={{ duration: reduced ? 0.15 : 0.6, delay: 0.05 }}
                  className="flex items-baseline gap-4 border-b border-seam pb-3"
                >
                  <span className="font-mono text-sm text-amber">{zone.code}</span>
                  <h3 className="font-display text-2xl font-semibold text-phosphor">{zone.name}</h3>
                  <span className="font-mono text-[9.5px] tracking-data uppercase text-dim">{zone.sub}</span>
                </motion.div>
                <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {subs.map((s, i) => {
                    const seen = discovered.includes(s.id);
                    return (
                      <motion.button
                        key={s.id}
                        data-cursor="Inspect"
                        initial={{ opacity: 0, y: reduced ? 0 : 24 }}
                        whileInView={{ opacity: 1, y: 0 }}
                        viewport={{ once: true }}
                        transition={{ duration: reduced ? 0.15 : 0.55, delay: 0.06 + i * 0.05 }}
                        onClick={() => { goZone(zone.id); focus(s.id); }}
                        className="group border border-seam bg-shell p-4 text-left transition-colors hover:border-amber/60 hover:bg-plate"
                        aria-label={`Inspect ${s.name} in ${zone.name}`}
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-mono text-[9.5px] tracking-data text-dim">{s.code}</span>
                          <span className={`h-1.5 w-1.5 rounded-full ${seen ? "bg-signal" : "bg-dim"}`} title={seen ? "discovered" : "not yet inspected"} />
                        </div>
                        <div className="mt-2 font-display text-xl font-semibold text-phosphor transition-colors group-hover:text-amber">{s.name}</div>
                        <div className="mt-1 font-mono text-[9px] tracking-data uppercase text-mist">{s.layer}</div>
                        <p className="mt-2 line-clamp-2 font-body text-[11.5px] leading-snug text-steel/80">{s.tagline}</p>
                        <div className="mt-3 font-mono text-[9px] text-dim transition-colors group-hover:text-amber">
                          → {s.implementation.file}
                        </div>
                      </motion.button>
                    );
                  })}
                </div>
                {zi === ZONES.length - 1 && (
                  <p className="mt-6 font-mono text-[9px] tracking-data uppercase text-dim">
                    green dot — already inspected · simulation labels apply to every value shown
                  </p>
                )}
              </section>
            );
          })}
        </div>
      </div>
    </motion.div>
  );
}
