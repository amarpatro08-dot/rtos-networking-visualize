import type { Vec3 } from "./products";

export interface RoomDef {
  id: number;
  numeral: string;
  name: string;
  sub: string;
  anchor: { pos: Vec3; target: Vec3 };
}

/* Bays centred at z = -id * 13, corridor width 12 (x ∈ [-6, 6]). */
export const ROOMS: RoomDef[] = [
  {
    id: 0,
    numeral: "I",
    name: "Le Seuil",
    sub: "The threshold",
    anchor: { pos: [0, 1.6, 2.6], target: [0, 1.45, -3.2] },
  },
  {
    id: 1,
    numeral: "II",
    name: "Le Salon",
    sub: "Where objects receive",
    anchor: { pos: [0, 1.58, -10.6], target: [0, 1.3, -16.8] },
  },
  {
    id: 2,
    numeral: "III",
    name: "La Toilette",
    sub: "The dressing room",
    anchor: { pos: [0, 1.58, -23.6], target: [0, 1.3, -29.8] },
  },
  {
    id: 3,
    numeral: "IV",
    name: "La Galerie",
    sub: "Objects on display",
    anchor: { pos: [0, 1.58, -36.6], target: [0, 1.35, -43.2] },
  },
  {
    id: 4,
    numeral: "V",
    name: "L'Objet",
    sub: "The final room",
    anchor: { pos: [0, 1.62, -49.4], target: [0, 1.4, -56.5] },
  },
];

export const ROOM_COUNT = ROOMS.length;
export const BAY = 13; // distance between room centres
export const HALF_W = 6; // corridor half width
