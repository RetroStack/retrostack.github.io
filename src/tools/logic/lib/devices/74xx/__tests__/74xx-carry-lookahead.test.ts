/**
 * The look-ahead outputs of the ALUs: group generate and group propagate.
 *
 * They are what a 74LS182 reads to hand each 4-bit slice its carry without
 * waiting for the slice below, and they were stubs. The 74LS181's G was
 * never driven low and its P came from A AND B whatever function was chosen;
 * the 74LS381's G was held low and its P was high for propagate, on a pin
 * that is low for it; the 74LS382's G was held low.
 *
 * What they have to be is fixed by the carry a slice puts out, which each
 * device already works out from its function table: the carry out is the
 * group's generate, or its propagate with the carry in. So every one of them
 * is held here to its own device's carry, for every function and every pair
 * of operands.
 */
import { IC_74XX_DEVICES } from "@/tools/logic/lib/devices/74xx";
import type { DeviceDefinition } from "@/tools/logic/lib/devices/device-definition";
import { LogicRuntime } from "@/tools/logic/lib/LogicRuntime";
import type { DeviceContext, DeviceId, SignalValue } from "@/tools/logic/lib/types";

/** One compute of a 74xx device with these pin levels: its outputs. */
function outputs(type: string, pins: Record<string, boolean>): Record<string, SignalValue> {
  const definition = (IC_74XX_DEVICES as Record<string, DeviceDefinition>)[type];
  const context: DeviceContext = {
    input: new Map(Object.entries(pins)),
    output: new Map(),
    state: new Map(Object.entries(definition.getInitialState?.() ?? {})),
    config: new Map(Object.entries(definition.getInitialConfig?.() ?? {})),
    pinConfig: new Map(),
  };
  let merged: Record<string, SignalValue> = {};
  for (const result of definition.compute(context) ?? []) merged = { ...merged, ...result.output };
  return merged;
}
const bits = (prefix: string, value: number, width = 4) => Object.fromEntries(Array.from({ length: width }, (_, i) => [`${prefix}${i}`, ((value >> i) & 1) === 1]));

describe("the 74LS181's P and G", () => {
  // Pin levels. Its G and P are low when asserted, and so, with data read as it is here, are its carries.
  const alu = (s: number, a: number, b: number, cn: boolean, m = false) => outputs("74LS181", { ...bits("A", a), ...bits("B", b), ...bits("S", s), M: m, Cn: cn });

  it("say what the carry out does, in every arithmetic function, for every pair of operands and either carry in", () => {
    const wrong: string[] = [];
    for (let s = 0; s < 16; s++) {
      for (let a = 0; a < 16; a++) {
        for (let b = 0; b < 16; b++) {
          for (const cn of [false, true]) {
            const out = alu(s, a, b, cn);
            // The carry-out pin is high where the group's G is asserted, or its P is and the carry-in pin is high.
            const lookedAhead = out.G === false || (out.P === false && cn);
            if (out.Cn4 !== lookedAhead && wrong.length < 5) wrong.push(`S=${s} A=${a} B=${b} Cn=${cn ? "H" : "L"}: Cn+4 is ${String(out.Cn4)}, G ${String(out.G)}, P ${String(out.P)}`);
          }
        }
      }
    }
    expect(wrong).toEqual([]);
  });

  it("follow the function chosen: the same operands propagate in one and not in another", () => {
    // A plus B with A = 1111 and B = 0000: the carry out is the carry in.
    const adding = [alu(0x9, 15, 0, false).Cn4, alu(0x9, 15, 0, true).Cn4];
    // A minus B minus 1 with the same operands: 15 + 15, which carries whatever comes in.
    const subtracting = [alu(0x6, 15, 0, false).Cn4, alu(0x6, 15, 0, true).Cn4];

    expect(adding).toEqual([false, true]);
    expect(subtracting).toEqual([false, false]);
    expect([alu(0x9, 15, 0, true).P, alu(0x9, 15, 0, true).G]).not.toEqual([alu(0x6, 15, 0, true).P, alu(0x6, 15, 0, true).G]);
  });

  it("are not what they were: a G that never moved, and a P of A AND B alone", () => {
    const seen = new Set<string>();
    for (let a = 0; a < 16; a++) for (let b = 0; b < 16; b++) seen.add(`${String(alu(0x9, a, b, true).G)}`);

    expect([...seen].sort()).toEqual(["false", "true"]);
  });

  it("leave F as it was", () => {
    expect(alu(0x9, 5, 3, true)).toMatchObject({ F0: false, F1: false, F2: false, F3: true });
    expect(alu(0x6, 5, 3, false)).toMatchObject({ F0: false, F1: true, F2: false, F3: false });
    expect(alu(0xf, 5, 3, true, true)).toMatchObject({ F0: true, F1: false, F2: true, F3: false });
  });
});

describe.each(["74LS381", "74LS382"])("the %s's look-ahead outputs", (type) => {
  // Data and carries high for true here; G and P low when asserted.
  const alu = (s: number, a: number, b: number, cn: boolean) => outputs(type, { ...bits("A", a), ...bits("B", b), ...bits("S", s, 3), CN: cn });
  const ARITHMETIC = [1, 2, 3];

  it("say what the carry out does in B minus A, A minus B and A plus B", () => {
    const wrong: string[] = [];
    for (const s of ARITHMETIC) {
      for (let a = 0; a < 16; a++) {
        for (let b = 0; b < 16; b++) {
          for (const cn of [false, true]) {
            const out = alu(s, a, b, cn);
            // With no P to go by (the 74LS382 has none), a carry in of nothing leaves the generate alone.
            const propagated = "P" in out ? out.P === false && cn : false;
            if (("P" in out || !cn) && out.CN4 !== (out.G === false || propagated) && wrong.length < 5) {
              wrong.push(`S=${s} A=${a} B=${b} CN=${cn ? "H" : "L"}: CN4 is ${String(out.CN4)}, G ${String(out.G)}, P ${String(out.P)}`);
            }
          }
        }
      }
    }
    expect(wrong).toEqual([]);
  });

  it("assert nothing where no carry is worked out: clear, preset, and the three logic functions", () => {
    for (const s of [0, 4, 5, 6, 7]) {
      for (const [a, b] of [[0, 0], [15, 15], [10, 5], [15, 0]]) {
        const out = alu(s, a, b, true);
        expect([s, a, b, out.G, "P" in out ? out.P : true]).toEqual([s, a, b, true, true]);
      }
    }
  });

  it("leave F and the carry as they were", () => {
    expect(alu(3, 5, 3, false)).toMatchObject({ F0: false, F1: false, F2: false, F3: true, CN4: false });
    expect(alu(3, 15, 1, false)).toMatchObject({ F0: false, F3: false, CN4: true });
    expect(alu(2, 5, 3, true)).toMatchObject({ F1: true, CN4: true });
  });
});

describe("four 74LS181s and a 74LS182", () => {
  const pin = (deviceId: DeviceId, pinName: string) => ({ deviceId, pinName });

  /**
   * A 16-bit ALU: four slices, each given its carry by the look-ahead unit
   * from the G and P of the slices below it, and none by the slice next to it.
   *
   * The 74LS182 here reads its carry in and drives its carries out the other
   * way up from the chip (a finding of its own, not yet taken up). An
   * inverter on each of those four pins makes it the chip; with it corrected
   * they come out of this test.
   */
  function build() {
    const runtime = new LogicRuntime();
    const input = (label: string) => runtime.addDevice("SHEET_INPUT", { label });
    const a = Array.from({ length: 16 }, (_, i) => input(`A${i}`));
    const b = Array.from({ length: 16 }, (_, i) => input(`B${i}`));
    const s = Array.from({ length: 4 }, (_, i) => input(`S${i}`));
    const m = input("M");
    const cn = input("CN");
    const slices = Array.from({ length: 4 }, () => runtime.addDevice("74LS181"));
    const lookAhead = runtime.addDevice("74LS182");
    const inverted = (from: { deviceId: DeviceId; pinName: string }) => {
      const inverter = runtime.addDevice("INVERTER");
      runtime.addConnection(from, pin(inverter, "IN"));
      return pin(inverter, "OUT");
    };

    slices.forEach((slice, k) => {
      for (let i = 0; i < 4; i++) {
        runtime.addConnection(pin(a[4 * k + i], "OUT"), pin(slice, `A${i}`));
        runtime.addConnection(pin(b[4 * k + i], "OUT"), pin(slice, `B${i}`));
        runtime.addConnection(pin(s[i], "OUT"), pin(slice, `S${i}`));
      }
      runtime.addConnection(pin(m, "OUT"), pin(slice, "M"));
      runtime.addConnection(pin(slice, "G"), pin(lookAhead, `G${k}`));
      runtime.addConnection(pin(slice, "P"), pin(lookAhead, `P${k}`));
    });
    runtime.addConnection(pin(cn, "OUT"), pin(slices[0], "Cn"));
    runtime.addConnection(inverted(pin(cn, "OUT")), pin(lookAhead, "CN"));
    ["CX", "CY", "CZ"].forEach((carry, k) => runtime.addConnection(inverted(pin(lookAhead, carry)), pin(slices[k + 1], "Cn")));

    const set = (devices: DeviceId[], value: number) => devices.forEach((device, i) => runtime.setSheetInputValue(device, ((value >> i) & 1) === 1));
    return {
      run(function_: number, left: number, right: number, carryIn: boolean) {
        set(a, left);
        set(b, right);
        set(s, function_);
        runtime.setSheetInputValue(m, false);
        // The carry in is low for a carry.
        runtime.setSheetInputValue(cn, !carryIn);
        for (let tick = 0; tick < 6; tick++) runtime.loop();
        const out = (slice: DeviceId, name: string) => runtime.getDevice(slice)!.context.output.get(name);
        const word = slices.reduce((sum, slice, k) => sum | ([0, 1, 2, 3].reduce((nibble, i) => nibble | (out(slice, `F${i}`) === true ? 1 << i : 0), 0) << (4 * k)), 0);
        return { word, carryOut: out(slices[3], "Cn4") === false };
      },
    };
  }

  /** Sixteen-bit operands that put carries in and across every slice, and some that put none. */
  const OPERANDS = [0x0000, 0x0001, 0x000f, 0x0010, 0x00ff, 0x0100, 0x0fff, 0x1000, 0x7fff, 0x8000, 0xffff, 0x1234, 0xfedc, 0x5555, 0xaaaa, 0x0ff0, 0xf00f, 0x8001];

  it("add two 16-bit words, with and without a carry in", () => {
    const alu = build();
    const wrong: string[] = [];
    for (const left of OPERANDS) {
      for (const right of OPERANDS) {
        for (const carryIn of [false, true]) {
          const sum = left + right + (carryIn ? 1 : 0);
          const got = alu.run(0x9, left, right, carryIn);
          if ((got.word !== (sum & 0xffff) || got.carryOut !== sum > 0xffff) && wrong.length < 5) {
            wrong.push(`${left.toString(16)} + ${right.toString(16)} + ${carryIn ? 1 : 0}: ${got.word.toString(16)}${got.carryOut ? " and a carry" : ""}`);
          }
        }
      }
    }
    expect(wrong).toEqual([]);
  });

  it("subtract one from the other: A minus B is A plus NOT B with a carry in", () => {
    const alu = build();
    const wrong: string[] = [];
    for (const left of OPERANDS) {
      for (const right of OPERANDS) {
        const got = alu.run(0x6, left, right, true);
        // The carry out of a subtraction says nothing was borrowed.
        if ((got.word !== ((left - right) & 0xffff) || got.carryOut !== left >= right) && wrong.length < 5) {
          wrong.push(`${left.toString(16)} - ${right.toString(16)}: ${got.word.toString(16)}${got.carryOut ? " and no borrow" : " and a borrow"}`);
        }
      }
    }
    expect(wrong).toEqual([]);
  });
});
