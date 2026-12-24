/**
 * Agent history bindings
 *
 * What an editor's undo history looks like to an agent, and one move through
 * it. The Character and the Binary ROM Editor each wrote these out, alike to
 * the letter but for their tool names.
 *
 * @module core/agent/lib/history
 */
import { AgentToolError } from "@/core/agent/lib/registry";
import type { HistoryTimelineEntry } from "@/core/editor/lib/types";

/** The part of an editor these bindings use. */
export interface EditorHistory {
  history: readonly HistoryTimelineEntry[];
  historyIndex: number;
  canUndo: boolean;
  canRedo: boolean;
  undo: () => void;
  redo: () => void;
  jumpToHistory: (index: number) => void;
}

/** The history as a get_history tool returns it: where the editor stands, and every step with its label and time. */
export function describeHistory({ history, historyIndex, canUndo, canRedo }: Pick<EditorHistory, "history" | "historyIndex" | "canUndo" | "canRedo">) {
  return {
    current: historyIndex,
    canUndo,
    canRedo,
    steps: history.map((entry, index) => ({ index, label: entry.label, at: new Date(entry.timestamp).toISOString() })),
  };
}

/**
 * One move through the history: undo, redo, or a jump to a step. Returns
 * where the editor stands afterwards. `editor` reads the editor as it is at
 * that moment; it is asked again inside the commit and after it, because the
 * move replaces what it read before.
 *
 * @param listTool The tool that lists the steps, named when a jump has no index.
 */
export function moveHistory(
  editor: () => EditorHistory,
  { action, index }: { action: "undo" | "redo" | "jump"; index?: number },
  ctx: { commit<T>(fn: () => T): T },
  listTool: string,
) {
  const { canUndo, canRedo, history } = editor();
  if (action === "jump") {
    if (index === undefined) throw new AgentToolError("invalid-input", `jump needs an index (${listTool}).`);
    if (index >= history.length) throw new AgentToolError("invalid-input", `There are ${history.length} steps; the last is ${history.length - 1}.`);
    ctx.commit(() => editor().jumpToHistory(index));
  } else if (action === "undo") {
    if (!canUndo) throw new AgentToolError("conflict", "There is nothing to undo.");
    ctx.commit(() => editor().undo());
  } else {
    if (!canRedo) throw new AgentToolError("conflict", "There is nothing to redo.");
    ctx.commit(() => editor().redo());
  }
  const after = editor();
  return { current: after.historyIndex, label: after.history[after.historyIndex]?.label };
}
