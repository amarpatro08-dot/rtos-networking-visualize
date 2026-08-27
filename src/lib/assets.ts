import * as THREE from "three";

/* ------------------------------------------------------------------ */
/*  Asset abstraction — every asset path lives HERE and nowhere else.  */
/*  Swap remote campaign plates for self-hosted files by editing this  */
/*  table only; components and 3D rooms never see a path.              */
/* ------------------------------------------------------------------ */

const CDN = "https://image.qwenlm.ai/generated-images";

export const ASSETS = {
  /** The five objects of desire — campaign plates, one per product. */
  products: {
    "elan-no01": `${CDN}/8d36351b-26f4-4fa9-b58c-c6cb9b72caae/_result.png`, // structured top-handle, espresso
    "elan-no02": `${CDN}/216419cb-3e80-4023-93b9-6c739ef17d18/_result.png`, // unlined suede slouch, olive
    "elan-mini": `${CDN}/c0aed856-999c-4a2b-88db-0bd0757b3e8f/_result.png`, // evening pouch, bone
    "elan-soft": `${CDN}/999d496d-8547-45e0-b105-1f98f6031dfe/_result.png`, // draped nappa, oxblood plate
    "elan-signature": `${CDN}/008f227e-4051-4849-9f6e-32fd7fc67e23/_result.png`, // archival object, ink + brass
  } as Record<string, string>,

  /** Editorial stills — hung in the rooms and set into the campaign film. */
  editorial: {
    silhouette: `${CDN}/f2df5879-4e7b-4b05-b075-ec2ce7f0dce8/_result.png`, // figure at the window
    stilllife: `${CDN}/c7265e70-fd6f-463f-bc53-46dfaa8433c8/_result.png`, // hand & clasp, chiaroscuro
    curtain: `${CDN}/7a021936-3df7-438c-bf4a-890a93bff4e2/_result.png`, // oxblood silk in motion
    armchair: `${CDN}/29493b10-696d-4a32-94b6-96f76da07d40/_result.png`, // the empty chair, shaft of light
  },
};

export const ALL_URLS: string[] = [
  ...Object.values(ASSETS.products),
  ...Object.values(ASSETS.editorial),
];

/* ---------- progressive preload with progress ---------- */

export function preloadAssets(onProgress: (p: number) => void): Promise<void> {
  let done = 0;
  const tick = () => onProgress(done / ALL_URLS.length);
  return new Promise((resolve) => {
    if (ALL_URLS.length === 0) return resolve();
    ALL_URLS.forEach((url) => {
      const img = new Image();
      img.decoding = "async";
      const finish = () => {
        done++;
        tick();
        if (done >= ALL_URLS.length) resolve();
      };
      img.onload = finish;
      img.onerror = finish; // a failed plate never blocks the film
      img.src = url;
    });
  });
}

/* ---------- typographic wall signage (CanvasTexture, no font assets) ---------- */

export function createTextTexture(
  lines: string[],
  opts: { sub?: string } = {}
): THREE.CanvasTexture {
  const w = 1024;
  const h = 320;
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d")!;
  ctx.clearRect(0, 0, w, h);
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";

  const hasSub = Boolean(opts.sub);
  const lineH = hasSub ? 118 : 132;
  const total = lines.length * lineH + (hasSub ? 56 : 0);
  let y = (h - total) / 2 + lineH / 2;

  ctx.fillStyle = "#ece3d2";
  ctx.font = `300 ${hasSub ? 104 : 122}px "Cormorant Garamond", Georgia, serif`;
  try { (ctx as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing = "10px"; } catch { /* older engines */ }
  lines.forEach((line) => {
    ctx.fillText(line, w / 2, y);
    y += lineH;
  });

  if (opts.sub) {
    ctx.fillStyle = "#b3874a";
    ctx.font = `400 24px "Archivo", "Helvetica Neue", sans-serif`;
    try { (ctx as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing = "12px"; } catch { /* older engines */ }
    ctx.fillText(opts.sub.toUpperCase(), w / 2, y + 26);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}
