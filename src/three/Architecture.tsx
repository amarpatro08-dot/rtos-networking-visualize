import { useMemo, type ReactNode } from "react";
import * as THREE from "three";
import { mat, PAL } from "./materials";
import { BAY, HALF_W, ROOM_COUNT } from "../data/rooms";
import { Arch } from "./Objects";
import { useExperience } from "../store/experience";
import type { Vec3 } from "../data/products";

/** One bay of the enfilade: side walls, stone skirting, warm cove line. */
export function Bay({ i, children }: { i: number; children?: ReactNode }) {
  const zc = -i * BAY;
  return (
    <group>
      {[-1, 1].map((s) => (
        <group key={s}>
          <mesh position={[s * (HALF_W + 0.15), 2, zc]} receiveShadow>
            <boxGeometry args={[0.3, 4, BAY]} />
            <meshStandardMaterial {...mat.wall} />
          </mesh>
          <mesh position={[s * (HALF_W - 0.02), 0.09, zc]}>
            <boxGeometry args={[0.07, 0.18, BAY]} />
            <meshStandardMaterial {...mat.stoneDark} />
          </mesh>
          <mesh position={[s * (HALF_W - 0.05), 3.86, zc]}>
            <boxGeometry args={[0.14, 0.028, BAY - 0.5]} />
            <meshStandardMaterial color="#e8b06a" emissive="#e8b06a" emissiveIntensity={0.55} roughness={1} />
          </mesh>
        </group>
      ))}
      {children}
    </group>
  );
}

/** Free-standing stone portals between bays. */
export function Arches() {
  return (
    <>
      {Array.from({ length: ROOM_COUNT - 1 }, (_, i) => (
        <Arch key={i} z={-(i * BAY) - BAY / 2} />
      ))}
    </>
  );
}

/** Façade behind the visitor — what the establishing dolly looks past. */
export function FrontWall() {
  return (
    <group position={[0, 0, HALF_W * 0 + 4.15]}>
      <mesh position={[0, 2.2, 0]} receiveShadow>
        <boxGeometry args={[12.6, 4.4, 0.3]} />
        <meshStandardMaterial {...mat.wallDeep} />
      </mesh>
      <mesh position={[0, 1.25, 0.17]}>
        <boxGeometry args={[1.5, 2.5, 0.04]} />
        <meshStandardMaterial {...mat.wood} />
      </mesh>
      <mesh position={[0.55, 1.25, 0.2]}>
        <sphereGeometry args={[0.03, 10, 10]} />
        <meshStandardMaterial {...mat.brass} />
      </mesh>
    </group>
  );
}

/** Warm key spot aimed at a product plinth; shadows only on HIGH quality. */
export function ProductSpot({ target, intensity = 95, angle = 0.5 }: { target: Vec3; intensity?: number; angle?: number }) {
  const quality = useExperience((s) => s.quality);
  const t = useMemo(() => {
    const o = new THREE.Object3D();
    o.position.set(target[0], target[1], target[2]);
    return o;
  }, [target]);
  return (
    <group>
      <primitive object={t} />
      <spotLight
        position={[target[0] + 0.75, 3.5, target[2] + 1.05]}
        target={t}
        angle={angle}
        penumbra={0.75}
        intensity={intensity}
        distance={9}
        decay={1.6}
        color="#ffc98a"
        castShadow={quality === "high"}
        shadow-mapSize={[512, 512]}
        shadow-bias={-0.0004}
      />
    </group>
  );
}

/** Fake volumetric shaft — additive plane, depth-write off. */
export function LightShaft({ position, rotation, w = 2.6, h = 3.4, opacity = 0.05 }: {
  position: [number, number, number]; rotation: [number, number, number]; w?: number; h?: number; opacity?: number;
}) {
  return (
    <mesh position={position} rotation={rotation} raycast={() => null}>
      <planeGeometry args={[w, h]} />
      <meshBasicMaterial
        color="#ffbe78"
        transparent
        opacity={opacity}
        blending={THREE.AdditiveBlending}
        depthWrite={false}
        side={THREE.DoubleSide}
        toneMapped={false}
      />
    </mesh>
  );
}

/** Glowing window behind a curtain. */
export function WindowGlow({ position, rotation, w = 2.2, h = 2.6 }: {
  position: [number, number, number]; rotation: [number, number, number]; w?: number; h?: number;
}) {
  return (
    <mesh position={position} rotation={rotation} raycast={() => null}>
      <planeGeometry args={[w, h]} />
      <meshBasicMaterial color="#f2cd95" transparent opacity={0.85} toneMapped={false} />
    </mesh>
  );
}

export { PAL };
