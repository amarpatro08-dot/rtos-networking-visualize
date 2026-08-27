import { useEffect } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { useExperience, type Overlay } from "../../store/experience";
import { useSimulation } from "../../store/simulation";
import { ZONES } from "../../data/zones";
import { ambience } from "../../lib/audio";

function SoundIcon({ on }: { on: boolean }) {
  return (
    <svg viewBox="0 0 20 20" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.3">
      <path d="M3 8v4h3l4 3.5v-11L6 8H3z" strokeLinejoin="round" />
      {on ? (
        <>
          <path d="M13 7.5a4 4 0 0 1 0 5" strokeLinecap="round" />
          <path d="M15 5.5a7 7 0 0 1 0 9" strokeLinecap="round" />
        </>
      ) : (
        <path d="M13.5 8.5l4 4m0-4l-4 4" strokeLinecap="round" />
      )}
    </svg>
  );
}

const ease = [0.2, 0.7, 0.2, 1] as const;

export function Navigation() {
  const phase = useExperience((s) => s.phase);
  const currentZone = useExperience((s) => s.currentZone);
  const visited = useExperience((s) => s.visited);
  const menuOpen = useExperience((s) => s.menuOpen);
  const setMenu = useExperience((s) => s.setMenu);
  const goZone = useExperience((s) => s.goZone);
  const setOverlay = useExperience((s) => s.setOverlay);
  const audioOn = useExperience((s) => s.audioOn);
  const toggleAudio = useExperience((s) => s.toggleAudio);
  const focusId = useExperience((s) => s.focusId);
  const unfocus = useExperience((s) => s.unfocus);
  const hwMode = useExperience((s) => s.hwMode);
  const requestHardwareMode = useExperience((s) => s.requestHardwareMode);
  const interviewMode = useExperience((s) => s.interviewMode);
  const setInterviewMode = useExperience((s) => s.setInterviewMode);
  const state = useSimulation((s) => s.snap.state);

  useEffect(() => {
    if (audioOn) ambience.start();
    else ambience.stop();
  }, [audioOn]);
  useEffect(() => { if (audioOn) ambience.swell(); }, [currentZone, audioOn]);

  if (phase !== "explore") return null;
  const zone = ZONES[currentZone];
  const uiDim = focusId !== null;

  const openOverlay = (o: Overlay) => setOverlay(o);

  const menuItems: { label: string; act: () => void; hint: string }[] = [
    { label: "Explore", hint: "return to the lab", act: () => setMenu(false) },
    { label: "System Map", hint: "15 subsystems · 5 zones", act: () => openOverlay("system") },
    { label: "Architecture", hint: "6 layers · traceability", act: () => openOverlay("architecture") },
    { label: "Telemetry", hint: "simulated instruments", act: () => openOverlay("telemetry") },
    { label: "Faults", hint: "injection console", act: () => openOverlay("faults") },
    { label: "Console", hint: "log viewer + commands", act: () => openOverlay("console") },
    { label: "Interview", hint: "design Q&A + hostile review", act: () => openOverlay("interview") },
  ];

  return (
    <>
      {/* ---- top bar ---- */}
      <motion.header
        initial={{ opacity: 0, y: -12 }}
        animate={{ opacity: uiDim ? 0.25 : 1, y: 0 }}
        transition={{ duration: 0.8, ease }}
        className="pointer-events-none fixed inset-x-0 top-0 z-30 flex items-center justify-between px-6 py-5 sm:px-10"
      >
        <button
          data-cursor="Z1"
          onClick={() => goZone(0)}
          className="pointer-events-auto text-left font-display text-[15px] font-semibold tracking-[0.14em] text-phosphor transition-colors hover:text-amber"
          aria-label="Network Controller — return to hardware zone"
        >
          NETWORK CONTROLLER <span className="text-amber">· PLATFORM 01</span>
        </button>
        <div className="pointer-events-auto flex items-center gap-4">
          {interviewMode && (
            <span className="hidden font-mono text-[9px] tracking-data uppercase text-amber sm:inline">interview mode</span>
          )}
          <span
            className={`flex items-center gap-2 border px-2.5 py-1 font-mono text-[9px] tracking-data uppercase ${
              state === "FAULT" ? "border-alert/60 text-alert" : "border-seam text-steel"
            }`}
            title="Simulation mode — no hardware connected"
          >
            <span className={`h-1.5 w-1.5 ${state === "FAULT" ? "bg-alert" : "bg-amber"} ${state === "ACTIVE" ? "led-blink" : ""}`} />
            {state === "FAULT" ? "FAULT" : "SIM MODE"}
          </span>
          <button
            data-cursor={audioOn ? "Silence" : "Ambience"}
            onClick={toggleAudio}
            className={`transition-colors hover:text-amber ${audioOn ? "text-amber" : "text-mist"}`}
            aria-pressed={audioOn}
            aria-label={audioOn ? "Turn ambience off" : "Turn ambience on"}
          >
            <SoundIcon on={audioOn} />
          </button>
          <button
            data-cursor="Menu"
            onClick={() => { if (focusId) unfocus(); setMenu(!menuOpen); }}
            className="tracking-data font-mono text-[11px] uppercase text-phosphor transition-colors hover:text-amber"
            aria-expanded={menuOpen}
          >
            {menuOpen ? "Close" : "Menu"}
          </button>
        </div>
      </motion.header>

      {/* ---- zone rail ---- */}
      <motion.nav
        initial={{ opacity: 0, x: 16 }}
        animate={{ opacity: uiDim ? 0 : 1, x: 0 }}
        transition={{ duration: 0.8, delay: 0.2, ease }}
        className="fixed right-6 top-1/2 z-30 hidden -translate-y-1/2 flex-col items-end gap-4 sm:flex"
        aria-label="Zones"
      >
        {ZONES.map((z) => {
          const active = z.id === currentZone;
          return (
            <button
              key={z.id}
              data-cursor={z.name}
              onClick={() => goZone(z.id)}
              className="group flex items-center gap-3"
              aria-current={active ? "true" : undefined}
              aria-label={`Zone ${z.code} — ${z.name}`}
            >
              <span className={`tracking-data font-mono text-[8.5px] uppercase transition-all duration-300 ${active ? "text-amber opacity-100" : "text-mist opacity-0 group-hover:opacity-100"}`}>
                {z.name}
              </span>
              <span className={`font-mono text-xs transition-all duration-300 ${active ? "text-amber" : visited[z.id] ? "text-steel" : "text-dim"}`}>
                {z.code}
              </span>
              <span className={`block h-px transition-all duration-300 ${active ? "w-8 bg-amber" : "w-4 bg-dim group-hover:w-6"}`} />
            </button>
          );
        })}
      </motion.nav>

      {/* ---- bottom captions ---- */}
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: uiDim ? 0 : 1, y: 0 }}
        transition={{ duration: 0.8, delay: 0.35, ease }}
        className="pointer-events-none fixed inset-x-0 bottom-0 z-30 flex items-end justify-between px-6 pb-5 sm:px-10"
      >
        <p className="font-mono text-[9.5px] tracking-data uppercase text-mist">
          <span className="hidden sm:inline">scroll — walk the zones · click a reticle to inspect</span>
          <span className="sm:hidden">swipe — walk the zones · tap a reticle</span>
        </p>
        <p className="text-right">
          <span className="font-display text-sm font-semibold text-phosphor">{zone.code} — {zone.name}</span>
          <span className="ml-3 hidden font-mono text-[9px] tracking-data uppercase text-mist sm:inline">{zone.sub}</span>
        </p>
      </motion.div>

      {/* ---- full-screen menu ---- */}
      <AnimatePresence>
        {menuOpen && (
          <motion.div
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            transition={{ duration: 0.5 }}
            className="grid-bg fixed inset-0 z-40 flex bg-void/[0.97]"
            role="dialog" aria-modal="true" aria-label="Menu"
          >
            <div className="flex flex-1 flex-col justify-center px-8 sm:px-20">
              <nav aria-label="Main">
                {menuItems.map((item, i) => (
                  <motion.button
                    key={item.label}
                    data-cursor="Open"
                    initial={{ opacity: 0, y: 24 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.55, delay: 0.1 + i * 0.06, ease }}
                    onClick={item.act}
                    className="group flex w-full items-baseline gap-6 py-1.5 text-left"
                  >
                    <span className="font-mono text-[10px] tracking-data text-mist">0{i + 1}</span>
                    <span className="font-display text-4xl font-semibold text-phosphor transition-all duration-300 group-hover:translate-x-3 group-hover:text-amber sm:text-6xl">
                      {item.label}
                    </span>
                    <span className="hidden font-mono text-[9px] tracking-data uppercase text-dim group-hover:text-mist md:inline">{item.hint}</span>
                  </motion.button>
                ))}
              </nav>

              <motion.div
                initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.55, duration: 0.5 }}
                className="mt-10 flex flex-wrap items-center gap-4 border-t border-seam pt-6"
              >
                <button
                  onClick={() => setInterviewMode(!interviewMode)}
                  className={`border px-4 py-2 font-mono text-[10px] tracking-data uppercase transition-colors ${interviewMode ? "border-amber bg-amber/10 text-amber" : "border-seam text-steel hover:border-amber hover:text-amber"}`}
                  aria-pressed={interviewMode}
                >
                  Interview mode {interviewMode ? "on" : "off"}
                </button>
                <button
                  onClick={requestHardwareMode}
                  className="border border-seam px-4 py-2 font-mono text-[10px] tracking-data uppercase text-steel transition-colors hover:border-alert hover:text-alert"
                >
                  Hardware mode
                </button>
                <span className="font-mono text-[9px] tracking-data uppercase text-dim">simulation is the default — hardware requires a probe</span>
              </motion.div>
            </div>

            <div className="hidden w-72 flex-col justify-between border-l border-seam px-10 py-14 lg:flex">
              <div>
                <p className="font-display text-2xl font-semibold text-phosphor">Platform 01</p>
                <p className="mt-1 font-mono text-[10px] tracking-data uppercase text-amber">network controller</p>
              </div>
              <div className="space-y-4">
                <p className="font-mono text-[9.5px] tracking-data uppercase text-mist">RTOS · ARM · Networking · Telemetry</p>
                <p className="font-body text-xs leading-relaxed text-steel/80">
                  A digital twin of an embedded networking controller. Sound is off until you invite it.
                  The lab honours your <span className="text-steel">reduced-motion</span> preference.
                </p>
                <p className="font-mono text-[9px] tracking-data uppercase text-dim">mode: {hwMode} · backend: not connected</p>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
