import { motion } from "framer-motion";
import { useExperience } from "../../store/experience";
import { useSimulation } from "../../store/simulation";

function Chart({ data, color, min, max, label, unit }: {
  data: number[]; color: string; min: number; max: number; label: string; unit: string;
}) {
  const pts = data.length > 1
    ? data.map((v, i) => `${(i / (data.length - 1)) * 100},${38 - ((v - min) / (max - min)) * 34}`).join(" ")
    : "";
  const cur = data[data.length - 1];
  return (
    <div className="border border-seam bg-shell p-4">
      <div className="flex items-baseline justify-between">
        <span className="font-mono text-[9px] tracking-data uppercase text-mist">{label}</span>
        <span className="font-mono text-sm text-phosphor">
          {cur !== undefined ? (unit === "°C" ? cur.toFixed(2) : Math.round(cur)) : "—"}
          <span className="ml-1 text-[9px] text-mist">{unit} [SIM]</span>
        </span>
      </div>
      <svg viewBox="0 0 100 40" className="mt-3 h-16 w-full" preserveAspectRatio="none" aria-hidden="true">
        <line x1="0" y1="38" x2="100" y2="38" stroke="#262c39" strokeWidth="0.5" />
        <line x1="0" y1="4" x2="100" y2="4" stroke="#262c39" strokeWidth="0.3" strokeDasharray="2 2" />
        {pts && <polyline points={pts} fill="none" stroke={color} strokeWidth="1.2" vectorEffect="non-scaling-stroke" />}
      </svg>
    </div>
  );
}

function Stat({ label, value, unit, tone }: { label: string; value: string; unit?: string; tone?: string }) {
  return (
    <div className="border border-seam bg-shell p-4">
      <div className="font-mono text-[9px] tracking-data uppercase text-mist">{label}</div>
      <div className={`mt-2 font-mono text-xl ${tone ?? "text-phosphor"}`}>
        {value}{unit && <span className="ml-1 text-[9px] text-mist">{unit}</span>}
      </div>
    </div>
  );
}

/** Telemetry — engineering instrumentation over the darkened lab. All values simulated. */
export function TelemetryPanel() {
  const setOverlay = useExperience((s) => s.setOverlay);
  const reduced = useExperience((s) => s.reducedMotion);
  const s = useSimulation((x) => x.snap);

  const up = Math.floor(s.t / 1000);
  const uptime = `${String(Math.floor(up / 3600)).padStart(2, "0")}:${String(Math.floor((up % 3600) / 60)).padStart(2, "0")}:${String(up % 60).padStart(2, "0")}`;
  const stateTone = s.state === "FAULT" ? "text-alert" : s.state === "ACTIVE" ? "text-signal" : "text-amber";

  return (
    <motion.div
      initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
      transition={{ duration: reduced ? 0.2 : 0.55 }}
      className="fixed inset-0 z-40 bg-void/[0.96]"
      role="dialog" aria-modal="true" aria-label="Telemetry"
    >
      <div className="editorial-scroll h-full overflow-y-auto">
        <div className="mx-auto max-w-5xl px-6 pb-24 pt-20 sm:px-10">
          <header className="flex items-start justify-between">
            <div>
              <p className="tracking-data font-mono text-[10px] uppercase text-amber">Telemetry · live from the simulation</p>
              <h2 className="mt-3 font-display text-5xl font-bold text-phosphor sm:text-6xl">
                The pulse,<br /><span className="text-steel">measured</span>
              </h2>
            </div>
            <button
              data-cursor="Close"
              onClick={() => setOverlay(null)}
              className="group flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-seam text-steel transition-colors hover:border-amber hover:text-amber"
              aria-label="Close telemetry"
            >
              <svg viewBox="0 0 14 14" className="h-3 w-3 transition-transform duration-300 group-hover:rotate-90" stroke="currentColor" strokeWidth="1.2">
                <path d="M1 1l12 12M13 1L1 13" />
              </svg>
            </button>
          </header>

          <div className="mt-6 flex items-center gap-3 border border-amber/40 bg-amber/5 px-4 py-2.5">
            <span className="h-1.5 w-1.5 led-blink bg-amber" />
            <span className="font-mono text-[10px] tracking-data uppercase text-amber">
              simulation mode — values are simulated; no hardware is connected
            </span>
          </div>

          <div className="mt-8 grid gap-3 sm:grid-cols-3">
            <Stat label="system state" value={s.state} tone={stateTone} />
            <Stat label="uptime" value={uptime} />
            <Stat label="cpu load" value={`${s.cpuLoad}%`} />
            <Stat label="packets rx" value={String(s.net.rx)} tone="text-signal" />
            <Stat label="packets tx" value={String(s.net.tx)} tone="text-linkblue" />
            <Stat label="errors" value={String(s.net.crcErr)} tone={s.net.crcErr ? "text-alert" : undefined} />
            <Stat label="memory" value={`${s.memPct}%`} />
            <Stat label="queue drops" value={String(s.queues[0].drops + s.queues[1].drops)} tone={s.queues[0].drops + s.queues[1].drops ? "text-alert" : undefined} />
            <Stat label="wdg kicks / misses" value={`${s.wdg.kicks} / ${s.wdg.misses}`} tone={s.wdg.misses ? "text-alert" : undefined} />
          </div>

          <div className="mt-4 grid gap-3 sm:grid-cols-3">
            <Chart data={s.temp.hist} color="#e8a33d" min={20} max={45} label="temperature" unit="°C" />
            <Chart data={s.volt.hist} color="#45d68b" min={3200} max={3340} label="vcc 3v3 rail" unit="mV" />
            <Chart data={s.net.hist} color="#58b7d6" min={0} max={Math.max(8, ...s.net.hist)} label="frames / sec" unit="fps" />
          </div>

          <div className="mt-4 border border-seam bg-shell p-5">
            <div className="mb-3 font-mono text-[9px] tracking-data uppercase text-dim">task states — RTOS execution simulation</div>
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {s.tasks.map((t) => {
                const c = { RUNNING: "bg-signal", READY: "bg-amber", WAITING: "bg-linkblue", BLOCKED: "bg-alert", SUSPENDED: "bg-dim" }[t.state];
                return (
                  <div key={t.name} className="flex items-center gap-3 border border-seam/60 px-3 py-2">
                    <span className={`h-1.5 w-1.5 ${c} ${t.state === "RUNNING" ? "led-blink" : ""}`} />
                    <span className="font-mono text-[11px] text-phosphor">{t.name}</span>
                    <span className="ml-auto font-mono text-[9px] uppercase text-mist">{t.state}</span>
                    <span className="font-mono text-[9px] text-dim">{t.cpuPct}%</span>
                  </div>
                );
              })}
            </div>
          </div>

          <p className="mt-5 font-mono text-[9px] tracking-data uppercase text-dim">
            sensor readings carry the [SIM] flag on the wire too — GET_TELEMETRY bit 7 flags degradation, never fakes health
          </p>
        </div>
      </div>
    </motion.div>
  );
}
