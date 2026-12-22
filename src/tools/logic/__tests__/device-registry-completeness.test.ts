/**
 * What the device registry as a whole has to be true of.
 *
 * `device-tests.test.ts` runs each device's own declared cases;
 * `showcase-schematics.test.ts` checks each showcase names pins that exist.
 * Neither asks the questions that only make sense across the whole registry: is
 * every device tested at all, does every showcase actually *run*, and is every
 * category in the taxonomy either populated or deliberately empty.
 *
 * A device with no declared cases passes both existing suites silently.
 */
import { DEVICE_INDEX, getDeviceDefinition, getShowcaseSchematicsByCategory } from "@/tools/logic/lib/devices";
import { getDevicesWithTests } from "@/tools/logic/lib/testing/DeviceTestRunner";
import { parseSchematicJson, validateSerializedRuntime } from "@/tools/logic/lib/schematic-parser";
import { LogicRuntime } from "@/tools/logic/lib/LogicRuntime";
import type { DeviceCategory } from "@/tools/logic/lib/types";

const ALL_TYPES = Object.keys(DEVICE_INDEX);
const WITH_TESTS = new Set(getDevicesWithTests());

/**
 * Devices that legitimately declare no test cases, each with a reason.
 *
 * Named individually rather than allowed by a threshold: the point of the
 * assertion is that adding an untested device is a decision someone has to
 * write down.
 */
const NO_TESTS_BY_DESIGN: Record<string, string> = {};

describe("every device is tested", () => {
  it("ships a registry worth sweeping", () => {
    expect(ALL_TYPES.length).toBeGreaterThan(200);
  });

  it("declares test cases for every device, or says why not", () => {
    const untested = ALL_TYPES.filter((type) => !WITH_TESTS.has(type) && !(type in NO_TESTS_BY_DESIGN));

    // A device with no cases passes `device-tests.test.ts` without running
    // anything at all, which is indistinguishable from passing.
    expect(untested).toEqual([]);
  });

  it("keeps the by-design exemption list honest", () => {
    for (const [type, reason] of Object.entries(NO_TESTS_BY_DESIGN)) {
      expect(DEVICE_INDEX).toHaveProperty(type);
      expect(reason.length).toBeGreaterThan(20);
      expect(WITH_TESTS.has(type)).toBe(false);
    }
  });
});

describe("the category taxonomy", () => {
  /** Every category the type union declares. */
  const DECLARED: DeviceCategory[] = [
    "buffers", "gates", "flip-flops", "sources", "indicators", "mux", "passive",
    "switches", "generators", "sheet", "bus", "counters", "registers",
    "arithmetic", "encoders", "memory", "timing", "displays", "inputs", "debug",
    "74xx", "74xx-gates", "74xx-buffers", "74xx-flip-flops", "74xx-latches",
    "74xx-counters", "74xx-registers", "74xx-mux", "74xx-encoders",
    "74xx-arithmetic", "74xx-memory", "74xx-special",
  ];

  const used = new Set(Object.values(DEVICE_INDEX).map((d) => d.category));

  /**
   * Categories with no devices, each with a reason. `74xx` is the umbrella the
   * sub-categories hang from and holds nothing itself.
   */
  const EMPTY_BY_DESIGN: Record<string, string> = {
    "74xx": "the umbrella for the sub-categories below it; every part is filed under a more specific one",
  };

  it("puts every device in a category the union declares", () => {
    const undeclared = [...used].filter((c) => !DECLARED.includes(c));
    expect(undeclared).toEqual([]);
  });

  it("has devices in every declared category, or says why not", () => {
    const empty = DECLARED.filter((c) => !used.has(c) && !(c in EMPTY_BY_DESIGN));
    expect(empty).toEqual([]);
  });

  it("keeps the empty-by-design list honest", () => {
    for (const [category, reason] of Object.entries(EMPTY_BY_DESIGN)) {
      expect(DECLARED).toContain(category as DeviceCategory);
      expect(used.has(category as DeviceCategory)).toBe(false);
      expect(reason.length).toBeGreaterThan(20);
    }
  });

  it("groups the showcases under the same categories the devices declare", () => {
    for (const [category, entries] of getShowcaseSchematicsByCategory()) {
      expect(DECLARED).toContain(category);
      for (const entry of entries) expect(entry.definition.category).toBe(category);
    }
  });
});

/**
 * Every showcase, built and run.
 *
 * `showcase-schematics.test.ts` checks the pin names statically. This builds the
 * runtime the viewer builds and ticks it, which is the only way to catch a demo
 * that parses and then throws, hangs, or reports a diagnostic the moment it
 * runs — the state a reader lands in when they pick that device from the list.
 */
describe("every showcase runs", () => {
  const SHOWCASES = Object.entries(DEVICE_INDEX)
    .filter(([, d]) => d.showcaseSchematic)
    .map(([type, d]) => [type, d.showcaseSchematic!] as const);

  it("ships enough of them for the sweep to mean something", () => {
    expect(SHOWCASES.length).toBeGreaterThan(200);
  });

  /** Parse a showcase, failing the test with the parser's own message. */
  function build(showcase: { schematic: unknown }): LogicRuntime {
    const parsed = parseSchematicJson(JSON.stringify(showcase.schematic));
    if (!parsed.success) throw new Error(parsed.error);
    return LogicRuntime.fromSerialized(parsed.data.runtime);
  }

  it.each(SHOWCASES)("%s parses, builds and ticks", (_type, showcase) => {
    const parsed = parseSchematicJson(JSON.stringify(showcase.schematic));
    expect(parsed.success ? "" : parsed.error).toBe("");

    const runtime = build(showcase);
    // Ten ticks is what `SchematicPreview` runs before it draws anything, so
    // this is exactly the state a reader sees.
    for (let i = 0; i < 10; i += 1) runtime.loop();

    expect(runtime.getAllDevices().length).toBeGreaterThan(0);
  });

  it("the 74LS167's counter counts: its SET9 input is tied low, not left to float HIGH", () => {
    // Left open, SET9 reads HIGH as a TTL input does and holds the count at
    // 9: the demo of a rate multiplier showed one state for ever.
    const runtime = build(DEVICE_INDEX["74LS167"]!.showcaseSchematic!);
    const part = runtime.getAllDevices().map((id) => runtime.getDevice(id)!).find((device) => device.type === "74LS167")!;

    const counts = new Set<unknown>();
    for (let i = 0; i < 60; i += 1) {
      runtime.loop();
      counts.add(part.context.state.get("count"));
    }

    // Every count of the decade, not 9 alone.
    expect([...counts].sort()).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9]);
  });

  it("the 74LS168's counter counts: its two enables are tied low, where they were tied to VCC", () => {
    // ENP and ENT are active-low. Tied HIGH they held the count, and the demo
    // of a decade counter showed 0 for ever.
    const runtime = build(DEVICE_INDEX["74LS168"]!.showcaseSchematic!);
    const part = runtime.getAllDevices().map((id) => runtime.getDevice(id)!).find((device) => device.type === "74LS168")!;

    const counts = new Set<unknown>();
    for (let i = 0; i < 60; i += 1) {
      runtime.loop();
      counts.add(part.context.state.get("count"));
    }

    expect([...counts].sort()).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9]);
  });

  describe("the seven-segment decoder demos show the digit that is set", () => {
    // The display lights a segment whose input is HIGH. The 46, 47 and 247
    // sink a lit segment LOW and went straight in, so 0 lit the middle bar
    // alone or nothing at all; the 248 and the 49 drove the wrong level.
    const lit = (type: string, clicks: string[]) => {
      const runtime = build(DEVICE_INDEX[type]!.showcaseSchematic!);
      const find = (wanted: string) => runtime.getAllDevices().find((id) => runtime.getDevice(id)!.type === wanted)!;
      for (let i = 0; i < 10; i += 1) runtime.loop();
      for (const region of clicks) {
        runtime.triggerClick(find("DIP_SWITCH"), region);
        for (let i = 0; i < 10; i += 1) runtime.loop();
      }
      const display = runtime.getDevice(find("SEVEN_SEGMENT_DISPLAY"))!;
      return ["a", "b", "c", "d", "e", "f", "g"].filter((segment) => display.context.input.get(segment) === true).join("");
    };

    // The 74LS48's demo shows four of its outputs on LEDs and has no display.
    it.each(["74LS46", "74LS47", "74LS49", "74LS247", "74LS248"])("%s: 0 with nothing switched, 1 with the first switch, 7 with three", (type) => {
      expect([lit(type, []), lit(type, ["sw0"]), lit(type, ["sw0", "sw1", "sw2"])]).toEqual(["abcdef", "bc", "abc"]);
    });
  });

  it.each(SHOWCASES)("%s reports no runtime errors after settling", (_type, showcase) => {
    const runtime = build(showcase);
    for (let i = 0; i < 10; i += 1) runtime.loop();

    // Warnings are allowed: several demos deliberately show a fanout limit or a
    // floating input. Errors are not - an error is the red banner a reader gets
    // instead of a circuit.
    expect(runtime.getRuntimeDiagnostics().errors).toEqual([]);
  });

  it.each(SHOWCASES)("%s settles rather than oscillating forever", (_type, showcase) => {
    const runtime = build(showcase);

    // A demo that never empties its queue pins the reader's CPU at 60 fps. The
    // clock-driven ones legitimately never settle, so this only asserts the
    // loop terminates and the queue stays bounded.
    let maxQueue = 0;
    for (let i = 0; i < 50; i += 1) {
      runtime.loop();
      maxQueue = Math.max(maxQueue, runtime.getQueueSize());
    }

    expect(maxQueue).toBeLessThan(10_000);
  });
});

describe("looking a device type up", () => {
  // The registry is an object literal, and every object answers to
  // "constructor", "toString" and the rest of what it inherits. Those counted
  // as device types: a file naming one got a TypeError from deep in the
  // reader where it should have been told the type is unknown.
  const inherited = ["constructor", "toString", "hasOwnProperty", "valueOf", "__proto__"];

  it.each(inherited)("finds nothing for %s", (name) => {
    expect(getDeviceDefinition(name)).toBeUndefined();
  });

  it("still finds what is registered", () => {
    expect(getDeviceDefinition("AND")?.displayName).toBe("AND");
    expect(getDeviceDefinition("NO_SUCH_DEVICE")).toBeUndefined();
  });

  it("tells a file that names one that the type is unknown", () => {
    const runtime = new LogicRuntime();
    runtime.addDevice("AND");
    const serialized = JSON.parse(JSON.stringify(runtime.serialize()));
    serialized.devices[0].type = "toString";

    const result = validateSerializedRuntime(2, serialized);

    expect(result.success).toBe(false);
    expect(JSON.stringify(result)).toContain("Unknown device type");
  });

  it("refuses to place one", () => {
    expect(() => new LogicRuntime().addDevice("constructor")).toThrow(/Unknown device type/);
  });
});
