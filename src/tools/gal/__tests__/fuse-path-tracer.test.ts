/**
 * Fuse path tracer - the engine behind the chip-internals tooltips.
 *
 * Builds a GAL16V8 fuse matrix by hand: an unprogrammed row is all-intact
 * (every input connected - the constant-0 unused state), a programmed term
 * keeps only its wanted inputs intact.
 */
import {
  traceActivePaths,
  getActiveFuseIndices,
  getActiveRows,
  formatOLMCEquation,
} from "@/tools/gal/lib/chip-internals/fusePathTracer";
import { getChipConfig, getOLMCRowMapping } from "@/tools/gal/lib/compiler/constants";
import type { JedecData } from "@/tools/gal/lib/compiler/types";
import type { InputColumnInfo } from "@/tools/gal/lib/chip-internals/chipInternalsTypes";

const GAL = "GAL16V8" as const;
const config = getChipConfig(GAL);
const rowMapping = getOLMCRowMapping(GAL);

const INPUTS: InputColumnInfo[] = [
  { pinNumber: 2, pinName: "A", trueColumn: 0, complementColumn: 1, isFeedback: false },
  { pinNumber: 3, pinName: "B", trueColumn: 4, complementColumn: 5, isFeedback: false },
];

/** All fuses intact (the unprogrammed state), then blow rows selectively. */
function makeJedec(program: (matrix: number[]) => void, xorBits: number[] = []): JedecData {
  const fuseMatrix = new Array(config.logicSize).fill(1);
  program(fuseMatrix);
  return { fuseMatrix, xorBits, signature: [], ac1Bits: [], ptBits: [] } as unknown as JedecData;
}

/** Program one row: blow everything, keep the given columns intact. */
function programRow(matrix: number[], row: number, intactColumns: number[]) {
  for (let col = 0; col < config.numColumns; col++) {
    matrix[row * config.numColumns + col] = intactColumns.includes(col) ? 1 : 0;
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
    // xorBits[0] = 0 -> active low
    const jedec = makeJedec((m) => programRow(m, row, [0]), [0]);
    const [olmc0] = traceActivePaths(GAL, undefined, jedec, INPUTS);

    expect(olmc0.isActiveHigh).toBe(false);
    expect(olmc0.finalExpression).toBe("/(A)");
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
