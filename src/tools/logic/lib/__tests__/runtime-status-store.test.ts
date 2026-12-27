import {
  createRuntimeStatusStore,
  type RuntimeStatus,
} from "@/tools/logic/lib/runtime-status-store";

const INITIAL: RuntimeStatus = {
  tickCount: 0,
  queueSize: 0,
  isRunning: false,
  isStepMode: false,
  tickInterval: 16,
  actualHz: 0,
  configVersion: 0,
  diagnosticsVersion: 0,
  stoppedAt: [],
};

describe("runtime status store", () => {
  it("starts from a copy of the initial status", () => {
    const store = createRuntimeStatusStore(INITIAL);

    expect(store.getSnapshot()).toEqual(INITIAL);
    expect(store.getSnapshot()).not.toBe(INITIAL);
  });

  it("replaces the snapshot and notifies when a field changes", () => {
    const store = createRuntimeStatusStore(INITIAL);
    const listener = jest.fn();
    store.subscribe(listener);
    const before = store.getSnapshot();

    expect(store.set({ tickCount: 1, queueSize: 3 })).toBe(true);

    expect(listener).toHaveBeenCalledTimes(1);
    expect(store.getSnapshot()).not.toBe(before);
    expect(store.getSnapshot()).toEqual({ ...INITIAL, tickCount: 1, queueSize: 3 });
  });

  it("keeps the snapshot identity and stays silent when nothing changed", () => {
    const store = createRuntimeStatusStore(INITIAL);
    const listener = jest.fn();
    store.subscribe(listener);
    const before = store.getSnapshot();

    expect(store.set({ tickCount: 0, isRunning: false })).toBe(false);
    expect(store.set({})).toBe(false);

    expect(listener).not.toHaveBeenCalled();
    expect(store.getSnapshot()).toBe(before);
  });

  it("notifies once per change, not once per field", () => {
    const store = createRuntimeStatusStore(INITIAL);
    const listener = jest.fn();
    store.subscribe(listener);

    store.set({ tickCount: 1, queueSize: 2, diagnosticsVersion: 1 });

    expect(listener).toHaveBeenCalledTimes(1);
  });

  it("stops notifying after unsubscribe", () => {
    const store = createRuntimeStatusStore(INITIAL);
    const kept = jest.fn();
    const dropped = jest.fn();
    store.subscribe(kept);
    const unsubscribe = store.subscribe(dropped);

    unsubscribe();
    store.set({ tickCount: 1 });

    expect(kept).toHaveBeenCalledTimes(1);
    expect(dropped).not.toHaveBeenCalled();
  });

  it("lets a listener read the new snapshot synchronously", () => {
    const store = createRuntimeStatusStore(INITIAL);
    const seen: number[] = [];
    store.subscribe(() => seen.push(store.getSnapshot().tickCount));

    store.set({ tickCount: 1 });
    store.set({ tickCount: 2 });

    expect(seen).toEqual([1, 2]);
  });
});
