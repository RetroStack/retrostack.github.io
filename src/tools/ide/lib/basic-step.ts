/**
 * Stepping one BASIC line, as the debugger's Step does while the BASIC Debug
 * panel is in front.
 *
 * @module tools/ide/lib/basic-step
 */

import { getDialect } from "@/tools/ide/lib/core/basic/dialects";
import type { WorkerCommand } from "@/tools/ide/lib/core/emulator/worker/protocol";
import type { BasicSourceMapEntry } from "@/tools/ide/lib/types/basic";

/** The command that runs to the next BASIC line, or null without a dialect or a compiled program. */
export function basicStepCommand(basicDialect: string | null, basicSourceMap: BasicSourceMapEntry[] | null): WorkerCommand | null {
  const dialect = basicDialect ? getDialect(basicDialect) : undefined;
  if (!dialect || !basicSourceMap) return null;
  return {
    type: "stepBasicLine",
    linePointerAddress: dialect.currentLinePointerAddress,
    sourceMap: basicSourceMap.map((e) => ({
      lineNumber: e.basicLineNumber,
      address: e.memoryAddress,
    })),
  };
}
