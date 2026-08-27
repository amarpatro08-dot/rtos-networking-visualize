import { create } from "zustand";
import { sim, type Snapshot } from "../lib/simEngine";

/** Bridge: the deterministic engine ticks outside React; this store
 *  publishes snapshots. Components select narrow slices; the 3D scene
 *  reads imperatively via useSimulation.getState().snap to stay
 *  render-free at 60 fps. */
interface SimStore {
  snap: Snapshot;
}

export const useSimulation = create<SimStore>(() => ({
  snap: sim.getSnapshot(),
}));

sim.subscribe(() => {
  useSimulation.setState({ snap: sim.getSnapshot() });
});

export { sim };
