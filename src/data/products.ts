import { ASSETS } from "../lib/assets";

export type Vec3 = [number, number, number];

export type BagVariant = "structured" | "slouch" | "pouch" | "drape" | "box";

export interface Product {
  id: string;
  no: string;              // roman numeral, used everywhere as identity
  name: string;
  category: string;
  tagline: string;
  material: string;
  dimensions: string;
  colors: { name: string; hex: string }[];
  price: string;
  story: string;
  image: string;
  accent: string;          // 3D lacquer colour of the in-room object
  variant: BagVariant;
  room: number;
  position: Vec3;          // plinth base position in world space
  camera: { pos: Vec3; target: Vec3 }; // cinematic focus frame
  scale?: number;
}

/* Rooms run as an enfilade along -Z, bays centred at z = -i * 13. */
export const PRODUCTS: Product[] = [
  {
    id: "elan-no01",
    no: "I",
    name: "ÉLAN NO.01",
    category: "Structured top-handle",
    tagline: "The first gesture",
    material: "Vegetable-tanned calfskin, oxblood lacquer, brass hinges",
    dimensions: "24 × 18 × 10 cm",
    colors: [
      { name: "Oxblood", hex: "#6e2b24" },
      { name: "Ink", hex: "#1d1712" },
      { name: "Bone", hex: "#e9dfcd" },
    ],
    price: "€2,450",
    story:
      "Cut from a single hide and lacquered in seven passes, NO.01 holds its silhouette the way a house holds a secret — rigid outside, warm within. It is the object the campaign is named after: desire with a handle.",
    image: ASSETS.products["elan-no01"],
    accent: "#7a3128",
    variant: "structured",
    room: 1,
    position: [2.7, 0, -16.4],
    camera: { pos: [1.05, 1.5, -13.7], target: [2.7, 1.12, -16.4] },
  },
  {
    id: "elan-no02",
    no: "II",
    name: "ÉLAN NO.02",
    category: "Soft shoulder bag",
    tagline: "Carried like a habit",
    material: "Ochre suede, unlined, hand-burnished strap",
    dimensions: "32 × 26 × 12 cm",
    colors: [
      { name: "Ochre", hex: "#b3874a" },
      { name: "Umber", hex: "#5a4128" },
      { name: "Smoke", hex: "#8d8272" },
    ],
    price: "€1,980",
    story:
      "Unlined and deliberately unfinished at the edge, NO.02 softens with every year it is carried. The suede remembers the shoulder it belongs to — a bag that is not broken in, but introduced.",
    image: ASSETS.products["elan-no02"],
    accent: "#b3874a",
    variant: "slouch",
    room: 2,
    position: [-2.8, 0, -29.6],
    camera: { pos: [-1.15, 1.45, -27.0], target: [-2.8, 1.1, -29.6] },
  },
  {
    id: "elan-mini",
    no: "III",
    name: "ÉLAN MINI",
    category: "Evening pouch",
    tagline: "Almost nothing, precisely",
    material: "Ink silk faille, brass clasp, fine chain",
    dimensions: "18 × 11 × 5 cm",
    colors: [
      { name: "Ink", hex: "#1d1712" },
      { name: "Oxblood", hex: "#6e2b24" },
      { name: "Brass chain", hex: "#b3874a" },
    ],
    price: "€1,240",
    story:
      "Room for a key, a lipstick, a folded note. The MINI is the smallest argument the house makes: that an object earns its place by what it refuses to carry.",
    image: ASSETS.products["elan-mini"],
    accent: "#241c15",
    variant: "pouch",
    room: 2,
    position: [2.9, 0, -26.6],
    camera: { pos: [1.5, 1.3, -24.3], target: [2.9, 1.02, -26.6] },
  },
  {
    id: "elan-soft",
    no: "IV",
    name: "ÉLAN SOFT",
    category: "Draped nappa bag",
    tagline: "Fabric that forgot it was leather",
    material: "Washed ivory nappa, gathered seam, suede interior",
    dimensions: "30 × 24 × 14 cm",
    colors: [
      { name: "Ivory", hex: "#e3d8c3" },
      { name: "Parchment", hex: "#d8cab2" },
      { name: "Sand", hex: "#b3a284" },
    ],
    price: "€2,120",
    story:
      "The nappa is washed until it behaves like cloth, then gathered by hand at a single seam. Hung from its hook in the gallery, SOFT moves with the air of the room — the collection's quietest exhibit, and its most touched.",
    image: ASSETS.products["elan-soft"],
    accent: "#ddd0b8",
    variant: "drape",
    room: 3,
    position: [0.2, 0, -42.8],
    camera: { pos: [-1.55, 1.42, -40.2], target: [0.2, 1.18, -42.8] },
  },
  {
    id: "elan-signature",
    no: "V",
    name: "ÉLAN SIGNATURE",
    category: "Archival box bag",
    tagline: "The house, in miniature",
    material: "Polished umber calfskin, hand-painted edges, brass lock",
    dimensions: "22 × 16 × 9 cm",
    colors: [
      { name: "Umber", hex: "#5a4128" },
      { name: "Oxblood", hex: "#6e2b24" },
      { name: "Ink", hex: "#1d1712" },
    ],
    price: "€3,400",
    story:
      "Built like the maison's first trunk — cornered, locked, numbered. Each SIGNATURE is edged by hand in eleven strokes and carries its archive number inside the lid. It does not follow seasons; it keeps them.",
    image: ASSETS.products["elan-signature"],
    accent: "#5a4128",
    variant: "box",
    room: 3,
    position: [-3.1, 0, -44.0],
    camera: { pos: [-1.5, 1.45, -41.7], target: [-3.1, 1.15, -44.0] },
  },
];

export const productById = (id: string) => PRODUCTS.find((p) => p.id === id)!;
