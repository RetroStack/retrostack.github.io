/** @jest-environment node */
import { MAX_SAVED_STATES, SavedStates, type SavedState } from "../saved-states";

const state = (timestamp: number, byte = 0): SavedState => ({ cpuState: { pc: byte }, memory: new Map([["ram", Uint8Array.of(byte)]]), totalCycles: byte, timestamp });

describe("the save-state slots", () => {
  it("keep a slot per machine: one machine's slot is not another's", () => {
    const slots = new SavedStates();
    const trs80 = state(1, 0x80);
    const c64 = state(2, 0x64);

    slots.save("trs80-model1", "before", trs80);
    slots.save("c64", "before", c64);

    expect(slots.get("trs80-model1", "before")).toBe(trs80);
    expect(slots.get("c64", "before")).toBe(c64);
    expect(slots.get("apple1", "before")).toBeUndefined();
    expect(slots.get("c64", "after")).toBeUndefined();
  });

  it("list a machine's own slots, in the order they were first saved", () => {
    const slots = new SavedStates();
    slots.save("c64", "one", state(1));
    slots.save("trs80-model1", "elsewhere", state(2));
    slots.save("c64", "two", state(3));
    slots.save("c64", "one", state(4));

    expect(slots.slotsOf("c64")).toEqual(["one", "two"]);
    expect(slots.slotsOf("trs80-model1")).toEqual(["elsewhere"]);
    expect(slots.slotsOf("apple1")).toEqual([]);
  });

  it("share one namespace among machines that have no id", () => {
    const slots = new SavedStates();
    const saved = state(1);

    slots.save(null, "slot", saved);

    expect(slots.get(null, "slot")).toBe(saved);
    expect(slots.slotsOf(null)).toEqual(["slot"]);
    expect(slots.get("c64", "slot")).toBeUndefined();
  });

  it("let the oldest state go, whichever machine's it is, once there are more than the limit", () => {
    const slots = new SavedStates();
    slots.save("trs80-model1", "oldest", state(1));
    for (let index = 0; index < MAX_SAVED_STATES - 1; index++) slots.save("c64", `slot-${index}`, state(100 + index));
    expect(slots.get("trs80-model1", "oldest")).toBeDefined();

    slots.save("c64", "one-too-many", state(1000));

    expect(slots.get("trs80-model1", "oldest")).toBeUndefined();
    expect(slots.slotsOf("c64")).toHaveLength(MAX_SAVED_STATES);
    expect(slots.get("c64", "one-too-many")).toBeDefined();
  });

  /*
   * The page keeps each state for the next visit, so it has to be told of one
   * that is let go, or it would give it back.
   */
  it("say which state was let go to make room, and nothing where none was", () => {
    const slots = new SavedStates();
    expect(slots.save("trs80-model1", "oldest", state(1))).toBeNull();
    for (let index = 0; index < MAX_SAVED_STATES - 1; index++) expect(slots.save("c64", `slot-${index}`, state(100 + index))).toBeNull();

    expect(slots.save("c64", "one-too-many", state(1000))).toEqual({ machineId: "trs80-model1", slotName: "oldest" });
    // Saving over a slot lets nothing go.
    expect(slots.save("c64", "one-too-many", state(1001))).toBeNull();
  });

  it("take back a state the page kept, and not over one saved since", () => {
    const slots = new SavedStates();
    const kept = state(1, 0x11);
    const since = state(2, 0x22);

    expect(slots.restore("c64", "from-the-store", kept)).toBe(true);
    slots.save("c64", "saved-this-visit", since);
    expect(slots.restore("c64", "saved-this-visit", kept)).toBe(false);

    expect(slots.get("c64", "from-the-store")).toBe(kept);
    expect(slots.get("c64", "saved-this-visit")).toBe(since);
  });

  it("forget a slot that is deleted, and say whether there was one", () => {
    const slots = new SavedStates();
    slots.save("c64", "one", state(1));
    slots.save("trs80-model1", "one", state(2));

    expect(slots.delete("c64", "one")).toBe(true);
    expect(slots.delete("c64", "one")).toBe(false);

    expect(slots.slotsOf("c64")).toEqual([]);
    // Another machine's slot of the same name is its own.
    expect(slots.slotsOf("trs80-model1")).toEqual(["one"]);
  });

  it("overwrite a slot that is saved again, without that counting as one more", () => {
    const slots = new SavedStates();
    for (let index = 0; index < MAX_SAVED_STATES; index++) slots.save("c64", `slot-${index}`, state(index + 1));
    const again = state(999);

    slots.save("c64", "slot-0", again);

    expect(slots.get("c64", "slot-0")).toBe(again);
    expect(slots.slotsOf("c64")).toHaveLength(MAX_SAVED_STATES);
  });
});
