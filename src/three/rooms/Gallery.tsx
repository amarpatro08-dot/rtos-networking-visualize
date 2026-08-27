import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { ASSETS } from "../../lib/assets";
import { PRODUCTS } from "../../data/products";
import { Bay, ProductSpot, LightShaft } from "../Architecture";
import { ArtFrame, BagSculpt, Curtain, Vitrine, WallText } from "../Objects";
import { InteractiveObject } from "../InteractiveObject";
import { mat, PAL } from "../materials";

function FloatRing({ position }: { position: [number, number, number] }) {
  const ref = useRef<THREE.Mesh>(null);
  useFrame(({ clock }) => {
    if (!ref.current) return;
    const t = clock.elapsedTime;
    ref.current.rotation.x = t * 0.25;
    ref.current.rotation.y = t * 0.4;
    ref.current.position.y = position[1] + Math.sin(t * 0.7) * 0.12;
  });
  return (
    <mesh ref={ref} position={position}>
      <torusGeometry args={[0.5, 0.014, 10, 60]} />
      <meshStandardMaterial {...mat.brass} emissive={PAL.brass} emissiveIntensity={0.25} />
    </mesh>
  );
}

/** ROOM IV — La Galerie. Campaign frames, ÉLAN SOFT under light, SIGNATURE in glass. */
export function Gallery() {
  const soft = PRODUCTS[3];
  const signature = PRODUCTS[4];
  return (
    <Bay i={3}>
      <ArtFrame src={ASSETS.editorial.curtain} w={2.3} h={1.44} position={[-5.78, 1.78, -39.4]} rotation={[0, Math.PI / 2, 0]} />
      <ArtFrame src={ASSETS.editorial.silhouette} w={2} h={1.25} position={[5.78, 1.78, -40.7]} rotation={[0, -Math.PI / 2, 0]} />
      <ArtFrame src={ASSETS.editorial.stilllife} w={1.4} h={0.88} position={[5.78, 1.6, -44.9]} rotation={[0, -Math.PI / 2, 0]} />

      {/* chapter panel */}
      <mesh position={[-5.0, 1.6, -43.2]} castShadow>
        <boxGeometry args={[0.14, 3.2, 2.9]} />
        <meshStandardMaterial {...mat.wallDeep} />
      </mesh>
      <WallText
        lines={["Objets", "de désir"]}
        sub="chapter IV"
        position={[-4.9, 1.7, -43.2]}
        rotation={[0, Math.PI / 2, 0]}
        width={2.5}
        height={1.6}
      />

      <FloatRing position={[3.1, 2.35, -45.3]} />
      <LightShaft position={[0.5, 2.1, -42.4]} rotation={[0.3, 0.45, 0]} w={1.8} h={3.6} opacity={0.04} />

      <InteractiveObject product={soft} plinth={{ h: 1.1, r: 0.4, block: false }} markerY={2.3}>
        <BagSculpt variant={soft.variant} accent={soft.accent} scale={1.05} />
      </InteractiveObject>
      <ProductSpot target={[0.2, 1.25, -42.8]} intensity={110} />

      <InteractiveObject product={signature} plinth={{ h: 0.66, r: 0.3, block: true }} markerY={2.05}>
        <BagSculpt variant={signature.variant} accent={signature.accent} />
      </InteractiveObject>
      <group position={[-3.1, 0, -44]}>
        <Vitrine w={1.2} h={1.85} d={1.2} />
      </group>
      <ProductSpot target={[-3.1, 1.2, -44]} intensity={90} />

      <Curtain position={[-5.5, 1.75, -46.5]} rotation={[0, Math.PI / 2, 0]} w={1.9} h={3.5} phase={4.2} />
      <Curtain position={[5.5, 1.75, -46.5]} rotation={[0, -Math.PI / 2, 0]} w={1.9} h={3.5} phase={5.1} />
    </Bay>
  );
}
