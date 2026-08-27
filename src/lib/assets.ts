import * as THREE from "three";

/* ------------------------------------------------------------------ */
/*  Asset layer. The laboratory is fully procedural — no binary assets */
/*  to manage, nothing to 404. This module keeps the single seam where */
/*  textures/fonts are produced, so a future hardware-capture or       */
/*  photographed-asset pass plugs in here and nowhere else.            */
/* ------------------------------------------------------------------ */

export type Quality = "high" | "medium" | "low";

export function detectQuality(): Quality {
  if (typeof window === "undefined") return "high";
  const mobile = window.matchMedia?.("(pointer: coarse)").matches || window.innerWidth < 820;
  const cores = navigator.hardwareConcurrency ?? 8;
  if (mobile) return cores <= 4 ? "low" : "medium";
  return cores <= 4 ? "medium" : "high";
}

export function prefersReducedMotion(): boolean {
  return typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
}

/* ---------- preload (fonts + a warm frame for WebGL) ---------- */
export function preloadAssets(onProgress: (p: number) => void): Promise<void> {
  const steps: (() => Promise<unknown>)[] = [
    () => Promise.race([
      Promise.all([
        document.fonts.load('400 32px "Space Grotesk"'),
        document.fonts.load('600 32px "Space Grotesk"'),
        document.fonts.load('400 16px "IBM Plex Mono"'),
        document.fonts.load('400 16px "IBM Plex Sans"'),
      ]),
      new Promise((r) => window.setTimeout(r, 2200)),
    ]),
    () => new Promise((r) => window.setTimeout(r, 260)),
    () => new Promise((r) => window.setTimeout(r, 260)),
  ];
  let done = 0;
  const run = async (): Promise<void> => {
    for (const s of steps) {
      await s();
      done++;
      onProgress(done / steps.length);
    }
  };
  return run();
}

/* ---------- canvas signage texture (technical, phosphor on dark) ---------- */
export function createTextTexture(
  lines: string[],
  opts: { sub?: string; w?: number; h?: number; align?: "left" | "center"; accent?: string } = {},
): THREE.CanvasTexture {
  const W = opts.w ?? 1024;
  const H = opts.h ?? 320;
  const c = document.createElement("canvas");
  c.width = W; c.height = H;
  const g = c.getContext("2d")!;
  g.clearRect(0, 0, W, H);

  const accent = opts.accent ?? "#e8a33d";
  const left = opts.align === "left" ? 8 : W / 2;
  g.textAlign = opts.align === "left" ? "left" : "center";

  // kicker rule
  g.fillStyle = accent;
  g.fillRect(opts.align === "left" ? 8 : W / 2 - 46, 34, 92, 3);

  g.fillStyle = "#e8edf2";
  g.font = `600 ${Math.round(H * 0.30)}px "Space Grotesk", sans-serif`;
  lines.forEach((l, i) => {
    g.fillText(l.toUpperCase(), left, 120 + i * H * 0.3);
  });

  if (opts.sub) {
    g.fillStyle = "#9aa4b2";
    g.font = `400 ${Math.round(H * 0.085)}px "IBM Plex Mono", monospace`;
    g.fillText(opts.sub, left, H - 42);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.anisotropy = 4;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/* ---------- live canvas panel: redraws from a draw fn at hz ---------- */
export function makeCanvas(w: number, h: number) {
  const c = document.createElement("canvas");
  c.width = w; c.height = h;
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return { canvas: c, ctx: c.getContext("2d")!, tex };
}
