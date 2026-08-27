import { useRef, useState, type ReactNode } from "react";
import { useFrame, type ThreeEvent } from "@react-three/fiber";
import * as THREE from "three";
import { useExperience } from "../store/experience";
import { PAL } from "./materials";
import { Plinth } from "./Objects";
import { ambience } from "../lib/audio";
import type { Subsystem } from "../data/subsystems";

/**
 * An inspectable object: sculpture on a plinth + a quiet reticle marker.
 * Hover → object leans in, reticle brightens, cursor labels the subsystem.
 * Click → camera focus + subsystem panel. No visible buttons anywhere.
 */
export function InteractiveObject({
  sub,
  children,
  plinth = { h: 0.95, r: 0.34, block: false },
  noPlinth = false,
  markerY = 2.0,
}: {
  sub: Subsystem;
  children: ReactNode;
  plinth?: { h: number; r: number; block?: boolean };
  noPlinth?: boolean;
  markerY?: number;
}) {
  const group = useRef<THREE.Group>(null);
  const marker = useRef<THREE.Group>(null);
  const ring = useRef<THREE.Mesh>(null);
  const ring2 = useRef<THREE.Mesh>(null);
  const gem = useRef<THREE.Mesh>(null);
  const [hovered, setHovered] = useState(false);
  const focus = useExperience((s) => s.focus);
  const setHoveredLabel = useExperience((s) => s.setHovered);
  const focused = useExperience((s) => s.focusId === sub.id);

  const onOver = (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation();
    setHovered(true);
    setHoveredLabel(`${sub.code} — ${sub.name}`);
    ambience.tick();
  };
  const onOut = () => {
    setHovered(false);
    setHoveredLabel(null);
  };
  const onClick = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    focus(sub.id);
  };

  useFrame(({ clock }, dt) => {
    const t = clock.elapsedTime;
    if (group.current) {
      const target = hovered && !focused ? 1.045 : 1;
      const s = group.current.scale.x + (target - group.current.scale.x) * Math.min(1, dt * 8);
      group.current.scale.setScalar(s);
    }
    if (marker.current) {
      marker.current.position.y = markerY + Math.sin(t * 1.2 + sub.zone) * 0.05;
      marker.current.rotation.y += dt * 0.5;
    }
    if (ring2.current) ring2.current.rotation.z -= dt * 0.9;
    if (gem.current) gem.current.rotation.y -= dt * 1.6;
    if (ring.current) {
      const rs = hovered ? 1.4 : 1;
      ring.current.scale.x += (rs - ring.current.scale.x) * Math.min(1, dt * 10);
      ring.current.scale.y = ring.current.scale.x;
    }
  });

  return (
    <group position={sub.position} onPointerOver={onOver} onPointerOut={onOut} onClick={onClick}>
      <group ref={group}>
        {!noPlinth && <Plinth h={plinth.h} r={plinth.r} block={plinth.block} />}
        <group position={[0, noPlinth ? 0 : plinth.h + 0.024, 0]}>{children}</group>
      </group>

      {/* engineering reticle — two counter-rotating rings + node */}
      <group ref={marker} position={[0, markerY, 0]}>
        <mesh ref={ring} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.12, 0.005, 8, 40]} />
          <meshBasicMaterial color={hovered ? PAL.amber : "#5c6675"} transparent opacity={hovered ? 1 : 0.5} toneMapped={false} />
        </mesh>
        <mesh ref={ring2} rotation={[Math.PI / 2, 0, Math.PI / 4]}>
          <torusGeometry args={[0.085, 0.004, 8, 4, 1]} />
          <meshBasicMaterial color={hovered ? PAL.amber : "#5c6675"} transparent opacity={hovered ? 0.9 : 0.35} toneMapped={false} />
        </mesh>
        <mesh ref={gem}>
          <octahedronGeometry args={[0.032, 0]} />
          <meshBasicMaterial color={hovered ? "#ffd9a0" : PAL.amber} transparent opacity={0.95} toneMapped={false} />
        </mesh>
      </group>
    </group>
  );
}
