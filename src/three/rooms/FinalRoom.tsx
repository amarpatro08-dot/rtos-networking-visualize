import { PRODUCTS } from "../../data/products";
import { Bay } from "../Architecture";
import { BagSculpt, Curtain, Plinth, WallText } from "../Objects";
import { mat, PAL } from "../materials";

/** ROOM V — L'Objet. All five objects, the house statement, the end of the walk. */
export function FinalRoom() {
  const xs = [-4, -2, 0, 2, 4];
  const hs = [1.15, 0.95, 1.4, 0.95, 1.15];
  return (
    <Bay i={4}>
      {/* back wall + statement */}
      <mesh position={[0, 2.3, -59.85]} receiveShadow>
        <boxGeometry args={[12.6, 4.6, 0.3]} />
        <meshStandardMaterial {...mat.wallDeep} />
      </mesh>
      <WallText
        lines={["OBJECTS", "OF DESIRE"]}
        sub="maison élan · mmxxvi"
        position={[0, 2.55, -59.66]}
        width={6.4}
        height={2.8}
      />

      {/* the five, in a row */}
      {PRODUCTS.map((p, i) => (
        <group key={p.id} position={[xs[i], 0, -56.6]}>
          <Plinth h={hs[i]} r={0.3} />
          <group position={[0, hs[i] + 0.024, 0]}>
            <BagSculpt variant={p.variant} accent={p.accent} scale={0.88} />
          </group>
        </group>
      ))}

      {/* chandelier */}
      <group position={[0, 0, -55.4]}>
        <mesh position={[0, 4.1, 0]}>
          <cylinderGeometry args={[0.006, 0.006, 0.9, 6]} />
          <meshStandardMaterial {...mat.brassSoft} />
        </mesh>
        <mesh position={[0, 3.6, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.5, 0.016, 10, 48]} />
          <meshStandardMaterial {...mat.brass} emissive={PAL.brass} emissiveIntensity={0.6} />
        </mesh>
        <pointLight position={[0, 3.4, 0]} color="#ffca8a" intensity={11} distance={13} decay={1.6} />
      </group>

      <pointLight position={[-3.6, 2.7, -56.4]} color="#e8b06a" intensity={4} distance={7} decay={1.7} />
      <pointLight position={[3.6, 2.7, -56.4]} color="#e8b06a" intensity={4} distance={7} decay={1.7} />

      {/* brass floor guides */}
      {[-2.4, 2.4].map((x) => (
        <mesh key={x} position={[x, 0.012, -53]}>
          <boxGeometry args={[0.05, 0.014, 7.6]} />
          <meshStandardMaterial color={PAL.brass} emissive={PAL.brass} emissiveIntensity={0.5} roughness={0.4} metalness={0.8} />
        </mesh>
      ))}

      <Curtain position={[-5.45, 1.75, -58.5]} rotation={[0, Math.PI / 2, 0]} w={1.7} h={3.5} phase={6} />
      <Curtain position={[5.45, 1.75, -58.5]} rotation={[0, -Math.PI / 2, 0]} w={1.7} h={3.5} phase={7} />
    </Bay>
  );
}
