import { Environment, Lightformer, MeshReflectorMaterial, Sparkles } from "@react-three/drei";
import { useExperience } from "../store/experience";
import { Portals, FrontWall, ZoneHighlight } from "./Architecture";
import { Zone1Hardware } from "./rooms/Zone1Hardware";
import { Zone2Rtos } from "./rooms/Zone2Rtos";
import { Zone3Network } from "./rooms/Zone3Network";
import { Zone4Telemetry } from "./rooms/Zone4Telemetry";
import { Zone5Faults } from "./rooms/Zone5Faults";

function Floor() {
  const quality = useExperience((s) => s.quality);
  if (quality === "low") {
    return (
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, -28]} receiveShadow>
        <planeGeometry args={[13.4, 78]} />
        <meshStandardMaterial color="#0e1117" roughness={0.85} metalness={0.25} />
      </mesh>
    );
  }
  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, -28]}>
      <planeGeometry args={[13.4, 78]} />
      <MeshReflectorMaterial
        blur={[260, 60]}
        resolution={quality === "high" ? 1024 : 512}
        mixBlur={0.9}
        mixStrength={0.45}
        roughness={0.85}
        depthScale={0.3}
        minDepthThreshold={0.4}
        maxDepthThreshold={1.2}
        color="#0d1017"
        metalness={0.35}
        mirror={0.35}
      />
    </mesh>
  );
}

export function Scene() {
  const quality = useExperience((s) => s.quality);
  const reduced = useExperience((s) => s.reducedMotion);
  const dust = quality === "high" ? 160 : quality === "medium" ? 80 : 0;
  const speed = reduced ? 0 : 0.16;

  return (
    <group>
      <color attach="background" args={["#0b0d12"]} />
      <fog attach="fog" args={["#0b0d12", 8, 38]} />

      {/* base light — cool lab, warm accents come from equipment */}
      <ambientLight intensity={0.3} color="#2c3542" />
      <hemisphereLight args={["#39434f", "#0a0c10", 0.5]} />
      <directionalLight position={[4, 8, 6]} intensity={0.5} color="#cfe0f2" />

      {/* procedural env for metals */}
      <Environment resolution={128} frames={1}>
        <Lightformer form="rect" intensity={1.4} color="#dfe8f2" position={[0, 5, -20]} scale={[10, 4, 1]} />
        <Lightformer form="rect" intensity={0.6} color="#e8a33d" position={[-8, 3, -35]} rotation-y={Math.PI / 2} scale={[8, 3, 1]} />
        <Lightformer form="rect" intensity={0.4} color="#58b7d6" position={[8, 4, -10]} rotation-y={-Math.PI / 2} scale={[6, 2, 1]} />
      </Environment>

      <Floor />
      <FrontWall />
      <Portals />

      {/* architecture ↔ 3D highlight coupling */}
      {[0, 1, 2, 3, 4].map((z) => <ZoneHighlight key={z} zone={z} />)}

      <Zone1Hardware />
      <Zone2Rtos />
      <Zone3Network />
      <Zone4Telemetry />
      <Zone5Faults />

      {dust > 0 && (
        <>
          <Sparkles count={dust} scale={[11, 3.6, 30]} position={[0, 1.9, -16]} size={1.4} speed={speed} opacity={0.35} color="#cfe0f2" />
          <Sparkles count={dust} scale={[11, 3.6, 26]} position={[0, 1.9, -47]} size={1.4} speed={speed} opacity={0.3} color="#cfe0f2" />
        </>
      )}
    </group>
  );
}
