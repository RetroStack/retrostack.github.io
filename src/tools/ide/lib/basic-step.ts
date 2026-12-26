/**
 * Stepping one BASIC line, as the debugger's Step does while the BASIC Debug
 * panel is in front, and the BASIC Debug gutter's breakpoints as the machine
 * is told of them.
 *
 * @module tools/ide/lib/basic-step
 */

import { getDialect } from "@/tools/ide/lib/core/basic/dialects";
import type { WorkerCommand } from "@/tools/ide/lib/core/emulator/worker/protocol";
import type { BasicSourceMapEntry } from "@/tools/ide/lib/types/basic";
import { PANEL_IDS } from "@/tools/ide/lib/default-layout";
import { useDebuggerStore } from "@/tools/ide/store/debugger-store";
import { useEditorStore } from "@/tools/ide/store/editor-store";

/** The command that runs to the next BASIC line, or null without a dialect or a compiled program. */
export function basicStepCommand(basicDialect: string | null, basicSourceMap: BasicSourceMapEntry[] | null): WorkerCommand | null {
  const dialect = basicDialect ? getDialect(basicDialect) : undefined;
  if (!dialect || !basicSourceMap) return null;
  return {
    type: "stepBasicLine",
    lineNumberAddress: dialect.currentLineNumberAddress,
    lineNumbers: basicSourceMap.map((e) => e.basicLineNumber),
  };
}

/**
 * What Step does right now, for the toolbar's button and for F11 alike: the
 * command for one BASIC line while the BASIC Debug panel is in front of a
 * BASIC program that is in the machine, or null for an instruction.
 */
export function basicStepInFront(): WorkerCommand | null {
  const { activeDebugPanel, basicSourceMap } = useDebuggerStore.getState();
  const { editorMode, basicDialect } = useEditorStore.getState();
  if (activeDebugPanel !== PANEL_IDS.BASIC_DEBUG || editorMode !== "basic") return null;
  return basicStepCommand(basicDialect, basicSourceMap);
}

/**
 * The gutter's breakpoints as the machine is told of them: the enabled
 * lines, and the cell the dialect keeps its current line in. With no BASIC
 * there are none, which takes away any the machine had.
 */
export function basicBreakpointsCommand(basicDialect: string | null, breakpoints: readonly { lineNumber: number; enabled: boolean }[]): WorkerCommand {
  const dialect = basicDialect ? getDialect(basicDialect) : undefined;
  if (!dialect) return { type: "setBasicBreakpoints", lineNumberAddress: 0, lines: [] };
  return {
    type: "setBasicBreakpoints",
    lineNumberAddress: dialect.currentLineNumberAddress,
    lines: breakpoints.filter((breakpoint) => breakpoint.enabled).map((breakpoint) => breakpoint.lineNumber),
  };
}
