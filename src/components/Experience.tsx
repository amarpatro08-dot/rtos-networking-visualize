import { Suspense } from "react";
import { Canvas } from "@react-three/fiber";
import { Scene } from "../three/Scene";
import { CameraRig } from "../three/CameraRig";
import { useExperience } from "../store/experience";

export function Experience() {
  const quality = useExperience((s) => s.quality);
  const isMobile = typeof window !== "undefined" && window.innerWidth < 820;

  return (
    <div className="fixed inset-0" aria-hidden="true">
      <Canvas
        shadows={quality === "high"}
        dpr={quality === "high" ? [1, 2] : quality === "medium" ? [1, 1.5] : 1}
        camera={{ fov: isMobile ? 52 : 42, near: 0.1, far: 120, position: [0, 2.6, 13] }}
        gl={{ antialias: quality !== "low", powerPreference: "high-performance" }}
      >
        <Suspense fallback={null}>
          <Scene />
        </Suspense>
        <CameraRig />
      </Canvas>
    </div>
  );
}
