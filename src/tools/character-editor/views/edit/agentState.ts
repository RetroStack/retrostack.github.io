/**
 * What the editor page gives its agent tools: the editor hook, the library,
 * the view state it owns, and its own handlers, each as its button or dialog
 * runs it, without the navigation that follows.
 *
 * @module tools/character-editor/views/edit/agentState
 */

import { formatCount } from "@/core/lib/utils/formatting";
import { AgentToolError } from "@/core/agent/lib/registry";
import type { AgentConfirmation } from "@/core/agent/lib/types";
import type { UseCharacterEditorResult } from "@/tools/character-editor/hooks/useCharacterEditor";
import type { UseNotesResult } from "@/tools/character-editor/hooks/useNotes";
import type { UseSnapshotsResult } from "@/tools/character-editor/hooks/useSnapshots";
import type { CustomColors } from "@/tools/character-editor/lib/data/colorPresets";
import type { RestoredSnapshot, SnapshotRestorePlan } from "@/tools/character-editor/lib/snapshotRestore";
import type { Character, CharacterSet, SerializedCharacterSet } from "@/tools/character-editor/lib/types";

export type OverlayMode = "stretch" | "pixel" | "side-by-side";
export type CharacterMove = "next" | "previous" | "page-up" | "page-down" | "first" | "last";

export interface EditAgentState {
  /** The set as last saved; the editor holds the changes. */
  characterSet: CharacterSet | null;
  editor: UseCharacterEditorResult;
  library: { characterSets: SerializedCharacterSet[]; loading: boolean };
  view: {
    zoom: number;
    setZoom(zoom: number): void;
    zoomToFit(): void;
    colors: CustomColors;
    setColors(colors: CustomColors): void;
    overlay: CharacterSet | null;
    setOverlay(set: CharacterSet | null): void;
    overlayMode: OverlayMode;
    setOverlayMode(mode: OverlayMode): void;
  };
  /** The arrow keys, Page Up and Down, Home and End. */
  navigate: Record<CharacterMove, () => void>;
  snapshots: UseSnapshotsResult;
  notes: UseNotesResult;
  /** Unsaved changes kept from an earlier visit, which the page asks about. */
  recovery: { pending: boolean; discard(): void };
  /** The open set as a file in Files. */
  file: {
    /** Why Save cannot write over it, or null: locked or deleted there since it was opened. */
    saveRefusal: string | null;
    /** Where Save As starts: beside the open set. Undefined where the set's file is not known. */
    folder: string | undefined;
    /** The folder a path names, as Files spells it, or null for none. */
    folderAt(path: string): string | null;
  };
  actions: {
    save(): Promise<boolean>;
    /** Save As: a copy under `name`, in `folder` or the tool's own. */
    saveAs(name: string, folder?: string): Promise<string | null>;
    updateMetadata(updates: Partial<CharacterSet["metadata"]>): Promise<boolean>;
    duplicate(name: string): Promise<string | null>;
    remove(): Promise<boolean>;
    reset(): void;
    clearHistory(): void;
    recover(): void;
    deleteCharacters(): void;
    addPastedCharacters(characters: Character[]): void;
    createSnapshot(name: string): Promise<boolean>;
    /** Restore all or some of a snapshot's characters; answers what was done, or null with no set open. */
    applySnapshot(restored: RestoredSnapshot, indices: Set<number>, name: string): SnapshotRestorePlan | null;
    renameSnapshot(id: string, name: string): Promise<boolean>;
    deleteSnapshot(id: string): Promise<boolean>;
  };
  /** What the page asks before leaving with unsaved changes. */
  leaveWarning: AgentConfirmation;
  push(href: string): void;
}

/** The open set, or why there is none. */
export function openSet(state: EditAgentState): CharacterSet {
  if (!state.characterSet) throw new AgentToolError("conflict", "No character set is open.");
  return state.characterSet;
}

/** Refuse an index past the set's last character. */
export function checkIndices(state: EditAgentState, indices: Iterable<number>, what = "character") {
  const count = state.editor.characters.length;
  for (const index of indices) {
    if (index >= count) throw new AgentToolError("invalid-input", `There is no ${what} ${index}; the set has ${formatCount(count, "character")}, 0 to ${count - 1}.`);
  }
}

/** The selected indices, in order. */
export const selection = (state: EditAgentState) => [...state.editor.selectedIndices].sort((a, b) => a - b);
