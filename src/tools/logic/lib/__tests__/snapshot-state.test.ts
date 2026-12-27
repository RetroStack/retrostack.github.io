/**
 * What a snapshot keeps.
 *
 * A snapshot is said to resume exactly where it was saved. Two things it did
 * not keep. An Invalid value is `undefined`, and JSON has none: the key was
 * dropped on the way to the file, so the pin, the bus line or the state came
 * back as whatever a new device starts with. And a sheet's own circuit runs
 * in a live object the file cannot hold, so it was rebuilt at power-on: a
 * counter in a sheet saved at five reopened at nought, beside outputs on the
 * parent that still said five.
 */
import { LogicRuntime } from "@/tools/logic/lib/LogicRuntime";
import { buildSavedSchematic, parseSavedSchematic } from "@/tools/logic/lib/saved-schematic";
import { SAVED_INVALID, restoredValue, savedValue } from "@/tools/logic/lib/snapshot-values";
import { SHEET_STATE_KEY, sheetStateOf } from "@/tools/logic/lib/sub-sheet";
import type { BusValue, DeviceId, SerializedRuntime } from "@/tools/logic/lib/types";

const NO_DRAWING = {
  positions: new Map(),
  wires: new Map(),
  junctions: new Map(),
  decorations: new Map(),
  groups: new Map(),
  nextWireId: 0,
  nextJunctionId: 0,
  nextDecorationId: 0,
  nextGroupId: 0,
};

/** The text Save writes for a snapshot of this runtime. */
function snapshotText(runtime: LogicRuntime): string {
  return JSON.stringify(buildSavedSchematic({ ...NO_DRAWING, kind: "snapshot", runtime: runtime.serialize({ includeState: true }) }));
}

/** That text through the reader Open uses, as a runtime. Nothing is run in between. */
function opened(text: string): LogicRuntime {
  const read = parseSavedSchematic(text);
  if (!read.success) throw new Error(read.error);
  return LogicRuntime.fromSerialized(read.data.document.runtime);
}

const reopen = (runtime: LogicRuntime) => opened(snapshotText(runtime));

function settle(runtime: LogicRuntime, ticks = 12): void {
  for (let i = 0; i < ticks; i++) runtime.loop();
}

const pin = (deviceId: DeviceId, pinName: string) => ({ deviceId, pinName });
const context = (runtime: LogicRuntime, deviceId: DeviceId) => runtime.getDevice(deviceId)!.context;

describe("an Invalid value in a snapshot", () => {
  /** A sheet input held Invalid, into a buffer: the input's stored value and both of the buffer's pins are Invalid. */
  function invalidIntoBuffer() {
    const runtime = new LogicRuntime();
    const source = runtime.addDevice("SHEET_INPUT", { label: "A" });
    const buffer = runtime.addDevice("BUFFER");
    runtime.addConnection(pin(source, "OUT"), pin(buffer, "IN"));
    runtime.setSheetInputValue(source, undefined);
    settle(runtime);
    return { runtime, source, buffer };
  }

  it("is there to be saved: the pins and the state hold it", () => {
    const { runtime, source, buffer } = invalidIntoBuffer();

    expect([context(runtime, buffer).input.has("IN"), context(runtime, buffer).input.get("IN")]).toEqual([true, undefined]);
    expect([context(runtime, buffer).output.has("OUT"), context(runtime, buffer).output.get("OUT")]).toEqual([true, undefined]);
    expect([context(runtime, source).state.has("value"), context(runtime, source).state.get("value")]).toEqual([true, undefined]);
  });

  it("comes back Invalid on a pin, in and out, where it came back as what a new device's pin holds", () => {
    const { runtime, buffer } = invalidIntoBuffer();

    const reopened = reopen(runtime);

    expect([context(reopened, buffer).input.has("IN"), context(reopened, buffer).input.get("IN")]).toEqual([true, undefined]);
    expect([context(reopened, buffer).output.has("OUT"), context(reopened, buffer).output.get("OUT")]).toEqual([true, undefined]);
  });

  it("comes back Invalid in a device's state: the sheet input goes on driving it, where it drove LOW", () => {
    const { runtime, source, buffer } = invalidIntoBuffer();

    const reopened = reopen(runtime);
    expect([context(reopened, source).state.has("value"), context(reopened, source).state.get("value")]).toEqual([true, undefined]);

    settle(reopened);
    expect(context(reopened, buffer).output.get("OUT")).toBeUndefined();
  });

  it("comes back Invalid on one line of a bus, with the other lines as they were", () => {
    const runtime = new LogicRuntime();
    const maker = runtime.addDevice("BUS_MAKER");
    const [first, second, third] = context(runtime, maker).config.get("signalNames") as string[];
    const invalid = runtime.addDevice("SHEET_INPUT", { label: "X" });
    const high = runtime.addDevice("SHEET_INPUT", { label: "H" });
    runtime.addConnection(pin(invalid, "OUT"), pin(maker, first));
    runtime.addConnection(pin(high, "OUT"), pin(maker, second));
    runtime.setSheetInputValue(invalid, undefined);
    runtime.setSheetInputValue(high, true);
    settle(runtime);
    const before = context(runtime, maker).output.get("BUS") as BusValue;
    expect([first in before, before[first], before[second]]).toEqual([true, undefined, true]);

    const bus = context(reopen(runtime), maker).output.get("BUS") as BusValue;

    expect([first in bus, bus[first], bus[second], bus[third]]).toEqual([true, undefined, true, before[third]]);
    // In the order it had: a line that is Invalid is still the bus's first.
    expect(Object.keys(bus)).toEqual(Object.keys(before));
  });

  it("is written as a word, since JSON has no undefined", () => {
    const { runtime, buffer } = invalidIntoBuffer();

    const file = JSON.parse(snapshotText(runtime)) as { runtime: SerializedRuntime };

    expect(file.runtime.devices.find((device) => device.id === buffer)!.state).toMatchObject({ input: { IN: SAVED_INVALID }, output: { OUT: SAVED_INVALID } });
  });

  it("leaves HIGH, LOW and High-Z as they are written", () => {
    const runtime = new LogicRuntime();
    const source = runtime.addDevice("SHEET_INPUT", { label: "A" });
    const buffer = runtime.addDevice("BUFFER");
    const open = runtime.addDevice("BUFFER");
    runtime.addConnection(pin(source, "OUT"), pin(buffer, "IN"));
    runtime.setSheetInputValue(source, true);
    settle(runtime);

    const file = JSON.parse(snapshotText(runtime)) as { runtime: SerializedRuntime };
    const reopened = reopen(runtime);

    expect(JSON.stringify(file)).not.toContain(SAVED_INVALID);
    expect(context(reopened, buffer).output.get("OUT")).toBe(true);
    expect(context(reopened, open).input.get("IN")).toEqual(context(runtime, open).input.get("IN"));
    expect(context(reopened, open).output.get("OUT")).toEqual(context(runtime, open).output.get("OUT"));
  });

  it("is read from a snapshot held in memory, which never was text", () => {
    const { runtime, buffer } = invalidIntoBuffer();

    const reopened = LogicRuntime.fromSerialized(runtime.serialize({ includeState: true }));

    expect([context(reopened, buffer).input.has("IN"), context(reopened, buffer).input.get("IN")]).toEqual([true, undefined]);
  });

  it("opens a snapshot written before, in which the key is missing, as it did: the pin holds what a new one does", () => {
    const { runtime, buffer } = invalidIntoBuffer();
    const old = runtime.serialize({ includeState: true });
    for (const device of old.devices) {
      device.state = { input: {}, output: {}, state: {} };
    }

    const reopened = LogicRuntime.fromSerialized(JSON.parse(JSON.stringify(old)) as SerializedRuntime);

    const fresh = new LogicRuntime();
    const freshBuffer = fresh.addDevice("BUFFER");
    expect(context(reopened, buffer).output.get("OUT")).toEqual(context(fresh, freshBuffer).output.get("OUT"));
  });
});

describe("a value on its way into a snapshot and out of it", () => {
  it("has its Invalids written wherever they are: in a record, in a list, at the top", () => {
    expect(savedValue(undefined)).toBe(SAVED_INVALID);
    expect(savedValue({ a: undefined, b: [true, undefined, null], c: { d: undefined } })).toEqual({ a: SAVED_INVALID, b: [true, SAVED_INVALID, null], c: { d: SAVED_INVALID } });
  });

  it("gets them back, and a list entry is Invalid again and not High-Z", () => {
    const value = { a: undefined, b: [true, undefined, null], c: { d: undefined }, text: "kept", n: 5 };

    const back = restoredValue(JSON.parse(JSON.stringify(savedValue(value)))) as typeof value;

    expect(back).toEqual(value);
    expect(["a" in back, back.b[1], back.b[2]]).toEqual([true, undefined, null]);
  });

  it("is not changed itself", () => {
    const value = { a: undefined, b: [undefined] };

    savedValue(value);

    expect(value).toEqual({ a: undefined, b: [undefined] });
    expect("a" in value).toBe(true);
  });

  it("is left alone where it is no plain record or list: a typed array, a date", () => {
    const bytes = new Uint8Array([1, 2]);
    const date = new Date(0);

    expect(savedValue({ bytes, date })).toEqual({ bytes, date });
    expect((savedValue({ bytes }) as { bytes: unknown }).bytes).toBe(bytes);
  });

  it("is walked only so deep: nesting from a file that goes on and on is left as it comes, with no error", () => {
    let deep: unknown = SAVED_INVALID;
    for (let i = 0; i < 20_000; i++) deep = [deep];

    expect(() => restoredValue(deep)).not.toThrow();
    expect(() => savedValue(deep)).not.toThrow();
  });

  it("takes a key named __proto__ from a file as a key", () => {
    const fromFile = JSON.parse(`{"__proto__": {"polluted": "${SAVED_INVALID}"}, "ok": "${SAVED_INVALID}"}`) as Record<string, unknown>;

    const back = restoredValue(fromFile) as Record<string, unknown>;

    expect(Object.keys(back).sort()).toEqual(["__proto__", "ok"]);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
    expect(Object.getPrototypeOf(back)).toBe(Object.prototype);
  });
});

describe("a circuit inside a sheet, in a snapshot", () => {
  /** A sheet: its input CLK clocks a counter that is always enabled, and Q0 to Q3 come out. */
  function counterSheet(bits = 4): string {
    const sub = new LogicRuntime();
    const clock = sub.addDevice("SHEET_INPUT", { label: "CLK" });
    const high = sub.addDevice("VCC");
    const counter = sub.addDevice("COUNTER", { bits });
    sub.addConnection(pin(clock, "OUT"), pin(counter, "CLK"));
    sub.addConnection(pin(high, "OUT"), pin(counter, "EN"));
    for (let i = 0; i < 4; i++) {
      const out = sub.addDevice("SHEET_OUTPUT", { label: `Q${i}` });
      sub.addConnection(pin(counter, `Q${i}`), pin(out, "IN"));
    }
    return JSON.stringify(sub.serialize());
  }

  /** A sheet that holds another and passes its pins through. */
  function around(inner: string): string {
    const mid = new LogicRuntime();
    const clock = mid.addDevice("SHEET_INPUT", { label: "CLK" });
    const sheet = mid.addDevice("SCHEMATIC", { schematicJson: inner, name: "INNER" });
    mid.addConnection(pin(clock, "OUT"), pin(sheet, "CLK"));
    for (let i = 0; i < 4; i++) {
      const out = mid.addDevice("SHEET_OUTPUT", { label: `Q${i}` });
      mid.addConnection(pin(sheet, `Q${i}`), pin(out, "IN"));
    }
    return JSON.stringify(mid.serialize());
  }

  function parentOf(schematicJson: string) {
    const runtime = new LogicRuntime();
    const clock = runtime.addDevice("SHEET_INPUT", { label: "CLOCK" });
    const sheet = runtime.addDevice("SCHEMATIC", { schematicJson, name: "COUNT" });
    runtime.addConnection(pin(clock, "OUT"), pin(sheet, "CLK"));
    settle(runtime);
    return { runtime, clock, sheet };
  }

  function pulse(runtime: LogicRuntime, clock: DeviceId, times = 1): void {
    for (let i = 0; i < times; i++) {
      runtime.setSheetInputValue(clock, true);
      settle(runtime);
      runtime.setSheetInputValue(clock, false);
      settle(runtime);
    }
  }

  /** What the sheet's four outputs say on the parent. */
  const count = (runtime: LogicRuntime, sheet: DeviceId) => [0, 1, 2, 3].reduce((sum, i) => sum | (context(runtime, sheet).output.get(`Q${i}`) === true ? 1 << i : 0), 0);

  it("counts: the case is real", () => {
    const { runtime, clock, sheet } = parentOf(counterSheet());

    pulse(runtime, clock, 5);

    expect(count(runtime, sheet)).toBe(5);
  });

  it("goes on from where it was: five when saved, five when opened and run, six at the next clock", () => {
    const { runtime, clock, sheet } = parentOf(counterSheet());
    pulse(runtime, clock, 5);

    const reopened = reopen(runtime);
    settle(reopened);
    const resumed = count(reopened, sheet);
    pulse(reopened, clock);

    expect([resumed, count(reopened, sheet)]).toEqual([5, 6]);
  });

  it("does so at any depth: a counter in a sheet in a sheet", () => {
    const { runtime, clock, sheet } = parentOf(around(counterSheet()));
    pulse(runtime, clock, 5);
    expect(count(runtime, sheet)).toBe(5);

    const reopened = reopen(runtime);
    settle(reopened);
    const resumed = count(reopened, sheet);
    pulse(reopened, clock, 2);

    expect([resumed, count(reopened, sheet)]).toEqual([5, 7]);
  });

  it("is still there in a snapshot taken of the opened one before anything ran", () => {
    const { runtime, clock, sheet } = parentOf(counterSheet());
    pulse(runtime, clock, 5);

    const twice = reopen(reopen(runtime));
    settle(twice);
    const resumed = count(twice, sheet);
    pulse(twice, clock);

    expect([resumed, count(twice, sheet)]).toEqual([5, 6]);
  });

  /** A sheet with a slow clock on its output CLK: HIGH for twenty ticks from the first, then LOW for twenty. */
  function slowClock() {
    const sub = new LogicRuntime();
    const inner = sub.addDevice("FREE_CLOCK", { period: 40 });
    const out = sub.addDevice("SHEET_OUTPUT", { label: "CLK" });
    sub.addConnection(pin(inner, "OUT"), pin(out, "IN"));
    const runtime = new LogicRuntime();
    const sheet = runtime.addDevice("SCHEMATIC", { schematicJson: JSON.stringify(sub.serialize()), name: "CLK" });
    const next = (from: LogicRuntime, ticks: number) => Array.from({ length: ticks }, () => (from.loop(), context(from, sheet).output.get("CLK")));
    return { runtime, sheet, next };
  }

  it("does not start over: a clock inside the sheet that had gone LOW stays LOW, where it began again with HIGH", () => {
    const { runtime, next } = slowClock();
    // Into the LOW half, with most of it still to come.
    expect(next(runtime, 26).slice(-2)).toEqual([false, false]);

    const reopened = reopen(runtime);
    const after = next(reopened, 10);

    expect(after).toEqual(next(runtime, 10));
    expect(new Set(after)).toEqual(new Set([false]));
  });

  it("keeps the tick the circuit inside was at", () => {
    const { runtime, sheet, next } = slowClock();
    next(runtime, 26);
    const tickInside = (of: LogicRuntime) => (of.serialize({ includeState: true }).devices.find((device) => device.id === sheet)!.state!.state[SHEET_STATE_KEY] as { tickCount: number }).tickCount;
    const before = tickInside(runtime);

    const reopened = reopen(runtime);
    next(reopened, 3);

    expect(before).toBeGreaterThan(20);
    expect(tickInside(reopened)).toBe(before + 3);
  });

  it("is not taken by another sheet: one chosen after the snapshot was opened starts at power-on", () => {
    const { runtime, clock, sheet } = parentOf(counterSheet());
    pulse(runtime, clock, 5);
    const reopened = reopen(runtime);

    // The same devices under the same ids, and another sheet all the same.
    reopened.setConfig(sheet, "schematicJson", counterSheet(5));
    settle(reopened);

    expect(count(reopened, sheet)).toBe(0);
  });

  it("is saved under a key of the sheet's state, and the live circuit still is not", () => {
    const { runtime, clock, sheet } = parentOf(counterSheet());
    pulse(runtime, clock, 5);

    const saved = runtime.serialize({ includeState: true }).devices.find((device) => device.id === sheet)!.state!.state;

    expect(Object.keys(saved).filter((key) => key.startsWith("$"))).toEqual([]);
    expect(Object.keys(saved)).toContain(SHEET_STATE_KEY);
  });

  it("is in no circuit: saved without state, a sheet carries nothing of its inside", () => {
    const { runtime, clock } = parentOf(counterSheet());
    pulse(runtime, clock, 5);

    expect(runtime.serialize().devices.every((device) => device.state === undefined)).toBe(true);
  });

  describe("from a file that says something else", () => {
    /** A snapshot of the counter at five, with what it kept of the sheet's inside replaced. */
    function withInside(replace: (kept: Record<string, unknown>) => unknown) {
      const { runtime, clock, sheet } = parentOf(counterSheet());
      pulse(runtime, clock, 5);
      const file = JSON.parse(snapshotText(runtime)) as { runtime: SerializedRuntime };
      const state = file.runtime.devices.find((device) => device.id === sheet)!.state!.state;
      state[SHEET_STATE_KEY] = replace(state[SHEET_STATE_KEY] as Record<string, unknown>);
      const reopened = opened(JSON.stringify(file));
      settle(reopened);
      return { reopened, clock, sheet };
    }

    it.each([
      ["a text", () => "five"],
      ["a number", () => 5],
      ["a list", () => [1, 2, 3]],
      ["nothing", () => null],
      ["devices that are no list", (kept: Record<string, unknown>) => ({ ...kept, devices: "all of them" })],
      ["devices that are not devices", (kept: Record<string, unknown>) => ({ ...kept, devices: [null, 5, "D2", [], { id: 7 }, { id: "D2" }, { id: "D2", type: "COUNTER" }, { id: "D2", type: "COUNTER", state: { input: 1, output: [], state: null } }] })],
    ])("starts the sheet at power-on for %s, and throws nothing", (_what, replace) => {
      const { reopened, clock, sheet } = withInside(replace);

      expect(count(reopened, sheet)).toBe(0);
      pulse(reopened, clock);
      expect(count(reopened, sheet)).toBe(1);
    });

    it("gives a device's state to that device alone: one of another type under the same id is passed over", () => {
      const { reopened, sheet } = withInside((kept) => ({
        ...kept,
        devices: (kept.devices as Array<Record<string, unknown>>).map((device) => (device.type === "COUNTER" ? { ...device, type: "BUFFER" } : device)),
      }));

      expect(count(reopened, sheet)).toBe(0);
    });

    it("takes the circuit from the sheet and never from what was kept: a device the sheet does not have is not added", () => {
      const { reopened, sheet } = withInside((kept) => ({
        ...kept,
        devices: [...(kept.devices as unknown[]), { id: "D99", type: "FREE_CLOCK", state: { input: {}, output: { OUT: true }, state: {} } }, { id: "__proto__", type: "BUFFER", state: { input: {}, output: {}, state: {} } }],
      }));

      expect(count(reopened, sheet)).toBe(5);
      expect(({} as Record<string, unknown>).type).toBeUndefined();
    });

    it("goes by ids and types where the file says the state is this sheet's: the mark tells sheets apart and proves nothing", () => {
      const other = counterSheet(5);
      const { runtime, clock, sheet } = parentOf(counterSheet());
      pulse(runtime, clock, 5);
      const file = JSON.parse(snapshotText(runtime)) as { runtime: SerializedRuntime };
      const device = file.runtime.devices.find((entry) => entry.id === sheet)!;
      device.config.schematicJson = other;
      (device.state!.state[SHEET_STATE_KEY] as { of: unknown }).of = (sheetStateOf(other, { nextDeviceId: 0, devices: [], connections: [] }) as { of: unknown }).of;

      const reopened = opened(JSON.stringify(file));
      settle(reopened);

      // The other sheet's counter is under the same id and is a counter: it takes the count.
      expect(count(reopened, sheet)).toBe(5);
    });

    it("keeps the count where only the tick it was at is nonsense", () => {
      const { reopened, clock, sheet } = withInside((kept) => ({ ...kept, tickCount: "many" }));

      pulse(reopened, clock);

      expect(count(reopened, sheet)).toBe(6);
    });
  });
});
