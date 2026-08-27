import { RoundedBox } from "@react-three/drei";
import { ASSETS } from "../../lib/assets";
import { PRODUCTS } from "../../data/products";
import { Bay, ProductSpot, LightShaft, WindowGlow } from "../Architecture";
import { ArtFrame, BagSculpt, Curtain, Mirror, Wardrobe } from "../Objects";
import { InteractiveObject } from "../InteractiveObject";
import { mat } from "../materials";

/** ROOM III — La Toilette. Wardrobe, mirror, bench — NO.02 and the MINI. */
export function DressingRoom() {
  const no02 = PRODUCTS[1];
  const mini = PRODUCTS[2];
  return (
    <Bay i={2}>
      <Wardrobe position={[-5.45, 0, -30.9]} rotation={[0, Math.PI / 2, 0]} />
      <Mirror position={[5.78, 1.4, -26.7]} rotation={[0, -Math.PI / 2, 0]} w={1.25} h={2.6} />
      <pointLight position={[5.1, 2.5, -26.9]} color="#ffd7a0" intensity={3.2} distance={5} decay={1.8} />

      {/* bench */}
      <group position={[0.9, 0, -31.1]}>
        <mesh position={[0, 0.3, 0]} castShadow>
          <boxGeometry args={[1.7, 0.24, 0.55]} />
          <meshStandardMaterial {...mat.fabric} />
        </mesh>
        <mesh position={[0, 0.1, 0]}>
          <boxGeometry args={[1.5, 0.2, 0.45]} />
          <meshStandardMaterial {...mat.wood} />
        </mesh>
      </group>
      {/* a pair of shoes, kicked off */}
      {[-0.16, 0.18].map((x, i) => (
        <RoundedBox key={i} args={[0.27, 0.11, 0.11]} radius={0.04} smoothness={2}
          position={[0.55 + x, 0.055, -30.35]} rotation={[0, i === 0 ? 0.35 : -0.12, 0]} castShadow>
          <meshStandardMaterial color="#6e2b24" roughness={0.85} />
        </RoundedBox>
      ))}

      <ArtFrame src={ASSETS.editorial.stilllife} w={1.7} h={1.06} position={[-5.78, 1.85, -26.3]} rotation={[0, Math.PI / 2, 0]} />

      <WindowGlow position={[-5.92, 1.85, -25.1]} rotation={[0, Math.PI / 2, 0]} w={1.9} h={2.5} />
      <Curtain position={[-5.5, 1.75, -25.1]} rotation={[0, Math.PI / 2, 0]} w={2.1} h={3.5} phase={3.4} />
      <LightShaft position={[-4.3, 1.85, -25.1]} rotation={[0.06, Math.PI / 2, 0]} w={3} h={3.5} opacity={0.045} />

      <mesh position={[0, 0.011, -28.6]} receiveShadow>
        <cylinderGeometry args={[1.7, 1.7, 0.02, 32]} />
        <meshStandardMaterial color="#4d3a29" roughness={1} />
      </mesh>

      <InteractiveObject product={no02} plinth={{ h: 0.95, r: 0.34, block: false }} markerY={1.98}>
        <BagSculpt variant={no02.variant} accent={no02.accent} />
      </InteractiveObject>
      <ProductSpot target={[-2.8, 1.1, -29.6]} />

      <InteractiveObject product={mini} plinth={{ h: 0.75, r: 0.26, block: true }} markerY={1.62}>
        <BagSculpt variant={mini.variant} accent={mini.accent} scale={0.95} />
      </InteractiveObject>
      <ProductSpot target={[2.9, 0.95, -26.6]} intensity={80} />
    </Bay>
  );
}
