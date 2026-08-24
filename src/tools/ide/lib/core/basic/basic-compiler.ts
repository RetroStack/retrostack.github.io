/**
 * BASIC compiler service — high-level entry point for compiling BASIC source.
 * Analogous to src/tools/ide/lib/assembler-service.ts for assembly.
 */

import type { BasicCompileResult } from "@/tools/ide/lib/types/basic";
import { getDialect } from "./dialects";
import { tokenize } from "./tokenizer";

/**
 * Compile BASIC source for a given dialect.
 *
 * @param source    Raw BASIC source text
 * @param dialectId Dialect ID (e.g. "trs80-l2", "trs80-l1")
 * @returns Compilation result with binary, source map, and system patches
 */
export function compileBasic(source: string, dialectId: string): BasicCompileResult {
  const dialect = getDialect(dialectId);
  if (!dialect) {
    return {
      success: false,
      binary: new Uint8Array(0),
      loadAddress: 0,
      sourceMap: [],
      errors: [{ message: `Unknown BASIC dialect: ${dialectId}`, line: 0, severity: "error" }],
      systemPatches: [],
    };
  }

  return tokenize(source, dialect);
}
