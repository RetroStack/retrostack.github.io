"use client";

/**
 * useSchematicFileOps
 *
 * New, Open and Save. Open reads a file through the saved-schematic reader
 * and replaces the whole document only once the runtime has accepted the
 * circuit; New and Open share one reset so they cannot drift apart; Save
 * writes a circuit by default and a snapshot (with runtime state) on
 * request. Needs the runtime, every document collection with its setter or
 * replacer, the selection/highlight/probe resets and the version bump.
 */

import { useCallback, useMemo, type Dispatch, type MutableRefObject, type SetStateAction } from "react";
import { downloadText } from "@/core/lib/downloadFile";
import type {
  CompositePin,
  Decoration,
  DecorationId,
  DeviceId,
  DevicePosition,
  GroupId,
  HighlightedConnection,
  Junction,
  JunctionId,
  LoadResult,
  SelectionGroup,
  SavedSchematic,
  SavedSniffer,
  SelectionTarget,
  Sniffer,
  SnifferId,
  WireId,
  WireSegment,
} from "@/tools/logic/lib/types";
import type { UseLogicRuntimeReturn } from "@/tools/logic/hooks/useLogicRuntime";
import { deserializeDecorations } from "@/tools/logic/lib/schematic-parser";
import { buildSavedSchematic, parseSavedSchematic } from "@/tools/logic/lib/saved-schematic";
import { nextIdFrom } from "@/tools/logic/lib/id-generators";
import { errorMessage } from "@/core/lib/errors";

export interface UseSchematicFileOpsReturn {
  newSchematic: () => void;
  /** Open a file in place of the document. Never throws; the outcome is the result. */
  loadSchematic: (file: File) => Promise<LoadResult>;
  /** Download the document as a circuit, or with `includeState` as a snapshot. */
  saveSchematic: (options?: { includeState?: boolean }) => void;
  /**
   * The whole document as a value, and the inverse.
   *
   * Save and Open were already a capture/restore pair; undo needs the same pair
   * without a file in the middle, so they are named and exported rather than
   * left inline. Using these means undo restores exactly what Open would - one
   * definition of "the whole document", not two that can drift.
   */
  captureDocument: (options?: { includeState?: boolean }) => SavedSchematic;
  applyDocument: (saved: SavedSchematic) => void;
  /**
   * Put a document from a recovery copy on the sheet. Unlike Open it is not a
   * saved state: the sheet then has unsaved work, and Undo takes it back.
   * Throws when the runtime will not take the circuit, with the sheet as it was.
   */
  recoverDocument: (saved: SavedSchematic) => void;
}

export interface UseSchematicFileOpsDeps {
  runtime: UseLogicRuntimeReturn;
  incrementSchematicVersion: () => void;
  positions: Map<DeviceId, DevicePosition>;
  setPositions: Dispatch<SetStateAction<Map<DeviceId, DevicePosition>>>;
  wires: Map<WireId, WireSegment>;
  setWires: Dispatch<SetStateAction<Map<WireId, WireSegment>>>;
  nextWireId: number;
  setNextWireId: Dispatch<SetStateAction<number>>;
  nextWireIdRef: MutableRefObject<number>;
  junctions: Map<JunctionId, Junction>;
  nextJunctionId: number;
  replaceJunctions: (junctions: Map<JunctionId, Junction>, nextId: number) => void;
  decorations: Map<DecorationId, Decoration>;
  nextDecorationId: number;
  replaceDecorations: (decorations: Map<DecorationId, Decoration>, nextId: number) => void;
  groups: Map<GroupId, SelectionGroup>;
  setGroups: Dispatch<SetStateAction<Map<GroupId, SelectionGroup>>>;
  nextGroupId: number;
  setNextGroupId: Dispatch<SetStateAction<number>>;
  setSelection: (target: SelectionTarget) => void;
  setHighlightedPin: (pin: CompositePin | null) => void;
  setHighlightedConnection: (connection: HighlightedConnection | null) => void;
  resetProbes: () => void;
  /** Keep the probes on pins for which this holds: what Undo and Redo do with them. */
  keepProbes: (has: (target: CompositePin) => boolean) => void;
  /** The debug sniffers, which Save writes. */
  sniffers: Map<SnifferId, Sniffer>;
  /** Put a file's sniffers on the sheet in place of the ones there: what Open does. */
  restoreSniffers: (saved: readonly SavedSniffer[]) => void;
  /**
   * Called when New or Open has put another document on the sheet, in the same
   * update as the document itself. Not called for undo and redo, which put
   * back a document that may never have been in a file.
   */
  onDocumentReplaced: () => void;
  /** Ends whatever gesture is in progress; it belongs to the document being replaced. */
  cancelInteractions: () => void;
}


export function useSchematicFileOps({
  runtime,
  incrementSchematicVersion,
  positions,
  setPositions,
  wires,
  setWires,
  nextWireId,
  setNextWireId,
  nextWireIdRef,
  junctions,
  nextJunctionId,
  replaceJunctions,
  decorations,
  nextDecorationId,
  replaceDecorations,
  groups,
  setGroups,
  nextGroupId,
  setNextGroupId,
  setSelection,
  setHighlightedPin,
  setHighlightedConnection,
  resetProbes,
  keepProbes,
  sniffers,
  restoreSniffers,
  onDocumentReplaced,
  cancelInteractions,
}: UseSchematicFileOpsDeps): UseSchematicFileOpsReturn {
  /**
   * Reset every piece of document state to empty.
   *
   * Shared by New and Open so the two cannot drift apart - the reason Open was
   * able to leave the runtime holding the previous circuit is that it had its
   * own, shorter idea of what "start from nothing" meant.
   *
   * The debug probes are not document state. New and Open drop them, since
   * they point at devices of the circuit thrown away; Undo and Redo, which
   * also come through here, keep the ones whose pin is still there.
   */
  const resetDocumentState = useCallback(() => {
    setPositions(new Map());
    setWires(new Map());
    replaceJunctions(new Map(), 0);
    replaceDecorations(new Map(), 0);
    setGroups(new Map());
    setNextWireId(0);
    nextWireIdRef.current = 0;
    setNextGroupId(0);
    setSelection(null);
    // Highlights point at devices of the old circuit.
    setHighlightedPin(null);
    setHighlightedConnection(null);
    // So does a gesture in progress. Undo, Redo and Open are keys on the
    // window and run in the middle of one: a wire begun at a device that the
    // undo then took away was added on the next click, and the file saved
    // after that would not open.
    cancelInteractions();
  }, [cancelInteractions, setPositions, setWires, replaceJunctions, replaceDecorations, setGroups, setNextWireId, nextWireIdRef, setNextGroupId, setSelection, setHighlightedPin, setHighlightedConnection]);

  const newSchematic = useCallback(() => {
    resetDocumentState();
    resetProbes();
    // clear(), not reset(): reset only returns pins to their power-on values
    // and leaves every device in place, so the canvas looked empty while the
    // runtime still held the old circuit - and the next save wrote it back out.
    runtime.clearRuntime();
    incrementSchematicVersion();
    onDocumentReplaced();
  }, [runtime, resetDocumentState, resetProbes, incrementSchematicVersion, onDocumentReplaced]);

  /**
   * Replace every document collection from a saved document.
   *
   * Every collection is assigned, not merged: a document that omits a section
   * means that section is empty, not "keep whatever was on screen". Shared by
   * Open and by undo/redo, so the two cannot disagree about what restoring
   * means. The caller is responsible for having loaded the runtime first —
   * Open does that before this point precisely so a bad file changes nothing.
   */
  const applyDocumentState = useCallback((saved: SavedSchematic) => {
    resetDocumentState();

    const posMap = new Map<DeviceId, DevicePosition>();
    for (const [id, pos] of Object.entries(saved.positions)) {
      posMap.set(id as DeviceId, pos);
    }
    setPositions(posMap);

    const wireMap = new Map(saved.wires.map((wire): [WireId, WireSegment] => [wire.id, wire]));
    setWires(wireMap);
    const wireIdValue = nextIdFrom(wireMap.keys(), "W", saved.nextWireId);
    setNextWireId(wireIdValue);
    nextWireIdRef.current = wireIdValue;

    const junctionMap = new Map(saved.junctions.map((junction): [JunctionId, Junction] => [junction.id, junction]));
    replaceJunctions(junctionMap, nextIdFrom(junctionMap.keys(), "J", saved.nextJunctionId));

    const decorationMap = deserializeDecorations(saved.decorations);
    replaceDecorations(decorationMap, nextIdFrom(decorationMap.keys(), "R", saved.nextDecorationId));

    const groupMap = new Map(saved.groups.map((group): [GroupId, SelectionGroup] => [group.id, group]));
    setGroups(groupMap);
    setNextGroupId(nextIdFrom(groupMap.keys(), "G", saved.nextGroupId));

    incrementSchematicVersion();
  }, [resetDocumentState, setPositions, setWires, setNextWireId, nextWireIdRef, replaceJunctions, replaceDecorations, setGroups, setNextGroupId, incrementSchematicVersion]);

  /**
   * Open a file. The reader refuses anything it cannot load whole, and the
   * runtime is built before any editor state is touched, so a failure leaves
   * the document on screen exactly as it was. The outcome - including why a
   * file was refused - is returned for the UI to report, never logged here.
   */
  const loadSchematic = useCallback(async (file: File): Promise<LoadResult> => {
    const fileName = file.name;
    let text: string;
    try {
      text = await file.text();
    } catch (err) {
      return { ok: false, fileName, error: "The file could not be read", detail: errorMessage(err) };
    }

    // The parser refuses malformed files via its result; a throw would break
    // this function's "never throws" contract and silently swallow the load,
    // so any escape is converted into the same refusal shape.
    let parsed: ReturnType<typeof parseSavedSchematic>;
    try {
      parsed = parseSavedSchematic(text);
    } catch (err) {
      return { ok: false, fileName, error: "The file could not be loaded", detail: errorMessage(err) };
    }
    if (!parsed.success) {
      return { ok: false, fileName, error: parsed.error };
    }
    const { document: saved, migratedFrom } = parsed.data;

    try {
      runtime.loadRuntime(saved.runtime);
    } catch (err) {
      return { ok: false, fileName, error: "The circuit could not be loaded", detail: errorMessage(err) };
    }

    // Past this point the load cannot fail, so it is safe to replace the
    // document wholesale.
    applyDocumentState(saved);
    // The file's sniffers, in place of the ones that pointed at the old circuit
    restoreSniffers(saved.sniffers ?? []);
    onDocumentReplaced();
    return { ok: true, fileName, kind: saved.kind, migratedFrom };
  }, [runtime, applyDocumentState, restoreSniffers, onDocumentReplaced]);

  /**
   * Download the document. By default it is a circuit: the runtime is saved
   * without state and opens at power-on values. With `includeState` it is a
   * snapshot that also carries every device's pin values, internal state and
   * the tick count, and opening it resumes where it was saved.
   */
  /** The current document as a value. `includeState` also captures runtime state. */
  const captureDocument = useCallback((options?: { includeState?: boolean }): SavedSchematic => {
    const includeState = options?.includeState ?? false;
    return buildSavedSchematic({
      kind: includeState ? "snapshot" : "circuit",
      runtime: runtime.runtime.serialize({ includeState }),
      positions,
      wires,
      junctions,
      decorations,
      groups,
      nextWireId,
      nextJunctionId,
      nextDecorationId,
      nextGroupId,
      // A sniffer outlives the device it was set on, and a file that named
      // a pin its circuit does not have would not open.
      sniffers: [...sniffers.values()].filter(({ target }) => Object.hasOwn(runtime.runtime.getDeviceLayout(target.deviceId)?.pins ?? {}, target.pinName)),
    });
  }, [runtime, positions, wires, nextWireId, junctions, nextJunctionId, decorations, nextDecorationId, groups, nextGroupId, sniffers]);

  /**
   * Put a captured document back, runtime included.
   *
   * Undo has to restore the circuit as well as the drawing: a step that removed
   * a device changed what the runtime holds, and rebuilding only the editor
   * state would leave a schematic whose picture and simulation disagreed.
   */
  const applyDocument = useCallback((saved: SavedSchematic) => {
    runtime.loadRuntime(saved.runtime);
    applyDocumentState(saved);
    // The probes on a pin the circuit put back still has are still the user's.
    keepProbes(({ deviceId, pinName }) => Object.hasOwn(runtime.runtime.getDeviceLayout(deviceId)?.pins ?? {}, pinName));
  }, [runtime, applyDocumentState, keepProbes]);

  const recoverDocument = useCallback((saved: SavedSchematic) => {
    runtime.loadRuntime(saved.runtime);
    applyDocumentState(saved);
    restoreSniffers(saved.sniffers ?? []);
  }, [runtime, applyDocumentState, restoreSniffers]);

  const saveSchematic = useCallback((options?: { includeState?: boolean }) => {
    const includeState = options?.includeState ?? false;
    const saved = captureDocument({ includeState });
    const json = JSON.stringify(saved, null, 2);
    downloadText(json, includeState ? "schematic-snapshot.json" : "schematic.json", "application/json");
  }, [captureDocument]);

  return useMemo<UseSchematicFileOpsReturn>(
    () => ({ newSchematic, loadSchematic, saveSchematic, captureDocument, applyDocument, recoverDocument }),
    [newSchematic, loadSchematic, saveSchematic, captureDocument, applyDocument, recoverDocument],
  );
}
