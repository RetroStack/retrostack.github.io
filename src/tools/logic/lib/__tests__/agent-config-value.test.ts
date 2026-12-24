/**
 * What an agent may set a config key to is what the Properties panel may.
 *
 * A call gives every value as text, and the text was read as a boolean or a
 * number where the key was one and stored as it came otherwise. So a duty
 * cycle arrived as the text "0.25" (a file the reader refuses), a list of
 * signal names as one string (which a bus reads a character at a time), a
 * read-only key could be written, and a number was never held to the range
 * its field allows.
 */
import { applyDeviceConfigChange, type ConfigWriter } from "@/tools/logic/lib/apply-device-config-change";
import { configValue } from "@/tools/logic/lib/agent/logic/describe";
import { DEVICE_INDEX, getDeviceDefinition } from "@/tools/logic/lib/devices/index";
import { LogicRuntime } from "@/tools/logic/lib/LogicRuntime";
import { validateSerializedRuntime } from "@/tools/logic/lib/schematic-parser";

/** The value a call's text becomes for a key of a freshly placed device, or the refusal. */
function read(type: string, key: string, text: string): unknown {
  const definition = getDeviceDefinition(type)!;
  const current = definition.getInitialConfig?.()[key];
  return configValue(definition, current, key, text);
}
const refusal = (type: string, key: string, text: string) => {
  try {
    read(type, key, text);
  } catch (error) {
    return { code: (error as { code?: string }).code, message: (error as Error).message };
  }
  return undefined;
};

describe("a percentage", () => {
  it("is the fraction the slider stores, as a number", () => {
    expect(read("FREE_CLOCK", "dutyCycle", "0.25")).toBe(0.25);
    expect(read("FREE_CLOCK", "dutyCycle", "0")).toBe(0);
    expect(read("FREE_CLOCK", "dutyCycle", "1")).toBe(1);
  });

  it("is refused outside 0 to 1, and when it is not a number", () => {
    for (const text of ["25", "-0.1", "1.01", "half", "", "25%"]) {
      expect(refusal("FREE_CLOCK", "dutyCycle", text)).toMatchObject({ code: "invalid-input" });
    }
    expect(refusal("FREE_CLOCK", "dutyCycle", "25")?.message).toContain("0 to 1");
  });
});

describe("a number", () => {
  it("is refused outside the range its field allows, with the range in the refusal", () => {
    expect(read("AND", "inputCount", "8")).toBe(8);
    expect(refusal("AND", "inputCount", "50")).toMatchObject({ code: "invalid-input" });
    expect(refusal("AND", "inputCount", "50")?.message).toMatch(/2 to 8/);
    expect(refusal("AND", "inputCount", "1")).toMatchObject({ code: "invalid-input" });
  });

  // Every numeric field of every device: its two ends are taken, a step past either is not.
  const ranged = Object.entries(DEVICE_INDEX).flatMap(([type, definition]) =>
    Object.entries(definition.getConfigMetadata?.() ?? {})
      .filter(([, field]) => field.type === "integer" || field.type === "number")
      .map(([key, field]) => [type, key, field.min, field.max] as const),
  );

  it("has fields to try, the gates' input counts among them", () => {
    expect(ranged.map(([type, key]) => `${type}.${key}`)).toEqual(expect.arrayContaining(["AND.inputCount", "ROM.addrBits", "BUS_MAKER.busWidth"]));
  });

  it.each(ranged)("%s %s is held to %p..%p", (type, key, min, max) => {
    if (min !== undefined) {
      expect(read(type, key, String(min))).toBe(min);
      expect(refusal(type, key, String(min - 1))).toMatchObject({ code: "invalid-input" });
    }
    if (max !== undefined) {
      expect(read(type, key, String(max))).toBe(max);
      expect(refusal(type, key, String(max + 1))).toMatchObject({ code: "invalid-input" });
    }
  });
});

describe("a list", () => {
  it("is read from a comma list or from a JSON array, as a list", () => {
    expect(read("BUS_MAKER", "busWidth", "4")).toBe(4);
    const names = (getDeviceDefinition("BUS_MAKER")!.getInitialConfig?.().signalNames as string[]).length;
    const list = Array.from({ length: names }, (_, i) => `S${i}`);

    expect(read("BUS_MAKER", "signalNames", list.join(", "))).toEqual(list);
    expect(read("BUS_MAKER", "signalNames", JSON.stringify(list))).toEqual(list);
  });

  it("is refused when it is not as long as the list it replaces", () => {
    expect(refusal("BUS_MAKER", "signalNames", "A,B")).toMatchObject({ code: "invalid-input" });
  });

  it("is refused when a name is not one the panel's field takes", () => {
    const names = (getDeviceDefinition("BUS_MAKER")!.getInitialConfig?.().signalNames as string[]).length;
    const list = Array.from({ length: names }, (_, i) => `S${i}`);

    expect(refusal("BUS_MAKER", "signalNames", ["1st", ...list.slice(1)].join(","))).toMatchObject({ code: "invalid-input" });
    expect(refusal("BUS_MAKER", "signalNames", ["a b", ...list.slice(1)].join(","))).toMatchObject({ code: "invalid-input" });
    expect(refusal("BUS_MAKER", "signalNames", JSON.stringify([1, ...list.slice(1)]))).toMatchObject({ code: "invalid-input" });
    expect(refusal("BUS_MAKER", "signalNames", "[not json")).toMatchObject({ code: "invalid-input" });
  });
});

describe("a list of signal names", () => {
  /** As `read`, for a device whose bus has four lines. */
  const readFour = (type: string, text: string) => configValue(getDeviceDefinition(type)!, ["D0", "D1", "D2", "D3"], "signalNames", text);
  const refusalOfFour = (type: string, text: string) => {
    try {
      readFour(type, text);
    } catch (error) {
      return { code: (error as { code?: string }).code, message: (error as Error).message };
    }
    return undefined;
  };

  it("is refused when two of them are the same: each is a pin of its own", () => {
    for (const type of ["BUS_MAKER", "BUS_SPLITTER", "REFERENCE_POINT"]) {
      expect(refusalOfFour(type, "D0,D0,D2,D3")).toMatchObject({ code: "invalid-input", message: expect.stringContaining("twice") });
      expect(refusalOfFour(type, '["A","B","C","A"]')).toMatchObject({ code: "invalid-input", message: expect.stringContaining("twice") });
    }
  });

  it("is refused when one of them is the bus pin of a maker or a splitter", () => {
    for (const type of ["BUS_MAKER", "BUS_SPLITTER"]) {
      expect(refusalOfFour(type, "BUS,D1,D2,D3")).toMatchObject({ code: "invalid-input", message: expect.stringContaining("BUS") });
    }
  });

  it("may hold BUS where no pin has that name, and names that differ by case", () => {
    expect(readFour("REFERENCE_POINT", "BUS,D1,D2,D3")).toEqual(["BUS", "D1", "D2", "D3"]);
    expect(readFour("BUS_MAKER", "a,A,b,B")).toEqual(["a", "A", "b", "B"]);
  });
});

describe("a read-only key", () => {
  it("is refused", () => {
    expect(refusal("FREE_CLOCK", "isTickDriven", "false")).toMatchObject({ code: "invalid-input" });
    expect(refusal("FREE_CLOCK", "isTickDriven", "false")?.message).toContain("read-only");
  });
});

describe("the keys it already read", () => {
  it("are read as before", () => {
    expect(read("SHEET_INPUT", "label", "RESET")).toBe("RESET");
    expect(read("AND", "inputCount", "3")).toBe(3);
    expect(refusal("AND", "inputCount", "2.5")).toMatchObject({ code: "invalid-input" });
    expect(refusal("AND", "inputCount", "many")).toMatchObject({ code: "invalid-input" });
  });
});

describe("what an agent can set", () => {
  // The ends of every percentage and numeric field, read from text as a call
  // gives them, written as the panel writes: the reader takes the file back.
  const settable = Object.entries(DEVICE_INDEX).flatMap(([type, definition]) =>
    Object.entries(definition.getConfigMetadata?.() ?? {}).flatMap(([key, field]) => {
      const ends = field.type === "percentage" ? [0, 1] : field.type === "integer" || field.type === "number" ? [field.min, field.max] : [];
      return ends.filter((end) => end !== undefined).map((end) => [type, key, String(end)] as const);
    }),
  );

  it.each(settable)("%s %s = %s is a file the reader takes back", (type, key, text) => {
    const runtime = new LogicRuntime();
    const api: ConfigWriter = { runtime, setConfig: (id, k, v) => runtime.setConfig(id, k, v) };
    const device = runtime.addDevice(type);
    const held = runtime.getDevice(device)!;

    applyDeviceConfigChange(api, device, key, configValue(held.definition, held.context.config.get(key), key, text));

    expect(validateSerializedRuntime(2, JSON.parse(JSON.stringify(runtime.serialize())))).toMatchObject({ success: true });
  });
});

/*
 * The panel's Ref field takes one to three letters then a number, and stores
 * it in capitals. A call's ref was stored as it came, whatever it was.
 */
describe("a reference", () => {
  it("is refused when it is not letters then a number, by the rule the panel shows", () => {
    expect(refusal("AND", "ref", "1U")).toEqual({ code: "invalid-input", message: 'ref is 1-3 letters then a number, such as U1 or IC2, not "1U".' });
    expect(refusal("AND", "ref", "GATE12")?.code).toBe("invalid-input");
    expect(refusal("AND", "ref", "U")?.code).toBe("invalid-input");
  });

  it("is stored in capitals, as the panel stores it", () => {
    expect(read("AND", "ref", "u7")).toBe("U7");
    expect(read("AND", "ref", "IC2")).toBe("IC2");
  });

  it("is still cleared by an empty value", () => {
    expect(read("AND", "ref", "")).toBe("");
  });
});
