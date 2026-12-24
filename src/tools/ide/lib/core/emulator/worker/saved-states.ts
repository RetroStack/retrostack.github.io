/** A machine as a slot holds it. `memory` is each memory-holding component's bytes, under the component's id. */
export interface SavedState {
  cpuState: Record<string, unknown>;
  memory: Map<string, Uint8Array>;
  totalCycles: number;
  timestamp: number;
}

/** How many states are kept, over every machine. */
export const MAX_SAVED_STATES = 20;

/**
 * The save-state slots. They are kept per machine: a state captured on one
 * machine is that machine's memory, and restoring it into a different one
 * writes garbage. Machines without an id share the "?" namespace.
 */
export class SavedStates {
  /** Keyed by `${machineId}::${slotName}`. */
  private states = new Map<string, SavedState>();

  private prefix(machineId: string | null): string {
    return `${machineId ?? "?"}::`;
  }

  /** Keep a state in a machine's slot. Past the limit, the oldest state of any machine goes. */
  save(machineId: string | null, slotName: string, state: SavedState): void {
    this.states.set(this.prefix(machineId) + slotName, state);
    if (this.states.size > MAX_SAVED_STATES) {
      let oldestKey: string | null = null;
      let oldestTs = Infinity;
      for (const [k, v] of this.states) {
        if (v.timestamp < oldestTs) { oldestTs = v.timestamp; oldestKey = k; }
      }
      if (oldestKey) this.states.delete(oldestKey);
    }
  }

  get(machineId: string | null, slotName: string): SavedState | undefined {
    return this.states.get(this.prefix(machineId) + slotName);
  }

  /** The names of a machine's slots. */
  slotsOf(machineId: string | null): string[] {
    const prefix = this.prefix(machineId);
    return [...this.states.keys()].filter((k) => k.startsWith(prefix)).map((k) => k.slice(prefix.length));
  }
}
