import { create } from "zustand";
import { ROOM_COUNT } from "../data/rooms";

export type Phase = "loading" | "intro" | "explore";
export type Overlay = null | "collection" | "campaign" | "about" | "contact" | "finale";
export type Quality = "high" | "medium" | "low";

interface ExperienceState {
  phase: Phase;
  progress: number;              // 0..1 asset preload
  overlay: Overlay;
  menuOpen: boolean;
  currentRoom: number;
  visited: boolean[];
  focusId: string | null;        // focused product id
  hoveredLabel: string | null;   // custom-cursor label
  pointer: { x: number; y: number }; // normalised -1..1, camera parallax
  audioOn: boolean;
  audioReady: boolean;
  quality: Quality;
  reducedMotion: boolean;
  transition: number;            // increments → letterbox bars replay
  collectionIndex: number;
  finaleSeen: boolean;

  setProgress: (p: number) => void;
  beginIntro: () => void;
  startExperience: () => void;
  goRoom: (i: number) => void;
  focus: (id: string) => void;
  unfocus: () => void;
  setOverlay: (o: Overlay) => void;
  setMenu: (open: boolean) => void;
  setHovered: (label: string | null) => void;
  setPointer: (x: number, y: number) => void;
  toggleAudio: () => void;
  setAudioReady: (v: boolean) => void;
  setQuality: (q: Quality) => void;
  setCollectionIndex: (i: number) => void;
  markFinaleSeen: () => void;
}

const isMobile =
  typeof window !== "undefined" &&
  (window.matchMedia?.("(pointer: coarse)").matches || window.innerWidth < 820);

const cores = typeof navigator !== "undefined" ? navigator.hardwareConcurrency ?? 8 : 8;

const initialQuality: Quality = isMobile ? (cores <= 4 ? "low" : "medium") : cores <= 4 ? "medium" : "high";

export const useExperience = create<ExperienceState>((set, get) => ({
  phase: "loading",
  progress: 0,
  overlay: null,
  menuOpen: false,
  currentRoom: 0,
  visited: ROOM_COUNT > 0 ? [true, ...Array(ROOM_COUNT - 1).fill(false)] : [],
  focusId: null,
  hoveredLabel: null,
  pointer: { x: 0, y: 0 },
  audioOn: false,
  audioReady: false,
  quality: initialQuality,
  reducedMotion:
    typeof window !== "undefined" &&
    window.matchMedia?.("(prefers-reduced-motion: reduce)").matches,
  transition: 0,
  collectionIndex: 0,
  finaleSeen: false,

  setProgress: (p) => set({ progress: p }),
  beginIntro: () => set({ phase: "intro" }),
  startExperience: () =>
    set((s) => ({ phase: "explore", transition: s.transition + 1 })),

  goRoom: (i) => {
    const idx = Math.max(0, Math.min(ROOM_COUNT - 1, i));
    const s = get();
    if (idx === s.currentRoom && s.phase === "explore") return;
    const visited = [...s.visited];
    visited[idx] = true;
    set({
      currentRoom: idx,
      focusId: null,
      overlay: null,
      menuOpen: false,
      visited,
      transition: s.transition + 1,
    });
  },

  focus: (id) => set({ focusId: id, overlay: null, menuOpen: false }),
  unfocus: () => set({ focusId: null }),
  setOverlay: (o) => set((s) => ({ overlay: o, menuOpen: false, focusId: null, transition: s.transition + 1 })),
  setMenu: (open) => set({ menuOpen: open }),
  setHovered: (label) => set({ hoveredLabel: label }),
  setPointer: (x, y) => set({ pointer: { x, y } }),
  toggleAudio: () => set((s) => ({ audioOn: !s.audioOn })),
  setAudioReady: (v) => set({ audioReady: v }),
  setQuality: (q) => set({ quality: q }),
  setCollectionIndex: (i) => set({ collectionIndex: i }),
  markFinaleSeen: () => set({ finaleSeen: true }),
}));
