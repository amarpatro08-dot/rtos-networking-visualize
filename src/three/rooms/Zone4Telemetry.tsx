import { Bay, ProductSpot, LightShaft } from "../Architecture";
import { ScopeUnit, GaugePlinth, ZoneSign, SimTag, LiveCanvas, ChipSculpt, CableChannel } from "../Objects";
import { InteractiveObject } from "../InteractiveObject";
import { subsystemById } from "../../data/subsystems";
import { mat, PAL } from "../materials";
import { useSimulation } from "../../store/simulation";

/** ZONE 4 — TELEMETRY. Scope, gauges, wall display — all labelled SIMULATED. */
export function Zone4Telemetry() {
  const sensor = subsystemById("sensor");
  const telemetry = subsystemById("telemetry");
  const statemachine = subsystemById("statemachine");

  return (
    <Bay i={3}>
      <ZoneSign code="Z4" name="Telemetry" sub="instrumentation · simulated sensors" position={[-5.78, 2.4, -39.6]} rotation={[0, Math.PI / 2, 0]} />

      {/* instrument wall — big state display */}
      <mesh position={[0, 1.9, -46.4]} receiveShadow>
        <boxGeometry args={[7.5, 2.6, 0.2]} />
        <meshStandardMaterial {...mat.wallDeep} />
      </mesh>
      <mesh position={[0, 1.95, -46.28]}>
        <planeGeometry args={[6.6, 2.1]} />
        <LiveCanvas w={1056} h={336} hz={4} draw={(g, w, h) => {
          const s = useSimulation.getState().snap;
          g.fillStyle = "#0a0d13"; g.fillRect(0, 0, w, h);
          g.strokeStyle = "#262c39"; g.strokeRect(6, 6, w - 12, h - 12);
          g.font = '400 26px "IBM Plex Mono", monospace'; g.fillStyle = "#9aa4b2";
          g.fillText("SYSTEM STATE", 40, 66);
          g.font = '700 96px "Space Grotesk", sans-serif';
          g.fillStyle = s.state === "FAULT" ? "#e05252" : s.state === "ACTIVE" ? "#45d68b" : "#e8a33d";
          g.fillText(s.state, 40, 172);
          g.font = '400 30px "IBM Plex Mono", monospace'; g.fillStyle = "#e8edf2";
          const up = Math.floor(s.t / 1000);
          g.fillText(`UPTIME ${String(Math.floor(up / 60)).padStart(2, "0")}:${String(up % 60).padStart(2, "0")}`, 560, 90);
          g.fillText(`CPU ${s.cpuLoad}%   MEM ${s.memPct}%`, 560, 140);
          g.fillText(`RX ${s.net.rx}  TX ${s.net.tx}  ERR ${s.net.crcErr}`, 560, 190);
          g.fillStyle = "#e8a33d"; g.font = '400 24px "IBM Plex Mono", monospace';
          g.fillText("SIMULATION MODE — no hardware connected", 40, 290);
          g.fillStyle = "#5c6675";
          g.fillText(`fw v${s.version.fw} · ${s.version.hash} · ${s.version.target}`, 560, 290);
        }} />
      </mesh>

      {/* scope */}
      <InteractiveObject sub={telemetry} plinth={{ h: 0.4, r: 0.46, block: true }} markerY={2.0}>
        <ScopeUnit title="TELEMETRY" />
      </InteractiveObject>
      <SimTag position={[3.0, 1.9, -41.2]} />
      <ProductSpot target={[3.0, 1.1, -41.2]} intensity={75} />

      {/* sensor front-end bench */}
      <InteractiveObject sub={sensor} plinth={{ h: 0.85, r: 0.34, block: true }} markerY={1.9}>
        <group>
          <ChipSculpt label="TMP" pins={6} />
          <group position={[0.42, 0, 0.1]}>
            <ChipSculpt label="INA" pins={6} />
          </group>
        </group>
      </InteractiveObject>
      <SimTag position={[-3.0, 1.9, -41.2]} />
      <ProductSpot target={[-3.0, 1.1, -41.2]} intensity={70} />

      {/* gauges */}
      <group position={[-1.2, 0, -43.6]}>
        <GaugePlinth kind="temp" />
      </group>
      <group position={[1.2, 0, -43.6]}>
        <GaugePlinth kind="volt" />
      </group>

      {/* state machine board */}
      <InteractiveObject sub={statemachine} plinth={{ h: 0.6, r: 0.44, block: true }} markerY={2.1}>
        <StateMachineBoard />
      </InteractiveObject>
      <ProductSpot target={[0, 1.2, -44.4]} intensity={80} />

      <CableChannel z={-40.0} fromX={-3} toX={3} />
      <LightShaft position={[4.2, 1.85, -42.8]} rotation={[0.06, -Math.PI / 2, 0]} w={3} opacity={0.03} />
      <pointLight position={[0, 3.3, -43]} color="#cfe0f2" intensity={12} distance={9} decay={1.7} />
    </Bay>
  );
}

/** The seven states, live — current one lit. */
function StateMachineBoard() {
  return (
    <group>
      <mesh position={[0, 0.75, 0]} castShadow>
        <boxGeometry args={[1.3, 1.2, 0.14]} />
        <meshStandardMaterial {...mat.chip} />
      </mesh>
      <mesh position={[0, 0.78, 0.075]}>
        <planeGeometry args={[1.15, 0.95]} />
        <LiveCanvas w={560} h={460} hz={4} draw={(g, w, h) => {
          const s = useSimulation.getState().snap;
          const states = ["BOOT", "SELF_TEST", "INIT", "READY", "ACTIVE", "FAULT", "RECOVERY"];
          g.fillStyle = "#0a0d13"; g.fillRect(0, 0, w, h);
          g.font = '600 24px "Space Grotesk", sans-serif';
          g.fillStyle = "#e8edf2";
          g.fillText("STATE MACHINE", 24, 42);
          g.font = '400 21px "IBM Plex Mono", monospace';
          states.forEach((st, i) => {
            const y = 86 + i * 50;
            const cur = s.state === st || (st === "INIT" && s.state === "INITIALIZING") || (st === "SELF_TEST" && s.state === "SELF_TEST");
            g.fillStyle = cur ? (st === "FAULT" ? "#e05252" : "#45d68b") : "#5c6675";
            g.fillRect(24, y - 16, 10, 10);
            g.fillStyle = cur ? "#e8edf2" : "#9aa4b2";
            g.fillText(st, 50, y - 6);
            if (i < 4) { g.fillStyle = "#262c39"; g.fillText("↓", 26, y + 22); }
          });
          g.fillStyle = "#e8a33d";
          g.fillText("table-driven · 3-recovery budget", 24, h - 20);
        }} />
      </mesh>
    </group>
  );
}

export { PAL };
