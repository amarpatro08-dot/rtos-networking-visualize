import { Environment, Lightformer, MeshReflectorMaterial, Sparkles } from "@react-three/drei";
import { useExperience } from "../store/experience";
import { Arches, Bay, FrontWall } from "./Architecture";
import { Entrance } from "./rooms/Entrance";
import { LivingRoom } from "./rooms/LivingRoom";
import { DressingRoom } from "./rooms/DressingRoom";
import { Gallery } from "./rooms/Gallery";
import { FinalRoom } from "./rooms/FinalRoom";

function Floor() {
  const quality = useExperience((s) => s.quality);
  if (quality === "low") {
    return (
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, -28]} receiveShadow>
        <planeGeometry args={[13.4, 76]} />
        <meshStandardMaterial color="#181209" roughness={0.8} metalness={0.2} />
      </mesh>
    );
  }
  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, -28]}>
      <planeGeometry args={[13.4, 76]} />
      <MeshReflectorMaterial
        blur={[280, 60]}
        resolution={quality === "high" ? 1024 : 512}
        mixBlur={0.9}
        mixStrength={0.55}
        roughness={0.82}
        depthScale={0.35}
        minDepthThreshold={0.4}
        maxDepthThreshold={1.2}
        color="#171009"
        metalness={0.3}
        mirror={0.4}
      />
    </mesh>
  );
}

export function Scene() {
  const quality = useExperience((s) => s.quality);
  const reduced = useExperience((s) => s.reducedMotion);
  const dust = quality === "high" ? 200 : quality === "medium" ? 100 : 0;
  const still = reduced;

  return (
    <group>
      <color attach="background" args={["#14100c"]} />
      <fog attach="fog" args={["#14100c", 7, 36]} />

      {/* base light */}
      <ambientLight intensity={0.34} color="#40301f" />
      <hemisphereLight args={["#4a3826", "#0d0a07", 0.55]} />

      {/* procedural environment for metals + mirror */}
      <Environment resolution={128} frames={1}>
        <Lightformer form="rect" intensity={1.6} color="#ffd9a0" position={[0, 5, -20]} scale={[10, 4, 1]} />
        <Lightformer form="rect" intensity={0.7} color="#ffbe78" position={[-8, 3, -35]} rotation-y={Math.PI / 2} scale={[8, 3, 1]} />
        <Lightformer form="rect" intensity={0.5} color="#8f9bb0" position={[8, 4, -10]} rotation-y={-Math.PI / 2} scale={[6, 2, 1]} />
      </Environment>

      <Floor />
      <FrontWall />
      <Arches />

      <Entrance />
      <LivingRoom />
      <DressingRoom />
      <Gallery />
      <FinalRoom />

      {/* dust in the light — front and back halves */}
      {dust > 0 && (
        <>
          <Sparkles count={dust} scale={[11, 3.6, 30]} position={[0, 1.9, -16]} size={1.7} speed={still ? 0 : 0.22} opacity={0.5} color="#e8c98a" />
          <Sparkles count={dust} scale={[11, 3.6, 26]} position={[0, 1.9, -47]} size={1.7} speed={still ? 0 : 0.22} opacity={0.45} color="#e8c98a" />
        </>
      )}
    </group>
  );
}

export { Bay };
