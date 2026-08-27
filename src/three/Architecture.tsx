import { useMemo, useRef, type ReactNode } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { mat, PAL, emissive } from "./materials";
import { BAY, HALF_W, ZONE_COUNT } from "../data/zones";
import { LAYERS } from "../data/content";
import { useExperience } from "../store/experience";
import type { Vec3 } from "../data/subsystems";

/** One bay of the lab enfilade: side walls, steel skirting, ceiling light strip. */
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
            <meshStandardMaterial {...mat.steel} />
          </mesh>
          {/* ceiling light strip */}
          <mesh position={[s * (HALF_W - 0.18), 3.86, zc]}>
            <boxGeometry args={[0.1, 0.024, BAY - 0.8]} />
            <meshStandardMaterial {...emissive("#dfe8f2", 0.5)} />
          </mesh>
          {/* wall panel seams */}
          {[-0.4, -0.15, 0.1, 0.35].map((k) => (
            <mesh key={k} position={[s * (HALF_W - 0.005), 2, zc + k * BAY]}>
              <boxGeometry args={[0.02, 3.6, 0.02]} />
              <meshStandardMaterial color={PAL.wallDeep} roughness={1} />
            </mesh>
          ))}
        </group>
      ))}
      {children}
    </group>
  );
}

/** Steel portal frames between zones. */
export function Portals() {
  return (
    <>
      {Array.from({ length: ZONE_COUNT - 1 }, (_, i) => {
        const z = -(i * BAY) - BAY / 2;
        return (
          <group key={i} position={[0, 0, z]}>
            {[-2.5, 2.5].map((x) => (
              <mesh key={x} position={[x, 1.7, 0]} castShadow>
                <boxGeometry args={[0.6, 3.4, 0.6]} />
                <meshStandardMaterial {...mat.steel} />
              </mesh>
            ))}
            <mesh position={[0, 3.5, 0]}>
              <boxGeometry args={[5.6, 0.45, 0.6]} />
              <meshStandardMaterial {...mat.steel} />
            </mesh>
            <mesh position={[0, 3.24, 0]}>
              <boxGeometry args={[5.0, 0.026, 0.12]} />
              <meshStandardMaterial {...emissive(PAL.amber, 0.4)} />
            </mesh>
          </group>
        );
      })}
    </>
  );
}

/** Entrance façade behind the visitor. */
export function FrontWall() {
  return (
    <group position={[0, 0, 4.15]}>
      <mesh position={[0, 2.2, 0]} receiveShadow>
        <boxGeometry args={[12.6, 4.4, 0.3]} />
        <meshStandardMaterial {...mat.wallDeep} />
      </mesh>
      <mesh position={[0, 1.25, 0.17]}>
        <boxGeometry args={[1.6, 2.5, 0.05]} />
        <meshStandardMaterial {...mat.steel} />
      </mesh>
      <mesh position={[0.6, 1.25, 0.21]}>
        <sphereGeometry args={[0.03, 10, 10]} />
        <meshStandardMaterial {...mat.copper} />
      </mesh>
    </group>
  );
}

/** Warm key spot aimed at an inspected object; shadows only on HIGH. */
export function ProductSpot({ target, intensity = 90, angle = 0.5 }: { target: Vec3; intensity?: number; angle?: number }) {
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
        position={[target[0] + 0.7, 3.5, target[2] + 1.0]}
        target={t}
        angle={angle}
        penumbra={0.7}
        intensity={intensity}
        distance={9}
        decay={1.6}
        color="#ffd9a8"
        castShadow={quality === "high"}
        shadow-mapSize={[512, 512]}
        shadow-bias={-0.0004}
      />
    </group>
  );
}

/** Fake volumetric shaft — additive plane, no depth write. */
export function LightShaft({ position, rotation, w = 2.6, h = 3.4, opacity = 0.045 }: {
  position: [number, number, number]; rotation: [number, number, number]; w?: number; h?: number; opacity?: number;
}) {
  return (
    <mesh position={position} rotation={rotation} raycast={() => null}>
      <planeGeometry args={[w, h]} />
      <meshBasicMaterial color="#cfe0f2" transparent opacity={opacity} blending={THREE.AdditiveBlending} depthWrite={false} side={THREE.DoubleSide} toneMapped={false} />
    </mesh>
  );
}

/** Highlight wash for a zone when the architecture overlay hovers its layer. */
export function ZoneHighlight({ zone, color = PAL.amber }: { zone: number; color?: string }) {
  const ref = useRefMaterial();
  useExperienceFrame((hovered) => {
    // layer → zone mapping lives in LAYERS data; the overlay sets hoveredLayer
    const m = ref.current;
    if (!m) return;
    const target = zoneMatches(hovered, zone) ? 0.16 : 0;
    m.opacity += (target - m.opacity) * 0.12;
  });
  return (
    <mesh position={[0, 0.03, -zone * BAY]} rotation={[-Math.PI / 2, 0, 0]} raycast={() => null}>
      <planeGeometry args={[HALF_W * 2 - 0.6, BAY - 1]} />
      <meshBasicMaterial ref={ref} color={color} transparent opacity={0} depthWrite={false} toneMapped={false} />
    </mesh>
  );
}

function useRefMaterial() {
  return useRef<THREE.MeshBasicMaterial>(null);
}
function useExperienceFrame(cb: (hovered: string | null) => void) {
  useFrame(() => cb(useExperience.getState().hoveredLayer));
}
function zoneMatches(layerId: string | null, zone: number): boolean {
  if (!layerId) return false;
  const layer = LAYERS.find((l) => l.id === layerId);
  return layer?.zone === zone;
}
