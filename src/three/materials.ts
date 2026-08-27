/* Shared art-direction palette for every mesh in the house. */

export const PAL = {
  ink: "#14100c",
  wall: "#2b221a",
  wallDeep: "#231b14",
  stone: "#6b5b48",
  stoneDark: "#4a3d2f",
  plaster: "#8f7f68",
  bone: "#e0d5bf",
  fabric: "#cfc2ab",
  wood: "#3a2b1e",
  brass: "#b3874a",
  brassSoft: "#8f6c3c",
  floor: "#191310",
};

export const mat = {
  wall: { color: PAL.wall, roughness: 0.96, metalness: 0 },
  wallDeep: { color: PAL.wallDeep, roughness: 1, metalness: 0 },
  stone: { color: PAL.stone, roughness: 0.85, metalness: 0 },
  stoneDark: { color: PAL.stoneDark, roughness: 0.9, metalness: 0 },
  plaster: { color: PAL.plaster, roughness: 1, metalness: 0 },
  fabric: { color: PAL.fabric, roughness: 1, metalness: 0 },
  wood: { color: PAL.wood, roughness: 0.7, metalness: 0.05 },
  brass: { color: PAL.brass, roughness: 0.28, metalness: 1 },
  brassSoft: { color: PAL.brassSoft, roughness: 0.45, metalness: 0.9 },
  bone: { color: PAL.bone, roughness: 0.9, metalness: 0 },
};

/** High-gloss lacquer for the product sculptures. */
export const lacquer = (color: string) => ({ color, roughness: 0.2, metalness: 0.08 });
export const suede = (color: string) => ({ color, roughness: 1, metalness: 0 });
export const silk = (color: string) => ({ color, roughness: 0.45, metalness: 0.05, sheen: 0.6 });
