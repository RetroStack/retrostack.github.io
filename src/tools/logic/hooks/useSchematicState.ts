/**
 * useSchematicState Hook
 *
 * Master state management hook for the LogicSchematic view.
 * Consolidates mode state, selection, device positions, wires, and runtime control.
 */

import { useState, useCallback, useMemo, useRef, useEffect } from "react";
import type {
  ComponentMode,
  EditMouseMode,
  BezierEditMode,
  SchematicData,
  DeviceId,
  WireId,
  JunctionId,
  WireSegment,
  Point,
  SelectionModifier,
  WireDrawState,
  DevicePlacementState,
  CompositePin,
  RectangleSelectState,
  DecorationId,
  GroupId,
  SelectionGroup,
  DevicePosition,
  DeviceTransform,
  EditorNotice,
} from "@/tools/logic/lib/types";
import { decorationForSignature } from "@/tools/logic/lib/document-signature";
import {
  getEffectiveTransform,
  getDeviceBounds,
} from "@/tools/logic/lib/transform-utils";
import { useLogicRuntime, type UseLogicRuntimeReturn } from "@/tools/logic/hooks/useLogicRuntime";
import { useRuntimeStatus } from "@/tools/logic/hooks/useRuntimeStatus";
import { useDebugProbes, type UseDebugProbesReturn } from "@/tools/logic/hooks/useDebugProbes";
import { useSelectionState, type UseSelectionStateReturn } from "@/tools/logic/hooks/useSelectionState";
import { useDecorationCollection, type UseDecorationCollectionReturn } from "@/tools/logic/hooks/useDecorationCollection";
import { useDecorationDrawing, type UseDecorationDrawingReturn } from "@/tools/logic/hooks/useDecorationDrawing";
import { useDecorationResize, type UseDecorationResizeReturn } from "@/tools/logic/hooks/useDecorationResize";
import { useDecorationDrag, type UseDecorationDragReturn } from "@/tools/logic/hooks/useDecorationDrag";
import { useJunctionState, type UseJunctionStateReturn } from "@/tools/logic/hooks/useJunctionState";
import { useWireSegmentDrag, type UseWireSegmentDragReturn } from "@/tools/logic/hooks/useWireSegmentDrag";
import { useAlignment, type UseAlignmentReturn } from "@/tools/logic/hooks/useAlignment";
import { useSelectionTransforms, type UseSelectionTransformsReturn } from "@/tools/logic/hooks/useSelectionTransforms";
import { useBezierPointEditing, type UseBezierPointEditingReturn } from "@/tools/logic/hooks/useBezierPointEditing";
import { useSchematicFileOps, type UseSchematicFileOpsReturn } from "@/tools/logic/hooks/useSchematicFileOps";
import { useSchematicHistory, type UseSchematicHistoryReturn } from "@/tools/logic/hooks/useSchematicHistory";
import { useSchematicClipboard, type UseSchematicClipboardReturn } from "@/tools/logic/hooks/useSchematicClipboard";
import { planWireRemoval } from "@/tools/logic/lib/junction-utils";
import { pruneGroups } from "@/tools/logic/lib/groups";
import { wiresFromConnections } from "@/tools/logic/lib/connection-wires";
import {
  generateWireId,
  createOrthogonalPath,
  snapPointToGrid,
  PIN_HIT_RADIUS,
  findFloatingWireEndpointNear,
  getPinAbsolutePosition,
} from "@/tools/logic/lib/wire-utils";
import { labelOfItsOwn } from "@/tools/logic/lib/port-labels";
import { getDeviceDefinition } from "@/tools/logic/lib/devices/index";
import { translateDecoration } from "@/tools/logic/lib/decoration-geometry";
import { breakpointNotice, connectionFailureNotice } from "@/tools/logic/lib/notices";
import { formatId, nextIdFrom } from "@/tools/logic/lib/id-generators";
import { DEFAULT_DEVICE_OFFSET } from "@/tools/logic/lib/constants";
import { createLogger } from "@/core/lib/log";

const log = createLogger("logic");

export interface UseSchematicStateOptions {
  initialMode?: ComponentMode;
  tickInterval?: number;
}

/**
 * Every member of the schematic state. The hook returns them grouped as
 * SchematicSlices; this interface is the catalogue the slice types pick from.
 */
export interface UseSchematicStateReturn extends UseDebugProbesReturn, UseSelectionStateReturn, UseDecorationCollectionReturn, UseDecorationDrawingReturn, UseDecorationResizeReturn, UseDecorationDragReturn, UseJunctionStateReturn, UseWireSegmentDragReturn, UseAlignmentReturn, UseSelectionTransformsReturn, UseBezierPointEditingReturn, UseSchematicFileOpsReturn {
  // Mode
  mode: ComponentMode;
  setMode: (mode: ComponentMode) => void;

  // Edit mouse mode (select vs pan)
  editMouseMode: EditMouseMode;
  setEditMouseMode: (mode: EditMouseMode) => void;

  // Bezier editing mode (normal, add point, remove point)
  bezierEditMode: BezierEditMode;
  setBezierEditMode: (mode: BezierEditMode) => void;

  // Runtime
  runtime: UseLogicRuntimeReturn;

  // Device positions (with optional transforms)
  positions: Map<DeviceId, DevicePosition>;
  setDevicePosition: (deviceId: DeviceId, position: Point) => void;
  getDeviceTransform: (deviceId: DeviceId) => DeviceTransform;
  setDeviceTransform: (deviceId: DeviceId, transform: DeviceTransform) => void;

  // Wires
  wires: Map<WireId, WireSegment>;
  addWire: (wire: WireSegment) => void;
  removeWire: (wireId: WireId) => void;
  updateWire: (wireId: WireId, updates: Partial<WireSegment>) => void;
  updateWirePoints: (wireId: WireId, points: Point[]) => void;

  // Touch-friendly selection mode
  touchSelectMode: boolean;
  setTouchSelectMode: (enabled: boolean) => void;

  // Wire drawing
  wireDrawState: WireDrawState;
  startWireDraw: (startPin: CompositePin, startPoint: Point) => void;
  startWireDrawFromJunction: (junctionId: JunctionId, startPoint: Point) => void;
  updateWirePreview: (currentPoint: Point) => void;
  completeWireDraw: (endPin: CompositePin | null, endPoint: Point, endJunction?: JunctionId | null) => WireId | null;
  cancelWireDraw: () => void;

  // Device placement
  placementState: DevicePlacementState;
  startDevicePlacement: (deviceType: string) => void;
  updatePlacementPreview: (position: Point) => void;
  completeDevicePlacement: (position: Point) => DeviceId | null;
  cancelDevicePlacement: () => void;
  lastAddedDeviceType: string | null;

  // Auto-connect wires to devices
  autoConnectWiresToDevice: (deviceId: DeviceId) => void;

  // Delete selected item(s)
  deleteSelected: () => void;

  // Duplicate selected device(s)
  duplicateSelected: () => DeviceId[] | null;

  // Get wires connected to a device
  getWiresConnectedToDevice: (deviceId: DeviceId) => WireSegment[];

  /**
   * How many times the gestures in progress were ended from outside: by Undo,
   * Redo, New, Open or a change of mode. The canvas ends the device drag it
   * keeps itself when this moves.
   */
  gesturesEnded: number;

  // Rectangle selection
  rectangleSelectState: RectangleSelectState;
  startRectangleSelect: (point: Point, mode: "left" | "right", modifier?: SelectionModifier) => void;
  updateRectangleSelect: (point: Point) => void;
  completeRectangleSelect: () => void;
  cancelRectangleSelect: () => void;

  // Next wire ID counter
  nextWireId: number;

  // Schematic structure version (increments when devices/connections change)
  schematicVersion: number;

  // Device/pin config version (increments on every config change, load and
  // clear). Published here so the panels that display config re-render on a
  // change; the per-tick fields deliberately are not.
  configVersion: number;

  /**
   * Whether the sheet holds work that is in no file: something changed since
   * the last Save, New or Open. The schematic is kept in no store, so this is
   * what a reload or leaving the page would lose.
   */
  isDirty: boolean;
  /**
   * How many times New or Open has put another document on the sheet. For
   * what a panel keeps by device id: the ids start again with each document.
   */
  documentsReplaced: number;
  /** Record that the sheet as it stands went to a file by a road other than Save. */
  markSaved: () => void;

  // Notices
  /** A message for the user (a refused file, a refused wire); null when there is none. */
  notice: EditorNotice | null;
  showNotice: (notice: EditorNotice) => void;
  dismissNotice: () => void;

  // Grouping
  groups: Map<GroupId, SelectionGroup>;
  createGroup: () => GroupId | null;
  ungroupSelected: () => void;
  getGroupForItem: (id: DeviceId | DecorationId) => GroupId | null;

}

/**
 * The state in eight slices. Each slice object only changes when one of its
 * members does, so a component that reads one slice re-renders only for that
 * slice's changes. Slice membership is by concern:
 * mode (view and tool modes), runtime (the runtime API and version counters),
 * document (what is on the sheet), selection (what is selected or
 * highlighted), interaction (gestures in progress), actions (commands on the
 * selection), debug (sniffers and tick logs), file (open/save and notices).
 */
export type SchematicModeSlice = Pick<UseSchematicStateReturn, "mode" | "setMode" | "editMouseMode" | "setEditMouseMode" | "bezierEditMode" | "setBezierEditMode" | "touchSelectMode" | "setTouchSelectMode">;
export type SchematicRuntimeSlice = Pick<UseSchematicStateReturn, "runtime" | "schematicVersion" | "configVersion">;
export type SchematicDocumentSlice = Pick<UseSchematicStateReturn, "positions" | "setDevicePosition" | "getDeviceTransform" | "setDeviceTransform" | "wires" | "addWire" | "removeWire" | "updateWire" | "updateWirePoints" | "nextWireId" | "junctions" | "nextJunctionId" | "addJunction" | "removeJunction" | "deleteJunction" | "addWireToJunction" | "removeWireFromJunction" | "createJunctionOnWire" | "getJunctionAtPoint" | "rebuildConnectionsForJunction" | "junctionOpsPending" | "getWiresConnectedToDevice" | "autoConnectWiresToDevice" | "decorations" | "nextDecorationId" | "addDecoration" | "removeDecoration" | "updateDecoration" | "updateDecorationStyle" | "bringDecorationToFront" | "sendDecorationToBack" | "bringDecorationForward" | "sendDecorationBackward" | "defaultDecorationStyle" | "setDefaultDecorationStyle" | "groups" | "getGroupForItem" | "addBezierPoint" | "removeBezierPoint">;
export type SchematicSelectionSlice = Pick<UseSchematicStateReturn, "selection" | "setSelection" | "clearSelection" | "selectWith" | "addToSelection" | "removeFromSelection" | "toggleDeviceSelection" | "isDeviceSelected" | "isDecorationSelected" | "highlightedPin" | "setHighlightedPin" | "highlightedConnection" | "setHighlightedConnection">;
export type SchematicInteractionSlice = Pick<UseSchematicStateReturn, "wireDrawState" | "startWireDraw" | "startWireDrawFromJunction" | "updateWirePreview" | "completeWireDraw" | "cancelWireDraw" | "placementState" | "startDevicePlacement" | "updatePlacementPreview" | "completeDevicePlacement" | "cancelDevicePlacement" | "lastAddedDeviceType" | "gesturesEnded" | "wireSegmentDragState" | "startWireSegmentDrag" | "updateWireSegmentDrag" | "completeWireSegmentDrag" | "cancelWireSegmentDrag" | "releaseWireSegmentDrag" | "rectangleSelectState" | "startRectangleSelect" | "updateRectangleSelect" | "completeRectangleSelect" | "cancelRectangleSelect" | "activeDecorationTool" | "setActiveDecorationTool" | "decorationDrawState" | "startDecorationDraw" | "updateDecorationDraw" | "completeDecorationDraw" | "cancelDecorationDraw" | "decorationResizeState" | "startDecorationResize" | "updateDecorationResize" | "completeDecorationResize" | "cancelDecorationResize" | "decorationDragState" | "startDecorationDrag" | "updateDecorationDrag" | "completeDecorationDrag" | "cancelDecorationDrag">;
export type SchematicActionsSlice = Pick<UseSchematicStateReturn, "deleteSelected" | "duplicateSelected" | "alignSelected" | "distributeSelected" | "rotateSelected" | "flipSelected" | "createGroup" | "ungroupSelected">
  & Pick<UseSchematicClipboardReturn, "copy" | "cut" | "paste" | "canPaste">;
export type SchematicDebugSlice = Pick<UseSchematicStateReturn, "sniffers" | "snifferData" | "selectedSniffer" | "setSelectedSniffer" | "addSniffer" | "removeSniffer" | "renameSniffer" | "recordSnifferValues" | "clearSnifferHistory" | "tickLogs" | "clearTickLogs">;
export type SchematicFileSlice = Pick<
  UseSchematicStateReturn,
  "newSchematic" | "loadSchematic" | "saveSchematic" | "captureDocument" | "recoverDocument" | "isDirty" | "documentsReplaced" | "markSaved" | "notice" | "showNotice" | "dismissNotice"
> & Pick<UseSchematicHistoryReturn, "undo" | "redo" | "canUndo" | "canRedo">;

export interface SchematicSlices {
  mode: SchematicModeSlice;
  runtime: SchematicRuntimeSlice;
  document: SchematicDocumentSlice;
  selection: SchematicSelectionSlice;
  interaction: SchematicInteractionSlice;
  actions: SchematicActionsSlice;
  debug: SchematicDebugSlice;
  file: SchematicFileSlice;
}

/**
 * Hook for managing complete schematic state
 */
/**
 * Samples retained per sniffer.
 *
 * Chosen for the renderer rather than for memory: the analyzer draws one column
 * per sample at 24px, so 500 is already 12,000px of SVG. Without a cap the
 * array was copied whole on every sample - quadratic - and the DOM grew without
 * bound until the user found Clear History.
 */

export function useSchematicState(
  schematicData: SchematicData,
  options?: UseSchematicStateOptions
): SchematicSlices {
  const { initialMode = "edit", tickInterval = 16 } = options ?? {};

  // Mode state
  const [mode, setModeInternal] = useState<ComponentMode>(initialMode);

  // Edit mouse mode state (select vs pan)
  const [editMouseMode, setEditMouseMode] = useState<EditMouseMode>("select");

  // Bezier editing mode state (normal, add point, remove point)
  const [bezierEditMode, setBezierEditMode] = useState<BezierEditMode>("normal");

  // A message for the user: a refused file, a wire the runtime would not accept, a breakpoint a run stopped at.
  const [notice, setNotice] = useState<EditorNotice | null>(null);
  const showNotice = useCallback((next: EditorNotice) => setNotice(next), []);
  const dismissNotice = useCallback(() => setNotice(null), []);
  const sayBreakpoint = useCallback((deviceIds: DeviceId[]) => setNotice(breakpointNotice(deviceIds)), []);

  // Runtime hook
  const runtime = useLogicRuntime(schematicData.runtime, { tickInterval, onBreakpoint: sayBreakpoint });
  // Config edits must reach every consumer (property panels, lists showing
  // refs), so this one counter is part of the context; ticks are not.
  const configVersion = useRuntimeStatus(runtime.status, (s) => s.configVersion);

  // Debug-mode instrumentation: sniffers and the tick log
  const { probes: debugSlice, resetProbes, keepProbes, restoreSniffers } = useDebugProbes(runtime, mode);

  // Device positions with transforms (initialized from schematicData)
  const [positions, setPositions] = useState<Map<DeviceId, DevicePosition>>(
    () => new Map(schematicData.positions)
  );

  // Wires state (visual representation)
  //
  // Seeded from the runtime's connections, because the showcase format that
  // every device demo uses declares only which pins are joined — it has no wire
  // list, and this map is what `WiresLayer` renders. Starting it empty is why
  // the whole device catalogue drew no wires at all while its captions
  // described connected circuits. A saved schematic carries its own drawn
  // wires and replaces these wholesale on load.
  const [wires, setWires] = useState<Map<WireId, WireSegment>>(() =>
    wiresFromConnections(
      runtime.runtime.getConnections(),
      schematicData.positions,
      runtime.runtime,
    ),
  );
  // Past the seeded wires, which have ids of the same form as a drawn one.
  const [nextWireId, setNextWireId] = useState(() => nextIdFrom(wires.keys(), "W"));
  // Ref to track wire ID synchronously (for operations that generate multiple wires in same event)
  const nextWireIdRef = useRef(nextWireId);

  // Selection and highlights
  const { selection: selectionSlice } = useSelectionState();
  const { selection, setSelection, selectWith, setHighlightedPin, setHighlightedConnection } = selectionSlice;

  /*
   * A selection cannot outlive what it points at.
   *
   * Tapping a wire to place a junction splits it: the original id is deleted and
   * two new wires take its place. Nothing told the selection, so the properties
   * panel went on showing "Wire not found" until something else was clicked —
   * after the one action most likely to produce it. Deleting a wire, and undoing
   * back past its creation, both end the same way, so the check lives here
   * rather than at any one of those call sites.
   */
  useEffect(() => {
    if (selection?.type === "wire" && !wires.has(selection.wireId)) {
      setSelection(null);
    }
  }, [selection, wires, setSelection]);

  // Touch-friendly select mode (for tapping to toggle selection)
  const [touchSelectMode, setTouchSelectMode] = useState(false);

  // Wire drawing state
  const [wireDrawState, setWireDrawState] = useState<WireDrawState>({
    isDrawing: false,
    startPin: null,
    startJunction: null,
    startPoint: null,
    previewPoints: [],
  });

  // Device placement state
  const [placementState, setPlacementState] = useState<DevicePlacementState>({
    isPlacing: false,
    deviceType: null,
    previewPosition: null,
  });

  // Last added device type (for quick-add feature)
  const [lastAddedDeviceType, setLastAddedDeviceType] = useState<string | null>(null);

  // Rectangle selection state
  const [rectangleSelectState, setRectangleSelectState] = useState<RectangleSelectState>({
    isSelecting: false,
    startPoint: null,
    currentPoint: null,
    mode: null,
    modifier: "replace",
  });

  // Ref to always have latest rectangle selection state (avoids stale closure issues)
  const rectangleSelectStateRef = useRef(rectangleSelectState);
  useEffect(() => {
    rectangleSelectStateRef.current = rectangleSelectState;
  }, [rectangleSelectState]);

  // Decorations on the sheet and their default style
  const { collection: decorationCollection, restoreDecoration, replaceDecorations } = useDecorationCollection(schematicData);
  const { decorations, nextDecorationId, addDecoration, removeDecoration, updateDecoration, defaultDecorationStyle } = decorationCollection;

  // The draw gesture (tool, first click to release)
  const decorationDrawing = useDecorationDrawing({ defaultDecorationStyle, addDecoration, setSelection });
  // The resize gesture on a selected decoration's handles
  const decorationResize = useDecorationResize({ decorations, updateDecoration, restoreDecoration });
  // The move gesture on a decoration
  const decorationDrag = useDecorationDrag({ decorations, updateDecoration, restoreDecoration });

  // Schematic structure version - increments when devices/connections change
  // Used by components like WarningsPanel to trigger re-validation
  const [schematicVersion, setSchematicVersion] = useState(0);
  const incrementSchematicVersion = useCallback(() => {
    setSchematicVersion((v) => v + 1);
  }, []);

  // What entering a mode does to the simulation
  const enterMode = useCallback(
    (entered: ComponentMode) => {
      if (entered === "run") {
        // Run mode: reset, max speed, auto-start
        runtime.reset();
        runtime.setStepMode(false);
        runtime.setTickInterval(0);
        runtime.start();
      }

      // A run stops at a breakpoint in Debug mode, and runs through it elsewhere
      runtime.setBreakOnBreakpoints(entered === "debug");

      if (entered === "debug") {
        // Debug mode: keep state, start paused with 1 Hz default
        runtime.stop();
        runtime.setTickInterval(1000);
        runtime.setStepMode(true);
      }

      if (entered === "edit") {
        runtime.stop();
        runtime.setStepMode(false);
      }
    },
    [runtime]
  );

  // A sheet that opens in a mode has entered it. The mode it opens in only
  // seeded the name: the device showcase, which opens in Run mode, sat at
  // tick 0 with dark LEDs under captions that describe a running circuit.
  useEffect(() => {
    enterMode(initialMode);
    // Once, for the mode the sheet opens in; a later change goes through setMode.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Mode change handler
  const setMode = useCallback(
    (newMode: ComponentMode) => {
      // Stop any running simulation when leaving run mode
      if (mode === "run" && newMode !== "run") {
        runtime.stop();
      }

      // The tick log describes the debug session being left
      if (mode === "debug" && newMode !== "debug") {
        debugSlice.clearTickLogs();
      }

      enterMode(newMode);

      // Clear selection when switching modes
      setSelection(null);
      setModeInternal(newMode);
    },
    [mode, runtime, debugSlice, setSelection, enterMode]
  );

  // Device position management
  const setDevicePosition = useCallback((deviceId: DeviceId, position: Point) => {
    setPositions((prev) => {
      const next = new Map(prev);
      const existing = prev.get(deviceId);
      // Preserve existing transform when updating position
      next.set(deviceId, {
        x: position.x,
        y: position.y,
        transform: existing?.transform,
      });
      return next;
    });
  }, []);

  // Get device transform (returns default if no transform set)
  const getDeviceTransform = useCallback((deviceId: DeviceId): DeviceTransform => {
    const position = positions.get(deviceId);
    return getEffectiveTransform(position?.transform);
  }, [positions]);

  // Set device transform
  const setDeviceTransform = useCallback((deviceId: DeviceId, transform: DeviceTransform) => {
    setPositions((prev) => {
      const existing = prev.get(deviceId);
      if (!existing) return prev;
      const next = new Map(prev);
      next.set(deviceId, {
        x: existing.x,
        y: existing.y,
        transform,
      });
      return next;
    });
  }, []);

  // Generate a new wire ID using the ref (for synchronous ID generation within same event)
  const generateNextWireId = useCallback((): WireId => {
    const id = generateWireId(nextWireIdRef.current);
    nextWireIdRef.current += 1;
    setNextWireId(nextWireIdRef.current);
    return id;
  }, []);

  // Wire management
  const addWire = useCallback((wire: WireSegment) => {
    setWires((prev) => {
      const next = new Map(prev);
      next.set(wire.id, wire);
      return next;
    });
  }, []);

  const removeWire = useCallback((wireId: WireId) => {
    setWires((prev) => {
      const next = new Map(prev);
      next.delete(wireId);
      return next;
    });
  }, []);

  const updateWire = useCallback((wireId: WireId, updates: Partial<WireSegment>) => {
    setWires((prev) => {
      const wire = prev.get(wireId);
      if (!wire) return prev;
      const next = new Map(prev);
      next.set(wireId, { ...wire, ...updates });
      return next;
    });
  }, []);

  const updateWirePoints = useCallback((wireId: WireId, points: Point[]) => {
    setWires((prev) => {
      const wire = prev.get(wireId);
      if (!wire) return prev;
      const next = new Map(prev);
      next.set(wireId, { ...wire, points });
      return next;
    });
  }, []);

  // Junctions and the runtime connections that fan out through them
  const { junctionState, schedulePendingJunctionOp, replaceJunctions } = useJunctionState({
    wires,
    setWires,
    runtime,
    generateNextWireId,
    incrementSchematicVersion,
    showNotice,
  });
  const { junctions, nextJunctionId, addWireToJunction, removeWireFromJunction, deleteJunction, removeJunction } = junctionState;

  // Wire drawing
  const startWireDraw = useCallback((startPin: CompositePin, startPoint: Point) => {
    // The pin's own position, not the grid point beside it. Devices sit on
    // the grid and many pins do not (a two-input gate's are 8 off its
    // middle): snapped, a drawn wire stopped short of such a pin. Only an
    // end on no pin is snapped.
    setWireDrawState({
      isDrawing: true,
      startPin,
      startJunction: null,
      startPoint,
      previewPoints: [startPoint],
    });
  }, []);

  const startWireDrawFromJunction = useCallback((junctionId: JunctionId, startPoint: Point) => {
    setWireDrawState({
      isDrawing: true,
      startPin: null,
      startJunction: junctionId,
      // Where the junction is: one put on an off-grid stretch is off the grid with it
      startPoint,
      previewPoints: [startPoint],
    });
  }, []);

  const updateWirePreview = useCallback((currentPoint: Point) => {
    setWireDrawState((prev) => {
      if (!prev.isDrawing || !prev.startPoint) return prev;
      const snapped = snapPointToGrid(currentPoint);
      const path = createOrthogonalPath(prev.startPoint, snapped);
      return { ...prev, previewPoints: path };
    });
  }, []);

  const completeWireDraw = useCallback(
    (endPin: CompositePin | null, endPoint: Point, endJunction: JunctionId | null = null): WireId | null => {
      if (!wireDrawState.isDrawing || !wireDrawState.startPoint) {
        return null;
      }

      // Must have either startPin or startJunction
      if (!wireDrawState.startPin && !wireDrawState.startJunction) {
        return null;
      }

      // On a pin or a junction the wire ends on it, as it starts on one
      const snappedEnd = endPin || endJunction ? endPoint : snapPointToGrid(endPoint);
      const path = createOrthogonalPath(wireDrawState.startPoint, snappedEnd);

      // Finished where it started: on the same pin or junction, or on a point
      // that is the start point, for which the path is that one point. There
      // is no wire in that. One was stored all the same, of one point, with
      // the pin connected to itself, and the file saved with it was refused
      // on Open. The drawing ends, as it does on Escape.
      const { startPin, startJunction } = wireDrawState;
      const samePin = startPin !== null && endPin !== null && startPin.deviceId === endPin.deviceId && startPin.pinName === endPin.pinName;
      if (samePin || (startJunction !== null && startJunction === endJunction) || path.length < 2) {
        setWireDrawState({ isDrawing: false, startPin: null, startJunction: null, startPoint: null, previewPoints: [] });
        return null;
      }

      // Pin to pin: ask the runtime first. A wire it refuses (bus widths
      // differ) is not drawn at all, and the user is told why.
      if (wireDrawState.startPin && endPin) {
        const failure = connectionFailureNotice(runtime.addConnection(wireDrawState.startPin, endPin));
        if (failure) {
          showNotice(failure);
          setWireDrawState({ isDrawing: false, startPin: null, startJunction: null, startPoint: null, previewPoints: [] });
          return null;
        }
        incrementSchematicVersion();
      }

      // Create wire segment
      const wireId = generateNextWireId();
      const newWire: WireSegment = {
        id: wireId,
        points: path,
        fromPin: wireDrawState.startPin ?? undefined,
        toPin: endPin ?? undefined,
        fromJunction: wireDrawState.startJunction ?? undefined,
        toJunction: endJunction ?? undefined,
      };

      // Add wire to state
      addWire(newWire);

      // Update junction wire lists if connected to junctions
      if (wireDrawState.startJunction) {
        addWireToJunction(wireDrawState.startJunction, wireId);
      }
      if (endJunction) {
        addWireToJunction(endJunction, wireId);
      }

      // If connected to junctions, schedule rebuild connections through them
      if (wireDrawState.startJunction) {
        schedulePendingJunctionOp(wireDrawState.startJunction, "rebuild");
      }
      if (endJunction) {
        schedulePendingJunctionOp(endJunction, "rebuild");
      }

      // Reset wire draw state
      setWireDrawState({
        isDrawing: false,
        startPin: null,
        startJunction: null,
        startPoint: null,
        previewPoints: [],
      });

      return wireId;
    },
    [wireDrawState, generateNextWireId, addWire, addWireToJunction, runtime, incrementSchematicVersion, schedulePendingJunctionOp, showNotice]
  );

  const cancelWireDraw = useCallback(() => {
    setWireDrawState({
      isDrawing: false,
      startPin: null,
      startJunction: null,
      startPoint: null,
      previewPoints: [],
    });
  }, []);

  // Device placement
  const startDevicePlacement = useCallback((deviceType: string) => {
    setPlacementState({
      isPlacing: true,
      deviceType,
      previewPosition: null,
    });
    // Clear selection when starting placement
    setSelection(null);
    // The click that places it is a click of the Select mode: in Pan it pans
    setEditMouseMode("select");
  }, [setSelection]);

  const updatePlacementPreview = useCallback((position: Point) => {
    setPlacementState((prev) => ({
      ...prev,
      previewPosition: snapPointToGrid(position),
    }));
  }, []);

  const completeDevicePlacement = useCallback(
    (position: Point): DeviceId | null => {
      if (!placementState.isPlacing || !placementState.deviceType) {
        return null;
      }

      const deviceType = placementState.deviceType;
      const definition = getDeviceDefinition(deviceType);
      if (!definition) {
        // Nothing to place, so the placement is over: left on, its preview followed
        // the pointer and no click could put it down or end it.
        log.warn(`"${deviceType}" is not a device type, so nothing was placed`);
        setPlacementState({ isPlacing: false, deviceType: null, previewPosition: null });
        return null;
      }

      // Add device to runtime
      const deviceId = runtime.addDevice(deviceType);
      // A port's label has to be its sheet's own. Every input placed was A, and two of them one column of the truth table.
      const label = labelOfItsOwn(runtime.runtime, deviceId);
      if (label !== null) runtime.setConfig(deviceId, "label", label);
      const snappedPosition = snapPointToGrid(position);

      // Set device position
      setDevicePosition(deviceId, snappedPosition);

      // Remember device type for quick-add
      setLastAddedDeviceType(deviceType);

      // Reset placement state
      setPlacementState({
        isPlacing: false,
        deviceType: null,
        previewPosition: null,
      });

      // Select the new device
      setSelection({ type: "device", deviceId });

      // Increment version to trigger re-validation
      incrementSchematicVersion();

      return deviceId;
    },
    [placementState, runtime, setDevicePosition, incrementSchematicVersion, setSelection]
  );

  const cancelDevicePlacement = useCallback(() => {
    setPlacementState({
      isPlacing: false,
      deviceType: null,
      previewPosition: null,
    });
  }, []);

  // The drag of one wire segment, keeping the wire's pin ends attached
  const wireSegmentDrag = useWireSegmentDrag({ wires, setWires, positions, runtime, updateWirePoints });

  // Auto-connect wires to devices when device is moved near floating wire endpoints
  const autoConnectWiresToDevice = useCallback(
    (deviceId: DeviceId) => {
      const position = positions.get(deviceId);
      if (!position) return;

      const layout = runtime.runtime.getDeviceLayout(deviceId);
      if (!layout) return;

      const transform = getEffectiveTransform(position.transform);

      // Check each pin of the device
      for (const [pinName, pinDef] of Object.entries(layout.pins)) {
        const pinPos = getPinAbsolutePosition(position, layout.pins, pinName, layout.width, layout.height, transform);
        if (!pinPos) continue;

        // Find floating wire endpoints near this pin: an end on nothing, or on
        // the junction of its own that a wire drawn into empty space ends on
        const floatingEndpoint = findFloatingWireEndpointNear(pinPos, wires, PIN_HIT_RADIUS, junctions);
        if (!floatingEndpoint) continue;

        const wire = wires.get(floatingEndpoint.wireId);
        if (!wire) continue;

        // Connect the wire to this pin
        const pin: CompositePin = { deviceId, pinName };

        // With the other end on a pin, the runtime decides first: a refused
        // pair (bus widths differ) leaves the endpoint floating and says why.
        const otherPin = floatingEndpoint.end === "from" ? wire.toPin : wire.fromPin;
        if (otherPin) {
          const connected = floatingEndpoint.end === "from" ? runtime.addConnection(pin, otherPin) : runtime.addConnection(otherPin, pin);
          const failure = connectionFailureNotice(connected);
          if (failure) {
            showNotice(failure);
            continue;
          }
          incrementSchematicVersion();
        }

        // Attach the endpoint and move its point onto the pin. The junction
        // it was on, if it had one of its own, was a place for a loose end:
        // the end is on a pin now, and the junction goes.
        const newPoints = [...wire.points];
        const attached = floatingEndpoint.end === "from" ? { fromPin: pin, fromJunction: undefined } : { toPin: pin, toJunction: undefined };
        newPoints[floatingEndpoint.end === "from" ? 0 : newPoints.length - 1] = pinPos;
        setWires((prev) => {
          const next = new Map(prev);
          next.set(floatingEndpoint.wireId, { ...wire, ...attached, points: newPoints });
          return next;
        });
        if (floatingEndpoint.junctionId) removeJunction(floatingEndpoint.junctionId);
      }
    },
    [positions, runtime, wires, junctions, removeJunction, incrementSchematicVersion, showNotice]
  );

  // Groups of devices and decorations (the functions are further down). The
  // state is here because deleting a member takes it out of its group.
  const [groups, setGroups] = useState<Map<GroupId, SelectionGroup>>(() => new Map());
  const [nextGroupId, setNextGroupId] = useState(0);

  // A decoration that is taken off the sheet leaves its group. It stayed
  // listed, and a file saved like that was refused on Open.
  const removeDecorationFromSheet = useCallback(
    (decorationId: DecorationId) => {
      removeDecoration(decorationId);
      setGroups((prev) => pruneGroups(prev, [], [decorationId]));
    },
    [removeDecoration]
  );

  // Take wires out of the runtime, out of their junctions and out of the
  // document, then queue the junction follow-up for after the state updates.
  // The plan itself is pure (core/junction-utils) and counts every removed
  // wire against a junction at once.
  const applyWireRemoval = useCallback(
    (wireIds: WireId[]) => {
      const plan = planWireRemoval(wireIds, wires, junctions);
      for (const { from, to } of plan.connectionsToRemove) {
        runtime.removeConnection(from, to);
      }
      for (const { junctionId, wireIds: detached } of plan.junctionUpdates) {
        for (const wireId of detached) {
          removeWireFromJunction(junctionId, wireId);
        }
      }
      for (const wireId of wireIds) {
        removeWire(wireId);
      }
      for (const { junctionId, operation } of plan.pendingOps) {
        schedulePendingJunctionOp(junctionId, operation);
      }
    },
    [wires, junctions, runtime, removeWireFromJunction, removeWire, schedulePendingJunctionOp]
  );

  // Helper to delete a single device
  const deleteDevice = useCallback((deviceId: DeviceId) => {
    // Its wires go first, while the device still exists for the connection
    // removals, so the junctions they met at are cleaned up or rebuilt
    // exactly as they would be for a deleted wire.
    const connectedWireIds: WireId[] = [];
    for (const wire of wires.values()) {
      if (wire.fromPin?.deviceId === deviceId || wire.toPin?.deviceId === deviceId) {
        connectedWireIds.push(wire.id);
      }
    }
    applyWireRemoval(connectedWireIds);

    runtime.removeDevice(deviceId);
    setPositions((prev) => {
      const next = new Map(prev);
      next.delete(deviceId);
      return next;
    });
    // It leaves its group, as a removed decoration does
    setGroups((prev) => pruneGroups(prev, [deviceId], []));
    // Increment version to trigger re-validation
    incrementSchematicVersion();
  }, [wires, applyWireRemoval, runtime, incrementSchematicVersion]);

  // Helper to delete a single wire
  const deleteWire = useCallback((wireId: WireId) => {
    if (!wires.has(wireId)) return;
    applyWireRemoval([wireId]);
    incrementSchematicVersion();
  }, [wires, applyWireRemoval, incrementSchematicVersion]);

  // Helper to duplicate a single device
  const duplicateDevice = useCallback((deviceId: DeviceId, offsetX: number, offsetY: number): DeviceId | null => {
    const device = runtime.runtime.getDevice(deviceId);
    const position = positions.get(deviceId);
    if (!device || !position) return null;

    const newDeviceId = runtime.addDevice(device.type);
    const newPosition = { x: position.x + offsetX, y: position.y + offsetY };
    setDevicePosition(newDeviceId, newPosition);

    // Copy the transform if present
    if (position.transform) {
      setDeviceTransform(newDeviceId, { ...position.transform });
    }

    for (const [key, value] of device.context.config.entries()) {
      runtime.setConfig(newDeviceId, key, value);
    }
    for (const [pinName, value] of device.context.pinConfig.entries()) {
      runtime.setPinConfig(newDeviceId, pinName, value);
    }
    // The copy has its original's label, which is taken: by the original.
    const label = labelOfItsOwn(runtime.runtime, newDeviceId);
    if (label !== null) runtime.setConfig(newDeviceId, "label", label);

    return newDeviceId;
  }, [runtime, positions, setDevicePosition, setDeviceTransform]);

  // Rectangle selection functions
  const startRectangleSelect = useCallback((point: Point, mode: "left" | "right", modifier: SelectionModifier = "replace") => {
    const newState: RectangleSelectState = {
      isSelecting: true,
      startPoint: point,
      currentPoint: point,
      mode,
      modifier,
    };
    // Update ref synchronously so completeRectangleSelect always has latest state
    rectangleSelectStateRef.current = newState;
    setRectangleSelectState(newState);
    // Only clear selection when replacing (not for add/remove/toggle)
    if (modifier === "replace") {
      setSelection(null);
    }
  }, [setSelection]);

  const updateRectangleSelect = useCallback((point: Point) => {
    setRectangleSelectState((prev) => {
      const newState = {
        ...prev,
        currentPoint: point,
      };
      // Update ref synchronously so completeRectangleSelect always has latest state
      rectangleSelectStateRef.current = newState;
      return newState;
    });
  }, []);

  // Helper to check if a rectangle contains/intersects a device
  const isDeviceInRectangle = useCallback(
    (deviceId: DeviceId, rectStart: Point, rectEnd: Point, fullyContained: boolean): boolean => {
      const position = positions.get(deviceId);
      const layout = runtime.runtime.getDeviceLayout(deviceId);
      if (!position || !layout) return false;

      const bounds = getDeviceBounds(position, layout, position.transform);

      // Normalize rectangle
      const rectMinX = Math.min(rectStart.x, rectEnd.x);
      const rectMaxX = Math.max(rectStart.x, rectEnd.x);
      const rectMinY = Math.min(rectStart.y, rectEnd.y);
      const rectMaxY = Math.max(rectStart.y, rectEnd.y);

      if (fullyContained) {
        // Device must be fully inside rectangle
        return (
          bounds.minX >= rectMinX &&
          bounds.maxX <= rectMaxX &&
          bounds.minY >= rectMinY &&
          bounds.maxY <= rectMaxY
        );
      } else {
        // Device just needs to intersect rectangle
        return !(
          bounds.maxX < rectMinX ||
          bounds.minX > rectMaxX ||
          bounds.maxY < rectMinY ||
          bounds.minY > rectMaxY
        );
      }
    },
    [positions, runtime]
  );

  const completeRectangleSelect = useCallback(() => {
    // Read from ref to get latest state (avoids stale closure issues)
    const { startPoint, currentPoint, mode: selectMode, modifier } = rectangleSelectStateRef.current;
    if (!startPoint || !currentPoint) {
      setRectangleSelectState({
        isSelecting: false,
        startPoint: null,
        currentPoint: null,
        mode: null,
        modifier: "replace",
      });
      return;
    }

    const fullyContained = selectMode === "left";
    const devicesInRect: DeviceId[] = [];

    // Check all devices
    for (const deviceId of runtime.runtime.getAllDevices()) {
      if (isDeviceInRectangle(deviceId, startPoint, currentPoint, fullyContained)) {
        devicesInRect.push(deviceId);
      }
    }

    // The devices caught replace the selection, join it, leave it or change
    // sides in it. What else is selected, the decorations and the wires,
    // stays unless the selection is replaced: built from the device ids
    // alone, a Shift-drag dropped it.
    selectWith(
      devicesInRect.map((deviceId) => ({ type: "device", deviceId })),
      modifier
    );

    // Reset rectangle select state
    setRectangleSelectState({
      isSelecting: false,
      startPoint: null,
      currentPoint: null,
      mode: null,
      modifier: "replace",
    });
    // Note: We intentionally read from rectangleSelectStateRef.current instead of rectangleSelectState
    // to avoid stale closure issues when completeRectangleSelect is called from mouse events
  }, [runtime, isDeviceInRectangle, selectWith]);

  const cancelRectangleSelect = useCallback(() => {
    setRectangleSelectState({
      isSelecting: false,
      startPoint: null,
      currentPoint: null,
      mode: null,
      modifier: "replace",
    });
  }, []);

  // Get wires connected to a device
  const getWiresConnectedToDevice = useCallback(
    (deviceId: DeviceId): WireSegment[] => {
      const connectedWires: WireSegment[] = [];
      for (const wire of wires.values()) {
        if (wire.fromPin?.deviceId === deviceId || wire.toPin?.deviceId === deviceId) {
          connectedWires.push(wire);
        }
      }
      return connectedWires;
    },
    [wires]
  );

  // Helper to duplicate a single decoration
  const duplicateDecoration = useCallback(
    (decorationId: DecorationId, offsetX: number, offsetY: number): DecorationId | null => {
      const decoration = decorations.get(decorationId);
      if (!decoration) return null;

      // addDecoration assigns the copy its own id.
      return addDecoration({ ...decoration, ...translateDecoration(decoration, offsetX, offsetY) });
    },
    [decorations, addDecoration]
  );

  // Delete selected item(s) - supports multi-select
  const deleteSelected = useCallback(() => {
    if (!selection) return;

    if (selection.type === "device") {
      deleteDevice(selection.deviceId);
    } else if (selection.type === "wire") {
      deleteWire(selection.wireId);
    } else if (selection.type === "decoration") {
      removeDecorationFromSheet(selection.decorationId);
    } else if (selection.type === "junction") {
      // A junction can be selected, and Delete did nothing with one but drop
      // the selection: there was no branch for it here.
      deleteJunction(selection.junctionId);
    } else if (selection.type === "multi") {
      // Junctions first, and told which wires go in the same action. Each
      // of these works from the sheet as it was when the key was pressed, so
      // a junction deleted after its wire would join that wire to another
      // and bring it back. Two junctions that go together are not joined
      // across at all: each would rebuild the wire between them from its own
      // copy, and leave it pointing at the other.
      const junctionIds = selection.junctionIds ?? [];
      const doomedDevices = new Set(selection.deviceIds);
      const doomedWires = new Set(selection.wireIds);
      for (const wire of wires.values()) {
        if ((wire.fromPin && doomedDevices.has(wire.fromPin.deviceId)) || (wire.toPin && doomedDevices.has(wire.toPin.deviceId))) doomedWires.add(wire.id);
      }
      for (const junctionId of junctionIds) {
        deleteJunction(junctionId, junctionIds.length === 1, doomedWires);
      }
      // Every wire that goes, the selected ones and those of the selected
      // devices, in one removal. Deleted item by item, each worked from the
      // sheet as it was when the key was pressed: a junction that lost two of
      // its three wires to two devices was asked twice to rebuild itself
      // around two wires, and was left standing on one.
      applyWireRemoval([...doomedWires]);
      for (const deviceId of selection.deviceIds) {
        runtime.removeDevice(deviceId);
      }
      if (selection.deviceIds.length > 0) {
        setPositions((prev) => {
          const next = new Map(prev);
          for (const deviceId of selection.deviceIds) next.delete(deviceId);
          return next;
        });
        setGroups((prev) => pruneGroups(prev, selection.deviceIds, []));
      }
      // Delete all selected decorations
      if (selection.decorationIds) {
        for (const decorationId of selection.decorationIds) {
          removeDecorationFromSheet(decorationId);
        }
      }
      // Once, to trigger re-validation
      if (selection.deviceIds.length > 0 || doomedWires.size > 0) incrementSchematicVersion();
    }

    // Clear selection
    setSelection(null);
  }, [selection, deleteDevice, deleteWire, deleteJunction, wires, applyWireRemoval, runtime, incrementSchematicVersion, removeDecorationFromSheet, setSelection]);

  // Duplicate selected device(s) and decoration(s) - supports multi-select
  const duplicateSelected = useCallback((): DeviceId[] | null => {
    if (!selection) return null;

    if (selection.type === "device") {
      const newId = duplicateDevice(selection.deviceId, DEFAULT_DEVICE_OFFSET, DEFAULT_DEVICE_OFFSET);
      if (newId) {
        setSelection({ type: "device", deviceId: newId });
        return [newId];
      }
      return null;
    } else if (selection.type === "decoration") {
      const newId = duplicateDecoration(selection.decorationId, DEFAULT_DEVICE_OFFSET, DEFAULT_DEVICE_OFFSET);
      if (newId) {
        setSelection({ type: "decoration", decorationId: newId });
      }
      return null;
    } else if (selection.type === "multi") {
      const newDeviceIds: DeviceId[] = [];
      const newDecorationIds: DecorationId[] = [];

      // Duplicate devices
      for (const deviceId of selection.deviceIds) {
        const newId = duplicateDevice(deviceId, DEFAULT_DEVICE_OFFSET, DEFAULT_DEVICE_OFFSET);
        if (newId) newDeviceIds.push(newId);
      }

      // Duplicate decorations
      if (selection.decorationIds) {
        for (const decorationId of selection.decorationIds) {
          const newId = duplicateDecoration(decorationId, DEFAULT_DEVICE_OFFSET, DEFAULT_DEVICE_OFFSET);
          if (newId) newDecorationIds.push(newId);
        }
      }

      if (newDeviceIds.length > 0 || newDecorationIds.length > 0) {
        setSelection({
          type: "multi",
          deviceIds: newDeviceIds,
          wireIds: [],
          decorationIds: newDecorationIds.length > 0 ? newDecorationIds : undefined,
        });
        return newDeviceIds.length > 0 ? newDeviceIds : null;
      }
    }
    return null;
  }, [selection, duplicateDevice, duplicateDecoration, setSelection]);

  // ============================================================================
  // Grouping State & Functions
  // ============================================================================

  const createGroup = useCallback((): GroupId | null => {
    if (selection?.type !== "multi") return null;
    const { deviceIds, decorationIds = [] } = selection;
    if (deviceIds.length + decorationIds.length < 2) return null;

    const groupId: GroupId = formatId("G", nextGroupId);
    const newGroup: SelectionGroup = {
      id: groupId,
      deviceIds: [...deviceIds],
      decorationIds: [...decorationIds],
    };

    setGroups(prev => new Map(prev).set(groupId, newGroup));
    setNextGroupId(prev => prev + 1);
    return groupId;
  }, [selection, nextGroupId]);

  const ungroupSelected = useCallback(() => {
    if (selection?.type !== "multi") return;
    // Find any groups containing selected items and remove them
    setGroups(prev => {
      const newGroups = new Map(prev);
      const selectedDeviceSet = new Set(selection.deviceIds);
      const selectedDecorationSet = new Set(selection.decorationIds ?? []);

      for (const [groupId, group] of newGroups) {
        const hasSelectedDevice = group.deviceIds.some(id => selectedDeviceSet.has(id));
        const hasSelectedDecoration = group.decorationIds.some(id => selectedDecorationSet.has(id));
        if (hasSelectedDevice || hasSelectedDecoration) {
          newGroups.delete(groupId);
        }
      }
      return newGroups;
    });
  }, [selection]);

  const getGroupForItem = useCallback((id: DeviceId | DecorationId): GroupId | null => {
    for (const [groupId, group] of groups) {
      if (id.startsWith("D") && group.deviceIds.includes(id as DeviceId)) {
        return groupId;
      }
      if (id.startsWith("R") && group.decorationIds.includes(id as DecorationId)) {
        return groupId;
      }
    }
    return null;
  }, [groups]);

  // ============================================================================
  // Alignment & Distribution (useAlignment)
  // ============================================================================

  const alignment = useAlignment({ selection, positions, runtime, decorations, setDevicePosition, updateDecoration, getWiresConnectedToDevice, updateWirePoints });

  // ============================================================================
  // Rotation and Flip (useSelectionTransforms)
  // ============================================================================

  const selectionTransforms = useSelectionTransforms({
    selection,
    positions,
    wires,
    runtime,
    decorations,
    updateDecoration,
    updateWirePoints,
    getDeviceTransform,
    setDeviceTransform,
  });

  // ============================================================================
  // Bezier Point Editing (useBezierPointEditing)
  // ============================================================================

  const bezierPointEditing = useBezierPointEditing({ decorations, updateDecoration, setBezierEditMode });

  // ============================================================================
  // File Operations (useSchematicFileOps)
  // ============================================================================

  // How many times New or Open has replaced the document. Counted in the same
  // update as the replacement, so the render that first sees the new document
  // also sees the count: that is how it knows the document came from a file
  // (or is a blank sheet) and not from an edit.
  const [documentsReplaced, setDocumentsReplaced] = useState(0);
  const onDocumentReplaced = useCallback(() => setDocumentsReplaced((count) => count + 1), []);

  // Every gesture in progress, ended. None of them is put back: the drags
  // are let go where they stand, since what they would restore belongs to a
  // document that may no longer be the one on the sheet. The tool that was
  // chosen stays chosen; it is no gesture.
  const [gesturesEnded, setGesturesEnded] = useState(0);
  const { cancelDecorationDraw, setActiveDecorationTool: setDecorationTool } = decorationDrawing;

  // A device being placed and a drawing tool wait for a click on the sheet,
  // and in the Pan mouse mode a click pans: the device followed the pointer,
  // the tool showed its crosshair, and no click finished either. Choosing
  // one goes back to Select, and picking Pan puts both away.
  const setActiveDecorationTool = useCallback(
    (tool: Parameters<typeof setDecorationTool>[0]) => {
      setDecorationTool(tool);
      if (tool) setEditMouseMode("select");
    },
    [setDecorationTool]
  );
  const setEditMouseModePuttingToolsAway = useCallback(
    (next: EditMouseMode) => {
      setEditMouseMode(next);
      if (next !== "pan") return;
      setDecorationTool(null);
      cancelDevicePlacement();
    },
    [setDecorationTool, cancelDevicePlacement]
  );
  const { completeDecorationResize } = decorationResize;
  const { completeDecorationDrag } = decorationDrag;
  const { releaseWireSegmentDrag } = wireSegmentDrag;
  const cancelInteractions = useCallback(() => {
    cancelWireDraw();
    cancelDevicePlacement();
    cancelRectangleSelect();
    cancelDecorationDraw();
    completeDecorationResize();
    completeDecorationDrag();
    releaseWireSegmentDrag();
    setGesturesEnded((count) => count + 1);
  }, [cancelWireDraw, cancelDevicePlacement, cancelRectangleSelect, cancelDecorationDraw, completeDecorationResize, completeDecorationDrag, releaseWireSegmentDrag]);

  // A change of mode ends them too: a wire half drawn in Edit was still half
  // drawn on the way back from Run.
  const setModeEndingGestures = useCallback(
    (newMode: ComponentMode) => {
      cancelInteractions();
      setMode(newMode);
    },
    [cancelInteractions, setMode]
  );

  const fileOps = useSchematicFileOps({
    onDocumentReplaced,
    cancelInteractions,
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
    sniffers: debugSlice.sniffers,
    restoreSniffers,
  });

  const modeSlice = useMemo<SchematicModeSlice>(
    () => ({
      mode,
      setMode: setModeEndingGestures,
      editMouseMode,
      setEditMouseMode: setEditMouseModePuttingToolsAway,
      bezierEditMode,
      setBezierEditMode,
      touchSelectMode,
      setTouchSelectMode,
    }),
    [mode, setModeEndingGestures, editMouseMode, setEditMouseModePuttingToolsAway, bezierEditMode, setBezierEditMode, touchSelectMode, setTouchSelectMode]
  );

  const runtimeSlice = useMemo<SchematicRuntimeSlice>(
    () => ({
      runtime,
      schematicVersion,
      configVersion,
    }),
    [runtime, schematicVersion, configVersion]
  );

  const documentSlice = useMemo<SchematicDocumentSlice>(
    () => ({
      positions,
      setDevicePosition,
      getDeviceTransform,
      setDeviceTransform,
      wires,
      addWire,
      removeWire,
      updateWire,
      updateWirePoints,
      nextWireId,
      ...junctionState,
      getWiresConnectedToDevice,
      autoConnectWiresToDevice,
      ...decorationCollection,
      removeDecoration: removeDecorationFromSheet,
      groups,
      getGroupForItem,
      ...bezierPointEditing,
    }),
    [positions, setDevicePosition, getDeviceTransform, setDeviceTransform, wires, addWire, removeWire, updateWire, updateWirePoints, nextWireId, junctionState, getWiresConnectedToDevice, autoConnectWiresToDevice, decorationCollection, removeDecorationFromSheet, groups, getGroupForItem, bezierPointEditing]
  );

  const interactionSlice = useMemo<SchematicInteractionSlice>(
    () => ({
      wireDrawState,
      startWireDraw,
      startWireDrawFromJunction,
      updateWirePreview,
      completeWireDraw,
      cancelWireDraw,
      placementState,
      startDevicePlacement,
      updatePlacementPreview,
      completeDevicePlacement,
      cancelDevicePlacement,
      lastAddedDeviceType,
      gesturesEnded,
      ...wireSegmentDrag,
      rectangleSelectState,
      startRectangleSelect,
      updateRectangleSelect,
      completeRectangleSelect,
      cancelRectangleSelect,
      ...decorationDrawing,
      setActiveDecorationTool,
      ...decorationResize,
      ...decorationDrag,
    }),
    [wireDrawState, startWireDraw, startWireDrawFromJunction, updateWirePreview, completeWireDraw, cancelWireDraw, setActiveDecorationTool, placementState, startDevicePlacement, updatePlacementPreview, completeDevicePlacement, cancelDevicePlacement, lastAddedDeviceType, gesturesEnded, wireSegmentDrag, rectangleSelectState, startRectangleSelect, updateRectangleSelect, completeRectangleSelect, cancelRectangleSelect, decorationDrawing, decorationResize, decorationDrag]
  );

  const clipboard = useSchematicClipboard({
    selection,
    setSelection,
    positions,
    decorations,
    getDevice: (id) => runtime.runtime.getDevice(id),
    addDevice: runtime.addDevice,
    setConfig: runtime.setConfig,
    labelOfItsOwn: (id) => labelOfItsOwn(runtime.runtime, id),
    setPinConfig: (id, pin, value) => runtime.setPinConfig(id, pin, value as never),
    setDevicePosition,
    setDeviceTransform,
    addDecoration,
    deleteSelected,
  });

  const actionsSlice = useMemo<SchematicActionsSlice>(
    () => ({
      deleteSelected,
      duplicateSelected,
      ...alignment,
      ...selectionTransforms,
      createGroup,
      ungroupSelected,
      copy: clipboard.copy,
      cut: clipboard.cut,
      paste: clipboard.paste,
      canPaste: clipboard.canPaste,
    }),
    [deleteSelected, duplicateSelected, alignment, selectionTransforms, createGroup, ungroupSelected, clipboard]
  );

  /**
   * A value that changes whenever the drawing does.
   *
   * Everything undo has to be able to restore is in here. Positions carry their
   * transform so a rotate registers, and wires carry their points so a re-route
   * does — a size-only signature would have missed exactly the operations that
   * made undo worth adding. Junction, group and decoration identity is enough:
   * their contents only change through operations that also touch one of the
   * collections above, or through `schematicVersion`.
   */
  const documentSignature = useMemo(
    () =>
      JSON.stringify([
        schematicVersion,
        [...positions].map(([id, p]) => [id, p.x, p.y, p.transform ?? null]),
        [...wires].map(([id, w]) => [id, w.points]),
        [...junctions.keys()],
        [...decorations].map(([id, d]) => [id, decorationForSignature(d)]),
        [...groups.keys()],
      ]),
    [schematicVersion, positions, wires, junctions, decorations, groups],
  );

  /**
   * Unsaved work: the document differs from what Save, New or Open left.
   *
   * Two things say the document changed, and it takes both to cover what Save
   * writes. The signature is the drawing. `configVersion` is everything set on
   * a device or a pin - a label, a ROM's contents, an inverted input - which
   * is in the file and moves nothing on the drawing.
   *
   * Both only ever count up: undo and redo bump them, and so does a
   * truth-table run, which drives its inputs through their config. So an edit
   * that was undone, or a table that was run, still counts as unsaved. That
   * errs on the side of asking.
   *
   * The sniffers are the third: Save writes each one's pin, name and colour.
   * They are no part of the signature above, which is what Undo restores,
   * and Undo leaves the sniffers alone. What a sniffer has recorded is not
   * in the file and does not count.
   */
  const sniffersSignature = useMemo(
    () => JSON.stringify([...debugSlice.sniffers.values()].map(({ target, name, color }) => [target.deviceId, target.pinName, name, color])),
    [debugSlice.sniffers],
  );
  const [saved, setSaved] = useState({ signature: documentSignature, configVersion, sniffersSignature, documentsReplaced });
  if (saved.documentsReplaced !== documentsReplaced) {
    // New or Open: what is on the sheet now is the saved state. Adopted while
    // rendering, so no render ever reports the fresh document as unsaved.
    setSaved({ signature: documentSignature, configVersion, sniffersSignature, documentsReplaced });
  }
  const isDirty = saved.signature !== documentSignature || saved.configVersion !== configVersion || saved.sniffersSignature !== sniffersSignature;
  const markSaved = useCallback(
    () => setSaved({ signature: documentSignature, configVersion, sniffersSignature, documentsReplaced }),
    [documentSignature, configVersion, sniffersSignature, documentsReplaced],
  );
  const { saveSchematic: downloadSchematic } = fileOps;
  const saveSchematic = useCallback(
    (options?: { includeState?: boolean }) => {
      downloadSchematic(options);
      markSaved();
    },
    [downloadSchematic, markSaved],
  );

  const history = useSchematicHistory({
    captureDocument: fileOps.captureDocument,
    applyDocument: fileOps.applyDocument,
    // The drawing, and what is set on a device or a pin. The second was
    // missing: a config edit made no step, so Undo passed it by, and undoing
    // the next thing that was a step took the edit with it.
    signature: `${configVersion}|${documentSignature}`,
    // Editing only. Running a simulation changes device state constantly and
    // none of it belongs on an undo stack.
    enabled: mode === "edit",
  });

  const fileSlice = useMemo<SchematicFileSlice>(
    () => ({
      ...fileOps,
      saveSchematic,
      isDirty,
      documentsReplaced,
      markSaved,
      notice,
      showNotice,
      dismissNotice,
      undo: history.undo,
      redo: history.redo,
      canUndo: history.canUndo,
      canRedo: history.canRedo,
    }),
    [fileOps, saveSchematic, isDirty, documentsReplaced, markSaved, notice, showNotice, dismissNotice, history]
  );

  const slices = useMemo<SchematicSlices>(
    () => ({ mode: modeSlice, runtime: runtimeSlice, document: documentSlice, selection: selectionSlice, interaction: interactionSlice, actions: actionsSlice, debug: debugSlice, file: fileSlice }),
    [modeSlice, runtimeSlice, documentSlice, selectionSlice, interactionSlice, actionsSlice, debugSlice, fileSlice]
  );

  return slices;
}
