"use client";

/**
 * useSelectionState
 *
 * Owns what is selected on the schematic - a device, wire, junction,
 * decoration or a multi-selection - and the two transient highlights the
 * property panel drives (a pin, a connection). Self-contained: it needs
 * nothing from the rest of the editor state.
 */

import { useState, useCallback, useMemo } from "react";
import type { CompositePin, DecorationId, DeviceId, HighlightedConnection, SelectionTarget } from "@/tools/logic/lib/types";

export interface UseSelectionStateReturn {
  selection: SelectionTarget;
  setSelection: (target: SelectionTarget) => void;
  clearSelection: () => void;
  addToSelection: (deviceId: DeviceId) => void;
  removeFromSelection: (deviceId: DeviceId) => void;
  toggleDeviceSelection: (deviceId: DeviceId) => void;
  isDeviceSelected: (deviceId: DeviceId) => boolean;
  isDecorationSelected: (decorationId: DecorationId) => boolean;
  highlightedPin: CompositePin | null;
  setHighlightedPin: (pin: CompositePin | null) => void;
  highlightedConnection: HighlightedConnection | null;
  setHighlightedConnection: (connection: HighlightedConnection | null) => void;
}

export function useSelectionState(): {
  selection: UseSelectionStateReturn;
  /** The device ids in the current selection (single or multi). */
  getSelectedDeviceIds: () => DeviceId[];
} {
  // Selection state
  const [selection, setSelection] = useState<SelectionTarget>(null);

  // Highlighted pin state (for property panel interactions)
  const [highlightedPin, setHighlightedPin] = useState<CompositePin | null>(null);

  // Highlighted connection state (for showing connected pins in orange)
  const [highlightedConnection, setHighlightedConnection] = useState<HighlightedConnection | null>(null);

  // Selection management
  const clearSelection = useCallback(() => {
    setSelection(null);
  }, []);

  // Helper to get currently selected device IDs
  const getSelectedDeviceIds = useCallback((): DeviceId[] => {
    if (!selection) return [];
    if (selection.type === "device") return [selection.deviceId];
    if (selection.type === "multi") return selection.deviceIds;
    return [];
  }, [selection]);

  // Check if a device is selected
  const isDeviceSelected = useCallback(
    (deviceId: DeviceId): boolean => {
      if (!selection) return false;
      if (selection.type === "device") return selection.deviceId === deviceId;
      if (selection.type === "multi") return selection.deviceIds.includes(deviceId);
      return false;
    },
    [selection]
  );

  // Add a device to the current selection
  const addToSelection = useCallback(
    (deviceId: DeviceId) => {
      if (isDeviceSelected(deviceId)) return; // Already selected

      const currentIds = getSelectedDeviceIds();
      const newIds = [...currentIds, deviceId];

      if (newIds.length === 1) {
        setSelection({ type: "device", deviceId: newIds[0] });
      } else {
        setSelection({ type: "multi", deviceIds: newIds, wireIds: [] });
      }
    },
    [isDeviceSelected, getSelectedDeviceIds]
  );

  // Remove a device from the current selection
  const removeFromSelection = useCallback(
    (deviceId: DeviceId) => {
      if (!isDeviceSelected(deviceId)) return; // Not selected

      const currentIds = getSelectedDeviceIds();
      const newIds = currentIds.filter((id) => id !== deviceId);

      if (newIds.length === 0) {
        setSelection(null);
      } else if (newIds.length === 1) {
        setSelection({ type: "device", deviceId: newIds[0] });
      } else {
        setSelection({ type: "multi", deviceIds: newIds, wireIds: [] });
      }
    },
    [isDeviceSelected, getSelectedDeviceIds]
  );

  // Toggle a device in the selection (add if not selected, remove if selected)
  const toggleDeviceSelection = useCallback(
    (deviceId: DeviceId) => {
      if (isDeviceSelected(deviceId)) {
        removeFromSelection(deviceId);
      } else {
        addToSelection(deviceId);
      }
    },
    [isDeviceSelected, addToSelection, removeFromSelection]
  );

  const isDecorationSelected = useCallback(
    (decorationId: DecorationId): boolean => {
      if (!selection) return false;
      if (selection.type === "decoration") return selection.decorationId === decorationId;
      if (selection.type === "multi") return selection.decorationIds?.includes(decorationId) ?? false;
      return false;
    },
    [selection]
  );

  const slice = useMemo<UseSelectionStateReturn>(
    () => ({
      selection,
      setSelection,
      clearSelection,
      addToSelection,
      removeFromSelection,
      toggleDeviceSelection,
      isDeviceSelected,
      isDecorationSelected,
      highlightedPin,
      setHighlightedPin,
      highlightedConnection,
      setHighlightedConnection,
    }),
    [selection, clearSelection, addToSelection, removeFromSelection, toggleDeviceSelection, isDeviceSelected, isDecorationSelected, highlightedPin, highlightedConnection]
  );

  return { selection: slice, getSelectedDeviceIds };
}
