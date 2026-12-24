import { getChipConfig, getPinToFuseMapping } from "@/tools/gal/lib/compiler/constants";
import { compile } from "@/tools/gal/lib/compiler/compile";
import type { CompileResult } from "@/tools/gal/lib/compiler/types";

/**
 * Reading a compiled design back out of its fuse matrix, in the words of its
 * source. A recorded JEDEC file says what the compiler wrote; this says what
 * the chip would compute, which is how a recorded file that held a fault was
 * told from one that did not.
 */

/** A source compiled; one that does not compile fails the test with what the compiler said about it. */
export function compiled(source: string, name = "the source"): CompileResult {
  const result = compile(source);
  if (!result.success) {
    throw new Error(`${name} failed to compile:\n${result.errors.map((error) => `line ${error.line}: ${error.message}`).join("\n")}`);
  }
  return result;
}

/** The fuses of one row of an output pin's macrocell; `offset` counts from the macrocell's first row. */
function rowOf(result: CompileResult, pin: number, offset: number): number[] {
  const { numColumns, olmcRows, firstOLMCPin } = getChipConfig(result.galType);
  const start = (olmcRows[pin - firstOLMCPin] + offset) * numColumns;
  return result.jedec.fuseMatrix.slice(start, start + numColumns);
}

/** The literals ANDed in that row, as a source writes them ("A", "/B"), in pin order. None is a term that is always true. */
export function rowLiterals(result: CompileResult, pin: number, offset: number): string[] {
  const fuses = rowOf(result, pin, offset);
  const columns = getPinToFuseMapping(result.galType, result.mode);
  return result.pinInfo.flatMap(({ number, name }) => {
    const column = columns[number - 1];
    if (column < 0) return [];
    return [...(fuses[column] === 0 ? [name] : []), ...(fuses[column + 1] === 0 ? [`/${name}`] : [])];
  });
}

/** Whether that row has every link intact: a term that is never true, which is how an unused row is left. */
export function rowIsCleared(result: CompileResult, pin: number, offset: number): boolean {
  return rowOf(result, pin, offset).every((fuse) => fuse === 0);
}
