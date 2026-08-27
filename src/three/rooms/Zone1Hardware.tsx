import { Bay, LightShaft, ProductSpot } from "../Architecture";
import { ControllerUnit, ChipSculpt, HeaderPins, LayerStack, ZoneSign, CableChannel, SimTag } from "../Objects";
import { InteractiveObject } from "../InteractiveObject";
import { subsystemById } from "../../data/subsystems";
import { mat, PAL } from "../materials";

/** ZONE 1 — HARDWARE. The controller centerpiece + bus breakouts + layer hologram. */
export function Zone1Hardware() {
  const mcu = subsystemById("mcu");
  const uart = subsystemById("uart");
  const spi = subsystemById("spi");
  const i2c = subsystemById("i2c");
  const gpio = subsystemById("gpio");

  return (
    <Bay i={0}>
      {/* portal wall with the lab's name over the doorway */}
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
        <meshStandardMaterial {...mat.steel} />
      </mesh>
      <ZoneSign code="Z1" name="Hardware" sub="MCU · buses · drivers · sensors" position={[0, 2.1, -7.32]} />

      {/* THE CONTROLLER — centerpiece on a raised bench, fully inspectable */}
      <InteractiveObject sub={mcu} noPlinth markerY={2.35}>
        <mesh position={[0, 0.35, 0]} castShadow receiveShadow>
          <boxGeometry args={[2.6, 0.7, 1.8]} />
          <meshStandardMaterial {...mat.plate} />
        </mesh>
        <mesh position={[0, 0.71, 0]}>
          <boxGeometry args={[2.7, 0.02, 1.9]} />
          <meshStandardMaterial {...mat.aluminum} />
        </mesh>
        <group position={[0, 0.72, 0]}>
          <ControllerUnit />
        </group>
        <pointLight position={[0, 2.6, 0.4]} color="#ffd9a8" intensity={26} distance={6} decay={1.8} />
      </InteractiveObject>

      {/* bus breakout pedestals */}
      <InteractiveObject sub={uart} plinth={{ h: 0.9, r: 0.3, block: false }} markerY={1.75}>
        <HeaderPins count={4} />
      </InteractiveObject>
      <ProductSpot target={[-2.9, 1.1, -4.6]} intensity={70} />

      <InteractiveObject sub={spi} plinth={{ h: 0.9, r: 0.3, block: false }} markerY={1.75}>
        <HeaderPins count={6} color={PAL.copper} />
      </InteractiveObject>
      <ProductSpot target={[2.9, 1.1, -4.6]} intensity={70} />

      <InteractiveObject sub={i2c} plinth={{ h: 0.85, r: 0.3, block: true }} markerY={1.7}>
        <ChipSculpt label="I2C" pins={6} />
      </InteractiveObject>
      <SimTag position={[-3.4, 2.05, -0.6]} />
      <ProductSpot target={[-3.4, 1.05, -0.6]} intensity={60} />

      <InteractiveObject sub={gpio} plinth={{ h: 0.85, r: 0.3, block: true }} markerY={1.7}>
        <ChipSculpt label="TIM" pins={6} />
      </InteractiveObject>
      <ProductSpot target={[3.4, 1.05, -0.6]} intensity={60} />

      {/* layer hologram on the right wall */}
      <group position={[4.6, 1.15, -2.2]} rotation={[0, -Math.PI / 2, 0]}>
        <LayerStack />
      </group>

      {/* ethernet run leaves toward zone 3 */}
      <CableChannel z={-6.2} fromX={-0.4} toX={0.4} />
      <mesh position={[0, 0.02, -6.2]} rotation={[0, 0, 0]}>
        <boxGeometry args={[0.1, 0.03, 1.2]} />
        <meshStandardMaterial {...mat.chip} />
      </mesh>

      <LightShaft position={[-4.4, 1.9, -1.2]} rotation={[0.08, Math.PI / 2, 0]} w={2.6} h={3.5} opacity={0.03} />
      <pointLight position={[0, 3.3, -3.5]} color="#cfe0f2" intensity={14} distance={9} decay={1.7} />
    </Bay>
  );
}
