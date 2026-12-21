import { generate } from "@/tools/gal/lib/compiler/generator";
import {
  createInitialOLMCConfigs,
  getChipConfig,
  getPinToFuseMapping,
} from "@/tools/gal/lib/compiler/constants";
import type {
  CompilerIR,
  Equation,
  GalType,
  OLMCConfig,
  OperatingMode,
  PinReference,
  ProductTerm,
  Suffix,
} from "@/tools/gal/lib/compiler/types";

/**
 * The generator turns analyzed IR into the fuse matrix that gets burned. Its
 * two counter-intuitive rules are worth stating once:
 *
 *   - A fuse is written as 0 when the literal takes part in the term. The
 *     matrix starts filled with 1s (blown) and links are punched out as 0.
 *   - Each literal has two adjacent columns: the true form at `column` and
 *     the complement at `column + 1`.
 *
 * Column positions come from getPinToFuseMapping rather than being written
 * out here, so these tests pin the generator's placement rules and not a
 * second copy of the pinout tables.
 */

function ref(pinNumber: number, isNegated = false, name?: string): PinReference {
  return { name: name ?? `P${pinNumber}`, pinNumber, isNegated };
}

function term(...factors: PinReference[]): ProductTerm {
  return { type: "product_term", factors };
}

function equation(
  outputPin: number,
  options: { suffix?: Suffix; terms?: ProductTerm[]; single?: ProductTerm; line?: number } = {}
): Equation {
  return {
    output: ref(outputPin),
    suffix: options.suffix ?? null,
    expression: options.terms
      ? { type: "sum_of_products", terms: options.terms }
      : (options.single ?? term(ref(2))),
    line: options.line ?? 10,
  };
}

function ir(galType: GalType, equations: Equation[], extra: Partial<CompilerIR> = {}): CompilerIR {
  return { galType, signature: "", pins: [], equations, ...extra };
}

/** OLMC configs for `galType`, with the named indices overridden. */
function configs(
  galType: GalType,
  overrides: Record<number, Partial<OLMCConfig>> = {}
): OLMCConfig[] {
  const config = getChipConfig(galType);
  const olmcs = createInitialOLMCConfigs(
    config.numOLMCs + (config.pseudoOlmcs !== null ? 2 : 0)
  );
  for (const [index, patch] of Object.entries(overrides)) {
    Object.assign(olmcs[Number(index)], patch);
  }
  return olmcs;
}

/** The fuses of one matrix row, as a string of 0s and 1s. */
function row(galType: GalType, fuseMatrix: number[], rowIndex: number): string {
  const { numColumns } = getChipConfig(galType);
  return fuseMatrix.slice(rowIndex * numColumns, (rowIndex + 1) * numColumns).join("");
}

/** The column indices punched out (written 0) in one row. */
function linksIn(galType: GalType, fuseMatrix: number[], rowIndex: number): number[] {
  return [...row(galType, fuseMatrix, rowIndex)]
    .map((bit, column) => (bit === "0" ? column : -1))
    .filter((column) => column >= 0);
}

/** The column a pin's true form occupies, for the given chip and mode. */
function columnOf(galType: GalType, pin: number, mode?: OperatingMode): number {
  return getPinToFuseMapping(galType, mode)[pin - 1];
}

function codesOf(result: { errors: Array<{ code: number }> }): number[] {
  return result.errors.map((e) => e.code);
}

describe("generate - the signature", () => {
  it("encodes each character as eight bits, most significant first", () => {
    const { jedec } = generate(ir("GAL16V8", [], { signature: "A" }), configs("GAL16V8"), "MODE1");
    // 'A' is 0x41.
    expect(jedec.signature.slice(0, 8).join("")).toBe("01000001");
  });

  it("pads a short signature with NUL rather than leaving it undefined", () => {
    const { jedec } = generate(ir("GAL16V8", [], { signature: "A" }), configs("GAL16V8"), "MODE1");
    expect(jedec.signature.slice(8).every((bit) => bit === 0)).toBe(true);
  });

  it("keeps only the first eight characters, which is all the chip stores", () => {
    const long = generate(
      ir("GAL16V8", [], { signature: "ABCDEFGHIJK" }),
      configs("GAL16V8"),
      "MODE1"
    );
    const cut = generate(
      ir("GAL16V8", [], { signature: "ABCDEFGH" }),
      configs("GAL16V8"),
      "MODE1"
    );
    expect(long.jedec.signature).toEqual(cut.jedec.signature);
  });

  it("writes sixty-four bits for an empty signature", () => {
    const { jedec } = generate(ir("GAL16V8", []), configs("GAL16V8"), "MODE1");
    expect(jedec.signature).toHaveLength(64);
    expect(jedec.signature.every((bit) => bit === 0)).toBe(true);
  });
});

describe("generate - the mode bits", () => {
  it.each<[OperatingMode, number, number]>([
    ["MODE1", 1, 0],
    ["MODE2", 1, 1],
    ["MODE3", 0, 1],
  ])("writes SYN and AC0 for %s", (mode, synBit, ac0Bit) => {
    const { jedec } = generate(ir("GAL16V8", []), configs("GAL16V8"), mode);
    expect(jedec).toMatchObject({ synBit, ac0Bit });
  });

  it.each<GalType>(["GAL22V10", "GAL20RA10"])(
    "leaves the mode bits at zero on the %s, which has no mode",
    (galType) => {
      const { jedec } = generate(ir(galType, []), configs(galType));
      expect(jedec).toMatchObject({ synBit: 0, ac0Bit: 0 });
    }
  );
});

describe("generate - the polarity and architecture bits", () => {
  it("orders the XOR bits from the last OLMC to the first", () => {
    // The chip stores OLMC 0 in the highest bit position, so an active-high
    // output on OLMC 0 lands at index numOLMCs - 1.
    const { jedec } = generate(
      ir("GAL16V8", []),
      configs("GAL16V8", { 0: { pinType: "COMOUT", active: "HIGH" } }),
      "MODE1"
    );
    expect(jedec.xorBits.slice(0, 8)).toEqual([0, 0, 0, 0, 0, 0, 0, 1]);
  });

  it.each<OLMCConfig["pinType"]>(["COMOUT", "TRIOUT", "REGOUT"])(
    "sets the XOR bit for an active-high %s",
    (pinType) => {
      const { jedec } = generate(
        ir("GAL16V8", []),
        configs("GAL16V8", { 0: { pinType, active: "HIGH" } }),
        "MODE1"
      );
      expect(jedec.xorBits[7]).toBe(1);
    }
  );

  it("leaves the XOR bit clear for an active-low output", () => {
    const { jedec } = generate(
      ir("GAL16V8", []),
      configs("GAL16V8", { 0: { pinType: "COMOUT", active: "LOW" } }),
      "MODE1"
    );
    expect(jedec.xorBits[7]).toBe(0);
  });

  it("leaves the XOR bit clear for a pin used as an input, whatever its polarity", () => {
    // Polarity is meaningless on an input; a stray XOR bit would invert a pin
    // the design never drives.
    const { jedec } = generate(
      ir("GAL16V8", []),
      configs("GAL16V8", { 0: { pinType: "INPUT", active: "HIGH" } }),
      "MODE1"
    );
    expect(jedec.xorBits[7]).toBe(0);
  });

  it.each<OLMCConfig["pinType"]>(["INPUT", "TRIOUT"])(
    "sets the AC1 bit for a %s macrocell",
    (pinType) => {
      const { jedec } = generate(
        ir("GAL16V8", []),
        configs("GAL16V8", { 0: { pinType } }),
        "MODE2"
      );
      expect(jedec.ac1Bits[7]).toBe(1);
    }
  );

  it.each<OLMCConfig["pinType"]>(["COMOUT", "REGOUT", "NOTUSED"])(
    "leaves the AC1 bit clear for a %s macrocell",
    (pinType) => {
      const { jedec } = generate(
        ir("GAL16V8", []),
        configs("GAL16V8", { 0: { pinType } }),
        "MODE3"
      );
      expect(jedec.ac1Bits[7]).toBe(0);
    }
  );

  it("leaves AC1 clear on a chip with no architecture-control bits", () => {
    const { jedec } = generate(ir("GAL22V10", []), configs("GAL22V10", { 0: { pinType: "INPUT" } }));
    expect(jedec.ac1Bits.every((bit) => bit === 0)).toBe(true);
  });

  it("sets the S1 bit only on the chip that interleaves it", () => {
    const withS1 = generate(
      ir("GAL22V10", []),
      configs("GAL22V10", { 0: { pinType: "TRIOUT" } })
    );
    const withoutS1 = generate(
      ir("GAL16V8", []),
      configs("GAL16V8", { 0: { pinType: "TRIOUT" } }),
      "MODE2"
    );
    expect(withS1.jedec.s1Bits[9]).toBe(1);
    expect(withoutS1.jedec.s1Bits.every((bit) => bit === 0)).toBe(true);
  });
});

describe("generate - punching links into the matrix", () => {
  it("writes a participating literal as 0 and leaves the rest of the row at 1", () => {
    const { jedec } = generate(
      ir("GAL16V8", [equation(12, { single: term(ref(2)) })]),
      configs("GAL16V8", { 0: { pinType: "COMOUT" } }),
      "MODE1"
    );
    // OLMC 0 starts at row 56 and mode 1 has no enable row.
    expect(linksIn("GAL16V8", jedec.fuseMatrix, 56)).toEqual([columnOf("GAL16V8", 2, "MODE1")]);
  });

  it("uses the column after the true form for a negated literal", () => {
    const { jedec } = generate(
      ir("GAL16V8", [equation(12, { single: term(ref(2, true)) })]),
      configs("GAL16V8", { 0: { pinType: "COMOUT" } }),
      "MODE1"
    );
    expect(linksIn("GAL16V8", jedec.fuseMatrix, 56)).toEqual([
      columnOf("GAL16V8", 2, "MODE1") + 1,
    ]);
  });

  it("punches one link per factor of an AND term", () => {
    const { jedec } = generate(
      ir("GAL16V8", [equation(12, { single: term(ref(2), ref(3), ref(4)) })]),
      configs("GAL16V8", { 0: { pinType: "COMOUT" } }),
      "MODE1"
    );
    expect(linksIn("GAL16V8", jedec.fuseMatrix, 56)).toEqual(
      [2, 3, 4].map((pin) => columnOf("GAL16V8", pin, "MODE1")).sort((a, b) => a - b)
    );
  });

  it("gives each term of a sum its own row, in order", () => {
    const { jedec } = generate(
      ir("GAL16V8", [equation(12, { terms: [term(ref(2)), term(ref(3))] })]),
      configs("GAL16V8", { 0: { pinType: "COMOUT" } }),
      "MODE1"
    );
    expect(linksIn("GAL16V8", jedec.fuseMatrix, 56)).toEqual([columnOf("GAL16V8", 2, "MODE1")]);
    expect(linksIn("GAL16V8", jedec.fuseMatrix, 57)).toEqual([columnOf("GAL16V8", 3, "MODE1")]);
  });

  it("clears the rows of the OLMC that the equation did not fill", () => {
    // A leftover 1 in an unused row would OR an always-true term into the
    // output, so unused rows are zeroed rather than left blown.
    const { jedec } = generate(
      ir("GAL16V8", [equation(12, { single: term(ref(2)) })]),
      configs("GAL16V8", { 0: { pinType: "COMOUT" } }),
      "MODE1"
    );
    for (let rowIndex = 57; rowIndex < 64; rowIndex++) {
      expect(row("GAL16V8", jedec.fuseMatrix, rowIndex)).toMatch(/^0+$/);
    }
  });

  it("ignores VCC in a term, because ANDing with true changes nothing", () => {
    const { jedec } = generate(
      ir("GAL16V8", [equation(12, { single: term(ref(2), ref(20, false, "VCC")) })]),
      configs("GAL16V8", { 0: { pinType: "COMOUT" } }),
      "MODE1"
    );
    expect(linksIn("GAL16V8", jedec.fuseMatrix, 56)).toEqual([columnOf("GAL16V8", 2, "MODE1")]);
  });

  it("clears the row for a term that is GND alone, which can never be true", () => {
    const { jedec } = generate(
      ir("GAL16V8", [equation(12, { single: term(ref(10, false, "GND")) })]),
      configs("GAL16V8", { 0: { pinType: "COMOUT" } }),
      "MODE1"
    );
    expect(row("GAL16V8", jedec.fuseMatrix, 56)).toMatch(/^0+$/);
  });

  it("rejects GND used alongside other factors", () => {
    const result = generate(
      ir("GAL16V8", [equation(12, { single: term(ref(2), ref(10, false, "GND")) })]),
      configs("GAL16V8", { 0: { pinType: "COMOUT" } }),
      "MODE1"
    );
    expect(codesOf(result)).toEqual([28]);
  });

  it("ignores an equation for a pin with no macrocell", () => {
    const result = generate(
      ir("GAL16V8", [equation(2)]),
      configs("GAL16V8"),
      "MODE1"
    );
    expect(codesOf(result)).toEqual([]);
  });
});

describe("generate - where an equation's rows start", () => {
  it("starts at the OLMC's first row in mode 1, which has no enable term", () => {
    const { jedec } = generate(
      ir("GAL16V8", [equation(12)]),
      configs("GAL16V8", { 0: { pinType: "COMOUT" } }),
      "MODE1"
    );
    expect(linksIn("GAL16V8", jedec.fuseMatrix, 56)).not.toEqual([]);
  });

  it("reserves the first row for the enable term in mode 2", () => {
    const { jedec } = generate(
      ir("GAL16V8", [equation(12)]),
      configs("GAL16V8", { 0: { pinType: "TRIOUT" } }),
      "MODE2"
    );
    expect(linksIn("GAL16V8", jedec.fuseMatrix, 56)).toEqual([]);
    expect(linksIn("GAL16V8", jedec.fuseMatrix, 57)).not.toEqual([]);
  });

  it("puts an enable equation in that reserved first row", () => {
    const { jedec } = generate(
      ir("GAL16V8", [equation(12, { suffix: "E", single: term(ref(3)) })]),
      configs("GAL16V8", { 0: { pinType: "TRIOUT", triCon: "DEFINED" } }),
      "MODE2"
    );
    expect(linksIn("GAL16V8", jedec.fuseMatrix, 56)).toEqual([columnOf("GAL16V8", 3, "MODE2")]);
  });

  it("uses the first row for a registered output in mode 3, enabled by the /OE pin", () => {
    const { jedec } = generate(
      ir("GAL16V8", [equation(12)]),
      configs("GAL16V8", { 0: { pinType: "REGOUT" } }),
      "MODE3"
    );
    expect(linksIn("GAL16V8", jedec.fuseMatrix, 56)).not.toEqual([]);
  });

  it("still reserves the enable row for a tristate output in mode 3", () => {
    const { jedec } = generate(
      ir("GAL16V8", [equation(12)]),
      configs("GAL16V8", { 0: { pinType: "TRIOUT" } }),
      "MODE3"
    );
    expect(linksIn("GAL16V8", jedec.fuseMatrix, 56)).toEqual([]);
    expect(linksIn("GAL16V8", jedec.fuseMatrix, 57)).not.toEqual([]);
  });

  it("puts the output terms after the four control rows on the GAL20RA10", () => {
    // Every OLMC there carries its own .E, .CLK, .ARST and .APRST rows.
    const config = getChipConfig("GAL20RA10");
    const startRow = config.olmcRows[0];
    const { jedec } = generate(
      ir("GAL20RA10", [equation(14)]),
      configs("GAL20RA10", { 0: { pinType: "REGOUT", hasClock: true } })
    );
    expect(linksIn("GAL20RA10", jedec.fuseMatrix, startRow + 4)).not.toEqual([]);
  });

  it.each<[Suffix, number]>([
    ["E", 0],
    ["CLK", 1],
    ["ARST", 2],
    ["APRST", 3],
  ])("puts the .%s term in the OLMC's control row %d on the GAL20RA10", (suffix, offset) => {
    const config = getChipConfig("GAL20RA10");
    const startRow = config.olmcRows[0];
    const { jedec } = generate(
      ir("GAL20RA10", [equation(14, { suffix, single: term(ref(2)) })]),
      configs("GAL20RA10", {
        0: { pinType: "REGOUT", hasClock: true, hasARST: true, hasAPRST: true },
      })
    );
    expect(linksIn("GAL20RA10", jedec.fuseMatrix, startRow + offset)).toEqual([
      columnOf("GAL20RA10", 2),
    ]);
  });
});

describe("generate - a control equation beside the output's own", () => {
  // A control equation (.E, .CLK, .ARST, .APRST) is one row of its macrocell.
  // It used to clear every row after its own, as an output equation clears
  // the rows behind its last term: the rows after an enable are the output's
  // terms, so every tristate output that had an enable equation was burned
  // as constant false, whichever of the two equations came first.
  const CLEARED = "0".repeat(32);

  it.each<[string, Equation[]]>([
    ["the output first", [equation(12, { suffix: "T", terms: [term(ref(2)), term(ref(3))] }), equation(12, { suffix: "E", single: term(ref(4)) })]],
    ["the enable first", [equation(12, { suffix: "E", single: term(ref(4)) }), equation(12, { suffix: "T", terms: [term(ref(2)), term(ref(3))] })]],
  ])("keeps a tristate output's terms and its enable, written with %s", (_order, equations) => {
    const { jedec } = generate(ir("GAL16V8", equations), configs("GAL16V8", { 0: { pinType: "TRIOUT", triCon: "DEFINED" } }), "MODE2");
    const links = (rowIndex: number) => linksIn("GAL16V8", jedec.fuseMatrix, rowIndex);

    expect(links(56)).toEqual([columnOf("GAL16V8", 4, "MODE2")]);
    expect(links(57)).toEqual([columnOf("GAL16V8", 2, "MODE2")]);
    expect(links(58)).toEqual([columnOf("GAL16V8", 3, "MODE2")]);
    // The rows the output did not fill are still cleared, by the output's own equation.
    for (let rowIndex = 59; rowIndex < 64; rowIndex++) expect(row("GAL16V8", jedec.fuseMatrix, rowIndex)).toBe(CLEARED);
  });

  it("accepts an enable written as a sum of one term, and still leaves the output's rows alone", () => {
    const { jedec, errors } = generate(
      ir("GAL16V8", [equation(12, { suffix: "T", single: term(ref(2)) }), equation(12, { suffix: "E", terms: [term(ref(4))] })]),
      configs("GAL16V8", { 0: { pinType: "TRIOUT", triCon: "DEFINED" } }),
      "MODE2"
    );

    expect(errors).toEqual([]);
    expect(linksIn("GAL16V8", jedec.fuseMatrix, 57)).toEqual([columnOf("GAL16V8", 2, "MODE2")]);
  });

  describe("on the GAL20RA10, where each macrocell has four control rows", () => {
    const startRow = getChipConfig("GAL20RA10").olmcRows[0];
    const column = (pin: number) => columnOf("GAL20RA10", pin);
    const output = equation(14, { suffix: "R", terms: [term(ref(2)), term(ref(3))] });
    const controls: Equation[] = [
      equation(14, { suffix: "E", single: term(ref(4)) }),
      equation(14, { suffix: "CLK", single: term(ref(5)) }),
      equation(14, { suffix: "ARST", single: term(ref(6)) }),
      equation(14, { suffix: "APRST", single: term(ref(7)) }),
    ];
    const used = configs("GAL20RA10", { 0: { pinType: "REGOUT", triCon: "DEFINED", hasClock: true, hasARST: true, hasAPRST: true } });

    it.each<[string, Equation[]]>([
      ["the output first", [output, ...controls]],
      ["the output last", [...controls, output]],
      ["the controls in reverse", [...[...controls].reverse(), output]],
    ])("keeps all four control rows and the output's terms, written with %s", (_order, equations) => {
      const { jedec } = generate(ir("GAL20RA10", equations), used);
      const links = (offset: number) => linksIn("GAL20RA10", jedec.fuseMatrix, startRow + offset);

      expect([links(0), links(1), links(2), links(3)]).toEqual([[column(4)], [column(5)], [column(6)], [column(7)]]);
      expect([links(4), links(5)]).toEqual([[column(2)], [column(3)]]);
      // Rows 6 and 7 are the output's unused terms.
      const width = getChipConfig("GAL20RA10").numColumns;
      expect(row("GAL20RA10", jedec.fuseMatrix, startRow + 6)).toBe("0".repeat(width));
      expect(row("GAL20RA10", jedec.fuseMatrix, startRow + 7)).toBe("0".repeat(width));
    });
  });
});

describe("generate - product term limits", () => {
  it("accepts as many terms as the macrocell has output rows", () => {
    // Mode 1 gives all eight rows of the GAL16V8 macrocell to output terms.
    const result = generate(
      ir("GAL16V8", [
        equation(12, { terms: Array.from({ length: 8 }, (_, i) => term(ref(2 + (i % 6)))) }),
      ]),
      configs("GAL16V8", { 0: { pinType: "COMOUT" } }),
      "MODE1"
    );
    expect(codesOf(result)).toEqual([]);
  });

  it("rejects one term more than the macrocell has room for", () => {
    const result = generate(
      ir("GAL16V8", [
        equation(12, { terms: Array.from({ length: 9 }, (_, i) => term(ref(2 + (i % 6)))) }),
      ]),
      configs("GAL16V8", { 0: { pinType: "COMOUT" } }),
      "MODE1"
    );
    expect(codesOf(result)).toEqual([30]);
  });

  it("allows one term fewer in mode 2, where a row goes to the enable", () => {
    const eight = generate(
      ir("GAL16V8", [
        equation(12, { terms: Array.from({ length: 8 }, (_, i) => term(ref(2 + (i % 6)))) }),
      ]),
      configs("GAL16V8", { 0: { pinType: "TRIOUT" } }),
      "MODE2"
    );
    const seven = generate(
      ir("GAL16V8", [
        equation(12, { terms: Array.from({ length: 7 }, (_, i) => term(ref(2 + (i % 6)))) }),
      ]),
      configs("GAL16V8", { 0: { pinType: "TRIOUT" } }),
      "MODE2"
    );
    expect(codesOf(eight)).toEqual([30]);
    expect(codesOf(seven)).toEqual([]);
  });

  describe("in mode 3, where only a tristate output gives a row to its enable", () => {
    const terms = (count: number) => Array.from({ length: count }, (_, i) => term(ref(2 + (i % 6))));

    it("accepts eight terms for a registered output, which the /OE pin enables: all eight rows are its own", () => {
      // The limit was seven for every output outside mode 1, though a
      // registered output's terms start in the macrocell's first row: a
      // design with eight terms, which fits the part, was refused.
      const result = generate(ir("GAL16V8", [equation(12, { suffix: "R", terms: terms(8) })]), configs("GAL16V8", { 0: { pinType: "REGOUT" } }), "MODE3");

      expect(codesOf(result)).toEqual([]);
      for (let rowIndex = 56; rowIndex < 64; rowIndex++) expect(linksIn("GAL16V8", result.jedec.fuseMatrix, rowIndex)).toHaveLength(1);
    });

    it("still rejects a ninth", () => {
      const result = generate(ir("GAL16V8", [equation(12, { suffix: "R", terms: terms(9) })]), configs("GAL16V8", { 0: { pinType: "REGOUT" } }), "MODE3");

      expect(codesOf(result)).toEqual([30]);
    });

    it("allows a tristate output seven, its first row being the enable", () => {
      const tristate = configs("GAL16V8", { 0: { pinType: "TRIOUT" } });

      expect(codesOf(generate(ir("GAL16V8", [equation(12, { suffix: "T", terms: terms(8) })]), tristate, "MODE3"))).toEqual([30]);
      expect(codesOf(generate(ir("GAL16V8", [equation(12, { suffix: "T", terms: terms(7) })]), tristate, "MODE3"))).toEqual([]);
    });

    it("does the same on the GAL20V8", () => {
      const pin = getChipConfig("GAL20V8").firstOLMCPin;
      const registered = generate(ir("GAL20V8", [equation(pin, { suffix: "R", terms: terms(8) })]), configs("GAL20V8", { 0: { pinType: "REGOUT" } }), "MODE3");
      const tristate = generate(ir("GAL20V8", [equation(pin, { suffix: "T", terms: terms(8) })]), configs("GAL20V8", { 0: { pinType: "TRIOUT" } }), "MODE3");

      expect(codesOf(registered)).toEqual([]);
      expect(codesOf(tristate)).toEqual([30]);
    });
  });

  it("writes no fuses at all when the term count is rejected", () => {
    // Bailing out mid-write would leave a half-programmed macrocell.
    const { jedec } = generate(
      ir("GAL16V8", [
        equation(12, { terms: Array.from({ length: 9 }, (_, i) => term(ref(2 + (i % 6)))) }),
      ]),
      configs("GAL16V8", { 0: { pinType: "COMOUT" } }),
      "MODE1"
    );
    for (let rowIndex = 56; rowIndex < 64; rowIndex++) {
      expect(row("GAL16V8", jedec.fuseMatrix, rowIndex)).toMatch(/^1+$/);
    }
  });

  it.each<Suffix>(["E", "CLK", "ARST", "APRST"])(
    "rejects a .%s equation with more than one product term",
    (suffix) => {
      // A control row is a single term; an OR of two has nowhere to go.
      //
      // The code reported is 30, "Too many product terms for this output",
      // not the tailored 29, "Only one product term allowed (no OR) for .E,
      // .CLK, .ARST, .APRST, AR, SP". getMaxProductTerms returns 1 for a
      // control suffix and the count check runs first, so generateEquation's
      // own 29 branch cannot be reached. Pinned as it behaves; error 29 is
      // still reached for a multi-term AR or SP equation, covered below.
      const result = generate(
        ir("GAL20RA10", [
          equation(14, { suffix, terms: [term(ref(2)), term(ref(3))] }),
        ]),
        configs("GAL20RA10", {
          0: { pinType: "REGOUT", hasClock: true, hasARST: true, hasAPRST: true },
        })
      );
      expect(codesOf(result)).toEqual([30]);
    }
  );

  it("accepts a single-term control equation written as a sum", () => {
    const result = generate(
      ir("GAL20RA10", [equation(14, { suffix: "CLK", terms: [term(ref(2))] })]),
      configs("GAL20RA10", { 0: { pinType: "REGOUT", hasClock: true } })
    );
    expect(codesOf(result)).toEqual([]);
  });
});

describe("generate - pins reserved by the operating mode", () => {
  it.each<[OperatingMode, number, number]>([
    ["MODE2", 12, 20],
    ["MODE2", 19, 20],
    ["MODE3", 1, 26],
    ["MODE3", 11, 26],
  ])("rejects pin %2$d as an input in %1$s", (mode, pin, code) => {
    const result = generate(
      ir("GAL16V8", [equation(13, { single: term(ref(pin)) })]),
      configs("GAL16V8", { 1: { pinType: mode === "MODE3" ? "REGOUT" : "TRIOUT" } }),
      mode
    );
    expect(codesOf(result)).toEqual([code]);
  });

  it("accepts pin 1 as an input in mode 1, where it is not the clock", () => {
    const result = generate(
      ir("GAL16V8", [equation(13, { single: term(ref(1)) })]),
      configs("GAL16V8", { 1: { pinType: "COMOUT" } }),
      "MODE1"
    );
    expect(codesOf(result)).toEqual([]);
  });

  it("reports the line of the equation that used the reserved pin", () => {
    const result = generate(
      ir("GAL16V8", [equation(13, { single: term(ref(11)), line: 17 })]),
      configs("GAL16V8", { 1: { pinType: "REGOUT" } }),
      "MODE3"
    );
    expect(result.errors[0].line).toBe(17);
  });
});

describe("generate - unused macrocells", () => {
  it.each<OLMCConfig["pinType"]>(["NOTUSED", "INPUT"])(
    "clears every row of a %s macrocell",
    (pinType) => {
      const { jedec } = generate(
        ir("GAL16V8", []),
        configs("GAL16V8", { 0: { pinType } }),
        "MODE1"
      );
      for (let rowIndex = 56; rowIndex < 64; rowIndex++) {
        expect(row("GAL16V8", jedec.fuseMatrix, rowIndex)).toMatch(/^0+$/);
      }
    }
  );

  it("leaves a driven macrocell's untouched rows blown, not cleared", () => {
    const { jedec } = generate(
      ir("GAL16V8", []),
      configs("GAL16V8", { 0: { pinType: "COMOUT" } }),
      "MODE1"
    );
    expect(row("GAL16V8", jedec.fuseMatrix, 56)).toMatch(/^1+$/);
  });

  it("clears the control rows a used GAL20RA10 macrocell did not define", () => {
    const config = getChipConfig("GAL20RA10");
    const startRow = config.olmcRows[0];
    const { jedec } = generate(
      ir("GAL20RA10", [equation(14)]),
      configs("GAL20RA10", { 0: { pinType: "REGOUT", hasClock: true } })
    );
    // The clock is defined, so its row survives; reset and preset are cleared.
    expect(row("GAL20RA10", jedec.fuseMatrix, startRow + 2)).toMatch(/^0+$/);
    expect(row("GAL20RA10", jedec.fuseMatrix, startRow + 3)).toMatch(/^0+$/);
  });
});

describe("generate - the GAL22V10 asynchronous reset and synchronous preset", () => {
  const pseudoTerm = (line = 20): Equation => ({
    output: ref(24),
    suffix: null,
    expression: term(ref(2)),
    line,
  });

  it("puts the AR term in the AR pseudo-OLMC's row", () => {
    const config = getChipConfig("GAL22V10");
    const { jedec } = generate(
      ir("GAL22V10", [], { arEquation: pseudoTerm() }),
      configs("GAL22V10", { 10: { pinType: "COMOUT" } })
    );
    expect(linksIn("GAL22V10", jedec.fuseMatrix, config.olmcRows[10])).toEqual([
      columnOf("GAL22V10", 2),
    ]);
  });

  it("puts the SP term in the SP pseudo-OLMC's row", () => {
    const config = getChipConfig("GAL22V10");
    const { jedec } = generate(
      ir("GAL22V10", [], { spEquation: pseudoTerm() }),
      configs("GAL22V10", { 11: { pinType: "COMOUT" } })
    );
    expect(linksIn("GAL22V10", jedec.fuseMatrix, config.olmcRows[11])).toEqual([
      columnOf("GAL22V10", 2),
    ]);
  });

  it("clears the AR and SP rows when the design defines neither", () => {
    // A blown AR row would reset the whole part on every input combination.
    const config = getChipConfig("GAL22V10");
    const { jedec } = generate(ir("GAL22V10", []), configs("GAL22V10"));
    expect(row("GAL22V10", jedec.fuseMatrix, config.olmcRows[10])).toMatch(/^0+$/);
    expect(row("GAL22V10", jedec.fuseMatrix, config.olmcRows[11])).toMatch(/^0+$/);
  });

  it("takes the single term when the AR equation is written as a sum of one", () => {
    const config = getChipConfig("GAL22V10");
    const { jedec } = generate(
      ir("GAL22V10", [], {
        arEquation: { ...pseudoTerm(), expression: { type: "sum_of_products", terms: [term(ref(2))] } },
      }),
      configs("GAL22V10", { 10: { pinType: "COMOUT" } })
    );
    expect(linksIn("GAL22V10", jedec.fuseMatrix, config.olmcRows[10])).toEqual([
      columnOf("GAL22V10", 2),
    ]);
  });

  it.each<["arEquation" | "spEquation", string]>([
    ["arEquation", "AR"],
    ["spEquation", "SP"],
  ])("rejects a multi-term %2$s equation, which has one row", (key) => {
    const result = generate(
      ir("GAL22V10", [], {
        [key]: {
          ...pseudoTerm(),
          expression: { type: "sum_of_products", terms: [term(ref(2)), term(ref(3))] },
        },
      }),
      configs("GAL22V10")
    );
    expect(codesOf(result)).toEqual([29]);
  });

  it("does not run the AR and SP pass on a chip without them", () => {
    const result = generate(ir("GAL16V8", []), configs("GAL16V8"), "MODE1");
    expect(codesOf(result)).toEqual([]);
  });
});
