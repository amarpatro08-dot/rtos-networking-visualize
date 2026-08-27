import { Bay, ProductSpot, LightShaft } from "../Architecture";
import { NetRack, HostTerminal, PacketStream, RJ45Sculpt, ZoneSign, CableChannel, SimTag, LiveCanvas, ChipSculpt } from "../Objects";
import { InteractiveObject } from "../InteractiveObject";
import { subsystemById } from "../../data/subsystems";
import { mat, PAL, emissive } from "../materials";
import { useSimulation } from "../../store/simulation";

/** ZONE 3 — NETWORK. Rack, router, host terminal, packet streams, protocol bench. */
export function Zone3Network() {
  const ethernet = subsystemById("ethernet");
  const tcpip = subsystemById("tcpip");
  const protocol = subsystemById("protocol");

  return (
    <Bay i={2}>
      <ZoneSign code="Z3" name="Network" sub="service · TCP/IP · PHY · protocol" position={[5.78, 2.4, -26.6]} rotation={[0, -Math.PI / 2, 0]} />

      {/* the rack */}
      <group position={[-4.9, 0, -30.6]} rotation={[0, Math.PI / 2, 0]}>
        <NetRack />
      </group>

      {/* packet stream: controller zone → rack → router → host */}
      <PacketStream from={[0, 0.35, -22.5]} to={[-3.6, 0.5, -30.2]} count={5} />
      <PacketStream from={[-3.6, 0.5, -30.2]} to={[2.4, 0.5, -33.4]} count={4} color={PAL.amber} />

      {/* ethernet breakout — the physical port */}
      <InteractiveObject sub={ethernet} plinth={{ h: 0.9, r: 0.32, block: false }} markerY={1.8}>
        <RJ45Sculpt />
      </InteractiveObject>
      <ProductSpot target={[-3.2, 1.1, -27.6]} intensity={70} />

      {/* TCP/IP stack — layered slabs sculpture */}
      <InteractiveObject sub={tcpip} plinth={{ h: 0.95, r: 0.36, block: false }} markerY={2.1}>
        <StackSculpt />
      </InteractiveObject>
      <SimTag position={[0, 2.5, -29.8]} />
      <ProductSpot target={[0, 1.2, -29.8]} intensity={85} />

      {/* protocol bench with live frame decode */}
      <InteractiveObject sub={protocol} plinth={{ h: 0.75, r: 0.4, block: true }} markerY={1.9}>
        <group>
          <mesh position={[0, 0.4, 0]} castShadow>
            <boxGeometry args={[0.85, 0.55, 0.5]} />
            <meshStandardMaterial {...mat.plate} />
          </mesh>
          <mesh position={[0, 0.5, 0.26]}>
            <planeGeometry args={[0.72, 0.4]} />
            <LiveCanvas w={480} h={270} hz={3} draw={(g, w, h) => {
              const s = useSimulation.getState().snap;
              g.fillStyle = "#0a0d13"; g.fillRect(0, 0, w, h);
              g.font = '400 19px "IBM Plex Mono", monospace';
              g.fillStyle = "#58b7d6";
              g.fillText((s.lastReq ?? "—").slice(0, 34), 14, 60);
              if ((s.lastReq ?? "").length > 34) g.fillText((s.lastReq ?? "").slice(34, 68), 14, 86);
              g.fillStyle = "#45d68b";
              g.fillText((s.lastResp ?? "—").slice(0, 34), 14, 140);
              if ((s.lastResp ?? "").length > 34) g.fillText((s.lastResp ?? "").slice(34, 68), 14, 166);
              g.fillStyle = "#9aa4b2";
              g.font = '400 16px "IBM Plex Mono", monospace';
              g.fillText("RX frame / TX frame · proto v1", 14, 226);
              g.fillText("NETWORK SIMULATION", 14, 250);
            }} />
          </mesh>
        </group>
      </InteractiveObject>
      <ProductSpot target={[3.2, 1.0, -32.0]} intensity={70} />

      {/* host terminal running orctl.py */}
      <group position={[4.6, 0, -28.4]} rotation={[0, -0.5, 0]}>
        <HostTerminal />
      </group>

      {/* router unit */}
      <group position={[2.4, 0, -33.4]}>
        <mesh position={[0, 0.3, 0]} castShadow>
          <boxGeometry args={[0.7, 0.6, 0.5]} />
          <meshStandardMaterial {...mat.chip} />
        </mesh>
        <mesh position={[0, 0.62, 0]}>
          <boxGeometry args={[0.74, 0.04, 0.54]} />
          <meshStandardMaterial {...emissive(PAL.linkblue, 0.4)} />
        </mesh>
        {[0, 1, 2].map((i) => (
          <mesh key={i} position={[-0.2 + i * 0.2, 0.72, 0]}>
            <cylinderGeometry args={[0.012, 0.012, 0.22, 8]} />
            <meshStandardMaterial {...mat.steel} />
          </mesh>
        ))}
      </group>

      <CableChannel z={-26.0} fromX={-4.6} toX={4.6} />
      <LightShaft position={[-4.2, 1.85, -28.2]} rotation={[0.06, Math.PI / 2, 0]} w={3.2} opacity={0.03} />
      <pointLight position={[0, 3.3, -30]} color="#cfe0f2" intensity={12} distance={9} decay={1.7} />
      <pointLight position={[-4.4, 2.2, -30.6]} color="#58b7d6" intensity={6} distance={5} decay={1.8} />
    </Bay>
  );
}

/** Application → Service → TCP/IP → Driver → PHY, as physical slabs. */
function StackSculpt() {
  const names = ["APP", "SVC", "TCP/IP", "DRV", "PHY"];
  return (
    <group>
      {names.map((n, i) => (
        <group key={n} position={[0, 0.12 + i * 0.16, 0]}>
          <mesh castShadow>
            <boxGeometry args={[0.62 - i * 0.03, 0.09, 0.42]} />
            <meshStandardMaterial {...(i === 2 ? emissive(PAL.linkblue, 0.35) : mat.plate)} />
          </mesh>
        </group>
      ))}
      <ChipSculptMinimal />
    </group>
  );
}

function ChipSculptMinimal() {
  return (
    <mesh position={[0, 0.98, 0]}>
      <boxGeometry args={[0.2, 0.06, 0.2]} />
      <meshStandardMaterial {...mat.chip} />
    </mesh>
  );
}
