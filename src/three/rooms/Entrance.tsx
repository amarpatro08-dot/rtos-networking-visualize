import { Bay, LightShaft } from "../Architecture";
import { Curtain, WallText } from "../Objects";
import { mat, PAL } from "../materials";

/** ROOM I — Le Seuil. The threshold: portal wall, candles, first light. */
export function Entrance() {
  return (
    <Bay i={0}>
      {/* portal wall with doorway */}
      <mesh position={[-4.3, 1.8, -7.5]} castShadow receiveShadow>
        <boxGeometry args={[3.4, 3.6, 0.3]} />
        <meshStandardMaterial {...mat.wallDeep} />
      </mesh>
      <mesh position={[4.3, 1.8, -7.5]} castShadow receiveShadow>
        <boxGeometry args={[3.4, 3.6, 0.3]} />
        <meshStandardMaterial {...mat.wallDeep} />
      </mesh>
      <mesh position={[0, 3.3, -7.5]}>
        <boxGeometry args={[5.2, 0.6, 0.3]} />
        <meshStandardMaterial {...mat.stoneDark} />
      </mesh>
      <WallText
        lines={["MAISON ÉLAN"]}
        sub="objets de désir · mmxxvi"
        position={[0, 2.05, -7.33]}
        width={4.8}
        height={1.5}
      />

      {/* candle columns */}
      {[-1.5, 1.5].map((x) => (
        <group key={x} position={[x, 0, -5.4]}>
          <mesh position={[0, 1.2, 0]} castShadow>
            <cylinderGeometry args={[0.09, 0.11, 2.4, 14]} />
            <meshStandardMaterial {...mat.stone} />
          </mesh>
          <mesh position={[0, 2.46, 0]}>
            <sphereGeometry args={[0.035, 10, 10]} />
            <meshBasicMaterial color="#ffc478" toneMapped={false} />
          </mesh>
          <pointLight position={[0, 2.55, 0]} color="#ffb066" intensity={2.6} distance={4.6} decay={1.8} />
        </group>
      ))}

      {/* long runner rug */}
      <mesh position={[0, 0.012, -3.6]} receiveShadow>
        <boxGeometry args={[2.3, 0.02, 6.4]} />
        <meshStandardMaterial color="#4d3c2b" roughness={1} />
      </mesh>

      <Curtain position={[-5.55, 1.7, -0.6]} rotation={[0, Math.PI / 2, 0]} w={2.2} h={3.4} phase={0.6} />
      <LightShaft position={[-4.4, 1.9, -0.6]} rotation={[0.08, Math.PI / 2, 0]} w={2.6} h={3.5} opacity={0.035} />

      <pointLight position={[0, 3.3, -2.5]} color="#e8b06a" intensity={4} distance={8} decay={1.7} />
      <group position={[0, 0, 0]}>
        <mesh position={[0, 3.9, 0]}>
          <boxGeometry args={[0.5, 0.02, 0.5]} />
          <meshStandardMaterial {...mat.brassSoft} />
        </mesh>
      </group>

      <mesh position={[5.82, 1.5, -3.4]} rotation={[0, -Math.PI / 2, 0]}>
        <planeGeometry args={[1.1, 1.5]} />
        <meshStandardMaterial color={PAL.stoneDark} roughness={1} />
      </mesh>
    </Bay>
  );
}
