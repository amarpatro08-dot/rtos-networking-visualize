import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { Bay, ProductSpot, LightShaft } from "../Architecture";
import { TaskMonolith, QueueSculpt, MutexSculpt, ZoneSign, CableChannel, Monolith } from "../Objects";
import { InteractiveObject } from "../InteractiveObject";
import { subsystemById } from "../../data/subsystems";
import { mat, PAL, emissive } from "../materials";
import { useSimulation } from "../../store/simulation";

const TASKS = ["Net", "Telemetry", "Sensor", "Command", "Watchdog"];

/** Rotating scheduler ring — a tick sweeps past the monoliths. */
function SchedulerRing() {
  const tick = useRef<THREE.Mesh>(null);
  useFrame(({ clock }) => {
    if (!tick.current) return;
    const s = useSimulation.getState().snap;
    const speed = s.bootDone ? 0.9 : 0;
    const a = clock.elapsedTime * speed;
    tick.current.position.set(Math.cos(a) * 1.55, 0.06, Math.sin(a) * 1.55);
    tick.current.visible = s.bootDone;
  });
  return (
    <group position={[0, 0, -16.2]}>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.04, 0]}>
        <torusGeometry args={[1.55, 0.02, 8, 64]} />
        <meshStandardMaterial {...emissive(PAL.linkblue, 0.35)} />
      </mesh>
      <mesh ref={tick}>
        <sphereGeometry args={[0.06, 10, 10]} />
        <meshBasicMaterial color={PAL.amber} toneMapped={false} />
      </mesh>
    </group>
  );
}

/** ZONE 2 — RTOS. Five task monoliths around the scheduler ring, queue + mutex benches. */
export function Zone2Rtos() {
  const scheduler = subsystemById("scheduler");
  const queue = subsystemById("queue");
  const mutex = subsystemById("mutex");
  const isr = subsystemById("isr");

  return (
    <Bay i={1}>
      <ZoneSign code="Z2" name="RTOS" sub="scheduler · queues · mutexes · ISRs" position={[-5.78, 2.4, -13.6]} rotation={[0, Math.PI / 2, 0]} />

      {/* task monolith arc */}
      <group position={[0, 0, -16.2]}>
        {TASKS.map((label, i) => (
          <TaskMonolith key={label} taskIndex={i === 0 ? 1 : i === 1 ? 3 : i === 2 ? 2 : i === 3 ? 4 : 0} label={`${label}Task`} x={(i - 2) * 1.15} />
        ))}
      </group>

      {/* interactive scheduler plinth at ring centre */}
      <InteractiveObject sub={scheduler} plinth={{ h: 0.5, r: 0.42, block: false }} markerY={2.55}>
        <group position={[0, 0.1, 0]}>
          <mesh castShadow>
            <cylinderGeometry args={[0.3, 0.34, 0.22, 24]} />
            <meshStandardMaterial {...mat.aluminum} />
          </mesh>
          <mesh position={[0, 0.14, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <torusGeometry args={[0.2, 0.015, 8, 32]} />
            <meshStandardMaterial {...emissive(PAL.amber, 0.8)} />
          </mesh>
        </group>
      </InteractiveObject>
      <SchedulerRing />
      <ProductSpot target={[0, 1.2, -16.2]} intensity={80} />

      {/* queue + mutex benches */}
      <InteractiveObject sub={queue} plinth={{ h: 0.55, r: 0.42, block: true }} markerY={1.85}>
        <QueueSculpt queueIndex={0} title="sensor_q" />
      </InteractiveObject>
      <ProductSpot target={[-3.0, 1.0, -18.4]} intensity={65} />

      <InteractiveObject sub={mutex} plinth={{ h: 0.55, r: 0.42, block: true }} markerY={1.85}>
        <MutexSculpt mutexIndex={0} title="telemetry_mu" />
      </InteractiveObject>
      <ProductSpot target={[3.0, 1.0, -18.4]} intensity={65} />

      {/* ISR pillar — pulses travel up to a queue */}
      <InteractiveObject sub={isr} plinth={{ h: 0.45, r: 0.34, block: true }} markerY={1.75}>
        <group>
          <mesh position={[0, 0.5, 0]} castShadow>
            <boxGeometry args={[0.28, 1.0, 0.28]} />
            <meshStandardMaterial {...mat.chip} />
          </mesh>
          <PulseColumn />
        </group>
      </InteractiveObject>
      <ProductSpot target={[0, 1.0, -13.4]} intensity={60} />

      {/* status board wall */}
      <Monolith args={[0.16, 2.6, 3.4]} position={[5.68, 1.5, -17.2]} color={PAL.wallDeep} />
      <mesh position={[5.58, 1.6, -17.2]} rotation={[0, -Math.PI / 2, 0]}>
        <planeGeometry args={[2.6, 1.7]} />
        <RtosBoard />
      </mesh>

      <CableChannel z={-19.4} fromX={-3} toX={3} />
      <LightShaft position={[4.2, 1.85, -14.4]} rotation={[0.06, -Math.PI / 2, 0]} w={3.6} opacity={0.03} />
      <pointLight position={[0, 3.3, -16]} color="#cfe0f2" intensity={12} distance={9} decay={1.7} />
    </Bay>
  );
}

function PulseColumn() {
  const pulses = useRef<(THREE.Mesh | null)[]>([]);
  useFrame(({ clock }) => {
    const s = useSimulation.getState().snap;
    const t = clock.elapsedTime;
    pulses.current.forEach((m, i) => {
      if (!m) return;
      const k = ((t * 0.5 + i / 3) % 1);
      m.position.y = 0.1 + k * 1.1;
      (m.material as THREE.MeshBasicMaterial).opacity = s.bootDone ? (1 - k) * 0.9 : 0;
    });
  });
  return (
    <group position={[0, 0, 0.17]}>
      {Array.from({ length: 3 }, (_, i) => (
        <mesh key={i} ref={(m) => { pulses.current[i] = m; }}>
          <boxGeometry args={[0.2, 0.03, 0.02]} />
          <meshBasicMaterial color={PAL.signal} transparent opacity={0} toneMapped={false} />
        </mesh>
      ))}
    </group>
  );
}

import { LiveCanvas } from "../Objects";

function RtosBoard() {
  return (
    <LiveCanvas w={640} h={420} hz={4} draw={(g, w, h) => {
      const s = useSimulation.getState().snap;
      g.fillStyle = "#0a0d13"; g.fillRect(0, 0, w, h);
      g.font = '600 26px "Space Grotesk", sans-serif'; g.fillStyle = "#e8edf2";
      g.fillText("RTOS EXECUTION — SIMULATION", 24, 44);
      g.font = '400 20px "IBM Plex Mono", monospace';
      s.tasks.forEach((t, i) => {
        const y = 96 + i * 60;
        g.fillStyle = "#9aa4b2";
        g.fillText(t.name.padEnd(15, " "), 24, y);
        const c = { RUNNING: "#45d68b", READY: "#e8a33d", WAITING: "#58b7d6", BLOCKED: "#e05252", SUSPENDED: "#454d5c" }[t.state] ?? "#454d5c";
        g.fillStyle = c;
        g.fillText(t.state.padEnd(10, " "), 250, y);
        g.fillStyle = "#5c6675";
        g.fillText(`prio ${t.prio}  cpu ${t.cpuPct.toFixed(0)}%`, 420, y);
        g.fillStyle = "#1c222d"; g.fillRect(24, y + 10, 560, 6);
        g.fillStyle = c; g.fillRect(24, y + 10, 560 * Math.min(1, t.cpuPct / 20), 6);
      });
    }} />
  );
}
