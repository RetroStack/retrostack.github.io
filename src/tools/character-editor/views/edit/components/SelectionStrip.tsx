"use client";

import type { UseDrawingToolsResult } from "@/tools/character-editor/hooks/useDrawingTools";

/** What the strip needs of the drawing tools: the selection, and what can be done with it. */
type SelectionTools = Pick<
  UseDrawingToolsResult,
  | "state"
  | "copyToClipboard"
  | "cutSelection"
  | "pasteFromClipboard"
  | "clearSelectionArea"
  | "fillSelection"
  | "invertSelection"
  | "cancelSelection"
  | "cancelMove"
  | "commitMove"
  | "hasClipboard"
>;

const QUIET = "px-3 py-1 rounded text-gray-400 hover:text-white hover:bg-gray-700/50 transition-colors touch-target disabled:opacity-40 disabled:hover:bg-transparent disabled:hover:text-gray-400";

/**
 * The strip above the canvas while pixels are selected.
 *
 * It had one button, Dismiss. Copy, Cut, Paste and Delete were keys only, so
 * a selection made by touch could be moved and nothing else; filling and
 * inverting it were written and offered nowhere. Each action is one step to
 * undo, and leaves the pixels selected for the next.
 */
export function SelectionStrip({ tools }: { tools: SelectionTools }) {
  const { selection, pendingMove } = tools.state;
  if (!selection) return null;
  const moving = pendingMove && (pendingMove.offset.row !== 0 || pendingMove.offset.col !== 0);

  return (
    <div
      role="toolbar"
      aria-label="Selection"
      className="flex flex-wrap items-center gap-x-2 gap-y-1 px-4 py-1.5 bg-retro-navy/90 backdrop-blur-sm border-b border-retro-grid/30 text-xs"
    >
      {moving ? (
        <>
          <span className="text-gray-400">Moving selection:</span>
          <span className="text-retro-cyan">
            ({pendingMove.offset.col >= 0 ? "+" : ""}
            {pendingMove.offset.col},{pendingMove.offset.row >= 0 ? "+" : ""}
            {pendingMove.offset.row})
          </span>
          <div className="flex-1" />
          <button type="button" onClick={tools.cancelMove} className={QUIET}>
            Cancel
          </button>
          <button type="button" onClick={tools.commitMove} className="px-3 py-1 rounded bg-retro-cyan/20 text-retro-cyan hover:bg-retro-cyan/30 transition-colors touch-target">
            Confirm
          </button>
        </>
      ) : (
        <>
          <span className="text-gray-400">Selection active</span>
          <div className="flex-1" />
          <button type="button" onClick={tools.copyToClipboard} className={QUIET}>
            Copy
          </button>
          <button type="button" onClick={tools.cutSelection} className={QUIET}>
            Cut
          </button>
          <button type="button" onClick={tools.pasteFromClipboard} disabled={!tools.hasClipboard()} className={QUIET}>
            Paste
          </button>
          <button type="button" onClick={tools.clearSelectionArea} className={QUIET}>
            Clear
          </button>
          <button type="button" onClick={tools.fillSelection} className={QUIET}>
            Fill
          </button>
          <button type="button" onClick={tools.invertSelection} className={QUIET}>
            Invert
          </button>
          <button type="button" onClick={tools.cancelSelection} className={QUIET}>
            Dismiss
          </button>
        </>
      )}
    </div>
  );
}
