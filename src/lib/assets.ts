import * as THREE from "three";

/* ---------------------------------------------------------------
 * Asset abstraction — every asset path lives here and only here.
 * Swap the registry to re-skin the campaign without touching a
 * single component.
 * ------------------------------------------------------------- */

const IMG = "https://image.qwenlm.ai/generated-images";

export const ASSETS = {
  products: {
    "elan-no01": `${IMG}/6177193b-8fcb-4cd9-915c-fee64eeb88ce/_result.png`,
    "elan-no02": `${IMG}/1e3017b4-45c9-4a33-8f14-504728056227/_result.png`,
    "elan-mini": `${IMG}/539ceb43-8fd1-4949-8821-5c21992f72e2/_result.png`,
    "elan-soft": `${IMG}/8039c4b8-1ce9-4084-aeb0-cf553b1ce28b/_result.png`,
    "elan-signature": `${IMG}/eec93380-55c3-404c-aa97-62a128699f67/_result.png`,
  },
  editorial: {
    silhouette: `${IMG}/43ed0d07-78ab-4713-a15a-0a4d20b61887/_result.png`,
    stilllife: `${IMG}/d7d86481-9f14-4202-9f7f-615cdb135099/_result.png`,
    curtain: `${IMG}/657d924c-9244-4870-b35a-53f43b6268c1/_result.png`,
  },
} as const;

export const ALL_IMAGE_URLS: string[] = [
  ...Object.values(ASSETS.products),
  ...Object.values(ASSETS.editorial),
];

/** Preload every campaign image; reports 0..1 progress. Never rejects. */
export function preloadAssets(onProgress: (p: number) => void): Promise<void> {
  const total = ALL_IMAGE_URLS.length;
  let done = 0;
  return new Promise((resolve) => {
    const tick = () => {
      done += 1;
      onProgress(done / total);
      if (done >= total) resolve();
    };
    ALL_IMAGE_URLS.forEach((src) => {
      const img = new Image();
      img.onload = tick;
      img.onerror = tick; // keep the show going even if one frame drops
      img.src = src;
    });
  });
}

/**
 * Crisp typographic wall-graphics rendered to a CanvasTexture —
 * no font files to fetch, no troika dependency, works offline.
 */
export function createTextTexture(
  lines: string[],
  opts: {
    width?: number;
    height?: number;
    font?: string;
    color?: string;
    subColor?: string;
    sub?: string;
  } = {},
): THREE.CanvasTexture {
  const w = opts.width ?? 1024;
  const h = opts.height ?? 320;
  const canvas = document.createElement("canvas");
  canvas.width = w * 2;
  canvas.height = h * 2;
  const ctx = canvas.getContext("2d")!;
  ctx.scale(2, 2);
  ctx.clearRect(0, 0, w, h);
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = opts.color ?? "#e9dfcd";
  const size = Math.floor((w / 14) / Math.max(1, lines[0].length / 14));
  ctx.font = `500 ${Math.min(96, Math.max(44, size))}px "Cormorant Garamond", Georgia, serif`;
  const lineH = Math.min(110, h / (lines.length + (opts.sub ? 0.9 : 0.4)));
  const startY = h / 2 - ((lines.length - 1) * lineH) / 2 - (opts.sub ? lineH * 0.2 : 0);
  lines.forEach((line, i) => ctx.fillText(line, w / 2, startY + i * lineH));
  if (opts.sub) {
    ctx.fillStyle = opts.subColor ?? "#b3874a";
    ctx.font = `300 ${Math.floor(lineH * 0.24)}px "Jost", sans-serif`;
    const prev = (ctx as unknown as { letterSpacing?: string });
    prev.letterSpacing = "8px";
    ctx.fillText(opts.sub.toUpperCase(), w / 2, startY + lines.length * lineH + 6);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}
