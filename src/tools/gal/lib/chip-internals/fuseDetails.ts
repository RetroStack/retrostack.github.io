/**
 * What the fuse matrix says about one fuse or one product term.
 *
 * The internals view shows this on hover, and agents read it through
 * `gal_get_output`, so both take it from here.
 *
 * @module tools/gal/lib/chip-internals/fuseDetails
 */

import type { FuseCellInfo, FuseState, InputColumnInfo, OLMCDisplayInfo, ProductTermInfo, PseudoTermInfo } from "@/tools/gal/lib/chip-internals/chipInternalsTypes";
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
 * Every product term of every OLMC. A row with every link intact is never
 * true, which is how an unused row is left; any other row of the output is a
 * term in use, the row with no link left included, which is always true
 * (`Y = VCC`). A control row (the enable; on the GAL20RA10 the clock, reset
 * and preset too) is marked as one, and is in use when an equation wrote it:
 * left with no link, it is the enable nobody defined.
 *
 * `pseudoTerms` are the device's own rows that are no macrocell's (the
 * GAL22V10's AR and SP). They follow the macrocells' rows, each marked with
 * what it is, and are in use on the same terms as a control row.
 */
export function productTermInfos(
  fuseMatrix: readonly number[],
  numColumns: number,
  olmcs: readonly OLMCDisplayInfo[],
  termExpressions?: ReadonlyMap<number, string>,
  pseudoTerms: readonly PseudoTermInfo[] = [],
): ProductTermInfo[] {
  /** Whether a row has a link blown, and one kept. */
  const links = (globalRow: number) => {
    let blown = false;
    let intact = false;
    for (let column = 0; column < numColumns; column++) {
      if (fuseState(fuseMatrix, numColumns, globalRow, column) === "intact") intact = true;
      else blown = true;
    }
    return { blown, intact };
  };
  const terms: ProductTermInfo[] = [];
  for (const olmc of olmcs) {
    for (let termIndex = 0; termIndex < olmc.numProductTerms; termIndex++) {
      const globalRow = olmc.startRow + termIndex;
      const { blown, intact } = links(globalRow);
      const control = olmc.controlRows[termIndex];
      terms.push({
        olmcIndex: olmc.index,
        termIndex,
        globalRow,
        isActive: control ? blown && intact : blown,
        booleanExpression: termExpressions?.get(globalRow),
        ...(control && { control }),
      });
    }
  }
  for (const pseudo of pseudoTerms) {
    const { blown, intact } = links(pseudo.row);
    terms.push({ olmcIndex: pseudo.index, termIndex: 0, globalRow: pseudo.row, isActive: blown && intact, booleanExpression: termExpressions?.get(pseudo.row), control: pseudo.role });
  }
  return terms;
}
