import { useState } from "react";
import { LAYERS, NET_PATH, STATE_DOCS, TRANSITIONS } from "../data/content";
import { Chip, Panel, PanelTitle, Reveal, SectionHead } from "./ui";
import { STATE_ORDER, type DevState } from "../sim/engine";
import { useSnap } from "./Simulator";

/* ================= architecture ================= */
export function Architecture() {
  const [sel, setSel] = useState("mw");
  const layer = LAYERS.find((l) => l.id === sel)!;

  return (
    <section id="architecture" className="mx-auto max-w-7xl px-4 py-24 sm:px-6">
      <SectionHead
        index="01" kicker="architecture" title="Six layers, one rule each"
        lede="Every dependency points down. Every layer has exactly one excuse to exist — and one thing it is forbidden from doing. The simulator and the ARM target share everything above the HAL."
      />
      <div className="grid gap-4 lg:grid-cols-12">
        <Reveal className="lg:col-span-7">
          <div className="flex flex-col gap-1.5">
            {LAYERS.map((l, i) => (
              <button
                key={l.id}
                onClick={() => setSel(l.id)}
                onMouseEnter={() => setSel(l.id)}
                className={`group relative rounded-md border px-5 py-4 text-left transition-all duration-300 ${
                  sel === l.id ? "border-royal bg-deep/60 shadow-[0_0_30px_rgba(38,90,223,0.25)]" : "border-line bg-panel/70 hover:border-royal/40 hover:bg-panel2"
                }`}
                style={{ marginLeft: `${i * 2.2}%`, marginRight: `${i * 2.2}%` }}
              >
                <div className="flex items-center justify-between">
                  <span className={`font-display text-lg font-semibold sm:text-xl ${sel === l.id ? "text-fog" : "text-mist group-hover:text-fog"}`}>{l.name}</span>
                  <span className="font-mono text-[10px] text-dim">{String(i + 1).padStart(2, "0")}</span>
                </div>
                {sel === l.id && (
                  <p className="mt-1.5 text-[13px] leading-relaxed text-mist">{l.detail}</p>
                )}
              </button>
            ))}
            <div className="mt-1 flex items-center justify-center gap-2 font-mono text-[10px] uppercase tracking-[0.25em] text-dim">
              <svg className="h-4 w-4" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4"><path d="M8 2v10M4 8l4 4 4-4" strokeLinecap="round" strokeLinejoin="round" /></svg>
              dependencies only point down
            </div>
          </div>
        </Reveal>
        <Reveal delay={120} className="lg:col-span-5">
          <Panel className="h-full">
            <PanelTitle right={<Chip tone="royal">layer contract</Chip>}>{layer.name}</PanelTitle>
            <p className="text-[13.5px] leading-relaxed text-mist">{layer.detail}</p>
            <div className="mt-4 rounded border border-line bg-ink/70 px-3 py-2 font-mono text-[11px] text-sky">{layer.files}</div>
            <div className="mt-4">
              <div className="mb-1.5 font-mono text-[9.5px] uppercase tracking-widest text-dim">enforced rule</div>
              <p className="border-l-2 border-royal pl-3 text-[13px] leading-relaxed text-fog/85">{layer.rules}</p>
            </div>
            <div className="mt-5 border-t border-line pt-4">
              <div className="mb-2 font-mono text-[9.5px] uppercase tracking-widest text-dim">packet journey — host tool → silicon</div>
              <div className="relative rounded border border-line bg-ink/70 px-4 py-3">
                <div className="absolute left-3 right-3 top-1/2 h-px bg-line" />
                <span className="packet-dot absolute top-1/2 h-1.5 w-1.5 -translate-y-1/2 rounded-full bg-sky shadow-[0_0_8px_2px_rgba(79,125,255,0.7)]" />
                <span className="packet-dot slow absolute top-1/2 h-1.5 w-1.5 -translate-y-1/2 rounded-full bg-ok shadow-[0_0_8px_2px_rgba(61,220,151,0.6)]" />
                <div className="relative flex flex-col gap-2.5">
                  {NET_PATH.map((n, i) => (
                    <div key={n.name} className="flex items-baseline gap-3">
                      <span className="font-mono text-[10px] text-royal">{i + 1}</span>
                      <span className="font-mono text-[12px] font-semibold text-fog">{n.name}</span>
                      <span className="hidden text-[11px] text-dim sm:inline">— {n.note}</span>
                    </div>
                  ))}
                </div>
              </div>
              <p className="mt-3 text-[11.5px] leading-relaxed text-dim">
                The endpoint API is three functions. lwIP sits behind it on target; POSIX loopback in the sim.
                Swap one file, keep the protocol, the parser, and every test.
              </p>
            </div>
          </Panel>
        </Reveal>
      </div>
    </section>
  );
}

/* ================= state machine ================= */
const NODES: Record<DevState, { x: number; y: number }> = {
  BOOT: { x: 90, y: 66 },
  SELF_TEST: { x: 258, y: 66 },
  INITIALIZING: { x: 442, y: 66 },
  READY: { x: 618, y: 66 },
  ACTIVE: { x: 668, y: 190 },
  RECOVERY: { x: 462, y: 292 },
  FAULT: { x: 232, y: 292 },
};
const W = 128, H = 44;

const TONES: Record<string, { stroke: string; text: string; fill: string }> = {
  normal: { stroke: "#265adf", text: "#e9edff", fill: "rgba(38,90,223,0.10)" },
  fault: { stroke: "#ff6b6b", text: "#ff9c9c", fill: "rgba(255,107,107,0.08)" },
  recovery: { stroke: "#ffb454", text: "#ffd08a", fill: "rgba(255,180,84,0.08)" },
};

function edgeGeom(a: { x: number; y: number }, b: { x: number; y: number }) {
  const dx = b.x - a.x, dy = b.y - a.y;
  const len = Math.hypot(dx, dy) || 1;
  const ux = dx / len, uy = dy / len;
  const trimA = Math.min((W / 2 + 8) / (Math.abs(ux) || 1e-6), (H / 2 + 8) / (Math.abs(uy) || 1e-6));
  const trimB = Math.min((W / 2 + 14) / (Math.abs(ux) || 1e-6), (H / 2 + 14) / (Math.abs(uy) || 1e-6));
  return {
    x1: a.x + ux * trimA, y1: a.y + uy * trimA,
    x2: b.x - ux * trimB, y2: b.y - uy * trimB,
  };
}

export function StateMachine() {
  const snap = useSnap();
  const [sel, setSel] = useState<DevState>("FAULT");
  const doc = STATE_DOCS[sel];

  const toneOf = (s: DevState) => (s === "FAULT" ? TONES.fault : s === "RECOVERY" ? TONES.recovery : TONES.normal);

  return (
    <section id="states" className="mx-auto max-w-7xl px-4 py-24 sm:px-6">
      <SectionHead
        index="03" kicker="device state" title="Seven states, zero ambiguity"
        lede="Table-driven and exhaustively tested: every legal transition fires, every illegal event is a logged no-op. FAULT is reachable from anywhere; RECOVERY gets exactly three attempts before the box latches and waits for a human."
      />
      <div className="grid gap-4 lg:grid-cols-12">
        <Reveal className="lg:col-span-8">
          <Panel pad={false} className="overflow-hidden">
            <div className="flex items-center justify-between border-b border-line px-4 py-2.5">
              <PanelTitle>state_machine.c — live view</PanelTitle>
              <Chip tone={snap.state === "FAULT" ? "err" : snap.state === "ACTIVE" ? "ok" : "royal"}>
                device is in {snap.state}
              </Chip>
            </div>
            <div className="overflow-x-auto">
              <svg viewBox="0 0 760 340" className="min-w-[640px]">
                <defs>
                  <marker id="arr" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
                    <path d="M0.5 0.5L7.5 4L0.5 7.5z" fill="#4f7dff" />
                  </marker>
                  <marker id="arr-err" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
                    <path d="M0.5 0.5L7.5 4L0.5 7.5z" fill="#ff6b6b" />
                  </marker>
                  <marker id="arr-warn" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
                    <path d="M0.5 0.5L7.5 4L0.5 7.5z" fill="#ffb454" />
                  </marker>
                </defs>

                {TRANSITIONS.map((t, i) => {
                  const g = edgeGeom(NODES[t.from], NODES[t.to]);
                  const isErr = t.to === "FAULT";
                  const isWarn = t.from === "RECOVERY" || t.from === "FAULT";
                  const color = isErr ? "#ff6b6b" : isWarn ? "#ffb454" : "#265adf";
                  const marker = isErr ? "url(#arr-err)" : isWarn ? "url(#arr-warn)" : "url(#arr)";
                  const mx = (g.x1 + g.x2) / 2, my = (g.y1 + g.y2) / 2;
                  return (
                    <g key={i}>
                      <line x1={g.x1} y1={g.y1} x2={g.x2} y2={g.y2} stroke={color} strokeWidth={isErr ? 1.4 : 1.2} opacity={0.75} markerEnd={marker}
                        className={snap.state === t.from ? "edge-live" : ""} />
                      <text x={mx} y={my - 5} textAnchor="middle" fontSize="8.5" fill={color} fontFamily="IBM Plex Mono, monospace" opacity={0.9}>
                        {t.label}
                      </text>
                    </g>
                  );
                })}

                {STATE_ORDER.map((s) => {
                  const n = NODES[s];
                  const tone = toneOf(s);
                  const live = snap.state === s;
                  const selected = sel === s;
                  return (
                    <g key={s} onClick={() => setSel(s)} className="cursor-pointer">
                      {live && <rect x={n.x - W / 2 - 6} y={n.y - H / 2 - 6} width={W + 12} height={H + 12} rx={10} fill="none" stroke={tone.stroke} strokeWidth={1} opacity={0.5} className="pulse-dot" style={{ transformOrigin: `${n.x}px ${n.y}px` }} />}
                      <rect
                        x={n.x - W / 2} y={n.y - H / 2} width={W} height={H} rx={7}
                        fill={live ? tone.fill : "#0d1138"} stroke={selected ? "#e9edff" : tone.stroke}
                        strokeWidth={selected ? 1.8 : 1.2}
                        style={{ transition: "all .25s ease", filter: live ? `drop-shadow(0 0 10px ${tone.stroke})` : "none" }}
                      />
                      <text x={n.x} y={n.y + 4} textAnchor="middle" fontSize="12" fontWeight={700} fill={live ? tone.text : "#96a0d5"} fontFamily="Space Grotesk, sans-serif">
                        {s}
                      </text>
                    </g>
                  );
                })}
              </svg>
            </div>
          </Panel>
        </Reveal>

        <Reveal delay={120} className="lg:col-span-4">
          <Panel className="h-full">
            <div className="flex flex-wrap gap-1.5">
              {STATE_ORDER.map((s) => (
                <button key={s} onClick={() => setSel(s)}
                  className={`rounded px-2 py-1 font-mono text-[10px] transition-colors ${sel === s ? "bg-royal text-fog" : "bg-panel2 text-dim hover:text-mist"}`}>
                  {s}
                </button>
              ))}
            </div>
            <h3 className="mt-4 font-display text-2xl font-bold text-fog">{doc.id}</h3>
            <div className="mt-3 space-y-4 text-[12.5px] leading-relaxed">
              <div>
                <div className="mb-1 font-mono text-[9.5px] uppercase tracking-widest text-dim">entry actions</div>
                <ul className="space-y-1">{doc.entry.map((e) => <li key={e} className="flex gap-2 text-mist"><span className="text-ok">▸</span>{e}</li>)}</ul>
              </div>
              <div>
                <div className="mb-1 font-mono text-[9.5px] uppercase tracking-widest text-dim">exits</div>
                <ul className="space-y-1">{doc.exits.map((e) => <li key={e} className="flex gap-2 text-mist"><span className="text-sky">→</span>{e}</li>)}</ul>
              </div>
              <div>
                <div className="mb-1 font-mono text-[9.5px] uppercase tracking-widest text-dim">failure behaviour</div>
                <ul className="space-y-1">{doc.failures.map((e) => <li key={e} className="flex gap-2 text-mist"><span className="text-err">!</span>{e}</li>)}</ul>
              </div>
            </div>
          </Panel>
        </Reveal>
      </div>
    </section>
  );
}
