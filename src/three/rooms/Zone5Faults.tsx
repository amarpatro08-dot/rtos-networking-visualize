import { Bay, ProductSpot, LightShaft } from "../Architecture";
import { ArmButton, WatchdogBoard, ZoneSign, CableChannel, LiveCanvas } from "../Objects";
import { InteractiveObject } from "../InteractiveObject";
import { subsystemById } from "../../data/subsystems";
import { sim } from "../../lib/simEngine";
import { mat, PAL, emissive } from "../materials";
import { useSimulation } from "../../store/simulation";

/** ZONE 5 — FAULT / RECOVERY. The ARM button, watchdog board, recovery lamp. */
export function Zone5Faults() {
  const watchdog = subsystemById("watchdog");
  const faults = subsystemById("faults");
  const recovery = subsystemById("recovery");

  return (
    <Bay i={4}>
      {/* back wall + statement */}
      <mesh position={[0, 2.3, -59.85]} receiveShadow>
        <boxGeometry args={[12.6, 4.6, 0.3]} />
        <meshStandardMaterial {...mat.wallDeep} />
      </mesh>
      <mesh position={[0, 2.5, -59.68]}>
        <planeGeometry args={[7.5, 2.2]} />
        <LiveCanvas w={1024} h={300} hz={3} draw={(g, w, h) => {
          const s = useSimulation.getState().snap;
          g.fillStyle = "#0a0d13"; g.fillRect(0, 0, w, h);
          g.font = '700 84px "Space Grotesk", sans-serif';
          g.fillStyle = s.state === "FAULT" ? "#e05252" : s.state === "RECOVERY" ? "#e8a33d" : "#e8edf2";
          g.textAlign = "center";
          g.fillText(s.state === "FAULT" ? "FAULT" : s.state === "RECOVERY" ? "RECOVERY" : "FAULT LAB", w / 2, 130);
          g.font = '400 30px "IBM Plex Mono", monospace';
          g.fillStyle = "#9aa4b2";
          g.fillText(s.faultSeq ? s.faultSeq.lines[s.faultSeq.lines.length - 1].slice(0, 52) : "inject a fault — every arc is scripted & reproducible", w / 2, 200);
          g.fillStyle = "#e8a33d";
          g.fillText(`recovery attempts ${s.recoveryAttempts}/3${s.latched ? " · LATCHED" : ""}`, w / 2, 254);
        }} />
      </mesh>

      <ZoneSign code="Z5" name="Fault / Recovery" sub="injection · watchdog · recovery" position={[0, 3.5, -59.6]} />

      {/* the ARM button on a test bench */}
      <group position={[-2.2, 0.72, -53.2]}>
        <ArmButton onArm={() => sim.injectFault("taskHang")} />
      </group>
      <group position={[-2.2, 0, -53.2]}>
        <mesh position={[0, 0.36, 0]} castShadow receiveShadow>
          <boxGeometry args={[1.5, 0.72, 1.1]} />
          <meshStandardMaterial {...mat.plate} />
        </mesh>
        <mesh position={[0, 0.73, 0]}>
          <boxGeometry args={[1.56, 0.02, 1.16]} />
          <meshStandardMaterial {...mat.aluminum} />
        </mesh>
        <mesh position={[0, 1.15, -0.42]} rotation={[-0.3, 0, 0]}>
          <planeGeometry args={[1.2, 0.24]} />
          <LiveCanvas w={512} h={100} hz={2} transparent draw={(g, w, h) => {
            g.font = '600 44px "Space Grotesk", sans-serif';
            g.fillStyle = "#e8a33d";
            g.textAlign = "center";
            g.fillText("ARM — HANG SENSORTASK", w / 2, 62);
          }} />
        </mesh>
      </group>

      {/* watchdog board */}
      <InteractiveObject sub={watchdog} plinth={{ h: 0.5, r: 0.44, block: true }} markerY={2.4}>
        <WatchdogBoard />
      </InteractiveObject>
      <ProductSpot target={[-3.0, 1.2, -54.4]} intensity={75} />

      {/* fault injection console sculpture */}
      <InteractiveObject sub={faults} plinth={{ h: 0.8, r: 0.38, block: false }} markerY={2.0}>
        <FaultConsoleSculpt />
      </InteractiveObject>
      <ProductSpot target={[0, 1.2, -56.6]} intensity={85} />

      {/* recovery lamp column */}
      <InteractiveObject sub={recovery} plinth={{ h: 0.6, r: 0.34, block: true }} markerY={2.0}>
        <RecoveryLamp />
      </InteractiveObject>
      <ProductSpot target={[3.0, 1.2, -54.4]} intensity={70} />

      {/* brass floor guides */}
      {[-2.4, 2.4].map((x) => (
        <mesh key={x} position={[x, 0.012, -52.6]}>
          <boxGeometry args={[0.05, 0.014, 7.6]} />
          <meshStandardMaterial {...emissive(PAL.amber, 0.4)} metalness={0.8} roughness={0.4} />
        </mesh>
      ))}

      <CableChannel z={-58.2} fromX={-4.6} toX={4.6} />
      <LightShaft position={[0.5, 2.1, -55.4]} rotation={[0.3, 0.45, 0]} w={1.8} opacity={0.035} />
      <pointLight position={[-3.2, 2.7, -55.4]} color="#e8a33d" intensity={9} distance={7} decay={1.7} />
      <pointLight position={[3.2, 2.7, -55.4]} color="#cfe0f2" intensity={9} distance={7} decay={1.7} />
    </Bay>
  );
}

function FaultConsoleSculpt() {
  return (
    <group>
      <mesh position={[0, 0.35, 0]} castShadow>
        <boxGeometry args={[0.7, 0.7, 0.5]} />
        <meshStandardMaterial {...mat.chip} />
      </mesh>
      <mesh position={[0, 0.45, 0.26]} rotation={[-0.25, 0, 0]}>
        <planeGeometry args={[0.58, 0.4]} />
        <LiveCanvas w={440} h={300} hz={3} draw={(g, w, h) => {
          const s = useSimulation.getState().snap;
          g.fillStyle = "#0a0d13"; g.fillRect(0, 0, w, h);
          g.font = '400 22px "IBM Plex Mono", monospace';
          const lines = s.faultSeq ? s.faultSeq.lines : ["no fault active"];
          lines.slice(-6).forEach((l, i) => {
            g.fillStyle = i === lines.slice(-6).length - 1 ? "#e8a33d" : "#9aa4b2";
            g.fillText(l.slice(0, 34), 16, 44 + i * 40);
          });
          g.fillStyle = "#5c6675";
          g.fillText("6 scripted faults", 16, h - 20);
        }} />
      </mesh>
      {/* six small selector keys */}
      {Array.from({ length: 6 }, (_, i) => (
        <mesh key={i} position={[-0.2 + (i % 3) * 0.2, 0.74, -0.08 + Math.floor(i / 3) * 0.16]}>
          <boxGeometry args={[0.1, 0.03, 0.1]} />
          <meshStandardMaterial {...(i === 0 ? emissive(PAL.alert, 0.8) : mat.steel)} />
        </mesh>
      ))}
    </group>
  );
}

function RecoveryLamp() {
  return (
    <group>
      <mesh position={[0, 0.55, 0]} castShadow>
        <cylinderGeometry args={[0.09, 0.12, 1.1, 16]} />
        <meshStandardMaterial {...mat.steel} />
      </mesh>
      {[0.35, 0.65, 0.95].map((y, i) => (
        <mesh key={i} position={[0, y + 0.25, 0]}>
          <cylinderGeometry args={[0.11, 0.11, 0.16, 16]} />
          <meshStandardMaterial {...emissive([PAL.signal, PAL.amber, PAL.alert][i], 0.25)} />
        </mesh>
      ))}
      <RecoveryLampLight />
    </group>
  );
}

import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";

function RecoveryLampLight() {
  const mats = useRef<(THREE.MeshStandardMaterial | null)[]>([]);
  useFrame(({ clock }) => {
    const s = useSimulation.getState().snap;
    const t = clock.elapsedTime;
    mats.current.forEach((m, i) => {
      if (!m) return;
      if (s.state === "FAULT") m.emissiveIntensity = i === 2 ? (Math.sin(t * 8) > 0 ? 1.6 : 0.1) : 0.08;
      else if (s.state === "RECOVERY") m.emissiveIntensity = i === 1 ? 1.2 + Math.sin(t * 5) * 0.4 : 0.08;
      else m.emissiveIntensity = i === 0 ? 0.8 : 0.08;
    });
  });
  return (
    <group>
      {[0.35, 0.65, 0.95].map((y, i) => (
        <mesh key={i} position={[0.001, y + 0.25, 0.001]}>
          <cylinderGeometry args={[0.112, 0.112, 0.162, 16]} />
          <meshStandardMaterial ref={(m) => { mats.current[i] = m; }} color="#14161c" emissive="#14161c" emissiveIntensity={0.08} transparent opacity={0.9} />
        </mesh>
      ))}
    </group>
  );
}
