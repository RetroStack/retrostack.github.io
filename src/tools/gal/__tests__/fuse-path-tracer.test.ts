/**
 * Fuse path tracer - the engine behind the chip-internals tooltips.
 *
 * Builds a GAL16V8 fuse matrix by hand. JEDEC polarity: 0 is an intact link and
 * 1 is blown, so an unprogrammed row is all 1s and a programmed term writes 0s
 * for the literals it uses.
 *
 * These helpers used to say the opposite, and so did the tracer, so the two
 * agreed with each other and disagreed with the compiler. The last case in this
 * file exists to stop that happening again: it goes through the real compiler
 * and a recorded golden rather than through a hand-built matrix, so an inversion
 * cannot be self-consistent.
 */
import {
  traceActivePaths,
  getActiveFuseIndices,
  getActiveRows,
  formatOLMCEquation,
} from "@/tools/gal/lib/chip-internals/fusePathTracer";
import { getChipConfig, getOLMCRowMapping } from "@/tools/gal/lib/compiler/constants";
import { getInputColumns } from "@/tools/gal/lib/chip-internals/layoutCalculator";
import { compile } from "@/tools/gal/lib/compiler/index";
import { readFileSync } from "fs";
import path from "path";
import type { JedecData } from "@/tools/gal/lib/compiler/types";
import type { InputColumnInfo } from "@/tools/gal/lib/chip-internals/chipInternalsTypes";

const GAL = "GAL16V8" as const;
const config = getChipConfig(GAL);
const rowMapping = getOLMCRowMapping(GAL);

const INPUTS: InputColumnInfo[] = [
  { pinNumber: 2, pinName: "A", trueColumn: 0, complementColumn: 1, isFeedback: false },
  { pinNumber: 3, pinName: "B", trueColumn: 4, complementColumn: 5, isFeedback: false },
];

/**
 * A blank device, then program rows into it.
 *
 * JEDEC polarity: **0 is an intact link, 1 is blown**. An unprogrammed device is
 * therefore all 1s, and programming a term writes 0s for the literals that take
 * part in it.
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
  const fuseMatrix = new Array(config.logicSize).fill(1);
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

describe("traceActivePaths", () => {
  it("reads a programmed term's inputs and builds its Boolean expression", () => {
    const row = rowMapping[0];
    const jedec = makeJedec((m) => programRow(m, row, [0, 5])); // A and /B
    const [olmc0] = traceActivePaths(GAL, undefined, jedec, INPUTS);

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
    const traced = traceActivePaths(GAL, undefined, jedec, INPUTS);

    for (const olmc of traced) {
      expect(olmc.activeTerms).toHaveLength(0);
      expect(olmc.sumOfProducts).toBe("0");
    }
  });

  it("joins multiple programmed terms into a sum of products", () => {
    const startRow = rowMapping[0];
    const jedec = makeJedec((m) => {
      programRow(m, startRow, [0]); // A
      programRow(m, startRow + 1, [4]); // B
    });
    const [olmc0] = traceActivePaths(GAL, undefined, jedec, INPUTS);

    expect(olmc0.activeTerms).toHaveLength(2);
    expect(olmc0.sumOfProducts).toBe("A + B");
  });

  it("wraps active-low outputs in a complement", () => {
    const row = rowMapping[0];
    // OLMC 1 is active high, so OLMC 0 is left low.
    const jedec = makeJedec((m) => programRow(m, row, [0]), [1]);
    const traced = traceActivePaths(GAL, undefined, jedec, INPUTS);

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
    const traced = traceActivePaths(GAL, undefined, jedec, INPUTS);

    expect(traced[0].isActiveHigh).toBe(true);
    expect(traced[config.numOLMCs - 1].isActiveHigh).toBe(false);
  });
});

describe("active-path summaries", () => {
  it("collects exactly the fuses and rows on active paths", () => {
    const row = rowMapping[1];
    const jedec = makeJedec((m) => programRow(m, row, [0, 4]));
    const traced = traceActivePaths(GAL, undefined, jedec, INPUTS);

    expect(getActiveRows(traced)).toEqual(new Set([row]));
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
    const traced = traceActivePaths(GAL, undefined, jedec, INPUTS);

    expect(formatOLMCEquation(traced[0], "OUT")).toBe("OUT = A * /B\n       + B");
    expect(formatOLMCEquation(traced[1], "OTHER")).toBe("OTHER = 0");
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
      path.join(__dirname, "compiler", "fixtures", "simple-gates-gal16v8.pld"),
      "utf8",
    );

    const result = compile(source);
    expect(result.success).toBe(true);
    if (!result.success) return;

    const inputColumns = getInputColumns("GAL16V8", result.mode, result.pinInfo);
    const traced = traceActivePaths("GAL16V8", result.mode, result.jedec, inputColumns);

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
