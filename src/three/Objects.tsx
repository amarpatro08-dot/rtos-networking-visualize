import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { RoundedBox, useTexture } from "@react-three/drei";
import * as THREE from "three";
import { lacquer, mat, PAL, suede } from "./materials";
import { createTextTexture } from "../lib/assets";
import { useExperience } from "../store/experience";
import type { BagVariant } from "../data/products";

const usePhase = () => useExperience((s) => s.phase);

/* ---------- plinth ---------- */
export function Plinth({ h = 0.95, r = 0.34, block }: { h?: number; r?: number; block?: boolean }) {
  return (
    <group>
      {block ? (
        <mesh position={[0, h / 2, 0]} castShadow receiveShadow>
          <boxGeometry args={[r * 2.1, h, r * 2.1]} />
          <meshStandardMaterial {...mat.stone} />
        </mesh>
      ) : (
        <mesh position={[0, h / 2, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[r, r * 1.12, h, 28]} />
          <meshStandardMaterial {...mat.stone} />
        </mesh>
      )}
      <mesh position={[0, h + 0.012, 0]}>
        <cylinderGeometry args={[r * 1.02, r * 1.02, 0.024, 28]} />
        <meshStandardMaterial {...mat.brassSoft} />
      </mesh>
    </group>
  );
}

/* ---------- bag sculptures (bottom at y=0) ---------- */
export function BagSculpt({ variant, accent, scale = 1 }: { variant: BagVariant; accent: string; scale?: number }) {
  return (
    <group scale={scale}>
      {variant === "structured" && (
        <group>
          <RoundedBox args={[0.64, 0.48, 0.26]} radius={0.055} smoothness={4} position={[0, 0.24, 0]} castShadow>
            <meshStandardMaterial {...lacquer(accent)} />
          </RoundedBox>
          <mesh position={[0, 0.5, 0]} rotation={[0, 0, 0]}>
            <torusGeometry args={[0.19, 0.022, 10, 36, Math.PI]} />
            <meshStandardMaterial {...lacquer(accent)} />
          </mesh>
          <mesh position={[0, 0.44, 0.135]}>
            <boxGeometry args={[0.1, 0.05, 0.02]} />
            <meshStandardMaterial {...mat.brass} />
          </mesh>
        </group>
      )}
      {variant === "slouch" && (
        <group>
          <mesh position={[0, 0.26, 0]} scale={[1, 0.74, 0.56]} castShadow>
            <sphereGeometry args={[0.36, 28, 22]} />
            <meshStandardMaterial {...suede(accent)} />
          </mesh>
          <mesh position={[0, 0.5, 0]} rotation={[0, 0, Math.PI]}>
            <torusGeometry args={[0.26, 0.018, 8, 32, Math.PI]} />
            <meshStandardMaterial {...suede(accent)} />
          </mesh>
        </group>
      )}
      {variant === "pouch" && (
        <group>
          <RoundedBox args={[0.46, 0.28, 0.13]} radius={0.05} smoothness={4} position={[0, 0.15, 0]} castShadow>
            <meshStandardMaterial color={accent} roughness={0.5} metalness={0.05} />
          </RoundedBox>
          <mesh position={[0, 0.29, 0.02]}>
            <cylinderGeometry args={[0.035, 0.035, 0.46, 12]} />
            <meshStandardMaterial {...mat.brass} />
          </mesh>
        </group>
      )}
      {variant === "drape" && (
        <group>
          <mesh position={[0, 0.12, 0]} scale={[1, 0.5, 0.8]} castShadow>
            <sphereGeometry args={[0.34, 26, 20]} />
            <meshStandardMaterial color={accent} roughness={0.85} />
          </mesh>
          <mesh position={[0.03, 0.32, 0.02]} scale={[0.82, 0.44, 0.66]} castShadow>
            <sphereGeometry args={[0.34, 26, 20]} />
            <meshStandardMaterial color={accent} roughness={0.9} />
          </mesh>
          <mesh position={[-0.04, 0.47, -0.02]} scale={[0.55, 0.34, 0.5]}>
            <sphereGeometry args={[0.3, 22, 18]} />
            <meshStandardMaterial color={accent} roughness={0.95} />
          </mesh>
          <mesh position={[0, 0.58, 0]}>
            <torusGeometry args={[0.055, 0.016, 8, 20]} />
            <meshStandardMaterial {...mat.brass} />
          </mesh>
        </group>
      )}
      {variant === "box" && (
        <group>
          <mesh position={[0, 0.19, 0]} castShadow>
            <boxGeometry args={[0.56, 0.38, 0.25]} />
            <meshStandardMaterial {...lacquer(accent)} />
          </mesh>
          <mesh position={[0, 0.415, 0]} castShadow>
            <boxGeometry args={[0.58, 0.07, 0.27]} />
            <meshStandardMaterial {...lacquer(accent)} />
          </mesh>
          <mesh position={[0, 0.36, 0.132]}>
            <boxGeometry args={[0.09, 0.07, 0.014]} />
            <meshStandardMaterial {...mat.brass} />
          </mesh>
        </group>
      )}
    </group>
  );
}

/* ---------- glass vitrine (never blocks raycasts) ---------- */
export function Vitrine({ w = 1, h = 1.7, d = 1 }: { w?: number; h?: number; d?: number }) {
  const noRay = () => null;
  return (
    <group position={[0, h / 2 + 0.02, 0]}>
      <mesh raycast={noRay}>
        <boxGeometry args={[w, h, d]} />
        <meshPhysicalMaterial
          color={PAL.bone}
          transparent
          opacity={0.09}
          roughness={0.06}
          metalness={0}
          depthWrite={false}
        />
      </mesh>
      {([[-w / 2, 0], [w / 2, 0], [0, -d / 2], [0, d / 2]] as [number, number][]).map(([x, z], i) => (
        <mesh key={i} position={[x, 0, z]} rotation={[0, i > 1 ? Math.PI / 2 : 0, 0]}>
          <boxGeometry args={[i > 1 ? d : 0.012, h, 0.012]} />
          <meshStandardMaterial {...mat.brassSoft} />
        </mesh>
      ))}
    </group>
  );
}

/* ---------- framed campaign photograph ---------- */
export function ArtFrame({ src, w = 2.2, h = 1.4, position, rotation }: {
  src: string; w?: number; h?: number;
  position: [number, number, number]; rotation?: [number, number, number];
}) {
  const tex = useTexture(src);
  return (
    <group position={position} rotation={rotation ?? [0, 0, 0]}>
      <mesh position={[0, 0, -0.03]}>
        <boxGeometry args={[w + 0.1, h + 0.1, 0.05]} />
        <meshStandardMaterial color={PAL.wood} roughness={0.6} metalness={0.1} />
      </mesh>
      <mesh>
        <planeGeometry args={[w, h]} />
        <meshStandardMaterial map={tex} roughness={0.85} metalness={0} />
      </mesh>
    </group>
  );
}

/* ---------- typographic wall graphic ---------- */
export function WallText({ lines, sub, width = 5, height = 1.6, ...rest }: {
  lines: string[]; sub?: string; width?: number; height?: number;
  position: [number, number, number]; rotation?: [number, number, number];
} & { position: [number, number, number]; rotation?: [number, number, number] }) {
  // re-render once the webfont has landed so signage is set in Cormorant, not the fallback
  const phase = usePhase();
  const tex = useMemo(() => createTextTexture(lines, { sub }), [lines.join("|"), sub, phase]);
  return (
    <mesh {...rest}>
      <planeGeometry args={[width, height]} />
      <meshBasicMaterial map={tex} transparent toneMapped={false} />
    </mesh>
  );
}

/* ---------- curtain that breathes ---------- */
export function Curtain({ position, w = 1.6, h = 3.2, rotation = [0, 0, 0] as [number, number, number], phase = 0, still = false }: {
  position: [number, number, number]; w?: number; h?: number;
  rotation?: [number, number, number]; phase?: number; still?: boolean;
}) {
  const ref = useRef<THREE.Mesh>(null);
  useFrame(({ clock }) => {
    if (!ref.current || still) return;
    const t = clock.elapsedTime;
    ref.current.rotation.y = rotation[1] + Math.sin(t * 0.45 + phase) * 0.05;
    ref.current.rotation.z = Math.sin(t * 0.3 + phase * 2) * 0.022;
    ref.current.position.x = position[0] + Math.sin(t * 0.4 + phase) * 0.03;
  });
  return (
    <mesh ref={ref} position={position} rotation={rotation} castShadow>
      <planeGeometry args={[w, h, 10, 1]} />
      <meshStandardMaterial {...mat.bone} side={THREE.DoubleSide} transparent opacity={0.97} />
    </mesh>
  );
}

/* ---------- doorway arch ---------- */
export function Arch({ z }: { z: number }) {
  return (
    <group position={[0, 0, z]}>
      {[-2.5, 2.5].map((x) => (
        <mesh key={x} position={[x, 1.7, 0]} castShadow>
          <boxGeometry args={[0.66, 3.4, 0.66]} />
          <meshStandardMaterial {...mat.stone} />
        </mesh>
      ))}
      <mesh position={[0, 3.55, 0]}>
        <boxGeometry args={[5.66, 0.5, 0.66]} />
        <meshStandardMaterial {...mat.stone} />
      </mesh>
      <mesh position={[0, 3.28, 0]}>
        <boxGeometry args={[5.0, 0.03, 0.1]} />
        <meshStandardMaterial color={PAL.brass} roughness={0.3} metalness={1} emissive={PAL.brass} emissiveIntensity={0.25} />
      </mesh>
    </group>
  );
}

/* ---------- furniture monoliths ---------- */
export function Monolith({ args, position, color = PAL.stoneDark, rotation }: {
  args: [number, number, number]; position: [number, number, number]; color?: string; rotation?: [number, number, number];
}) {
  return (
    <mesh position={position} rotation={rotation} castShadow receiveShadow>
      <boxGeometry args={args} />
      <meshStandardMaterial color={color} roughness={0.92} metalness={0} />
    </mesh>
  );
}

export function Sofa({ position, rotation = [0, 0, 0] as [number, number, number] }: {
  position: [number, number, number]; rotation?: [number, number, number];
}) {
  return (
    <group position={position} rotation={rotation}>
      <RoundedBox args={[2.6, 0.42, 1]} radius={0.08} smoothness={3} position={[0, 0.24, 0]} castShadow>
        <meshStandardMaterial {...mat.fabric} />
      </RoundedBox>
      <RoundedBox args={[2.6, 0.72, 0.28]} radius={0.09} smoothness={3} position={[0, 0.68, -0.4]} rotation={[-0.14, 0, 0]} castShadow>
        <meshStandardMaterial {...mat.fabric} />
      </RoundedBox>
      {[-1.05, 1.05].map((x) => (
        <RoundedBox key={x} args={[0.95, 0.16, 0.85]} radius={0.06} smoothness={3} position={[x, 0.52, 0.03]} castShadow>
          <meshStandardMaterial color="#bfb29a" roughness={1} />
        </RoundedBox>
      ))}
      <mesh position={[0, 0.06, 0]}>
        <boxGeometry args={[2.4, 0.12, 0.9]} />
        <meshStandardMaterial {...mat.wood} />
      </mesh>
    </group>
  );
}

export function Console({ position, rotation = [0, 0, 0] as [number, number, number] }: {
  position: [number, number, number]; rotation?: [number, number, number];
}) {
  return (
    <group position={position} rotation={rotation}>
      <mesh position={[0, 0.78, 0]} castShadow>
        <boxGeometry args={[1.7, 0.05, 0.42]} />
        <meshStandardMaterial {...mat.wood} />
      </mesh>
      {[-0.78, 0.78].map((x) => (
        <mesh key={x} position={[x, 0.39, 0]}>
          <boxGeometry args={[0.06, 0.78, 0.36]} />
          <meshStandardMaterial {...mat.wood} />
        </mesh>
      ))}
    </group>
  );
}

export function FloorLamp({ position }: { position: [number, number, number] }) {
  return (
    <group position={position}>
      <mesh position={[0, 0.03, 0]}>
        <cylinderGeometry args={[0.18, 0.2, 0.05, 18]} />
        <meshStandardMaterial {...mat.brassSoft} />
      </mesh>
      <mesh position={[0, 0.85, 0]}>
        <cylinderGeometry args={[0.015, 0.015, 1.6, 8]} />
        <meshStandardMaterial {...mat.brassSoft} />
      </mesh>
      <mesh position={[0, 1.72, 0]}>
        <cylinderGeometry args={[0.16, 0.3, 0.42, 20, 1, true]} />
        <meshStandardMaterial color={PAL.bone} roughness={1} side={THREE.DoubleSide} emissive="#e8b06a" emissiveIntensity={0.55} />
      </mesh>
      <pointLight position={[0, 1.68, 0]} color="#ffbe78" intensity={6} distance={7} decay={1.8} />
    </group>
  );
}

export function Wardrobe({ position, rotation = [0, 0, 0] as [number, number, number] }: {
  position: [number, number, number]; rotation?: [number, number, number];
}) {
  return (
    <group position={position} rotation={rotation}>
      {[-0.62, 0.62].map((x) => (
        <mesh key={x} position={[x, 1.45, 0]} castShadow>
          <boxGeometry args={[1.18, 2.9, 0.5]} />
          <meshStandardMaterial {...mat.wood} />
        </mesh>
      ))}
      {[-0.1, 0.1].map((x, i) => (
        <mesh key={i} position={[x, 1.45, 0.26]}>
          <cylinderGeometry args={[0.012, 0.012, 0.5, 8]} />
          <meshStandardMaterial {...mat.brass} />
        </mesh>
      ))}
    </group>
  );
}

export function Mirror({ position, rotation = [0, 0, 0] as [number, number, number], w = 1.1, h = 2.5 }: {
  position: [number, number, number]; rotation?: [number, number, number]; w?: number; h?: number;
}) {
  return (
    <group position={position} rotation={rotation}>
      <mesh position={[0, 0, -0.02]}>
        <boxGeometry args={[w + 0.1, h + 0.1, 0.03]} />
        <meshStandardMaterial {...mat.brassSoft} />
      </mesh>
      <mesh>
        <planeGeometry args={[w, h]} />
        <meshStandardMaterial color="#8b93a0" metalness={1} roughness={0.06} envMapIntensity={2.2} />
      </mesh>
    </group>
  );
}
