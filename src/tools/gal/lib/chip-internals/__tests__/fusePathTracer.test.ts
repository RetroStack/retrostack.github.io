/**
 * Fuse path tracer - the engine behind the chip-internals tooltips.
 *
 * Builds a GAL16V8 fuse matrix by hand. JEDEC polarity: 0 is an intact link and
 * 1 is blown, so a programmed term writes 0s for the literals it uses and 1s
 * everywhere else. A row of all 0s wires every input in with its complement
 * and is never true, which is how the compiler leaves a row a design does not
 * use; a row of all 1s has nothing wired in and is always true.
 *
 * These helpers used to say the opposite, and so did the tracer, so the two
 * agreed with each other and disagreed with the compiler. The last case in this
 * file exists to stop that happening again: it goes through the real compiler
 * and a recorded golden rather than through a hand-built matrix, so an inversion
 * cannot be self-consistent.
 */
import {
  traceActivePaths,
  tracePseudoTerms,
  getActiveFuseIndices,
  formatOLMCEquation,
} from "@/tools/gal/lib/chip-internals/fusePathTracer";
import { EXAMPLES } from "@/tools/gal/lib/examples";
import { createInitialOLMCConfigs, getChipConfig, getOLMCRowMapping } from "@/tools/gal/lib/compiler/constants";
import { getInputColumns } from "@/tools/gal/lib/chip-internals/layoutCalculator";
import { compile } from "@/tools/gal/lib/compiler/compile";
import { readFileSync } from "fs";
import path from "path";
import type { JedecData, OLMCConfig } from "@/tools/gal/lib/compiler/types";
import type { InputColumnInfo } from "@/tools/gal/lib/chip-internals/chipInternalsTypes";

const GAL = "GAL16V8" as const;
const config = getChipConfig(GAL);
const rowMapping = getOLMCRowMapping(GAL);

const INPUTS: InputColumnInfo[] = [
  { pinNumber: 2, pinName: "A", trueColumn: 0, complementColumn: 1, isFeedback: false },
  { pinNumber: 3, pinName: "B", trueColumn: 4, complementColumn: 5, isFeedback: false },
];

/**
 * Every row cleared, as the compiler leaves the rows a design does not use,
 * then program rows into it.
 *
 * JEDEC polarity: **0 is an intact link, 1 is blown**. Programming a term
 * writes 0s for the literals that take part in it and 1s for the rest.
 *
 * These helpers used to have it the other way round — `fill(1)` labelled "all
 * fuses intact", and `programRow` writing 1 for the intact columns. That matched
 * the inverted read in `fusePathTracer.ts`, so the suite passed while the
 * Internals tab reported the complement of every term. Confirmed against a
 * golden rather than against the code: `simple-gates-gal16v8.pld` contains
 * `W = A * B * C` — three literals — and its recorded `.jed` emits
 * `*L0256 01011101111111111111111111111111`, which has exactly three 0s.
 */
function makeJedec(program: (matrix: number[]) => void, activeHighOlmcs?: number[]): JedecData {
  const fuseMatrix = new Array(config.logicSize).fill(0);
  program(fuseMatrix);
  return {
    fuseMatrix,
    xorBits: makeXorBits(activeHighOlmcs),
    signature: [],
    ac1Bits: [],
    ptBits: [],
  } as unknown as JedecData;
}

/**
 * XOR (polarity) bits, stored the way the generator stores them.
 *
 * `generator.ts:227` writes OLMC `i` at `numOLMCs - 1 - i` — back to front,
 * because that is the order the JEDEC file lists them in. Passing `undefined`
 * leaves the array empty, which the tracer reads as active high.
 */
function makeXorBits(activeHighOlmcs?: number[]): number[] {
  if (activeHighOlmcs === undefined) return [];
  const bits = new Array(config.numOLMCs).fill(0);
  for (const olmcIndex of activeHighOlmcs) {
    bits[config.numOLMCs - 1 - olmcIndex] = 1;
  }
  return bits;
}

/** Program one row: everything blown (1) except the given columns, kept intact (0). */
function programRow(matrix: number[], row: number, intactColumns: number[]) {
  for (let col = 0; col < config.numColumns; col++) {
    matrix[row * config.numColumns + col] = intactColumns.includes(col) ? 0 : 1;
  }
}

/**
 * Eight combinational outputs in mode 1, where a macrocell's every row is a
 * term of its output: the hand-built cases below put their terms in a
 * macrocell's first row.
 */
const OUTPUTS: OLMCConfig[] = createInitialOLMCConfigs(config.numOLMCs).map((olmc) => ({ ...olmc, pinType: "COMOUT" }));
const trace = (jedec: JedecData) => traceActivePaths(GAL, "MODE1", jedec, INPUTS, OUTPUTS);

describe("traceActivePaths", () => {
  it("reads a programmed term's inputs and builds its Boolean expression", () => {
    const row = rowMapping[0];
    const jedec = makeJedec((m) => programRow(m, row, [0, 5])); // A and /B
    const [olmc0] = trace(jedec);

    expect(olmc0.activeTerms).toHaveLength(1);
    const term = olmc0.activeTerms[0];
    expect(term.globalRow).toBe(row);
    expect(term.booleanExpression).toBe("A * /B");
    expect(term.activeInputs).toEqual([
      { column: 0, signalName: "A", isComplement: false },
      { column: 5, signalName: "B", isComplement: true },
    ]);
  });

  it("treats all-intact rows as unused, not as gigantic product terms", () => {
    const jedec = makeJedec(() => {});
    const traced = trace(jedec);

    for (const olmc of traced) {
      expect(olmc.activeTerms).toHaveLength(0);
      expect(olmc.sumOfProducts).toBe("0");
    }
  });

  it("treats a row with no link left as a term that is always true, not as an unused one", () => {
    // Nothing is wired into it, so the AND of nothing is true: this is `OUT = VCC`.
    const row = rowMapping[0];
    const jedec = makeJedec((m) => programRow(m, row, []));
    const [olmc0, olmc1] = trace(jedec);

    expect(olmc0.activeTerms.map((term) => [term.globalRow, term.booleanExpression])).toEqual([[row, "1"]]);
    expect(olmc0.sumOfProducts).toBe("1");
    expect(formatOLMCEquation(olmc0, "OUT")).toBe("OUT = 1");
    expect(olmc1.sumOfProducts).toBe("0");
  });

  it("reads the first row as the enable where the macrocell has one, and leaves it out of the sum", () => {
    const start = rowMapping[0];
    const jedec = makeJedec((m) => {
      programRow(m, start, [5]); // enable: /B
      programRow(m, start + 1, [0]); // the output: A
    });
    const tristate = OUTPUTS.map((olmc) => ({ ...olmc, pinType: "TRIOUT" as const }));
    const [olmc0] = traceActivePaths(GAL, "MODE2", jedec, INPUTS, tristate);

    expect(olmc0.sumOfProducts).toBe("A");
    expect(olmc0.controlTerms.map((term) => [term.control, term.globalRow, term.booleanExpression])).toEqual([["E", start, "/B"]]);
    // In mode 1 the same fuses are two terms of the output.
    expect(trace(jedec)[0].sumOfProducts).toBe("/B + A");
  });

  it("joins multiple programmed terms into a sum of products", () => {
    const startRow = rowMapping[0];
    const jedec = makeJedec((m) => {
      programRow(m, startRow, [0]); // A
      programRow(m, startRow + 1, [4]); // B
    });
    const [olmc0] = trace(jedec);

    expect(olmc0.activeTerms).toHaveLength(2);
    expect(olmc0.sumOfProducts).toBe("A + B");
  });

  it("wraps active-low outputs in a complement", () => {
    const row = rowMapping[0];
    // OLMC 1 is active high, so OLMC 0 is left low.
    const jedec = makeJedec((m) => programRow(m, row, [0]), [1]);
    const traced = trace(jedec);

    expect(traced[0].isActiveHigh).toBe(false);
    expect(traced[0].finalExpression).toBe("/(A)");
    expect(traced[1].isActiveHigh).toBe(true);
  });

  it("reads each OLMC's own polarity bit, not another pin's", () => {
    // The bits are stored back to front, so reading them straight reports the
    // polarity of the OLMC at the mirrored index — the defect that made
    // `W = A * B * C` render as `/(C * B * A)`.
    const jedec = makeJedec((m) => {
      programRow(m, rowMapping[0], [0]);
      programRow(m, rowMapping[config.numOLMCs - 1], [0]);
    }, [0]);
    const traced = trace(jedec);

    expect(traced[0].isActiveHigh).toBe(true);
    expect(traced[config.numOLMCs - 1].isActiveHigh).toBe(false);
  });
});

describe("active-path summaries", () => {
  it("collects exactly the fuses on active paths", () => {
    const row = rowMapping[1];
    const jedec = makeJedec((m) => programRow(m, row, [0, 4]));
    const traced = trace(jedec);

    expect(getActiveFuseIndices(traced, config.numColumns)).toEqual(
      new Set([row * config.numColumns, row * config.numColumns + 4]),
    );
  });

  it("formats OLMC equations for display", () => {
    const startRow = rowMapping[0];
    const jedec = makeJedec((m) => {
      programRow(m, startRow, [0, 5]);
      programRow(m, startRow + 1, [4]);
    });
    const traced = trace(jedec);

    expect(formatOLMCEquation(traced[0], "OUT")).toBe("OUT = A * /B\n       + B");
    expect(formatOLMCEquation(traced[1], "OTHER")).toBe("OTHER = 0");
  });

  it("formats an output with no term by its polarity: never true, inverted, is always true", () => {
    // OLMC 1 is active high and OLMC 0 is left active low; neither has a term.
    const traced = trace(makeJedec(() => {}, [1]));

    expect(formatOLMCEquation(traced[1], "HIGH")).toBe("HIGH = 0");
    expect(formatOLMCEquation(traced[0], "LOW")).toBe("LOW = 1");
  });
});


/**
 * The tracer against the real compiler, not a hand-built matrix.
 *
 * This is the case that would have caught the inversion. Both the tracer and
 * this file's helpers had the polarity backwards in the same direction, so every
 * hand-built test agreed with the broken code. Compiling a fixture and reading
 * the equation back out grounds the assertion in what the compiler actually
 * emits — and that output is itself pinned byte-for-byte by golden.test.ts.
 */
describe("traceActivePaths against a compiled design", () => {
  it("reads back the equation the source declared", () => {
    const source = readFileSync(
      path.join(__dirname, "..", "..", "compiler", "__tests__", "fixtures", "simple-gates-gal16v8.pld"),
      "utf8",
    );

    const result = compile(source);
    expect(result.success).toBe(true);
    if (!result.success) return;

    const inputColumns = getInputColumns("GAL16V8", result.mode, result.pinInfo);
    const traced = traceActivePaths("GAL16V8", result.mode, result.jedec, inputColumns, result.olmcConfigs);

    // OLMC index to pin name, the same way `getOLMCDisplayInfos` does it — the
    // tracer works in OLMC indices and knows nothing about names.
    const olmcFor = (pinName: string) => {
      const pin = result.pinInfo.find((p) => p.name === pinName);
      expect(pin?.olmcIndex).toBeDefined();
      return traced[pin!.olmcIndex!];
    };

    // The fixture declares `W = A * B * C` and `/X = D * E`.
    //
    // Literals come out in AND-array column order rather than source order, so
    // W reads back as `C * B * A`. That is the tracer reading the silicon, not
    // the source text, and is left as it is.
    //
    // Three literals, and the right three. Before the fix this came back as a
    // 29-literal complement listing every signal NOT in the term — the NC pins
    // and a self-reference to W included.
    expect(formatOLMCEquation(olmcFor("W"), "W")).toBe("W = C * B * A");

    // And the polarity belongs to this pin: `/X` is declared inverted, W is not.
    expect(formatOLMCEquation(olmcFor("X"), "X")).toBe("X = /(D * E)");
  });
});

/**
 * The first row of most macrocells is not a term of the output: it is the
 * output's enable, and on the GAL20RA10 the first four rows are the enable,
 * the clock, the reset and the preset. They were read as terms and ORed into
 * the output, so `Y1.T = B` with `Y1.E = /A` was reported as `Y1 = /A + B`.
 * And a term with nothing wired into it, which is always true, was read as
 * one that is not there, so `Y = VCC` was reported as `Y = 0`.
 */
describe("traceActivePaths on control rows and constant terms", () => {
  function traceOf(source: string) {
    const result = compile(source);
    if (!result.success) throw new Error(result.errors.map((error) => error.message).join("; "));
    const traced = traceActivePaths(result.galType, result.mode, result.jedec, getInputColumns(result.galType, result.mode, result.pinInfo), result.olmcConfigs);
    const olmc = (pinName: string) => traced[result.pinInfo.find((pin) => pin.name === pinName)!.olmcIndex!];
    return { equation: (pinName: string) => formatOLMCEquation(olmc(pinName), pinName), olmc };
  }
  const fixture = (slug: string) => readFileSync(path.join(__dirname, "..", "..", "compiler", "__tests__", "fixtures", `${slug}.pld`), "utf8");

  it("keeps a tristate output's enable out of its equation", () => {
    const { equation, olmc } = traceOf(fixture("tristate-outputs-gal16v8"));

    expect(equation("Y1")).toBe("Y1 = B");
    expect(equation("Y2")).toBe("Y2 = C\n       + D");
    expect(equation("Y3")).toBe("Y3 = /G");
    // The enable is still read, as what it is.
    expect(olmc("Y1").controlTerms.map((term) => [term.control, term.booleanExpression])).toEqual([["E", "/A"]]);
    expect(olmc("Y3").controlTerms.map((term) => [term.control, term.booleanExpression])).toEqual([["E", "E * F"]]);
    // Y2 has no enable equation: its enable row is left always true, and is no term to report.
    expect(olmc("Y2").controlTerms).toEqual([]);
  });

  it("keeps the enable, clock, reset and preset of a GAL20RA10 macrocell out of its equation", () => {
    const { equation, olmc } = traceOf(fixture("gal20ra10-example"));

    expect(equation("Y1")).toBe("Y1 = D1");
    expect(olmc("Y1").controlTerms.map((term) => term.control)).toEqual(["E", "CLK", "ARST", "APRST"]);
    expect(olmc("Y1").controlTerms.map((term) => term.globalRow)).toEqual([0, 1, 2, 3].map((offset) => olmc("Y1").activeTerms[0]!.globalRow - 4 + offset));
    expect(equation("Y4")).toBe("Y4 = /D1\n       + /D2");
    expect(olmc("Y4").controlTerms.map((term) => [term.control, term.booleanExpression])).toEqual([["E", "/Enable2"]]);
  });

  it("keeps the enable of a GAL22V10 output out of its equation", () => {
    const { equation, olmc } = traceOf(fixture("gal22v10-example"));

    expect(olmc("Y1").activeTerms.map((term) => term.booleanExpression)).toEqual(["A * B"]);
    expect(olmc("Y1").controlTerms.map((term) => [term.control, term.booleanExpression])).toEqual([["E", "Enable1"]]);
    expect(olmc("Y4").activeTerms).toHaveLength(3);
    expect(equation("Y3")).toMatch(/^Y3 = /);
    expect(olmc("Y3").activeTerms).toHaveLength(1);
  });

  it("reads a registered output's first row as a term in mode 3, where the /OE pin enables it", () => {
    // Q0.R has two terms and Q3.R five; the first of each sits in the macrocell's first row.
    const { olmc } = traceOf(fixture("4-bit-counter-gal16v8"));

    expect(olmc("Q0").activeTerms).toHaveLength(2);
    expect(olmc("Q3").activeTerms).toHaveLength(5);
    expect(olmc("Q0").activeTerms[0]!.termIndex).toBe(0);
    expect(olmc("Q0").controlTerms).toEqual([]);
  });

  it("reads a term with nothing wired into it as true", () => {
    const source = ["GAL16V8", "Const", "", "A  B  C  D  E  F  G  H  I  GND", "J  NC NC NC NC NC NC Z  Y  VCC", "", "Y = VCC", "Z = A + VCC", "", "DESCRIPTION", ""].join("\n");
    const { equation } = traceOf(source);

    expect(equation("Y")).toBe("Y = 1");
    expect(equation("Z")).toBe("Z = A\n       + 1");
  });

  it("reads a term that is GND as one that is not there", () => {
    const source = ["GAL16V8", "Const", "", "A  B  C  D  E  F  G  H  I  GND", "J  NC NC NC NC NC NC NC Y  VCC", "", "Y = GND", "", "DESCRIPTION", ""].join("\n");

    expect(traceOf(source).equation("Y")).toBe("Y = 0");
  });
});

/*
 * The GAL22V10 has two terms that are no output's: AR resets every register
 * at once and SP presets them on the clock. The tracer went through the ten
 * macrocells and stopped, so the two rows had no expression anywhere.
 */
describe("tracePseudoTerms", () => {
  const traced = (source: string) => {
    const result = compile(source);
    if (!result.success) throw new Error("the fixture does not compile");
    return tracePseudoTerms(result.galType, result.jedec, getInputColumns(result.galType, result.mode, result.pinInfo));
  };
  const V10 = EXAMPLES.find((example) => example.galType === "GAL22V10")!.code;

  it("reads the AR and SP equations back from their rows, the first and the last of the matrix", () => {
    expect(traced(V10).map((term) => [term.control, term.globalRow, term.booleanExpression])).toEqual([
      ["AR", 0, "F * AsyncRe"],
      ["SP", 131, "SyncPre"],
    ]);
  });

  it("lists neither where no equation wrote them", () => {
    expect(traced(V10.replace("AR    = F * AsyncRe", "").replace("SP    = SyncPre", ""))).toEqual([]);
    // One of the two alone.
    expect(traced(V10.replace("SP    = SyncPre", "")).map((term) => term.control)).toEqual(["AR"]);
  });

  it("has none to trace on a device without them", () => {
    expect(traced(EXAMPLES[0].code)).toEqual([]);
  });
});
