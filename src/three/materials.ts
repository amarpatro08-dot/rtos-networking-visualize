/* Art-directed material palette for the whole laboratory.
   Graphite + machined steel + copper traces; amber/green/red exist
   only as small emissive status elements, never as washes. */

export const PAL = {
  void: "#0b0d12",
  wall: "#171b24",
  wallDeep: "#12151c",
  plate: "#1d222d",
  steel: "#9aa4b2",
  steelDark: "#5c6675",
  aluminum: "#c6ccd6",
  pcb: "#14231d",        // dark green-black laminate
  copper: "#c07a45",
  chip: "#101318",
  phosphor: "#e8edf2",
  amber: "#e8a33d",
  signal: "#45d68b",
  alert: "#e05252",
  linkblue: "#58b7d6",
  floor: "#0e1117",
};

export const mat = {
  wall: { color: PAL.wall, roughness: 0.95, metalness: 0.02 },
  wallDeep: { color: PAL.wallDeep, roughness: 1, metalness: 0 },
  plate: { color: PAL.plate, roughness: 0.85, metalness: 0.12 },
  steel: { color: PAL.steelDark, roughness: 0.42, metalness: 0.85 },
  aluminum: { color: PAL.aluminum, roughness: 0.3, metalness: 0.9 },
  pcb: { color: PAL.pcb, roughness: 0.6, metalness: 0.15 },
  copper: { color: PAL.copper, roughness: 0.35, metalness: 1 },
  chip: { color: PAL.chip, roughness: 0.35, metalness: 0.25 },
  phosphor: { color: PAL.phosphor, roughness: 0.9, metalness: 0 },
  rubber: { color: "#14161c", roughness: 1, metalness: 0 },
};

export const emissive = (color: string, intensity = 1) => ({
  color, emissive: color, emissiveIntensity: intensity, roughness: 0.6, metalness: 0,
});
