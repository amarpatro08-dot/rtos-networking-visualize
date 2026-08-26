import { useEffect, useState } from "react";
import Simulator, { useSnap } from "./components/Simulator";
import { Architecture, StateMachine } from "./components/Diagrams";
import { Council, Drivers, Protocol, Quality, RtosDesign, SourceExplorer } from "./components/Sections";
import Interview from "./components/Interview";
import { Chip, Icon } from "./components/ui";
import { engine } from "./sim/engine";

const NAV = [
  ["device", "Device"], ["architecture", "Architecture"], ["rtos", "RTOS"], ["states", "States"],
  ["drivers", "Drivers"], ["protocol", "Protocol"], ["quality", "Quality"], ["source", "Source"],
  ["council", "Council"], ["interview", "Interview"],
] as const;

function LiveChip() {
  const snap = useSnap();
  const tone =
    snap.state === "FAULT" ? "text-err border-err/50" :
    snap.state === "ACTIVE" ? "text-ok border-ok/40" :
    snap.state === "RECOVERY" || snap.state === "SELF_TEST" ? "text-warn border-warn/40" : "text-sky border-royal/40";
  return (
    <div className={`flex items-center gap-2 rounded border ${tone} bg-ink/60 px-2.5 py-1.5 font-mono text-[10px]`}>
      <span className={`h-1.5 w-1.5 rounded-full bg-current ${snap.running ? "pulse-dot" : ""}`} />
      <span className="font-semibold">{snap.state}</span>
      <span className="hidden text-dim sm:inline">· {Math.floor(snap.uptimeMs / 1000)}s</span>
      <span className={`hidden sm:inline ${snap.wdg.healthy ? "text-ok" : "text-err"}`}>
        {snap.wdg.healthy ? "wdg✓" : "wdg✗"}
      </span>
    </div>
  );
}

function Nav() {
  const [active, setActive] = useState<string>("device");
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const ids = NAV.map((n) => n[0]);
    const io = new IntersectionObserver(
      (entries) => entries.forEach((e) => { if (e.isIntersecting) setActive(e.target.id); }),
      { rootMargin: "-35% 0px -55% 0px" }
    );
    ids.forEach((id) => { const el = document.getElementById(id); if (el) io.observe(el); });
    const onScroll = () => setScrolled(window.scrollY > 24);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => { io.disconnect(); window.removeEventListener("scroll", onScroll); };
  }, []);

  return (
    <header className={`fixed inset-x-0 top-0 z-50 border-b transition-all duration-300 ${scrolled ? "border-line bg-ink/90 backdrop-blur-sm" : "border-transparent"}`}>
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
        <a href="#device" className="flex shrink-0 items-center gap-2.5">
          <span className="text-bright"><Icon name="chip" className="h-6 w-6" /></span>
          <span className="hidden font-mono text-[12px] font-semibold tracking-tight text-fog md:inline">
            embedded-rtos-network-stack
          </span>
          <span className="font-mono text-[12px] font-semibold text-fog md:hidden">orns</span>
          <Chip tone="royal" className="hidden lg:inline-flex">v1.4.2</Chip>
        </a>
        <nav className="no-scrollbar flex items-center gap-0.5 overflow-x-auto">
          {NAV.map(([id, label]) => (
            <a
              key={id}
              href={`#${id}`}
              className={`shrink-0 rounded px-2.5 py-1.5 font-mono text-[10.5px] uppercase tracking-wider transition-colors ${
                active === id ? "bg-royal/20 text-sky" : "text-dim hover:text-mist"
              }`}
            >
              {label}
            </a>
          ))}
        </nav>
        <div className="hidden shrink-0 sm:block"><LiveChip /></div>
      </div>
    </header>
  );
}

function Footer() {
  return (
    <footer className="border-t border-line bg-abyss/60">
      <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6">
        <div className="grid gap-10 lg:grid-cols-12">
          <div className="lg:col-span-4">
            <div className="flex items-center gap-2.5">
              <span className="text-bright"><Icon name="chip" className="h-5 w-5" /></span>
              <span className="font-mono text-[13px] font-semibold text-fog">embedded-rtos-network-stack</span>
            </div>
            <p className="mt-3 text-[12.5px] leading-relaxed text-mist">
              An optical/networking controller firmware platform in C11 — RTOS tasks, drivers, UDP protocol,
              windowed watchdog, host tests, CI — presented through its running behavioural model.
            </p>
            <div className="mt-4 flex flex-wrap gap-1.5">
              <Chip tone="dim">C11</Chip><Chip tone="dim">CMake</Chip><Chip tone="dim">Unity</Chip>
              <Chip tone="dim">clang-tidy</Chip><Chip tone="dim">GitHub Actions</Chip><Chip tone="dim">Python tooling</Chip>
            </div>
          </div>
          <div className="lg:col-span-3">
            <h4 className="font-mono text-[10px] uppercase tracking-[0.25em] text-dim">build & run</h4>
            <pre className="mt-3 rounded border border-line bg-ink/70 p-3.5 font-mono text-[11px] leading-[1.9] text-mist">
{`$ make sim      # host simulator
$ make test     # 94 tests + coverage
$ make fw       # cortex-m4 Release
$ make lint     # cppcheck · clang-tidy
$ make run      # sim + orctl.py console`}
            </pre>
          </div>
          <div className="lg:col-span-3">
            <h4 className="font-mono text-[10px] uppercase tracking-[0.25em] text-dim">limitations, plainly</h4>
            <ul className="mt-3 space-y-2 text-[12px] leading-relaxed text-mist">
              <li className="flex gap-2"><span className="text-warn">!</span>Simulator is cooperative — it proves sequencing and contracts, never preemption timing or ISR latency.</li>
              <li className="flex gap-2"><span className="text-warn">!</span>All sensors and the PHY are simulated and labelled [SIM]. Nothing here pretends to be hardware.</li>
              <li className="flex gap-2"><span className="text-warn">!</span>CRC guards integrity, not authenticity — fine for a lab LAN, not for field deployment.</li>
            </ul>
          </div>
          <div className="lg:col-span-2">
            <h4 className="font-mono text-[10px] uppercase tracking-[0.25em] text-dim">road to silicon</h4>
            <ul className="mt-3 space-y-2 text-[12px] leading-relaxed text-mist">
              <li className="flex gap-2"><span className="text-ok">→</span>hal/stm32f4 + os_port_freertos.c compile against real APIs today.</li>
              <li className="flex gap-2"><span className="text-ok">→</span>PORTING.md: clock tree, MPU map, ETH descriptor RAM, IWDG freeze under debug.</li>
              <li className="flex gap-2"><span className="text-ok">→</span>HIL rig: Raspberry Pi peer running orctl.py in CI against the real target.</li>
            </ul>
          </div>
        </div>
        <div className="mt-10 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-6">
          <span className="font-mono text-[10.5px] text-dim">
            MIT · a portfolio piece — every claim above is defended in sections 01–10, or it isn't made.
          </span>
          <span className="font-mono text-[10.5px] text-dim">
            target: sim-cortex-m4 (host) · fw 1.4.2 · 9f3c2ab
          </span>
        </div>
      </div>
    </footer>
  );
}

export default function App() {
  useEffect(() => {
    engine.start();
  }, []);

  return (
    <div className="bg-field min-h-screen">
      <Nav />
      <main>
        <Simulator />
        <Architecture />
        <RtosDesign />
        <StateMachine />
        <Drivers />
        <Protocol />
        <Quality />
        <SourceExplorer />
        <Council />
        <Interview />
      </main>
      <Footer />
    </div>
  );
}
