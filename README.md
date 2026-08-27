# EMBEDDED RTOS NETWORKING SYSTEM — Interactive Digital Twin

A virtual engineering laboratory for an embedded networking controller. The visitor walks
five zones — **Hardware → RTOS → Network → Telemetry → Fault/Recovery** — through a
cinematic WebGL enfilade, inspecting fifteen subsystems that each trace back to a real
firmware module. The frontend is a **visualization and simulation interface**, never the
firmware itself; every simulated value is labelled as such.

> Goal: make a technical recruiter think — *"this person understands embedded systems,
> and knows how to communicate complex engineering through software."*

---

## 1 · Running it

```bash
npm install
npm run dev        # http://localhost:5173
npm run build      # production → dist/
```

Node ≥ 18. Static output — deploy `dist/` anywhere.

## 2 · What the visitor experiences

1. **Boot load** — POST-style lines + preload progress (no spinner)
2. **Title card** — *NETWORK CONTROLLER · PLATFORM 01*
3. **Establishing dolly** (4.6 s GSAP) from outside the rig onto the controller enclosure
4. **The walk** — wheel / `← →` / keys `1–5` / swipe; letterbox cuts between zones
5. **Inspection** — hover a reticle (cursor labels it, object leans in, tick sound),
   click → camera focuses, subsystem panel slides in with specs, signal path,
   **VIEW IMPLEMENTATION** (the firmware module it traces to)
6. **Overlays** — System Map · Architecture (hover a layer → its zone lights up in 3D) ·
   Telemetry · Fault Console · Command Console (log viewer + working CLI) ·
   Interview Mode (design Q&A + hostile review)
7. **Fault lab** — press the physical ARM button (or use the console) to run the headline
   scenario: `TASK_HANG → stale heartbeat → refused kick → F001 → FAULT → RECOVERY → ACTIVE`

## 3 · Architecture

```
src/
├─ App.tsx                    # phase machine · wheel/keys/swipe input · fallback
├─ data/
│  ├─ zones.ts                # 5 zone camera anchors + enfilade geometry
│  ├─ subsystems.ts           # 15 objects: role, specs, signal path, design defence, source ref
│  ├─ sources.ts              # firmware excerpts for VIEW IMPLEMENTATION
│  └─ content.ts              # layers, interview Q&A, hostile review, fault catalog, boot copy
├─ lib/
│  ├─ simEngine.ts            # DETERMINISTIC simulation (seeded PRNG, scripted fault arcs,
│  │                          #   real CRC16-CCITT protocol, windowed WDG, task heartbeats)
│  ├─ assets.ts               # texture/font seam (fully procedural today)
│  └─ audio.ts                # synthesized ambience — off by default
├─ store/
│  ├─ simulation.ts           # Zustand bridge: engine snapshots → UI (3D reads imperatively)
│  └─ experience.ts           # phase, zone, focus, overlays, modes, quality, reduced-motion
├─ three/
│  ├─ Scene.tsx               # lights, fog, reflective floor, env map, dust
│  ├─ CameraRig.tsx           # GSAP proxy camera: dollies, focus frames, parallax
│  ├─ Architecture.tsx        # bays, portals, spots, shafts, layer→zone highlight
│  ├─ InteractiveObject.tsx   # reticle markers + hover/focus choreography
│  ├─ Objects.tsx             # controller enclosure (live LEDs + OLED), rack, scope,
│  │                          #   task monoliths, queue/mutex sculptures, ARM button,
│  │                          #   watchdog board, layer hologram, live canvas instruments
│  └─ rooms/                  # Zone1Hardware · Zone2Rtos · Zone3Network · Zone4Telemetry · Zone5Faults
└─ components/ui/             # LoadingScreen · Intro · Navigation(+menu) · SubsystemPanel
                              # SystemMap · ArchitectureView · TelemetryPanel · FaultConsole
                              # CommandConsole · InterviewMode · Finale · Cursor
```

### Traceability (visualization ↔ firmware)

| Frontend | Firmware module |
|---|---|
| NetworkTask / scheduler | `rtos/os_port_freertos.c` |
| UART driver | `drivers/uart.c` |
| Protocol parser | `network/protocol.c` |
| State machine | `application/state_machine.c` |
| Windowed watchdog | `drivers/wdg.c` |
| Fault arcs | `tests/test_fault_injection.c` |

Every subsystem panel carries its file; **VIEW IMPLEMENTATION** renders the excerpt.

## 4 · The simulation is deterministic

`simEngine.ts` uses a seeded PRNG and fixed schedules: **same seed → same timeline**, so any
event demonstrated on screen is reproducible in an interview. Faults are scripted arcs, not
random chaos. The console command `fault taskHang` produces the exact sequence the ARM button does.

## 5 · Honesty contract (non-negotiable)

- Default badge reads **SIM MODE**; hardware mode refuses to arm: *"HARDWARE BACKEND NOT CONNECTED"*
- Sensor values carry `[SIM]` in UI, on the OLED, and as a degradation bit on the wire
- Zone 4 signage and the telemetry header repeat it: *no hardware is connected*
- The interview section reveals *expected engineering considerations* — it fabricates no experience

## 6 · Performance

| | HIGH | MEDIUM | LOW |
|---|---|---|---|
| pixel ratio | 1–2 | 1–1.5 | 1 |
| spot shadows | 512² | off | off |
| reflective floor | 1024 | 512 | plain |
| dust | 160×2 | 80×2 | none |

- 3D reads simulation state **imperatively** (`getState()` in `useFrame`) — zero React re-renders at 60 fps
- Instruments are `CanvasTexture`s redrawn at 3–10 Hz, not DOM
- Film grain + vignette are CSS compositing, not GPU post passes
- Mobile: wider FOV, LOW/MEDIUM tier, swipe navigation, simplified panels

## 7 · Accessibility

Semantic dialogs, `aria-live` console log, labelled reticle interactions via the cursor,
visible focus rings, `sr-only` descriptions, keyboard walkthrough (arrows/1–5/Esc),
and full `prefers-reduced-motion` support (camera cuts, stilled ambience, shortened sequences).
No WebGL → static fallback that still serves System Map, Architecture and Interview.

## 8 · Design system

Space Grotesk (display) + IBM Plex Sans/Mono. Graphite `#0b0d12` lab, machined steel,
copper traces; amber/green/red exist only as small status emitters. Centralized tokens in
`index.css` `@theme` — typography, spacing, camera timing, quality levels, simulation speed.

---

*Original work. The controller, its zones and its faults exist only here — represented, labelled, and defensible.*
