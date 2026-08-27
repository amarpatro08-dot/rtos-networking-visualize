import { ASSETS } from "../../lib/assets";
import { PRODUCTS } from "../../data/products";
import { Bay, ProductSpot, LightShaft, WindowGlow } from "../Architecture";
import { ArtFrame, BagSculpt, Console, Curtain, FloorLamp, Sofa } from "../Objects";
import { InteractiveObject } from "../InteractiveObject";
import { mat } from "../materials";

/** ROOM II — Le Salon. Sofa, lamp, framed campaign image, ÉLAN NO.01. */
export function LivingRoom() {
  const no01 = PRODUCTS[0];
  return (
    <Bay i={1}>
      <Sofa position={[-3.5, 0, -14.3]} rotation={[0, Math.PI / 2.7, 0]} />

      <mesh position={[-1.7, 0.011, -15.4]} receiveShadow>
        <boxGeometry args={[4.6, 0.02, 3.4]} />
        <meshStandardMaterial color="#4a3927" roughness={1} />
      </mesh>

      <Console position={[-2.3, 0, -18.4]} rotation={[0, 0.12, 0]} />
      {/* magazines + vase on the console */}
      <mesh position={[-2.55, 0.82, -18.35]} rotation={[0, 0.3, 0]}>
        <boxGeometry args={[0.34, 0.014, 0.25]} />
        <meshStandardMaterial color={PAL_BONE} roughness={0.9} />
      </mesh>
      <mesh position={[-2.5, 0.836, -18.33]} rotation={[0, -0.15, 0]}>
        <boxGeometry args={[0.32, 0.014, 0.24]} />
        <meshStandardMaterial color="#6e2b24" roughness={0.9} />
      </mesh>
      <group position={[-1.75, 0.8, -18.5]}>
        <mesh>
          <cylinderGeometry args={[0.055, 0.075, 0.26, 14]} />
          <meshStandardMaterial {...mat.bone} />
        </mesh>
        <mesh position={[0, 0.26, 0]} rotation={[0.3, 0, 0.2]}>
          <cylinderGeometry args={[0.004, 0.006, 0.5, 6]} />
          <meshStandardMaterial color="#5a4a30" roughness={1} />
        </mesh>
      </group>

      <FloorLamp position={[4.7, 0, -12.3]} />

      <ArtFrame src={ASSETS.editorial.silhouette} w={2.5} h={1.56} position={[-5.78, 1.78, -14.9]} rotation={[0, Math.PI / 2, 0]} />

      {/* window + curtain + shaft on the right wall */}
      <WindowGlow position={[5.92, 1.85, -17.7]} rotation={[0, -Math.PI / 2, 0]} />
      <Curtain position={[5.5, 1.75, -17.7]} rotation={[0, -Math.PI / 2, 0]} w={2.4} h={3.5} phase={2.1} />
      <LightShaft position={[4.2, 1.85, -17.7]} rotation={[0.06, -Math.PI / 2, 0]} w={3.4} h={3.6} opacity={0.055} />

      {/* the object */}
      <InteractiveObject product={no01} plinth={{ h: 1.0, r: 0.36, block: false }} markerY={2.08}>
        <BagSculpt variant={no01.variant} accent={no01.accent} />
      </InteractiveObject>
      <ProductSpot target={[2.7, 1.15, -16.4]} />
    </Bay>
  );
}

const PAL_BONE = "#e0d5bf";
