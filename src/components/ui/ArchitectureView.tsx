import { useState } from "react";
import { motion } from "framer-motion";
import { useExperience } from "../../store/experience";
import { LAYERS } from "../../data/content";
import { SUBSYSTEMS } from "../../data/subsystems";

/** Architecture explorer — hover a layer to light up its zone in the 3D lab. */
export function ArchitectureView() {
  const setOverlay = useExperience((s) => s.setOverlay);
  const setHoveredLayer = useExperience((s) => s.setHoveredLayer);
  const hoveredLayer = useExperience((s) => s.hoveredLayer);
  const reduced = useExperience((s) => s.reducedMotion);
  const [selected, setSelected] = useState(LAYERS[1].id);

  const detail = LAYERS.find((l) => l.id === (hoveredLayer ?? selected))!;

  /* traceability: visualization ↔ firmware module */
  const trace = SUBSYSTEMS.filter((s) =>
    s.layer.toLowerCase().includes(detail.name.split(" ")[0].toLowerCase()) ||
    (detail.id === "app" && (s.kind === "statemachine" || s.kind === "faults")) ||
    (detail.id === "svc" && (s.kind === "tcpip" || s.kind === "protocol" || s.kind === "telemetry")) ||
    (detail.id === "rtos" && ["scheduler", "queue", "mutex", "isr"].includes(s.kind)) ||
    (detail.id === "drv" && ["uart", "spi", "i2c", "watchdog", "sensor", "ethernet"].includes(s.kind)) ||
    (detail.id === "hal" && ["gpio", "mcu"].includes(s.kind)) ||
    (detail.id === "hw" && s.kind === "mcu"),
  );

  return (
    <motion.div
      initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, }}
      transition={{ duration: reduced ? 0.2 : 0.55 }}
      className="grid-bg fixed inset-0 z-40 bg-void/[0.97]"
      role="dialog" aria-modal="true" aria-label="System architecture"
      onMouseLeave={() => setHoveredLayer(null)}
    >
      <div className="editorial-scroll h-full overflow-y-auto">
        <div className="mx-auto max-w-6xl px-6 pb-24 pt-20 sm:px-10">
          <header className="flex items-start justify-between">
            <div>
              <p className="tracking-data font-mono text-[10px] uppercase text-amber">Architecture · six layers</p>
              <h2 className="mt-3 font-display text-5xl font-bold text-phosphor sm:text-7xl">
                One rule<br /><span className="text-steel">per layer</span>
              </h2>
            </div>
            <button
              data-cursor="Close"
              onClick={() => { setHoveredLayer(null); setOverlay(null); }}
              className="group flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-seam text-steel transition-colors hover:border-amber hover:text-amber"
              aria-label="Close architecture view"
            >
              <svg viewBox="0 0 14 14" className="h-3 w-3 transition-transform duration-300 group-hover:rotate-90" stroke="currentColor" strokeWidth="1.2">
                <path d="M1 1l12 12M13 1L1 13" />
              </svg>
            </button>
          </header>
          <p className="mt-5 max-w-2xl font-body text-sm leading-relaxed text-steel">
            Hover a layer — its zone lights up in the laboratory behind this panel. Every dependency points down;
            every layer has one excuse to exist and one thing it may never do.
          </p>

          <div className="mt-10 grid gap-8 lg:grid-cols-12">
            {/* the stack */}
            <div className="lg:col-span-6">
              <div className="flex flex-col gap-1.5">
                {LAYERS.map((l, i) => (
                  <motion.button
                    key={l.id}
                    initial={{ opacity: 0, x: -20 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ duration: reduced ? 0.15 : 0.5, delay: i * 0.06 }}
                    onMouseEnter={() => setHoveredLayer(l.id)}
                    onFocus={() => setHoveredLayer(l.id)}
                    onMouseLeave={() => setHoveredLayer(null)}
                    onClick={() => setSelected(l.id)}
                    className={`border px-5 py-3.5 text-left transition-all duration-300 ${
                      (hoveredLayer ?? selected) === l.id
                        ? "border-amber bg-amber/10 shadow-[0_0_28px_rgba(232,163,61,0.12)]"
                        : "border-seam bg-shell hover:border-steel/50"
                    }`}
                    style={{ marginLeft: `${i * 2}%`, marginRight: `${i * 2}%` }}
                    aria-pressed={(hoveredLayer ?? selected) === l.id}
                  >
                    <div className="flex items-center justify-between">
                      <span className={`font-display text-lg font-semibold ${((hoveredLayer ?? selected) === l.id) ? "text-phosphor" : "text-steel"}`}>
                        {l.name}
                      </span>
                      <span className="font-mono text-[9px] tracking-data text-dim">{l.zone !== null ? `lights Z${l.zone + 1}` : "silicon"}</span>
                    </div>
                  </motion.button>
                ))}
                <div className="mt-2 flex items-center justify-center gap-2 font-mono text-[9px] tracking-data uppercase text-dim">
                  ↓ dependencies only point down ↓
                </div>
              </div>
            </div>

            {/* detail */}
            <div className="lg:col-span-6">
              <div className="border border-seam bg-shell p-6">
                <p className="tracking-data font-mono text-[9.5px] uppercase text-amber">{detail.name}</p>
                <div className="mt-4 space-y-4">
                  <div>
                    <div className="mb-1 font-mono text-[9px] tracking-data uppercase text-dim">components</div>
                    <p className="font-mono text-[11.5px] leading-relaxed text-steel">{detail.components}</p>
                  </div>
                  <div>
                    <div className="mb-1 font-mono text-[9px] tracking-data uppercase text-dim">lives in</div>
                    <p className="font-mono text-[11.5px] text-amber">{detail.source}</p>
                  </div>
                  <div className="border-l-2 border-amber pl-3">
                    <div className="mb-1 font-mono text-[9px] tracking-data uppercase text-dim">enforced rule</div>
                    <p className="font-body text-[12.5px] leading-relaxed text-phosphor/90">{detail.rule}</p>
                  </div>
                </div>
              </div>

              {/* traceability */}
              <div className="mt-5 border border-seam bg-shell p-6">
                <div className="mb-3 flex items-center justify-between">
                  <span className="font-mono text-[9px] tracking-data uppercase text-dim">traceability — visualization ↔ firmware</span>
                  <span className="font-mono text-[9px] text-amber">{trace.length} modules</span>
                </div>
                <div className="space-y-2">
                  {trace.map((t) => (
                    <div key={t.id} className="flex items-baseline justify-between gap-4 border-b border-seam/60 pb-2">
                      <span className="font-mono text-[11px] text-phosphor">{t.code} · {t.name}</span>
                      <span className="font-mono text-[10px] text-steel">→ {t.implementation.file}</span>
                    </div>
                  ))}
                  {trace.length === 0 && (
                    <p className="font-mono text-[10.5px] text-mist">This layer is silicon on target; the sim port stands in for it.</p>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </motion.div>
  );
}
