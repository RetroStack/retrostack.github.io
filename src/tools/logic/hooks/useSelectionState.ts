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
import { modifySelection, type SelectionItem } from "@/tools/logic/lib/selection";
import type { CompositePin, DecorationId, DeviceId, HighlightedConnection, SelectionModifier, SelectionTarget } from "@/tools/logic/lib/types";

export interface UseSelectionStateReturn {
  selection: SelectionTarget;
  setSelection: (target: SelectionTarget) => void;
  clearSelection: () => void;
  /**
   * Replaces the selection by these items, adds them, takes them out or
   * toggles each, whatever their kind. Works from the selection as it is when
   * the update is applied, so several calls in one event add up.
   */
  selectWith: (items: readonly SelectionItem[], modifier: SelectionModifier) => void;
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

export function useSelectionState(): { selection: UseSelectionStateReturn } {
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

  // The one way the selection is added to and taken from. The helpers below
  // rebuilt it from its device ids and so dropped every selected wire,
  // junction and decoration; and they built on the selection of the last
  // render, so of several calls in one event only the last one counted.
  const selectWith = useCallback((items: readonly SelectionItem[], modifier: SelectionModifier) => {
    setSelection((current) => modifySelection(current, items, modifier));
  }, []);

  const addToSelection = useCallback((deviceId: DeviceId) => selectWith([{ type: "device", deviceId }], "add"), [selectWith]);
  const removeFromSelection = useCallback((deviceId: DeviceId) => selectWith([{ type: "device", deviceId }], "remove"), [selectWith]);
  const toggleDeviceSelection = useCallback((deviceId: DeviceId) => selectWith([{ type: "device", deviceId }], "toggle"), [selectWith]);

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
      selectWith,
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
    [selection, clearSelection, selectWith, addToSelection, removeFromSelection, toggleDeviceSelection, isDeviceSelected, isDecorationSelected, highlightedPin, highlightedConnection]
  );

  return { selection: slice };
}
