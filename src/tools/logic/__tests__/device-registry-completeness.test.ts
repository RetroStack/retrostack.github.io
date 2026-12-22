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
import type { DeviceCategory, DeviceId } from "@/tools/logic/lib/types";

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

  /**
   * A demo has a caption that says what clicking does. Eight of them clock
   * their part from a push button wired between VCC and the clock: released,
   * the button drives nothing, the clock rests at High-Z, and a step from
   * High-Z to HIGH is no rising edge. Nothing ever counted, latched or shifted.
   */
  describe("the demos do what their captions say", () => {
    function demo(type: string) {
      const runtime = build(DEVICE_INDEX[type]!.showcaseSchematic!);
      const all = (wanted: string) => runtime.getAllDevices().filter((id) => runtime.getDevice(id)!.type === wanted);
      const settle = () => {
        for (let i = 0; i < 8; i += 1) runtime.loop();
      };
      settle();
      const part = runtime.getDevice(all(type)[0])!;
      return {
        runtime,
        part,
        all,
        settle,
        /** One click, as on a switch. */
        click: (id: DeviceId, region?: string) => {
          runtime.triggerClick(id, region);
          settle();
        },
        /** Down and up again, as on a button. */
        press: (id: DeviceId) => {
          runtime.triggerClick(id);
          settle();
          runtime.triggerClick(id);
          settle();
        },
        out: (pinName: string) => part.context.output.get(pinName),
      };
    }

    it("D flip-flop: a press of CLK captures the HIGH on D", () => {
      const { all, press, out } = demo("D_FLIP_FLOP");
      expect(out("Q")).not.toBe(true);

      press(all("PUSH_BUTTON")[0]);

      expect([out("Q"), out("QB")]).toEqual([true, false]);
    });

    it.each(["JK_FLIP_FLOP", "T_FLIP_FLOP"])("%s: each press of CLK toggles Q", (type) => {
      const { all, press, out } = demo(type);
      const seen: unknown[] = [];

      for (let i = 0; i < 3; i += 1) {
        press(all("PUSH_BUTTON")[0]);
        seen.push(out("Q"));
      }

      expect(seen).toEqual([true, false, true]);
    });

    it("counter: each press of CLK counts one up", () => {
      const { all, press, part } = demo("COUNTER");
      const seen: unknown[] = [];

      for (let i = 0; i < 3; i += 1) {
        press(all("PUSH_BUTTON")[0]);
        seen.push(part.context.state.get("count"));
      }

      expect(seen).toEqual([1, 2, 3]);
    });

    it("shift register: each press of CLK shifts another 1 in", () => {
      const { all, press, part } = demo("SHIFT_REGISTER");
      const seen: unknown[] = [];

      for (let i = 0; i < 3; i += 1) {
        press(all("PUSH_BUTTON")[0]);
        seen.push(part.context.state.get("data"));
      }

      expect(new Set(seen).size).toBe(3);
      expect(seen).not.toContain(0);
    });

    it.each([
      ["FIFO", "queue"],
      ["STACK", "stack"],
    ])("%s: the first button puts a word in and the second takes it out", (type, held) => {
      const { all, press, part } = demo(type);
      const [put, take] = all("PUSH_BUTTON");
      const words = () => (part.context.state.get(held) as unknown[]).length;
      expect(words()).toBe(0);

      press(put);
      press(put);
      expect(words()).toBe(2);

      press(take);
      expect(words()).toBe(1);
    });

    it("edge detector: a press gives one pulse, and a second press another", () => {
      const { runtime, all, out } = demo("EDGE_DETECTOR");
      const pulsesAfterClick = () => {
        runtime.triggerClick(all("PUSH_BUTTON")[0]);
        let pulses = 0;
        for (let i = 0; i < 8; i += 1) {
          runtime.loop();
          if (out("OUT") === true) pulses += 1;
        }
        return pulses;
      };

      // Down gives the rising edge; up gives none.
      expect([pulsesAfterClick(), pulsesAfterClick(), pulsesAfterClick()]).toEqual([1, 0, 1]);
    });

    it("RAM: a word set on the switches is written by a press of WE and read back at its address", () => {
      // The two banks of switches were on the sheet and wired to nothing: the outputs read Invalid.
      const { all, click, press, out } = demo("RAM");
      const [address, data] = all("DIP_SWITCH");
      expect([out("Q0"), out("Q1")]).toEqual([false, false]);

      click(data, "sw0");
      press(all("PUSH_BUTTON")[0]);
      expect([out("Q0"), out("Q1")]).toEqual([true, false]);

      // Another address holds nothing yet; back at the first, the word is still there.
      click(address, "sw0");
      expect(out("Q0")).toBe(false);
      click(address, "sw0");
      expect(out("Q0")).toBe(true);
    });

    it("2-to-1 MUX: the output is D0 with the SEL switch open, and D1 with it closed", () => {
      // An open switch drives nothing; SEL floated and the output was High-Z, where the caption says LOW.
      const { all, click, out } = demo("MUX_2TO1");
      expect(out("Y")).toBe(false);

      click(all("SPST_SWITCH")[0]);

      expect(out("Y")).toBe(true);
    });

    it("gated D latch: Q follows D while EN is HIGH, and holds once EN is LOW", () => {
      // The caption's EN switch was not on the sheet: EN and D were both tied to VCC.
      const { all, click, out } = demo("GATED_D_LATCH");
      const [data, enable] = all("VALUE_TOGGLE");
      expect(out("Q")).toBe(true);

      click(data);
      expect(out("Q")).toBe(false);

      click(enable);
      click(data);
      expect(out("Q")).toBe(false);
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
