import { useEffect, useMemo, useRef, type ReactNode } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { mat, PAL, emissive } from "./materials";
import { createTextTexture, makeCanvas } from "../lib/assets";
import { useSimulation } from "../store/simulation";
import { useExperience } from "../store/experience";

const usePhase = () => useExperience((s) => s.phase);

/* ================================================================
   Live canvas panel — redraws from the simulation at hz, outside
   React's render loop. All instrument faces are these.
   ================================================================ */
export function LiveCanvas({ w, h, hz = 4, draw, transparent = false }: {
  w: number; h: number; hz?: number; transparent?: boolean;
  draw: (g: CanvasRenderingContext2D, w: number, h: number, t: number) => void;
}) {
  const made = useMemo(() => makeCanvas(w, h), [w, h]);
  const acc = useRef(1);
  useFrame((_, dt) => {
    acc.current += dt;
    if (acc.current < 1 / hz) return;
    acc.current = 0;
    const g = made.ctx;
    g.clearRect(0, 0, w, h);
    if (!transparent) { g.fillStyle = "#0a0d13"; g.fillRect(0, 0, w, h); }
    draw(g, w, h, performance.now() / 1000);
    made.tex.needsUpdate = true;
  });
  useEffect(() => () => made.tex.dispose(), [made]);
  return <meshBasicMaterial map={made.tex} transparent={transparent} toneMapped={false} />;
}

const mono = (px: number, weight = 400) => `${weight} ${px}px "IBM Plex Mono", monospace`;
const disp = (px: number, weight = 600) => `${weight} ${px}px "Space Grotesk", sans-serif`;

/* ================================================================
   Plinth — machined steel pedestal with an amber datum line
   ================================================================ */
export function Plinth({ h = 0.95, r = 0.34, block }: { h?: number; r?: number; block?: boolean }) {
  return (
    <group>
      {block ? (
        <mesh position={[0, h / 2, 0]} castShadow receiveShadow>
          <boxGeometry args={[r * 2.1, h, r * 2.1]} />
          <meshStandardMaterial {...mat.plate} />
        </mesh>
      ) : (
        <mesh position={[0, h / 2, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[r, r * 1.1, h, 28]} />
          <meshStandardMaterial {...mat.plate} />
        </mesh>
      )}
      <mesh position={[0, h + 0.012, 0]}>
        <cylinderGeometry args={[r * 1.02, r * 1.02, 0.02, 28]} />
        <meshStandardMaterial {...mat.aluminum} />
      </mesh>
      <mesh position={[0, h * 0.62, 0]}>
        <cylinderGeometry args={[r * 1.045, r * 1.045, 0.014, 28]} />
        <meshStandardMaterial {...emissive(PAL.amber, 0.5)} />
      </mesh>
    </group>
  );
}

/* ================================================================
   THE CONTROLLER — centerpiece enclosure (Zone 1)
   LEDs + OLED are live from the simulation.
   ================================================================ */
export function ControllerUnit() {
  const leds = useRef<Record<string, THREE.MeshStandardMaterial | null>>({});
  const oled = useRef<THREE.Mesh>(null);

  useFrame(({ clock }) => {
    const s = useSimulation.getState().snap;
    const t = clock.elapsedTime;
    const set = (k: string, color: string, on: number) => {
      const m = leds.current[k];
      if (m) { m.emissiveIntensity = on; m.color.set(color); m.emissive.set(color); }
    };
    set("pwr", PAL.signal, s.bootDone ? 1.4 : 0.05);
    const sysColor = s.state === "FAULT" ? PAL.alert : s.state === "ACTIVE" ? PAL.signal : PAL.amber;
    set("sys", sysColor, s.bootDone ? (s.state === "FAULT" ? (Math.sin(t * 10) > 0 ? 1.6 : 0.15) : 1.2) : 0.05);
    set("wdg", PAL.amber, s.wdg.sinceKickMs < 250 ? 1.8 : 0.08);
    set("err", PAL.alert, s.net.crcErr > 0 && Math.floor(t * 2) % 2 === 0 ? 0.9 : 0.04);
    set("link", PAL.signal, s.net.linkUp ? 1.3 : 0.05);
    set("act", PAL.amber, s.net.ppsRx + s.net.ppsTx > 0 && Math.sin(t * 14) > 0.2 ? 1.5 : 0.06);
  });

  const led = (k: string, pos: [number, number, number]) => (
    <mesh key={k} position={pos}>
      <boxGeometry args={[0.035, 0.02, 0.02]} />
      <meshStandardMaterial ref={(m) => { leds.current[k] = m; }} color="#20242c" emissive="#20242c" emissiveIntensity={0.05} roughness={0.4} />
    </mesh>
  );

  return (
    <group>
      {/* enclosure */}
      <mesh position={[0, 0.11, 0]} castShadow receiveShadow>
        <boxGeometry args={[1.5, 0.22, 1.05]} />
        <meshStandardMaterial {...mat.aluminum} />
      </mesh>
      <mesh position={[0, 0.235, 0]}>
        <boxGeometry args={[1.54, 0.03, 1.09]} />
        <meshStandardMaterial {...mat.steel} />
      </mesh>
      {/* PCB */}
      <mesh position={[0, 0.28, 0]} castShadow>
        <boxGeometry args={[1.36, 0.05, 0.92]} />
        <meshStandardMaterial {...mat.pcb} />
      </mesh>
      {/* copper traces */}
      {[[-0.42, 0.18], [-0.2, 0.3], [0.1, -0.22], [0.34, 0.05]].map(([x, z], i) => (
        <mesh key={i} position={[x, 0.308, z]} rotation={[0, i % 2 ? 0.5 : -0.4, 0]}>
          <boxGeometry args={[0.5, 0.004, 0.02]} />
          <meshStandardMaterial {...mat.copper} />
        </mesh>
      ))}
      {/* MCU package + label */}
      <mesh position={[-0.28, 0.33, 0.05]} castShadow>
        <boxGeometry args={[0.34, 0.06, 0.34]} />
        <meshStandardMaterial {...mat.chip} />
      </mesh>
      <mesh position={[-0.28, 0.362, 0.05]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[0.3, 0.3]} />
        <meshBasicMaterial map={useMemo(() => createTextTexture(["M4"], { sub: "cortex-m4f", w: 256, h: 256, align: "center" }), [])} transparent toneMapped={false} />
      </mesh>
      {/* QFP pins */}
      {Array.from({ length: 8 }, (_, i) => (
        <mesh key={`p${i}`} position={[-0.28 + (i - 3.5) * 0.042, 0.305, 0.26]}>
          <boxGeometry args={[0.012, 0.012, 0.06]} />
          <meshStandardMaterial {...mat.copper} />
        </mesh>
      ))}
      {/* RJ45 with link/act LEDs */}
      <group position={[0.62, 0.36, -0.28]}>
        <mesh castShadow>
          <boxGeometry args={[0.22, 0.2, 0.26]} />
          <meshStandardMaterial {...mat.steel} />
        </mesh>
        <mesh position={[0, 0, 0.131]}>
          <boxGeometry args={[0.16, 0.13, 0.01]} />
          <meshStandardMaterial color="#05070a" roughness={0.4} />
        </mesh>
        <mesh position={[-0.07, 0.11, 0.1]}>
          <boxGeometry args={[0.03, 0.02, 0.02]} />
          <meshStandardMaterial ref={(m) => { leds.current.link = m; }} color="#20242c" emissive="#20242c" emissiveIntensity={0.05} />
        </mesh>
        <mesh position={[0.07, 0.11, 0.1]}>
          <boxGeometry args={[0.03, 0.02, 0.02]} />
          <meshStandardMaterial ref={(m) => { leds.current.act = m; }} color="#20242c" emissive="#20242c" emissiveIntensity={0.05} />
        </mesh>
      </group>
      {/* UART header */}
      <group position={[0.3, 0.32, 0.34]}>
        {Array.from({ length: 4 }, (_, i) => (
          <mesh key={i} position={[(i - 1.5) * 0.06, 0.05, 0]}>
            <boxGeometry args={[0.016, 0.1, 0.016]} />
            <meshStandardMaterial {...mat.copper} />
          </mesh>
        ))}
        <mesh position={[0, -0.01, 0]}>
          <boxGeometry args={[0.34, 0.03, 0.08]} />
          <meshStandardMaterial {...mat.chip} />
        </mesh>
      </group>
      {/* status LED column */}
      <group position={[-0.62, 0.34, -0.3]}>
        {led("pwr", [0, 0.09, 0])}
        {led("sys", [0, 0.045, 0])}
        {led("wdg", [0, 0, 0])}
        {led("err", [0, -0.045, 0])}
      </group>
      {/* OLED — live status face */}
      <group position={[0.12, 0.32, -0.28]} rotation={[-Math.PI / 2 + 0.001, 0, 0]}>
        <mesh>
          <planeGeometry args={[0.44, 0.24]} />
          <LiveCanvas w={440} h={240} hz={3} draw={(g, w, h) => {
            const s = useSimulation.getState().snap;
            g.fillStyle = "#0a0d13"; g.fillRect(0, 0, w, h);
            g.strokeStyle = "#262c39"; g.strokeRect(4, 4, w - 8, h - 8);
            g.font = disp(34); g.fillStyle = "#e8edf2";
            g.fillText(s.state, 20, 48);
            g.font = mono(21); g.fillStyle = "#9aa4b2";
            g.fillText(`up ${Math.floor(s.t / 1000)}s  cpu ${s.cpuLoad}%`, 20, 88);
            g.fillText(`${s.temp.cur.toFixed(1)}C [SIM]  ${s.volt.cur}mV [SIM]`, 20, 120);
            g.fillText(`rx ${s.net.rx}  tx ${s.net.tx}  err ${s.net.crcErr}`, 20, 152);
            g.fillStyle = "#e8a33d"; g.font = mono(18);
            g.fillText("SIMULATION MODE", 20, 200);
            const kb = Math.min(1, s.wdg.sinceKickMs / s.wdg.maxMs);
            g.fillStyle = "#262c39"; g.fillRect(200, 188, 210, 12);
            g.fillStyle = kb > 0.8 ? "#e05252" : "#45d68b"; g.fillRect(200, 188, 210 * kb, 12);
          }} />
        </mesh>
      </group>
      {/* heatsink */}
      <group position={[0.42, 0.34, 0.12]}>
        {Array.from({ length: 6 }, (_, i) => (
          <mesh key={i} position={[0, 0.03, (i - 2.5) * 0.05]}>
            <boxGeometry args={[0.24, 0.06, 0.02]} />
            <meshStandardMaterial {...mat.steel} />
          </mesh>
        ))}
      </group>
    </group>
  );
}

/* ================================================================
   Sculptures for subsystem pedestals
   ================================================================ */
export function ChipSculpt({ label, pins = 10 }: { label: string; pins?: number }) {
  return (
    <group>
      <mesh position={[0, 0.05, 0]} castShadow>
        <boxGeometry args={[0.42, 0.1, 0.42]} />
        <meshStandardMaterial {...mat.chip} />
      </mesh>
      <mesh position={[0, 0.105, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[0.36, 0.36]} />
        <meshBasicMaterial map={useMemo(() => createTextTexture([label], { w: 256, h: 256, align: "center" }), [label])} transparent toneMapped={false} />
      </mesh>
      {[-1, 1].map((s) =>
        Array.from({ length: pins }, (_, i) => (
          <mesh key={`${s}${i}`} position={[(i - (pins - 1) / 2) * 0.04, 0.02, s * 0.25]}>
            <boxGeometry args={[0.012, 0.04, 0.08]} />
            <meshStandardMaterial {...mat.copper} />
          </mesh>
        )),
      )}
    </group>
  );
}

export function HeaderPins({ count = 4, color = PAL.copper }: { count?: number; color?: string }) {
  return (
    <group>
      <mesh position={[0, 0.02, 0]}>
        <boxGeometry args={[count * 0.09 + 0.08, 0.04, 0.14]} />
        <meshStandardMaterial {...mat.chip} />
      </mesh>
      {Array.from({ length: count }, (_, i) => (
        <mesh key={i} position={[(i - (count - 1) / 2) * 0.09, 0.13, 0]}>
          <boxGeometry args={[0.022, 0.2, 0.022]} />
          <meshStandardMaterial color={color} roughness={0.3} metalness={1} />
        </mesh>
      ))}
    </group>
  );
}

export function RJ45Sculpt() {
  return (
    <group>
      <mesh position={[0, 0.16, 0]} castShadow>
        <boxGeometry args={[0.4, 0.32, 0.44]} />
        <meshStandardMaterial {...mat.steel} />
      </mesh>
      <mesh position={[0, 0.16, 0.225]}>
        <boxGeometry args={[0.3, 0.22, 0.02]} />
        <meshStandardMaterial color="#05070a" roughness={0.4} />
      </mesh>
      <mesh position={[0, 0.36, 0.14]}>
        <boxGeometry args={[0.44, 0.06, 0.3]} />
        <meshStandardMaterial {...mat.copper} />
      </mesh>
    </group>
  );
}

/* ================================================================
   RTOS objects — task monoliths, queue, mutex
   ================================================================ */
export const TASK_COLORS: Record<string, string> = {
  RUNNING: "#45d68b", READY: "#e8a33d", WAITING: "#58b7d6", BLOCKED: "#e05252", SUSPENDED: "#454d5c",
};

export function TaskMonolith({ taskIndex, label, x }: { taskIndex: number; label: string; x: number }) {
  const strip = useRef<THREE.MeshStandardMaterial>(null);
  useFrame(({ clock }) => {
    const s = useSimulation.getState().snap;
    const t = s.tasks[taskIndex];
    if (!t || !strip.current) return;
    const c = TASK_COLORS[t.state] ?? TASK_COLORS.SUSPENDED;
    strip.current.color.set(c);
    strip.current.emissive.set(c);
    const pulse = t.state === "RUNNING" ? 1.1 + Math.sin(clock.elapsedTime * 6) * 0.4 : t.state === "SUSPENDED" ? 0.12 : 0.65;
    strip.current.emissiveIntensity = pulse;
  });
  const labelTex = useMemo(() => createTextTexture([label], { w: 512, h: 160, align: "center" }), [label]);
  return (
    <group position={[x, 0, 0]}>
      <mesh position={[0, 1.1, 0]} castShadow>
        <boxGeometry args={[0.55, 2.2, 0.4]} />
        <meshStandardMaterial {...mat.plate} />
      </mesh>
      <mesh position={[0, 1.1, 0.21]}>
        <boxGeometry args={[0.07, 1.9, 0.02]} />
        <meshStandardMaterial ref={strip} color="#454d5c" emissive="#454d5c" emissiveIntensity={0.2} />
      </mesh>
      <mesh position={[0, 2.42, 0]} rotation={[0, 0, 0]}>
        <planeGeometry args={[1.1, 0.34]} />
        <meshBasicMaterial map={labelTex} transparent toneMapped={false} />
      </mesh>
      <mesh position={[0, 0.03, 0]}>
        <boxGeometry args={[0.8, 0.06, 0.6]} />
        <meshStandardMaterial {...mat.steel} />
      </mesh>
    </group>
  );
}

export function QueueSculpt({ queueIndex, title }: { queueIndex: number; title: string }) {
  const cubes = useRef<(THREE.Mesh | null)[]>([]);
  const labelTex = useMemo(() => createTextTexture([title], { sub: "drop-newest · bounded", w: 512, h: 190, align: "center" }), [title]);
  useFrame(() => {
    const s = useSimulation.getState().snap;
    const q = s.queues[queueIndex];
    if (!q) return;
    cubes.current.forEach((m, i) => {
      if (m) m.visible = i < q.len;
    });
  });
  return (
    <group>
      <mesh position={[0, 0.06, 0]}>
        <boxGeometry args={[0.9, 0.12, 0.4]} />
        <meshStandardMaterial {...mat.steel} />
      </mesh>
      {/* housing */}
      <mesh position={[0, 0.36, 0]}>
        <boxGeometry args={[0.94, 0.5, 0.44]} />
        <meshStandardMaterial color={PAL.plate} transparent opacity={0.35} roughness={0.3} metalness={0.4} />
      </mesh>
      {Array.from({ length: 8 }, (_, i) => (
        <mesh key={i} ref={(m) => { cubes.current[i] = m; }} position={[-0.36 + i * 0.103, 0.26, 0]} visible={false}>
          <boxGeometry args={[0.08, 0.18, 0.26]} />
          <meshStandardMaterial {...emissive(PAL.linkblue, 0.8)} />
        </mesh>
      ))}
      <mesh position={[0, 0.82, 0]}>
        <planeGeometry args={[1.05, 0.4]} />
        <meshBasicMaterial map={labelTex} transparent toneMapped={false} />
      </mesh>
    </group>
  );
}

export function MutexSculpt({ mutexIndex, title }: { mutexIndex: number; title: string }) {
  const shackle = useRef<THREE.Mesh>(null);
  const lamp = useRef<THREE.MeshStandardMaterial>(null);
  const labelTex = useMemo(() => createTextTexture([title], { sub: "PI · copy-out · µs holds", w: 512, h: 190, align: "center" }), [title]);
  useFrame(({ clock }) => {
    const s = useSimulation.getState().snap;
    const m = s.mutexes[mutexIndex];
    if (!m) return;
    const locked = m.owner !== null;
    if (shackle.current) {
      const target = locked ? 0 : 0.55;
      shackle.current.rotation.z += (target - shackle.current.rotation.z) * 0.12;
    }
    if (lamp.current) {
      const c = locked ? PAL.amber : PAL.signal;
      lamp.current.color.set(c); lamp.current.emissive.set(c);
      lamp.current.emissiveIntensity = locked ? 1.2 + Math.sin(clock.elapsedTime * 8) * 0.3 : 0.7;
    }
  });
  return (
    <group>
      <mesh position={[0, 0.22, 0]} castShadow>
        <boxGeometry args={[0.42, 0.44, 0.3]} />
        <meshStandardMaterial {...mat.plate} />
      </mesh>
      <mesh ref={shackle} position={[0, 0.5, 0]}>
        <torusGeometry args={[0.14, 0.03, 10, 28, Math.PI]} />
        <meshStandardMaterial {...mat.aluminum} />
      </mesh>
      <mesh position={[0, 0.22, 0.16]}>
        <boxGeometry args={[0.1, 0.1, 0.02]} />
        <meshStandardMaterial ref={lamp} color={PAL.signal} emissive={PAL.signal} emissiveIntensity={0.7} />
      </mesh>
      <mesh position={[0, 0.92, 0]}>
        <planeGeometry args={[1.05, 0.4]} />
        <meshBasicMaterial map={labelTex} transparent toneMapped={false} />
      </mesh>
    </group>
  );
}

/* ================================================================
   Network objects — rack, router, host terminal, packet stream
   ================================================================ */
export function NetRack() {
  const ports = useRef<(THREE.MeshStandardMaterial | null)[]>([]);
  useFrame(({ clock }) => {
    const s = useSimulation.getState().snap;
    const t = clock.elapsedTime;
    ports.current.forEach((m, i) => {
      if (!m) return;
      const active = s.net.linkUp && ((Math.sin(t * (6 + i * 1.7) + i) > 0.3) || (s.net.ppsRx + s.net.ppsTx > 0 && Math.sin(t * 12 + i * 2.2) > 0.5));
      m.emissiveIntensity = active ? 1.3 : 0.06;
      m.color.set(i % 3 === 0 ? PAL.amber : PAL.signal);
      m.emissive.set(i % 3 === 0 ? PAL.amber : PAL.signal);
    });
  });
  return (
    <group>
      <mesh position={[0, 1.5, 0]} castShadow receiveShadow>
        <boxGeometry args={[1.5, 3, 0.8]} />
        <meshStandardMaterial {...mat.wallDeep} />
      </mesh>
      {[0.55, 1.4, 2.25].map((y, u) => (
        <group key={u} position={[0, y, 0.36]}>
          <mesh>
            <boxGeometry args={[1.3, 0.5, 0.12]} />
            <meshStandardMaterial {...mat.chip} />
          </mesh>
          {Array.from({ length: 8 }, (_, i) => (
            <mesh key={i} position={[-0.525 + i * 0.15, -0.08, 0.065]}>
              <boxGeometry args={[0.05, 0.05, 0.02]} />
              <meshStandardMaterial ref={(m) => { ports.current[u * 8 + i] = m; }} color="#20242c" emissive="#20242c" emissiveIntensity={0.05} />
            </mesh>
          ))}
          <mesh position={[0.5, 0.14, 0.065]}>
            <boxGeometry args={[0.14, 0.03, 0.02]} />
            <meshStandardMaterial {...emissive(PAL.signal, 0.8)} />
          </mesh>
        </group>
      ))}
      <mesh position={[0, 3.06, 0]}>
        <boxGeometry args={[1.5, 0.12, 0.8]} />
        <meshStandardMaterial {...mat.steel} />
      </mesh>
    </group>
  );
}

export function HostTerminal() {
  return (
    <group>
      <mesh position={[0, 0.45, 0]} castShadow>
        <boxGeometry args={[0.14, 0.9, 0.5]} />
        <meshStandardMaterial {...mat.steel} />
      </mesh>
      <group position={[0.09, 1.05, 0]} rotation={[0, -Math.PI / 2 + 0.35, -0.12]}>
        <mesh castShadow>
          <boxGeometry args={[0.06, 0.72, 1.05]} />
          <meshStandardMaterial {...mat.chip} />
        </mesh>
        <mesh position={[0.035, 0, 0]} rotation={[0, Math.PI / 2, 0]}>
          <planeGeometry args={[0.95, 0.62]} />
          <LiveCanvas w={480} h={320} hz={3} draw={(g, w, h) => {
            const s = useSimulation.getState().snap;
            g.fillStyle = "#0a0d13"; g.fillRect(0, 0, w, h);
            g.font = mono(19);
            const lines = s.logs.slice(-8);
            lines.forEach((l, i) => {
              g.fillStyle = l.level === "ERR" ? "#e05252" : l.level === "WRN" ? "#e8a33d" : l.level === "RX" ? "#45d68b" : l.level === "TX" ? "#58b7d6" : "#9aa4b2";
              g.fillText(`${l.src} ${l.msg}`.slice(0, 46), 12, 30 + i * 34);
            });
            g.fillStyle = "#e8a33d";
            g.fillText("orctl.py --watch  [SIM]", 12, h - 16);
          }} />
        </mesh>
      </group>
    </group>
  );
}

/** Animated packets along a straight channel. Count/speed follow pps. */
export function PacketStream({ from, to, count = 6, color = PAL.linkblue }: {
  from: [number, number, number]; to: [number, number, number]; count?: number; color?: string;
}) {
  const group = useRef<THREE.Group>(null);
  const offsets = useMemo(() => Array.from({ length: count }, (_, i) => i / count), [count]);
  useFrame(({ clock }) => {
    if (!group.current) return;
    const s = useSimulation.getState().snap;
    const speed = 0.12 + Math.min(0.5, (s.net.ppsRx + s.net.ppsTx) * 0.03);
    const t = clock.elapsedTime * speed;
    group.current.children.forEach((m, i) => {
      const k = (offsets[i] + t) % 1;
      m.position.set(
        from[0] + (to[0] - from[0]) * k,
        from[1] + (to[1] - from[1]) * k,
        from[2] + (to[2] - from[2]) * k,
      );
      m.visible = s.net.linkUp;
    });
  });
  return (
    <group ref={group}>
      {offsets.map((_, i) => (
        <mesh key={i}>
          <sphereGeometry args={[0.035, 8, 8]} />
          <meshBasicMaterial color={color} toneMapped={false} transparent opacity={0.9} />
        </mesh>
      ))}
    </group>
  );
}

/* ================================================================
   Telemetry instruments
   ================================================================ */
export function ScopeUnit({ title }: { title: string }) {
  const labelTex = useMemo(() => createTextTexture([title], { sub: "SIMULATED SIGNAL", w: 512, h: 190, align: "center" }), [title]);
  return (
    <group>
      <mesh position={[0, 0.55, 0]} castShadow>
        <boxGeometry args={[0.95, 1.1, 0.55]} />
        <meshStandardMaterial {...mat.plate} />
      </mesh>
      <mesh position={[0, 0.72, 0.28]}>
        <planeGeometry args={[0.78, 0.55]} />
        <LiveCanvas w={520} h={360} hz={10} draw={(g, w, h) => {
          const s = useSimulation.getState().snap;
          g.fillStyle = "#0a0f14"; g.fillRect(0, 0, w, h);
          g.strokeStyle = "#1c2733"; g.lineWidth = 1;
          for (let x = 0; x < w; x += 52) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); }
          for (let y = 0; y < h; y += 45) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
          const data = s.scope;
          g.strokeStyle = "#45d68b"; g.lineWidth = 2.4; g.beginPath();
          data.forEach((v, i) => {
            const x = (i / (data.length - 1 || 1)) * w;
            const y = h * 0.5 - v * h * 0.32;
            if (i === 0) g.moveTo(x, y); else g.lineTo(x, y);
          });
          g.stroke();
          g.fillStyle = "#9aa4b2"; g.font = mono(18);
          g.fillText("CH1  cpu+sin  ·  10 ms/div", 14, h - 14);
        }} />
      </mesh>
      <mesh position={[0, 1.28, 0]}>
        <planeGeometry args={[1.0, 0.36]} />
        <meshBasicMaterial map={labelTex} transparent toneMapped={false} />
      </mesh>
    </group>
  );
}

export function GaugePlinth({ kind }: { kind: "temp" | "volt" }) {
  return (
    <group>
      <mesh position={[0, 0.5, 0]} castShadow>
        <cylinderGeometry args={[0.3, 0.36, 1, 24]} />
        <meshStandardMaterial {...mat.plate} />
      </mesh>
      <group position={[0, 1.06, 0]}>
        <mesh rotation={[-0.4, 0, 0]}>
          <cylinderGeometry args={[0.24, 0.24, 0.1, 24]} />
          <meshStandardMaterial {...mat.steel} />
        </mesh>
        <mesh position={[0, 0.03, 0.02]} rotation={[-0.4 - Math.PI / 2, 0, 0]}>
          <circleGeometry args={[0.2, 28]} />
          <LiveCanvas w={256} h={256} hz={4} draw={(g, w, h) => {
            const s = useSimulation.getState().snap;
            g.fillStyle = "#0a0d13"; g.beginPath(); g.arc(w / 2, h / 2, w / 2, 0, Math.PI * 2); g.fill();
            g.strokeStyle = "#262c39"; g.lineWidth = 8;
            g.beginPath(); g.arc(w / 2, h / 2, 96, Math.PI * 0.75, Math.PI * 2.25); g.stroke();
            const k = kind === "temp" ? clamp01((s.temp.cur - 20) / 25) : clamp01((s.volt.cur - 3100) / 300);
            g.strokeStyle = k > 0.85 ? "#e05252" : "#e8a33d"; g.lineWidth = 8;
            g.beginPath(); g.arc(w / 2, h / 2, 96, Math.PI * 0.75, Math.PI * 0.75 + k * Math.PI * 1.5); g.stroke();
            g.fillStyle = "#e8edf2"; g.font = disp(52);
            g.textAlign = "center";
            g.fillText(kind === "temp" ? s.temp.cur.toFixed(1) : (s.volt.cur / 1000).toFixed(2), w / 2, h / 2 + 14);
            g.fillStyle = "#9aa4b2"; g.font = mono(22);
            g.fillText(kind === "temp" ? "°C [SIM]" : "V [SIM]", w / 2, h / 2 + 52);
          }} />
        </mesh>
      </group>
    </group>
  );
}

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));

/* ================================================================
   Fault zone — ARM button + watchdog board
   ================================================================ */
export function ArmButton({ onArm }: { onArm: () => void }) {
  const head = useRef<THREE.Group>(null);
  const down = useRef(0);
  const press = () => {
    down.current = 1;
    onArm();
  };
  useFrame((_, dt) => {
    if (head.current) {
      down.current = Math.max(0, down.current - dt * 2.4);
      head.current.position.y = 0.5 - down.current * 0.06;
    }
  });
  return (
    <group onClick={(e) => { e.stopPropagation(); press(); }} onPointerOver={() => { document.body.style.cursor = "pointer"; }} onPointerOut={() => { document.body.style.cursor = ""; }}>
      <mesh position={[0, 0.18, 0]} castShadow>
        <cylinderGeometry args={[0.34, 0.4, 0.36, 24]} />
        <meshStandardMaterial {...mat.steel} />
      </mesh>
      <mesh position={[0, 0.37, 0]}>
        <cylinderGeometry args={[0.26, 0.26, 0.03, 24]} />
        <meshStandardMaterial {...emissive(PAL.amber, 0.6)} />
      </mesh>
      <group ref={head} position={[0, 0.5, 0]}>
        <mesh castShadow>
          <cylinderGeometry args={[0.17, 0.2, 0.16, 24]} />
          <meshStandardMaterial color={PAL.alert} roughness={0.5} />
        </mesh>
        <mesh position={[0, 0.08, 0]}>
          <sphereGeometry args={[0.17, 20, 14, 0, Math.PI * 2, 0, Math.PI / 2]} />
          <meshStandardMaterial color={PAL.alert} roughness={0.35} />
        </mesh>
      </group>
    </group>
  );
}

export function WatchdogBoard() {
  const labelTex = useMemo(() => createTextTexture(["WATCHDOG"], { sub: "windowed · supervisor-gated", w: 512, h: 190, align: "center" }), []);
  return (
    <group>
      <mesh position={[0, 0.7, 0]} castShadow>
        <boxGeometry args={[1.15, 1.4, 0.16]} />
        <meshStandardMaterial {...mat.chip} />
      </mesh>
      <mesh position={[0, 0.78, 0.085]}>
        <planeGeometry args={[1.0, 0.9]} />
        <LiveCanvas w={480} h={430} hz={8} draw={(g, w, h) => {
          const s = useSimulation.getState().snap;
          g.fillStyle = "#0a0d13"; g.fillRect(0, 0, w, h);
          g.font = mono(22); g.fillStyle = "#9aa4b2";
          g.fillText("heartbeat", 24, 42);
          const segs = 16;
          const frac = 1 - Math.min(1, s.wdg.sinceKickMs / s.wdg.maxMs);
          for (let i = 0; i < segs; i++) {
            const on = i / segs < frac;
            g.fillStyle = !on ? "#1c222d" : frac < 0.25 ? "#e05252" : "#45d68b";
            g.fillRect(24 + i * 27, 58, 20, 30);
          }
          g.fillStyle = "#e8edf2"; g.font = disp(58);
          g.fillText(s.wdg.healthy ? "HEALTHY" : "WINDOW MISS", 24, 150);
          g.font = mono(24); g.fillStyle = "#9aa4b2";
          g.fillText(`since kick ${s.wdg.sinceKickMs} ms`, 24, 196);
          g.fillText(`window [${s.wdg.minMs}..${s.wdg.maxMs}] ms`, 24, 232);
          g.fillText(`kicks ${s.wdg.kicks}  misses ${s.wdg.misses}`, 24, 268);
          g.fillStyle = "#e8a33d";
          g.fillText(s.state === "FAULT" ? ">> SYSTEM RESET PATH" : "kick authority: CommandTask", 24, 330);
        }} />
      </mesh>
      <mesh position={[0, 1.62, 0]}>
        <planeGeometry args={[1.1, 0.4]} />
        <meshBasicMaterial map={labelTex} transparent toneMapped={false} />
      </mesh>
    </group>
  );
}

/* ================================================================
   Architecture hologram — six layers, reacts to overlay hover
   ================================================================ */
export const LAYER_IDS = ["app", "svc", "rtos", "drv", "hal", "hw"];

export function LayerStack() {
  const slabs = useRef<(THREE.MeshStandardMaterial | null)[]>([]);
  useFrame(() => {
    const hovered = useExperience.getState().hoveredLayer;
    slabs.current.forEach((m, i) => {
      if (!m) return;
      const active = hovered === LAYER_IDS[i];
      m.emissiveIntensity += ((active ? 0.9 : 0.12) - m.emissiveIntensity) * 0.15;
    });
  });
  return (
    <group>
      {LAYER_IDS.map((id, i) => (
        <mesh key={id} position={[0, 0.16 + i * 0.19, 0]}>
          <boxGeometry args={[1.1 - i * 0.04, 0.1, 0.7 - i * 0.02]} />
          <meshStandardMaterial
            ref={(m) => { slabs.current[i] = m; }}
            color={PAL.plate} emissive={PAL.amber} emissiveIntensity={0.12}
            roughness={0.4} metalness={0.5} transparent opacity={0.92}
          />
        </mesh>
      ))}
      <mesh position={[0, 1.42, 0]}>
        <planeGeometry args={[1.5, 0.3]} />
        <meshBasicMaterial map={useMemo(() => createTextTexture(["LAYERS"], { w: 512, h: 128, align: "center" }), [])} transparent toneMapped={false} />
      </mesh>
    </group>
  );
}

/* ================================================================
   Signage (kept API-compatible) + misc
   ================================================================ */
export function WallText({ lines, sub, width = 5, height = 1.6, ...rest }: {
  lines: string[]; sub?: string; width?: number; height?: number;
  position: [number, number, number]; rotation?: [number, number, number];
}) {
  const phase = usePhase();
  const tex = useMemo(() => createTextTexture(lines, { sub }), [lines.join("|"), sub, phase]);
  return (
    <mesh {...rest}>
      <planeGeometry args={[width, height]} />
      <meshBasicMaterial map={tex} transparent toneMapped={false} />
    </mesh>
  );
}

export function ZoneSign({ code, name, sub, position, rotation }: {
  code: string; name: string; sub: string;
  position: [number, number, number]; rotation?: [number, number, number];
}) {
  const tex = useMemo(
    () => createTextTexture([`${code} — ${name}`], { sub, w: 1024, h: 256, align: "left" }),
    [code, name, sub],
  );
  return (
    <mesh position={position} rotation={rotation}>
      <planeGeometry args={[3.4, 0.85]} />
      <meshBasicMaterial map={tex} transparent toneMapped={false} />
    </mesh>
  );
}

export function CableChannel({ z, fromX, toX }: { z: number; fromX: number; toX: number }) {
  const len = Math.abs(toX - fromX);
  return (
    <group position={[(fromX + toX) / 2, 0.02, z]}>
      <mesh>
        <boxGeometry args={[len, 0.03, 0.14]} />
        <meshStandardMaterial {...mat.chip} />
      </mesh>
      <mesh position={[0, 0.018, 0]}>
        <boxGeometry args={[len, 0.006, 0.02]} />
        <meshStandardMaterial {...mat.copper} />
      </mesh>
    </group>
  );
}

export function Monolith({ args, position, color = PAL.plate, rotation }: {
  args: [number, number, number]; position: [number, number, number]; color?: string; rotation?: [number, number, number];
}) {
  return (
    <mesh position={position} rotation={rotation} castShadow receiveShadow>
      <boxGeometry args={args} />
      <meshStandardMaterial color={color} roughness={0.9} metalness={0.05} />
    </mesh>
  );
}

export function SimTag({ position, rotation }: { position: [number, number, number]; rotation?: [number, number, number] }) {
  const tex = useMemo(() => createTextTexture(["SIMULATED"], { w: 512, h: 128, align: "center", accent: "#e8a33d" }), []);
  return (
    <mesh position={position} rotation={rotation}>
      <planeGeometry args={[0.9, 0.22]} />
      <meshBasicMaterial map={tex} transparent toneMapped={false} opacity={0.9} />
    </mesh>
  );
}

export type { ReactNode };
