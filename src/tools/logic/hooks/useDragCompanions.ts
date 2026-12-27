"use client";

/**
 * The rest of the selection, in a drag on one of several selected items.
 *
 * The canvas takes hold of them when the drag begins, moves them by as much
 * as the dragged item each time it moves, and puts them back if the drag is
 * cancelled. `lib/drag-companions.ts` says what they are and how they move.
 */

import { useCallback, useMemo, useRef } from "react";
import { gatherCompanions, moveCompanions, restoreCompanions, type CompanionSheet, type DragCompanions } from "@/tools/logic/lib/drag-companions";
import { useSchematicDocument, useSchematicRuntime, useSchematicSelection } from "@/tools/logic/lib/SchematicContext";
import type { SchematicDocumentSlice, SchematicRuntimeSlice } from "@/tools/logic/hooks/useSchematicState";
import type { DecorationId, DeviceId } from "@/tools/logic/lib/types";

/** The sheet as the companions of a drag are moved on it. */
export function companionSheet(
  document: Pick<SchematicDocumentSlice, "positions" | "decorations" | "getWiresConnectedToDevice" | "setDevicePosition" | "updateWirePoints" | "updateDecoration">,
  runtime: SchematicRuntimeSlice["runtime"],
): CompanionSheet {
  return {
    positions: document.positions,
    decorations: document.decorations,
    wiresOf: document.getWiresConnectedToDevice,
    layoutOf: (deviceId) => runtime.runtime.getDeviceLayout(deviceId),
    setDevicePosition: document.setDevicePosition,
    setWirePoints: document.updateWirePoints,
    updateDecoration: document.updateDecoration,
  };
}

export interface UseDragCompanionsReturn {
  /** Take hold of what else is selected, as a drag on `lead` begins. */
  begin: (lead: DeviceId | DecorationId) => void;
  /** Put them as far from where they were as the dragged item has come. */
  moveBy: (dx: number, dy: number) => void;
  /** Put them back: the drag was cancelled. */
  restore: () => void;
  /** Let go of them. Returns the devices that went along, which reconnect where they land. */
  end: () => DeviceId[];
}

export function useDragCompanions(): UseDragCompanionsReturn {
  const { positions, decorations, getWiresConnectedToDevice, setDevicePosition, updateWirePoints, updateDecoration } = useSchematicDocument();
  const { runtime } = useSchematicRuntime();
  const { selection } = useSchematicSelection();
  const held = useRef<DragCompanions | null>(null);

  const sheet = useMemo(
    () => companionSheet({ positions, decorations, getWiresConnectedToDevice, setDevicePosition, updateWirePoints, updateDecoration }, runtime),
    [positions, decorations, getWiresConnectedToDevice, runtime, setDevicePosition, updateWirePoints, updateDecoration],
  );

  const begin = useCallback(
    (lead: DeviceId | DecorationId) => {
      held.current = gatherCompanions(selection, lead, sheet);
    },
    [selection, sheet],
  );
  const moveBy = useCallback(
    (dx: number, dy: number) => {
      if (held.current) moveCompanions(held.current, dx, dy, sheet);
    },
    [sheet],
  );
  const restore = useCallback(() => {
    if (held.current) restoreCompanions(held.current, sheet);
    held.current = null;
  }, [sheet]);
  const end = useCallback(() => {
    const devices = held.current ? [...held.current.devices.keys()] : [];
    held.current = null;
    return devices;
  }, []);

  return useMemo(() => ({ begin, moveBy, restore, end }), [begin, moveBy, restore, end]);
}
