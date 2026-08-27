import { create } from "zustand";
import { ZONE_COUNT } from "../data/zones";

export type Phase = "loading" | "intro" | "explore";
export type Overlay =
  | null | "system" | "architecture" | "telemetry"
  | "faults" | "console" | "interview" | "finale";

export type Quality = "high" | "medium" | "low";
export type HwMode = "simulation" | "hardware";

interface ExperienceState {
  phase: Phase;
  progress: number;
  overlay: Overlay;
  menuOpen: boolean;
  currentZone: number;
  visited: boolean[];
  focusId: string | null;          // focused subsystem
  hoveredLabel: string | null;
  pointer: { x: number; y: number };
  audioOn: boolean;
  quality: Quality;
  reducedMotion: boolean;
  transition: number;              // increments → letterbox bars replay
  discovered: string[];            // subsystem ids the visitor has opened
  interviewMode: boolean;
  hwMode: HwMode;
  hwNotice: boolean;               // "backend not connected" notice
  hoveredLayer: string | null;     // architecture overlay ↔ 3D highlight

  setProgress: (p: number) => void;
  beginIntro: () => void;
  startExperience: () => void;
  goZone: (i: number) => void;
  focus: (id: string) => void;
  unfocus: () => void;
  setOverlay: (o: Overlay) => void;
  setMenu: (open: boolean) => void;
  setHovered: (label: string | null) => void;
  setPointer: (x: number, y: number) => void;
  toggleAudio: () => void;
  setQuality: (q: Quality) => void;
  setInterviewMode: (v: boolean) => void;
  requestHardwareMode: () => void;
  dismissHwNotice: () => void;
  setHoveredLayer: (l: string | null) => void;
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
  currentZone: 0,
  visited: [true, ...Array(ZONE_COUNT - 1).fill(false)],
  focusId: null,
  hoveredLabel: null,
  pointer: { x: 0, y: 0 },
  audioOn: false,
  quality: initialQuality,
  reducedMotion:
    typeof window !== "undefined" &&
    window.matchMedia?.("(prefers-reduced-motion: reduce)").matches,
  transition: 0,
  discovered: [],
  interviewMode: false,
  hwMode: "simulation",
  hwNotice: false,
  hoveredLayer: null,

  setProgress: (p) => set({ progress: p }),
  beginIntro: () => set({ phase: "intro" }),
  startExperience: () => set((s) => ({ phase: "explore", transition: s.transition + 1 })),

  goZone: (i) => {
    const idx = Math.max(0, Math.min(ZONE_COUNT - 1, i));
    const s = get();
    if (idx === s.currentZone && s.phase === "explore") return;
    const visited = [...s.visited];
    visited[idx] = true;
    set({
      currentZone: idx, focusId: null, overlay: null, menuOpen: false,
      visited, transition: s.transition + 1,
    });
  },

  focus: (id) =>
    set((s) => ({
      focusId: id, overlay: null, menuOpen: false,
      discovered: s.discovered.includes(id) ? s.discovered : [...s.discovered, id],
    })),
  unfocus: () => set({ focusId: null }),
  setOverlay: (o) => set((s) => ({ overlay: o, menuOpen: false, focusId: null, transition: s.transition + 1 })),
  setMenu: (open) => set({ menuOpen: open }),
  setHovered: (label) => { if (get().hoveredLabel !== label) set({ hoveredLabel: label }); },
  setPointer: (x, y) => set({ pointer: { x, y } }),
  toggleAudio: () => set((s) => ({ audioOn: !s.audioOn })),
  setQuality: (q) => set({ quality: q }),
  setInterviewMode: (v) => set({ interviewMode: v }),
  requestHardwareMode: () => set({ hwNotice: true, hwMode: "simulation" }),
  dismissHwNotice: () => set({ hwNotice: false }),
  setHoveredLayer: (l) => { if (get().hoveredLayer !== l) set({ hoveredLayer: l }); },
}));
