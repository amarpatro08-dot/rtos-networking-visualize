import { useEffect, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import gsap from "gsap";
import { useExperience } from "../store/experience";
import { ROOMS } from "../data/rooms";
import { productById } from "../data/products";

/**
 * Cinematic camera: one proxy position + one proxy look-at, tweened
 * by GSAP. Every room anchor and every product has its own frame.
 * Pointer adds a whisper of parallax; reduced motion collapses it.
 */
export function CameraRig() {
  const camera = useThree((s) => s.camera);
  const phase = useExperience((s) => s.phase);
  const currentRoom = useExperience((s) => s.currentRoom);
  const focusId = useExperience((s) => s.focusId);
  const reduced = useExperience((s) => s.reducedMotion);
  const overlay = useExperience((s) => s.overlay);

  const pos = useRef(new THREE.Vector3(0, 2.6, 13));
  const look = useRef(new THREE.Vector3(0, 1.55, 0));
  const tmp = useRef(new THREE.Vector3());
  const pointer = useRef({ x: 0, y: 0 });
  const entered = useRef(false);

  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      pointer.current.x = (e.clientX / window.innerWidth) * 2 - 1;
      pointer.current.y = (e.clientY / window.innerHeight) * 2 - 1;
    };
    window.addEventListener("pointermove", onMove, { passive: true });
    return () => window.removeEventListener("pointermove", onMove);
  }, []);

  useEffect(() => {
    if (phase !== "explore") return;
    let p: THREE.Vector3;
    let l: THREE.Vector3;
    let dur: number;

    if (focusId) {
      const prod = productById(focusId);
      p = new THREE.Vector3(...prod.camera.pos);
      l = new THREE.Vector3(...prod.camera.target);
      dur = 2.1;
    } else {
      const anchor = ROOMS[currentRoom].anchor;
      p = new THREE.Vector3(...anchor.pos);
      l = new THREE.Vector3(...anchor.target);
      dur = entered.current ? 2.5 : 4.4; // establishing dolly on first entry
    }
    entered.current = true;
    if (reduced) dur = 0.25;

    const ease = "power3.inOut";
    const tweens = [
      gsap.to(pos.current, { x: p.x, y: p.y, z: p.z, duration: dur, ease }),
      gsap.to(look.current, { x: l.x, y: l.y, z: l.z, duration: dur, ease }),
    ];
    return () => tweens.forEach((t) => t.kill());
  }, [phase, currentRoom, focusId, reduced]);

  useFrame(({ clock }) => {
    camera.position.copy(pos.current);
    if (!reduced) {
      // breathing + pointer parallax — never while a panel owns the frame
      const k = focusId || overlay ? 0.12 : 0.4;
      camera.position.x += Math.sin(clock.elapsedTime * 0.5) * 0.012;
      camera.position.y += Math.sin(clock.elapsedTime * 0.36) * 0.01;
      tmp.current.set(
        look.current.x + pointer.current.x * k,
        look.current.y - pointer.current.y * k * 0.55,
        look.current.z,
      );
    } else {
      tmp.current.copy(look.current);
    }
    camera.lookAt(tmp.current);
  });

  return null;
}
