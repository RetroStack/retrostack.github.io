import { analyze } from "@/tools/gal/lib/compiler/analyzer";
import type {
  CompilerIR,
  Equation,
  GalType,
  OLMCConfig,
  PinReference,
  Suffix,
} from "@/tools/gal/lib/compiler/types";

/**
 * The analyzer decides what each OLMC *is* - input, combinational, tristate or
 * registered - and, for the two chips with architecture-control bits, which
 * operating mode the whole part runs in. That decision is reached only through
 * compile() elsewhere, so getting it wrong shows up as a JEDEC byte diff in the
 * golden files rather than as a pointed failure. These tests drive analyze()
 * directly with hand-built IR.
 *
 * Pin numbering per chip (firstOLMCPin .. firstOLMCPin + numOLMCs - 1):
 *   GAL16V8   12..19, mode-2 forcing pins 15 and 16
 *   GAL20V8   15..22, mode-2 forcing pins 18 and 19
 *   GAL22V10  14..23, plus the AR and SP pseudo-OLMCs at 24 and 25
 *   GAL20RA10 14..23
 */

function ref(pinNumber: number, isNegated = false): PinReference {
  return { name: `P${pinNumber}`, pinNumber, isNegated };
}

/** `out = in`, optionally with a suffix - the smallest equation that compiles. */
function equation(
  outputPin: number,
  options: { suffix?: Suffix; negated?: boolean; inputs?: number[]; line?: number } = {}
): Equation {
  const inputs = options.inputs ?? [2];
  return {
    output: ref(outputPin, options.negated ?? false),
    suffix: options.suffix ?? null,
    expression: { type: "product_term", factors: inputs.map((pin) => ref(pin)) },
    line: options.line ?? 10,
  };
}

function ir(galType: GalType, equations: Equation[], extra: Partial<CompilerIR> = {}): CompilerIR {
  return { galType, signature: "TEST", pins: [], equations, ...extra };
}

/** The OLMC an equation on `pin` lands in, for the given chip. */
function olmcAt(configs: OLMCConfig[], galType: GalType, pin: number): OLMCConfig {
  const firstOLMCPin = galType === "GAL16V8" ? 12 : galType === "GAL20V8" ? 15 : 14;
  return configs[pin - firstOLMCPin];
}

function codesOf(result: { errors: Array<{ code: number }> }): number[] {
  return result.errors.map((e) => e.code);
}

describe("analyze - operating mode", () => {
  it.each<[GalType, number]>([
    ["GAL16V8", 12],
    ["GAL20V8", 15],
  ])("puts %s in mode 1 for a plain combinational output", (galType, pin) => {
    expect(analyze(ir(galType, [equation(pin)])).mode).toBe("MODE1");
  });

  it.each<[GalType, number]>([
    ["GAL16V8", 12],
    ["GAL20V8", 15],
  ])("puts %s in mode 3 when any output is registered", (galType, pin) => {
    expect(analyze(ir(galType, [equation(pin, { suffix: "R" })])).mode).toBe("MODE3");
  });

  it.each<[GalType, number]>([
    ["GAL16V8", 12],
    ["GAL20V8", 15],
  ])("puts %s in mode 2 when any output is tristate", (galType, pin) => {
    expect(analyze(ir(galType, [equation(pin, { suffix: "T" })])).mode).toBe("MODE2");
  });

  it("prefers mode 3 over mode 2 when the design has both", () => {
    // One registered output forces the whole part into mode 3, whatever else
    // it carries - the priority order, not just "some mode was picked".
    const result = analyze(
      ir("GAL16V8", [equation(12, { suffix: "T" }), equation(13, { suffix: "R" })])
    );
    expect(result.mode).toBe("MODE3");
  });

  it("stays in mode 3 regardless of which output is registered", () => {
    const result = analyze(
      ir("GAL16V8", [equation(12, { suffix: "R" }), equation(13, { suffix: "T" })])
    );
    expect(result.mode).toBe("MODE3");
  });

  it("reports no mode for a chip without architecture-control bits", () => {
    // GAL22V10 and GAL20RA10 have a fixed architecture; a mode here would be
    // meaningless and the generator must not find one.
    expect(analyze(ir("GAL22V10", [equation(14)])).mode).toBeUndefined();
    expect(analyze(ir("GAL20RA10", [equation(14, { suffix: "R" })])).mode).toBeUndefined();
  });

  it("reports mode 1 for a design with no equations at all", () => {
    expect(analyze(ir("GAL16V8", [])).mode).toBe("MODE1");
  });
});

describe("analyze - mode-2 forcing pins", () => {
  it.each<[GalType, number]>([
    ["GAL16V8", 15],
    ["GAL16V8", 16],
    ["GAL20V8", 18],
    ["GAL20V8", 19],
  ])("forces %s into mode 2 when pin %d is used as an input", (galType, forcingPin) => {
    // In mode 1 these pins have no feedback path, so using one as an input is
    // only possible in mode 2.
    const outputPin = galType === "GAL16V8" ? 12 : 15;
    const result = analyze(ir(galType, [equation(outputPin, { inputs: [forcingPin] })]));
    expect(result.mode).toBe("MODE2");
  });

  it("forces mode 2 when a forcing pin is an output that feeds another equation", () => {
    const result = analyze(
      ir("GAL16V8", [equation(15), equation(12, { inputs: [15] })])
    );
    expect(result.mode).toBe("MODE2");
  });

  it("stays in mode 1 when a forcing pin is an output with no feedback", () => {
    // Driving pin 15 is fine in mode 1; it is reading it back that is not.
    expect(analyze(ir("GAL16V8", [equation(15)])).mode).toBe("MODE1");
  });

  it("stays in mode 1 when a non-forcing OLMC pin feeds another equation", () => {
    const result = analyze(ir("GAL16V8", [equation(14), equation(12, { inputs: [14] })]));
    expect(result.mode).toBe("MODE1");
  });

  it("stays in mode 1 when a plain input pin is used, however many times", () => {
    const result = analyze(ir("GAL16V8", [equation(12, { inputs: [2, 3, 4, 5] })]));
    expect(result.mode).toBe("MODE1");
  });
});

describe("analyze - resolving an unsuffixed output", () => {
  it("makes it combinational in mode 1", () => {
    const result = analyze(ir("GAL16V8", [equation(12)]));
    const olmc = olmcAt(result.olmcConfigs, "GAL16V8", 12);
    expect(olmc.pinType).toBe("COMOUT");
  });

  it("makes it tristate, permanently enabled, in mode 2", () => {
    // Mode 2 has no combinational-without-tristate path, so the enable is
    // wired to VCC rather than left undefined.
    const result = analyze(ir("GAL16V8", [equation(12), equation(13, { suffix: "T" })]));
    const olmc = olmcAt(result.olmcConfigs, "GAL16V8", 12);
    expect(olmc).toMatchObject({ pinType: "TRIOUT", triCon: "VCC" });
  });

  it("makes it tristate, permanently enabled, in mode 3", () => {
    const result = analyze(ir("GAL16V8", [equation(12), equation(13, { suffix: "R" })]));
    const olmc = olmcAt(result.olmcConfigs, "GAL16V8", 12);
    expect(olmc).toMatchObject({ pinType: "TRIOUT", triCon: "VCC" });
  });

  it("leaves an unused OLMC alone", () => {
    const result = analyze(ir("GAL16V8", [equation(12)]));
    expect(olmcAt(result.olmcConfigs, "GAL16V8", 19).pinType).toBe("NOTUSED");
  });
});

describe("analyze - output polarity", () => {
  it.each<[Suffix | undefined, string]>([
    [undefined, "combinational"],
    ["T", "tristate"],
    ["R", "registered"],
  ])("takes the polarity of a %s output from the negation on its name", (suffix) => {
    const high = analyze(ir("GAL16V8", [equation(12, { suffix, negated: false })]));
    const low = analyze(ir("GAL16V8", [equation(12, { suffix, negated: true })]));
    expect(olmcAt(high.olmcConfigs, "GAL16V8", 12).active).toBe("HIGH");
    expect(olmcAt(low.olmcConfigs, "GAL16V8", 12).active).toBe("LOW");
  });
});

describe("analyze - feedback detection", () => {
  it("marks an OLMC pin read by an equation as an input", () => {
    const result = analyze(ir("GAL16V8", [equation(12, { inputs: [19] })]));
    expect(olmcAt(result.olmcConfigs, "GAL16V8", 19).pinType).toBe("INPUT");
  });

  it("records feedback on an OLMC that is both driven and read", () => {
    const result = analyze(ir("GAL16V8", [equation(14), equation(12, { inputs: [14] })]));
    const olmc = olmcAt(result.olmcConfigs, "GAL16V8", 14);
    expect(olmc.hasFeedback).toBe(true);
    // Reading it back must not downgrade it from an output.
    expect(olmc.pinType).toBe("COMOUT");
  });

  it("does not mark feedback on a pin that is only driven", () => {
    const result = analyze(ir("GAL16V8", [equation(12)]));
    expect(olmcAt(result.olmcConfigs, "GAL16V8", 12).hasFeedback).toBe(false);
  });

  it("finds feedback inside every term of a sum of products", () => {
    const result = analyze(
      ir("GAL16V8", [
        {
          output: ref(12),
          suffix: null,
          expression: {
            type: "sum_of_products",
            terms: [
              { type: "product_term", factors: [ref(2)] },
              { type: "product_term", factors: [ref(3), ref(19)] },
            ],
          },
          line: 10,
        },
      ])
    );
    expect(olmcAt(result.olmcConfigs, "GAL16V8", 19).hasFeedback).toBe(true);
  });

  it("ignores a non-OLMC pin, which has no macrocell to mark", () => {
    expect(codesOf(analyze(ir("GAL16V8", [equation(12, { inputs: [2] })])))).toEqual([]);
  });
});

describe("analyze - equation errors", () => {
  it("rejects an equation driving a pin that has no OLMC", () => {
    // Pin 2 is an input-only pin on the GAL16V8.
    expect(codesOf(analyze(ir("GAL16V8", [equation(2)])))).toEqual([15]);
  });

  it("rejects two equations for the same output", () => {
    expect(codesOf(analyze(ir("GAL16V8", [equation(12), equation(12)])))).toEqual([16]);
  });

  it("keeps the first definition when a duplicate is rejected", () => {
    const result = analyze(
      ir("GAL16V8", [equation(12, { suffix: "R" }), equation(12, { suffix: "T" })])
    );
    expect(olmcAt(result.olmcConfigs, "GAL16V8", 12).pinType).toBe("REGOUT");
  });

  it("reports the line of the offending equation, not of the first one", () => {
    const result = analyze(
      ir("GAL16V8", [equation(12, { line: 7 }), equation(12, { line: 9 })])
    );
    expect(result.errors[0].line).toBe(9);
  });

  it("allows an output to be defined after it was read as an input", () => {
    // The second pass marks pin 14 INPUT; defining it later is legal.
    const result = analyze(ir("GAL16V8", [equation(12, { inputs: [14] }), equation(14)]));
    expect(codesOf(result)).toEqual([]);
  });
});

describe("analyze - the .E enable equation", () => {
  it("marks the tristate control as defined", () => {
    const result = analyze(
      ir("GAL16V8", [equation(12, { suffix: "T" }), equation(12, { suffix: "E" })])
    );
    expect(olmcAt(result.olmcConfigs, "GAL16V8", 12).triCon).toBe("DEFINED");
  });

  it("rejects an enable for an output that was never defined", () => {
    expect(codesOf(analyze(ir("GAL16V8", [equation(12, { suffix: "E" })])))).toEqual([17]);
  });

  it("rejects a second enable for the same output", () => {
    const result = analyze(
      ir("GAL16V8", [
        equation(12, { suffix: "T" }),
        equation(12, { suffix: "E" }),
        equation(12, { suffix: "E" }),
      ])
    );
    expect(codesOf(result)).toEqual([22]);
  });

  it("rejects an enable on a registered output of a chip with operating modes", () => {
    // In mode 3 the register's enable comes from the dedicated /OE pin, so a
    // per-output enable cannot be honoured.
    const result = analyze(
      ir("GAL16V8", [equation(12, { suffix: "R" }), equation(12, { suffix: "E" })])
    );
    expect(codesOf(result)).toEqual([23]);
  });

  it("accepts an enable on a registered output of the GAL22V10", () => {
    // No architecture-control bits, so no mode-3 /OE pin to conflict with.
    const result = analyze(
      ir("GAL22V10", [equation(14, { suffix: "R" }), equation(14, { suffix: "E" })])
    );
    expect(codesOf(result)).toEqual([]);
    expect(olmcAt(result.olmcConfigs, "GAL22V10", 14).triCon).toBe("DEFINED");
  });

  it("rejects an enable for a pin used only as an input", () => {
    const result = analyze(
      ir("GAL16V8", [equation(13, { inputs: [12] }), equation(12, { suffix: "E" })])
    );
    expect(codesOf(result)).toEqual([17]);
  });
});

describe("analyze - GAL20RA10 per-output clock and reset", () => {
  it("accepts a clock on a registered output", () => {
    const result = analyze(
      ir("GAL20RA10", [equation(14, { suffix: "R" }), equation(14, { suffix: "CLK" })])
    );
    expect(codesOf(result)).toEqual([]);
    expect(olmcAt(result.olmcConfigs, "GAL20RA10", 14).hasClock).toBe(true);
  });

  it.each<[Suffix, number]>([
    ["CLK", 42],
    ["ARST", 43],
    ["APRST", 44],
  ])("rejects .%s on an output that was never defined", (suffix, code) => {
    expect(codesOf(analyze(ir("GAL20RA10", [equation(14, { suffix })])))).toEqual([code]);
  });

  it.each<[Suffix, number]>([
    ["CLK", 45],
    ["ARST", 46],
    ["APRST", 47],
  ])("rejects a second .%s for the same output", (suffix, code) => {
    // A clock is defined first so that a missing-clock error does not join in
    // and blur what this case asserts - except when .CLK is itself the suffix
    // under test, where the first of the two supplies it.
    const result = analyze(
      ir("GAL20RA10", [
        equation(14, { suffix: "R" }),
        ...(suffix === "CLK" ? [] : [equation(14, { suffix: "CLK" })]),
        equation(14, { suffix }),
        equation(14, { suffix }),
      ])
    );
    expect(codesOf(result)).toEqual([code]);
  });

  it.each<Suffix>(["CLK", "ARST", "APRST"])(
    "rejects .%s on an output that is not registered",
    (suffix) => {
      const result = analyze(
        ir("GAL20RA10", [equation(14, { suffix: "T" }), equation(14, { suffix })])
      );
      expect(codesOf(result)).toEqual([48]);
    }
  );

  it("records the async reset and preset independently", () => {
    const result = analyze(
      ir("GAL20RA10", [
        equation(14, { suffix: "R" }),
        equation(14, { suffix: "ARST" }),
        equation(14, { suffix: "APRST" }),
      ])
    );
    const olmc = olmcAt(result.olmcConfigs, "GAL20RA10", 14);
    expect(olmc).toMatchObject({ hasARST: true, hasAPRST: true, hasClock: false });
  });

  it("rejects a registered output with no clock", () => {
    // Every GAL20RA10 register is clocked per output; without .CLK it would
    // never latch.
    const result = analyze(ir("GAL20RA10", [equation(14, { suffix: "R" })]));
    expect(codesOf(result)).toEqual([41]);
  });

  it("names the pin in the missing-clock message", () => {
    const [error] = analyze(ir("GAL20RA10", [equation(14, { suffix: "R" })])).errors;
    expect(error.message).toContain("pin 14");
  });

  it("points the missing-clock error at the equation that made the output registered", () => {
    // Reporting line 0 here put "Line 0:" in the panel and collapsed the Monaco
    // marker to the top of the file, so the message named a pin the reader then
    // had to go and find.
    const [error] = analyze(
      ir("GAL20RA10", [equation(14, { suffix: "R", line: 12 })])
    ).errors;
    expect(error).toMatchObject({ line: 12, column: 1 });
  });

  it("does not demand a clock from a combinational output", () => {
    expect(codesOf(analyze(ir("GAL20RA10", [equation(14)])))).toEqual([]);
  });

  it("does not demand a clock on a chip whose clock is a dedicated pin", () => {
    // The GAL16V8 clocks every register from pin 1, so .CLK never applies.
    expect(codesOf(analyze(ir("GAL16V8", [equation(12, { suffix: "R" })])))).toEqual([]);
  });
});

describe("analyze - GAL22V10 asynchronous reset and synchronous preset", () => {
  const arEquation = (options: { suffix?: Suffix; line?: number } = {}): Equation => ({
    output: ref(24),
    suffix: options.suffix ?? null,
    expression: { type: "product_term", factors: [ref(2)] },
    line: options.line ?? 20,
  });

  it("gives the AR pseudo-OLMC a combinational output", () => {
    const result = analyze(ir("GAL22V10", [], { arEquation: arEquation() }));
    expect(result.olmcConfigs[10].pinType).toBe("COMOUT");
  });

  it("gives the SP pseudo-OLMC a combinational output", () => {
    const result = analyze(ir("GAL22V10", [], { spEquation: arEquation() }));
    expect(result.olmcConfigs[11].pinType).toBe("COMOUT");
  });

  it("allocates the two pseudo-OLMCs on top of the ten real ones", () => {
    expect(analyze(ir("GAL22V10", [])).olmcConfigs).toHaveLength(12);
  });

  it("allocates no pseudo-OLMCs on a chip that has none", () => {
    expect(analyze(ir("GAL16V8", [])).olmcConfigs).toHaveLength(8);
    expect(analyze(ir("GAL20RA10", [])).olmcConfigs).toHaveLength(10);
  });

  it.each<["arEquation" | "spEquation", string]>([
    ["arEquation", "AR"],
    ["spEquation", "SP"],
  ])("rejects a suffix on the %s equation", (key) => {
    const result = analyze(ir("GAL22V10", [], { [key]: arEquation({ suffix: "R" }) }));
    expect(codesOf(result)).toEqual([39]);
  });

  it("rejects a second AR equation", () => {
    // The parser hands one arEquation through, so the duplicate arrives as an
    // ordinary equation on the pseudo-OLMC's internal pin number.
    const result = analyze(
      ir("GAL22V10", [equation(24)], { arEquation: arEquation() })
    );
    expect(codesOf(result)).toEqual([40]);
  });
});
