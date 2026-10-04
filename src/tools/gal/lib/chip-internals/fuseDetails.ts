/**
 * What the fuse matrix says about one fuse or one product term.
 *
 * The internals view shows this on hover, and agents read it through
 * `gal_get_output`, so both take it from here.
 *
 * @module tools/gal/lib/chip-internals/fuseDetails
 */

import type { FuseCellInfo, FuseState, InputColumnInfo, OLMCDisplayInfo, ProductTermInfo } from "@/tools/gal/lib/chip-internals/chipInternalsTypes";
import { getSignalName } from "@/tools/gal/lib/chip-internals/layoutCalculator";

/** A fuse's state; 0 is intact, 1 is blown (see fusePathTracer.ts). Outside the matrix counts as blown. */
export function fuseState(fuseMatrix: readonly number[], numColumns: number, row: number, column: number): FuseState {
  const index = row * numColumns + column;
  if (index >= 0 && index < fuseMatrix.length) return fuseMatrix[index] === 0 ? "intact" : "blown";
  return "blown";
}

/** Everything the matrix says about the fuse at `row`, `column`. */
export function fuseCellInfo(
  fuseMatrix: readonly number[],
  numColumns: number,
  inputColumns: InputColumnInfo[],
  row: number,
  column: number,
): FuseCellInfo {
  const { name, isComplement } = getSignalName(column, inputColumns);
  return {
    row,
    column,
    state: fuseState(fuseMatrix, numColumns, row, column),
    fuseIndex: row * numColumns + column,
    signalName: name,
    isComplement,
  };
}

/**
 * Every product term of every OLMC. A term is active when its row has some
 * fuses blown and some intact: all intact is an unprogrammed row, all blown
 * a disabled one.
 */
export function productTermInfos(
  fuseMatrix: readonly number[],
  numColumns: number,
  olmcs: readonly OLMCDisplayInfo[],
  termExpressions?: ReadonlyMap<number, string>,
): ProductTermInfo[] {
  const terms: ProductTermInfo[] = [];
  for (const olmc of olmcs) {
    for (let termIndex = 0; termIndex < olmc.numProductTerms; termIndex++) {
      const globalRow = olmc.startRow + termIndex;
      let blown = false;
      let intact = false;
      for (let column = 0; column < numColumns; column++) {
        if (fuseState(fuseMatrix, numColumns, globalRow, column) === "intact") intact = true;
        else blown = true;
      }
      terms.push({
        olmcIndex: olmc.index,
        termIndex,
        globalRow,
        numFuses: numColumns,
        isActive: blown && intact,
        booleanExpression: termExpressions?.get(globalRow),
      });
    }
  }
  return terms;
}
