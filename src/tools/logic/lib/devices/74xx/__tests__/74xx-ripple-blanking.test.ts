/**
 * BI/RBO on the BCD to 7-segment decoders: the pin that makes a row of digits
 * drop its leading zeros.
 *
 * It is one pin with two jobs. Pulled LOW from outside, it blanks the digit.
 * And the decoder pulls it LOW itself when it is blanking a zero because its
 * RBI is LOW, so that the next digit's RBI, wired to it, is LOW in turn.
 * The devices read it and never drove it: the tens digit blanked its zero
 * and the units digit was told nothing.
 */
import { LogicRuntime } from "@/tools/logic/lib/LogicRuntime";
import type { DeviceId } from "@/tools/logic/lib/types";

const SEGMENTS = ["a", "b", "c", "d", "e", "f", "g"];

/** The five decoders, and the level at which each lights a segment. */
const DECODERS: Array<[type: string, lit: boolean]> = [
  ["74LS46", false],
  ["74LS47", false],
  ["74LS247", false],
  ["74LS48", true],
  ["74LS248", true],
];

describe.each(DECODERS)("two %s in a row", (type, lit) => {
  const pin = (deviceId: DeviceId, pinName: string) => ({ deviceId, pinName });

  /**
   * Tens and units. The tens digit's RBI is LOW, so it blanks a zero; its
   * BI/RBO goes to the units digit's RBI. Nothing else is wired to either
   * control: lamp test and blanking float, as on a bench.
   */
  function display() {
    const runtime = new LogicRuntime();
    const digit = () => ({ chip: runtime.addDevice(type), inputs: ["A", "B", "C", "D"].map((label) => runtime.addDevice("SHEET_INPUT", { label })) });
    const tens = digit();
    const units = digit();
    for (const { chip, inputs } of [tens, units]) inputs.forEach((input, bit) => runtime.addConnection(pin(input, "OUT"), pin(chip, "ABCD"[bit])));
    const low = runtime.addDevice("GND");
    runtime.addConnection(pin(low, "OUT"), pin(tens.chip, "RBI"));
    const chained = runtime.addConnection(pin(tens.chip, "BI"), pin(units.chip, "RBI"));

    const set = (of: typeof tens, value: number) => of.inputs.forEach((input, bit) => runtime.setSheetInputValue(input, ((value >> bit) & 1) === 1));
    /** The segments a digit lights, as letters: "" is a blank digit. */
    const shown = (of: typeof tens) => SEGMENTS.filter((segment) => runtime.getDevice(of.chip)!.context.output.get(segment) === lit).join("");
    return {
      chained,
      show(value: number) {
        set(tens, Math.floor(value / 10));
        set(units, value % 10);
        for (let tick = 0; tick < 6; tick++) runtime.loop();
        return [shown(tens), shown(units)];
      },
      rippleOut: () => runtime.getDevice(tens.chip)!.context.output.get("BI"),
    };
  }

  it("can be wired so: BI/RBO drives the next digit's RBI", () => {
    expect(display().chained).toEqual({ ok: true });
  });

  it("shows 05 as a blank and a 5", () => {
    expect(display().show(5)).toEqual(["", "acdfg"]);
  });

  it("shows 00 as two blanks: the units digit's RBI is LOW because the tens digit blanked", () => {
    expect(display().show(0)).toEqual(["", ""]);
  });

  it("shows 50 as a 5 and a 0: a digit that is lit lets go of BI/RBO, and the next shows its zero", () => {
    const digits = display();

    expect(digits.show(50)).toEqual(["acdfg", "abcdef"]);
    expect(digits.rippleOut()).toBeNull();
  });

  it("is still the blanking input: a wire that drove it before drives it now, LOW blanks the digit and HIGH shows it", () => {
    const runtime = new LogicRuntime();
    const chip = runtime.addDevice(type);
    const blank = runtime.addDevice("SHEET_INPUT", { label: "BLANK" });
    const low = runtime.addDevice("GND");
    expect(runtime.addConnection(pin(blank, "OUT"), pin(chip, "BI"))).toEqual({ ok: true });
    // An 8: D HIGH (floating), A to C LOW.
    for (const name of ["A", "B", "C"]) runtime.addConnection(pin(low, "OUT"), pin(chip, name));
    const shown = () => SEGMENTS.filter((segment) => runtime.getDevice(chip)!.context.output.get(segment) === lit).join("");
    const drive = (level: boolean) => {
      runtime.setSheetInputValue(blank, level);
      for (let tick = 0; tick < 4; tick++) runtime.loop();
      return shown();
    };

    expect([drive(true), drive(false), drive(true)]).toEqual(["abcdefg", "", "abcdefg"]);
  });

  it("pulls BI/RBO LOW while it blanks a zero, and lets go when the zero is gone", () => {
    const digits = display();

    digits.show(5);
    const blanking = digits.rippleOut();
    digits.show(15);

    expect([blanking, digits.rippleOut()]).toEqual([false, null]);
  });
});
