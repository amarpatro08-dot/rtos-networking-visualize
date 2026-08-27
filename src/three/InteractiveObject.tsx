import { useRef, useState, type ReactNode } from "react";
import { useFrame, type ThreeEvent } from "@react-three/fiber";
import * as THREE from "three";
import { useExperience } from "../store/experience";
import { PAL } from "./materials";
import { Plinth } from "./Objects";
import type { Product } from "../data/products";

/**
 * A discoverable object: sculpture on a plinth + a quiet floating
 * marker. Hover → object leans in, marker brightens, cursor labels.
 * Click → camera focus + product panel. No visible buttons.
 */
export function InteractiveObject({
  product,
  children,
  plinth = { h: 0.95, r: 0.34, block: false },
  markerY = 2.0,
}: {
  product: Product;
  children: ReactNode;
  plinth?: { h: number; r: number; block?: boolean };
  markerY?: number;
}) {
  const group = useRef<THREE.Group>(null);
  const marker = useRef<THREE.Group>(null);
  const ring = useRef<THREE.Mesh>(null);
  const gem = useRef<THREE.Mesh>(null);
  const [hovered, setHovered] = useState(false);
  const focus = useExperience((s) => s.focus);
  const setHoveredLabel = useExperience((s) => s.setHovered);
  const focused = useExperience((s) => s.focusId === product.id);

  const onOver = (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation();
    setHovered(true);
    setHoveredLabel(`${product.no} — ${product.name}`);
    document.body.style.cursor = "pointer";
  };
  const onOut = () => {
    setHovered(false);
    setHoveredLabel(null);
    document.body.style.cursor = "";
  };
  const onClick = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    focus(product.id);
  };

  useFrame(({ clock }, dt) => {
    const t = clock.elapsedTime;
    if (group.current) {
      const target = hovered && !focused ? 1.045 : 1;
      const s = group.current.scale.x + (target - group.current.scale.x) * Math.min(1, dt * 8);
      group.current.scale.setScalar(s);
    }
    if (marker.current) {
      marker.current.position.y = markerY + Math.sin(t * 1.3 + product.room) * 0.055;
      marker.current.rotation.y += dt * 0.7;
    }
    if (gem.current) gem.current.rotation.y -= dt * 1.6;
    if (ring.current) {
      const rs = hovered ? 1.35 : 1;
      ring.current.scale.x += (rs - ring.current.scale.x) * Math.min(1, dt * 10);
      ring.current.scale.y = ring.current.scale.x;
    }
  });

  return (
    <group
      position={product.position}
      onPointerOver={onOver}
      onPointerOut={onOut}
      onClick={onClick}
    >
      <group ref={group}>
        <Plinth h={plinth.h} r={plinth.r} block={plinth.block} />
        <group position={[0, plinth.h + 0.024, 0]}>{children}</group>
      </group>

      {/* quiet marker — octahedron in a slow ring */}
      <group ref={marker} position={[0, markerY, 0]}>
        <mesh ref={ring} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.11, 0.006, 8, 40]} />
          <meshBasicMaterial color={hovered ? PAL.brass : "#6a5a42"} transparent opacity={hovered ? 1 : 0.55} toneMapped={false} />
        </mesh>
        <mesh ref={gem}>
          <octahedronGeometry args={[0.035, 0]} />
          <meshBasicMaterial color={hovered ? "#e8c98a" : PAL.brass} transparent opacity={0.95} toneMapped={false} />
        </mesh>
      </group>
    </group>
  );
}
