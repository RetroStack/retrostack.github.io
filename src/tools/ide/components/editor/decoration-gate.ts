/**
 * Decides whether an emulator-store change can affect the editor's decorations.
 *
 * The emulator store is updated on every frame while the machine runs (cycle counters,
 * throttled register snapshots, display buffers), and the subscription used to rebuild
 * every decoration on each of those. The PC highlight and inline register values are only
 * drawn while paused, so while running nothing an update carries can change the result.
 */
export interface DecorationInputs {
  runState: string;
  cpuState: object | null;
}

export function decorationsNeedUpdate(prev: DecorationInputs, next: DecorationInputs): boolean {
  if (prev.runState !== next.runState) return true;
  if (next.runState === "running") return false;
  // A fresh snapshot object (step, register write, refresh) may change the PC line or
  // the values shown on it; identity is the cheapest faithful signal.
  return prev.cpuState !== next.cpuState;
}
