/**
 * The sizes a schematic file may give a device.
 *
 * A device builds its pins from its config: a decoder two to the power of
 * `inputBits` of them, a gate one for each of `inputCount`. A file is read
 * by whoever opens it, and nothing looked at those numbers before the pins
 * were built.
 */
import { parseSchematicConfig } from "@/tools/logic/lib/devices/sheet/schematic-device";
import { validateDevice } from "@/tools/logic/lib/schematic-parser";

const read = (type: string, config: Record<string, unknown>) => validateDevice(1, { id: "d1", type, config }, 0, new Set());
const refusal = (type: string, config: Record<string, unknown>) => {
  const outcome = read(type, config);
  return outcome.success ? null : outcome.error;
};

describe("a size in a file that no editor offers", () => {
  it("is refused before the device is built, by the key and what it may be", () => {
    // Four billion output pins, a hundred million inputs, a hundred million switches: each hung the tab on Open.
    expect(refusal("DECODER", { inputBits: 32 })).toBe("Device 'd1': 'inputBits' is 32; a file may ask for 8 at most");
    expect(refusal("AND", { inputCount: 1e8 })).toBe("Device 'd1': 'inputCount' is 100000000; a file may ask for 16 at most");
    expect(refusal("DIP_SWITCH", { switchCount: 1e8 })).toMatch(/'switchCount' is 100000000/);
    expect(refusal("RAM", { addrBits: 40 })).toMatch(/'addrBits' is 40/);
  });

  it("is refused when it is not a number at all", () => {
    // JSON reads 1e999 as Infinity, and a string of digits counts as a number wherever one is expected.
    expect(refusal("DECODER", { inputBits: JSON.parse("1e999") })).toMatch(/'inputBits'/);
    expect(refusal("DECODER", { inputBits: "32" })).toMatch(/'inputBits'/);
    expect(refusal("AND", { inputCount: [1e8] })).toMatch(/'inputCount'/);
  });
});

describe("a size the editor offers, or a little more", () => {
  it("opens as it did", () => {
    // Twice what the properties panel goes to: a file an agent wrote may hold more than the panel offers.
    for (const [type, config] of [
      ["DECODER", { inputBits: 4 }],
      ["DECODER", { inputBits: 8 }],
      ["AND", { inputCount: 8 }],
      ["AND", { inputCount: 16 }],
      ["DIP_SWITCH", { switchCount: 8 }],
      ["RAM", { addrBits: 6, dataBits: 8 }],
      ["AND", {}],
    ] as const) {
      expect([type, config, refusal(type, config)]).toEqual([type, config, null]);
    }
  });

  it("is not asked of a number that sizes nothing", () => {
    // A clock's period has no upper end, and is not how many of anything a device builds.
    expect(refusal("FREE_CLOCK", { period: 1_000_000 })).toBeNull();
  });
});

describe("a circuit inside a sub-circuit device", () => {
  // The device carries a whole circuit as text in its own config, and builds
  // it without the file reader, at every level of nesting.
  const inner = (config: Record<string, unknown>) =>
    JSON.stringify({ nextDeviceId: 2, devices: [{ id: "D1", type: "DECODER", config, pinConfig: {} }], connections: [] });

  it("is held to the same sizes", () => {
    // Twelve bits, not thirty-two: over the limit, and small enough that nothing hangs if nobody looks.
    expect(parseSchematicConfig(inner({ inputBits: 12 }))).toMatchObject({
      parseError: "Device 'D1': 'inputBits' is 12; a file may ask for 8 at most",
      serializedRuntime: null,
    });
  });

  it("is still built when its sizes are ones the editor offers", () => {
    expect(parseSchematicConfig(inner({ inputBits: 3 }))).toMatchObject({ parseError: null });
  });
});
