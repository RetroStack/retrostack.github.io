"use client";

/**
 * SchematicCanvas Component
 *
 * SVG canvas with zoom/pan support for rendering the schematic.
 * Contains wires layer, devices layer, and interaction layer.
 * Supports device drag-and-drop with wire following.
 */

import { memo, useRef, useCallback, useMemo, useState, useEffect, useLayoutEffect, type ComponentType } from "react";
import type { Point, DeviceId, WireId, DecorationId, SelectionModifier } from "@/tools/logic/lib/types";
import { selectionModifierOf, type SelectionItem } from "@/tools/logic/lib/selection";
import { groupItems } from "@/tools/logic/lib/groups";
import { useDragCompanions } from "@/tools/logic/hooks/useDragCompanions";
import { generateDeviceSVGTransform, getEffectiveTransform } from "@/tools/logic/lib/transform-utils";
import { useSchematicMode, useSchematicRuntime, useSchematicDocument, useSchematicSelection, useSchematicInteraction } from "@/tools/logic/lib/SchematicContext";
import { useRuntimeStatus, selectSignalVersion } from "@/tools/logic/hooks/useRuntimeStatus";
import { useZoomPan } from "@/core/hooks/useZoomPan";
import { isInputField, isInsideModal } from "@/core/hooks/useKeyboardShortcuts";
import { useContentBounds } from "@/tools/logic/hooks/useContentBounds";
import { useWireDrawing } from "@/tools/logic/hooks/useWireDrawing";
import { useDevicePlacement } from "@/tools/logic/hooks/useDevicePlacement";
import { useDeviceDrag } from "@/tools/logic/hooks/useDeviceDrag";
import { WiresLayer } from "@/tools/logic/components/WiresLayer";
import { InteractionLayer } from "@/tools/logic/components/InteractionLayer";
import { ZoomControls } from "@/tools/logic/components/ZoomControls";
import { DecorationsLayer } from "@/tools/logic/components/decorations/DecorationsLayer";
import { getDeviceDefinition } from "@/tools/logic/lib/devices/index";
import type { DeviceComponentProps } from "@/tools/logic/lib/devices/device-definition";
import { GRID_SIZE } from "@/tools/logic/lib/wire-utils";

/** Tolerance for considering mouse positions equal (avoids unnecessary updates for sub-pixel movement) */
const MOUSE_POSITION_TOLERANCE = 0.5;

/** The canvas's zoom, as the zoom controls drive it, for whatever else needs to. */
export interface SchematicViewport {
  zoomIn(): void;
  zoomOut(): void;
  zoomTo(scale: number): void;
  fitToContent(): void;
  /** The current scale, 1 being 100%. */
  scale(): number;
}

export interface SchematicCanvasProps {
  /** Whether to show zoom controls (default: true) */
  showZoomControls?: boolean;
  /** Filled with the canvas's zoom while it is mounted. */
  viewportRef?: React.RefObject<SchematicViewport | null>;
}

/**
 * SchematicCanvas component
 */
function SchematicCanvasComponent({
  showZoomControls = true,
  viewportRef,
}: SchematicCanvasProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const { mode, editMouseMode, touchSelectMode } = useSchematicMode();
  const { runtime } = useSchematicRuntime();
  const { positions, setDevicePosition, getWiresConnectedToDevice, updateWirePoints, wires, autoConnectWiresToDevice, groups, getGroupForItem } = useSchematicDocument();
  const { selection, clearSelection, selectWith, isDeviceSelected, setHighlightedPin, isDecorationSelected } = useSchematicSelection();
  const { placementState, gesturesEnded, rectangleSelectState, startRectangleSelect, updateRectangleSelect, completeRectangleSelect, cancelRectangleSelect, wireSegmentDragState, startWireSegmentDrag, updateWireSegmentDrag, completeWireSegmentDrag, cancelWireSegmentDrag, activeDecorationTool, setActiveDecorationTool, decorationDrawState, startDecorationDraw, updateDecorationDraw, completeDecorationDraw, cancelDecorationDraw, decorationResizeState, updateDecorationResize, completeDecorationResize, cancelDecorationResize, decorationDragState, startDecorationDrag, updateDecorationDrag, completeDecorationDrag, cancelDecorationDrag } = useSchematicInteraction();
  // Device bodies read pin values straight from the runtime, so they are
  // re-rendered per tick (and per stepped level) through the status store.
  const signalVersion = useRuntimeStatus(runtime.status, selectSignalVersion);

  // Determine if selection is allowed (only in edit mode with select mouse mode)
  const isSelectMode = mode === "edit" && editMouseMode === "select";

  // Zoom/pan state
  const {
    state: zoomState,
    handlers: zoomHandlers,
    actions: zoomActions,
    isPanning,
    screenToSvg,
    zoomPercentage,
  } = useZoomPan({
    containerRef,
    initialScale: 1,
    minScale: 0.25,
    maxScale: 4,
  });

  // Wire drawing
  const wireDrawing = useWireDrawing();

  // Device placement
  const devicePlacement = useDevicePlacement();

  // Device dragging
  const deviceDrag = useDeviceDrag({
    onPositionChange: setDevicePosition,
    getWiresConnectedToDevice,
    onWireUpdate: updateWirePoints,
    getDeviceType: (deviceId) => runtime.runtime.getDevice(deviceId)?.type,
    getDevicePosition: (deviceId) => positions.get(deviceId),
    getDeviceLayout: (deviceId) => runtime.runtime.getDeviceLayout(deviceId),
    // Undo, Redo, New, Open and a change of mode end a drag, as they end every other gesture
    endSignal: gesturesEnded,
  });

  // What else is selected, in a drag on one of several selected items: it moves by as much
  const companions = useDragCompanions();
  // Whether the press now under way has moved what it holds. The click that
  // ends such a drag is the end of the drag, and no click on the item.
  const movedInDragRef = useRef(false);

  // Track mouse position for interaction layer
  const [mousePosition, setMousePosition] = useState<Point | null>(null);
  const lastMousePositionRef = useRef<Point | null>(null);
  // Ends a drag that is under way and says whether there was one (set further down, where the drags are known)
  const endStrayDragRef = useRef<(clientX: number, clientY: number) => boolean>(() => false);

  // Track if mouse down was on empty canvas (for rectangle selection vs click)
  // Also tracks modifier keys at the time of mouse down
  const canvasMouseDownRef = useRef<{ x: number; y: number; shiftKey: boolean; ctrlKey: boolean } | null>(null);

  // Track if rectangle selection is in progress (sync ref to avoid stale closure issues)
  const isRectangleSelectingRef = useRef(false);

  // Track if we just completed rectangle selection (to prevent click handler from clearing selection)
  const justCompletedRectSelectRef = useRef(false);

  // Helper to determine selection modifier from keyboard/touch state
  const getSelectionModifier = useCallback(
    (shiftKey: boolean, ctrlKey: boolean): SelectionModifier => selectionModifierOf({ shiftKey, ctrlKey }, touchSelectMode),
    [touchSelectMode]
  );

  /**
   * Select what a click on a device or a decoration selects. A plain click on
   * a member of a group takes the whole group, so that it moves, aligns,
   * duplicates and deletes as one. With a modifier the click is for the one
   * item, which is how a member is taken out of the selection or added alone.
   */
  const selectClicked = useCallback(
    (item: SelectionItem, id: DeviceId | DecorationId, modifier: SelectionModifier) => {
      const groupId = modifier === "replace" ? getGroupForItem(id) : null;
      const group = groupId === null ? undefined : groups.get(groupId);
      selectWith(group ? groupItems(group) : [item], modifier);
    },
    [getGroupForItem, groups, selectWith]
  );

  const getContentBounds = useContentBounds();

  const handleFitToContent = useCallback(() => {
    zoomActions.fitToContent(getContentBounds() ?? { minX: 0, minY: 0, maxX: 200, maxY: 200 });
  }, [getContentBounds, zoomActions]);

  const scaleRef = useRef(zoomState.scale);
  useLayoutEffect(() => {
    scaleRef.current = zoomState.scale;
  });
  useLayoutEffect(() => {
    if (!viewportRef) return;
    viewportRef.current = {
      zoomIn: zoomActions.zoomIn,
      zoomOut: zoomActions.zoomOut,
      zoomTo: zoomActions.zoomTo,
      fitToContent: handleFitToContent,
      scale: () => scaleRef.current,
    };
    return () => {
      viewportRef.current = null;
    };
  }, [viewportRef, zoomActions, handleFitToContent]);

  // Threshold for starting rectangle selection (pixels moved)
  const RECT_SELECT_THRESHOLD = 5;

  // Determine if panning is allowed (not in select mode)
  const isPanningAllowed = !isSelectMode;

  // Handle mouse move (for preview updates and dragging)
  const handleMouseMove = useCallback(
    (e: React.MouseEvent) => {
      // A drag with no button down was let go of where no mouse-up could be
      // heard, outside the window: it ends here.
      if (e.buttons === 0 && endStrayDragRef.current(e.clientX, e.clientY)) return;

      // Update zoom/pan if panning is allowed (but not if dragging device, wire segment, rectangle selecting, or decoration operations)
      if (isPanningAllowed && !deviceDrag.state.isDragging && !wireSegmentDragState.isDragging && !rectangleSelectState.isSelecting && !decorationDrawState.isDrawing && !decorationResizeState.isResizing && !decorationDragState.isDragging) {
        zoomHandlers.onMouseMove(e);
      }

      // Convert to SVG coordinates
      const svgPos = screenToSvg(e.clientX, e.clientY);

      // Only update mouse position state if it has changed significantly
      const lastPos = lastMousePositionRef.current;
      if (
        !lastPos ||
        Math.abs(svgPos.x - lastPos.x) > MOUSE_POSITION_TOLERANCE ||
        Math.abs(svgPos.y - lastPos.y) > MOUSE_POSITION_TOLERANCE
      ) {
        lastMousePositionRef.current = svgPos;
        setMousePosition(svgPos);
      }

      // Update decoration drag
      if (decorationDragState.isDragging) {
        const moved = updateDecorationDrag(svgPos);
        if (moved && (moved.x !== 0 || moved.y !== 0)) movedInDragRef.current = true;
        if (moved) companions.moveBy(moved.x, moved.y);
        return;
      }

      // Update decoration resize
      if (decorationResizeState.isResizing) {
        updateDecorationResize(svgPos);
        return;
      }

      // Update decoration drawing
      if (decorationDrawState.isDrawing) {
        updateDecorationDraw(svgPos);
        return;
      }

      // Update wire segment drag
      if (wireSegmentDragState.isDragging) {
        updateWireSegmentDrag(svgPos);
        return;
      }

      // Check if we should start rectangle selection (only in select mode, not when decoration tool is active)
      if (canvasMouseDownRef.current && !rectangleSelectState.isSelecting && isSelectMode && !activeDecorationTool) {
        const mouseDownInfo = canvasMouseDownRef.current;
        const startPos = { x: mouseDownInfo.x, y: mouseDownInfo.y };
        const dx = svgPos.x - startPos.x;
        const dy = svgPos.y - startPos.y;
        const distance = Math.sqrt(dx * dx + dy * dy);

        if (distance > RECT_SELECT_THRESHOLD) {
          // Determine mode: right drag (dx > 0) = fully contained (left mode), left drag (dx < 0) = partial overlap (right mode)
          const selectMode = dx > 0 ? "left" : "right";
          // Get modifier from the mouse down event's modifier keys
          const modifier = getSelectionModifier(mouseDownInfo.shiftKey, mouseDownInfo.ctrlKey);
          isRectangleSelectingRef.current = true; // Set ref synchronously before state update
          startRectangleSelect(startPos, selectMode, modifier);
          canvasMouseDownRef.current = null;
        }
      }

      // Update rectangle selection
      if (rectangleSelectState.isSelecting) {
        updateRectangleSelect(svgPos);
        return;
      }

      // Update device drag
      if (deviceDrag.state.isDragging) {
        const placed = deviceDrag.updateDrag(svgPos, e.shiftKey);
        const from = deviceDrag.state.originalPosition;
        if (placed && from) {
          const dx = placed.x - from.x;
          const dy = placed.y - from.y;
          if (dx !== 0 || dy !== 0) movedInDragRef.current = true;
          // After the device's own move, which a wire the two share is then put right over
          companions.moveBy(dx, dy);
        }
        return;
      }

      // Update wire preview if drawing
      if (wireDrawing.isDrawing) {
        wireDrawing.updatePreview(svgPos);
      }

      // Update placement preview if placing
      if (devicePlacement.isPlacing) {
        devicePlacement.updatePreview(svgPos);
      }
    },
    [zoomHandlers, screenToSvg, wireDrawing, devicePlacement, deviceDrag, rectangleSelectState.isSelecting, updateRectangleSelect, isSelectMode, startRectangleSelect, isPanningAllowed, getSelectionModifier, wireSegmentDragState.isDragging, updateWireSegmentDrag, decorationDrawState.isDrawing, updateDecorationDraw, decorationResizeState.isResizing, updateDecorationResize, decorationDragState.isDragging, updateDecorationDrag, activeDecorationTool, companions]
  );

  // End whatever the mouse was doing, at a point of the window
  const endGesture = useCallback(
    (clientX: number, clientY: number) => {
      // Clear canvas mouse down ref
      canvasMouseDownRef.current = null;

      // Handle decoration drag completion
      if (decorationDragState.isDragging) {
        completeDecorationDrag();
        // The devices that came along reconnect where they land, as a dragged device does
        for (const deviceId of companions.end()) autoConnectWiresToDevice(deviceId);
        return;
      }

      // Handle decoration resize completion
      if (decorationResizeState.isResizing) {
        completeDecorationResize();
        return;
      }

      // Handle decoration drawing completion
      if (decorationDrawState.isDrawing) {
        const svgPos = screenToSvg(clientX, clientY);
        // `click` fires after `mouseup`, and the canvas click handler ends by
        // clearing the selection — so the decoration that was just drawn, and
        // selected by `completeDecorationDraw`, was deselected again before the
        // user could see it. The rectangle-select path already guards against
        // exactly this; drawing needs the same guard.
        justCompletedRectSelectRef.current = true;
        completeDecorationDraw(svgPos);
        return;
      }

      if (rectangleSelectState.isSelecting || isRectangleSelectingRef.current) {
        isRectangleSelectingRef.current = false;
        justCompletedRectSelectRef.current = true; // Prevent click handler from clearing selection
        completeRectangleSelect();
        return;
      }
      if (wireSegmentDragState.isDragging) {
        completeWireSegmentDrag();
        return;
      }
      if (deviceDrag.state.isDragging) {
        // Get the dragged device ID before ending drag
        const draggedDeviceId = deviceDrag.state.draggedDeviceId;
        deviceDrag.endDrag();
        // Auto-connect wires to the device at its new position
        if (draggedDeviceId) {
          autoConnectWiresToDevice(draggedDeviceId);
        }
        // And to the selected devices that came along
        for (const deviceId of companions.end()) autoConnectWiresToDevice(deviceId);
        return;
      }
      zoomHandlers.onMouseUp();
    },
    [deviceDrag, zoomHandlers, rectangleSelectState.isSelecting, completeRectangleSelect, wireSegmentDragState.isDragging, completeWireSegmentDrag, autoConnectWiresToDevice, decorationDrawState.isDrawing, completeDecorationDraw, screenToSvg, decorationResizeState.isResizing, completeDecorationResize, decorationDragState.isDragging, completeDecorationDrag, companions]
  );

  const handleMouseUp = useCallback((e: React.MouseEvent) => endGesture(e.clientX, e.clientY), [endGesture]);

  // A drag that is under way: a button is down until it ends.
  const dragUnderWay =
    deviceDrag.state.isDragging ||
    wireSegmentDragState.isDragging ||
    rectangleSelectState.isSelecting ||
    decorationDragState.isDragging ||
    decorationResizeState.isResizing ||
    decorationDrawState.isDrawing;

  // The button can come up anywhere. The canvas ended a drag on its own
  // mouse-up only, so one let go of over a panel or the toolbar was never
  // ended: back over the canvas with no button held, the device, the shape
  // or the rubber band went on following the pointer.
  useEffect(() => {
    if (!dragUnderWay) return;
    const letGo = (event: MouseEvent) => {
      // Inside the canvas its own handler has it
      if (event.target instanceof Node && containerRef.current?.contains(event.target)) return;
      endGesture(event.clientX, event.clientY);
    };
    window.addEventListener("mouseup", letGo);
    return () => window.removeEventListener("mouseup", letGo);
  }, [dragUnderWay, endGesture]);

  useEffect(() => {
    endStrayDragRef.current = (clientX, clientY) => {
      if (!dragUnderWay) return false;
      endGesture(clientX, clientY);
      return true;
    };
  }, [dragUnderWay, endGesture]);

  // Handle mouse down on canvas background (for rectangle selection and decoration drawing)
  const handleCanvasMouseDown = useCallback(
    (e: React.MouseEvent) => {
      // Only handle in edit mode with select mouse mode
      if (!isSelectMode) return;

      // Don't start if doing other operations
      if (devicePlacement.isPlacing || wireDrawing.isDrawing || deviceDrag.state.isDragging) return;

      const svgPos = screenToSvg(e.clientX, e.clientY);

      // If decoration tool is active, start decoration drawing
      if (activeDecorationTool) {
        startDecorationDraw(activeDecorationTool, svgPos);
        return;
      }

      // Check if clicking on a pin (would start wire drawing on click)
      const pin = wireDrawing.findPinAtPoint(svgPos);
      if (pin) return; // Let click handler deal with this

      // Record mouse down position and modifier keys for potential rectangle selection
      canvasMouseDownRef.current = {
        x: svgPos.x,
        y: svgPos.y,
        shiftKey: e.shiftKey,
        ctrlKey: e.ctrlKey || e.metaKey, // Support both Ctrl and Cmd on Mac
      };
    },
    [isSelectMode, screenToSvg, wireDrawing, devicePlacement.isPlacing, deviceDrag.state.isDragging, activeDecorationTool, startDecorationDraw]
  );

  // Handle click on canvas background
  const handleCanvasClick = useCallback(
    (e: React.MouseEvent) => {
      // Skip if we just completed rectangle selection (click fires after mouseUp)
      if (justCompletedRectSelectRef.current) {
        justCompletedRectSelectRef.current = false;
        return;
      }

      // Check both state and ref for rectangle selection (ref handles async state update timing)
      if (isPanning || deviceDrag.state.isDragging || rectangleSelectState.isSelecting || isRectangleSelectingRef.current) return;

      const svgPos = screenToSvg(e.clientX, e.clientY);

      // Complete device placement (only in select mode)
      if (devicePlacement.isPlacing && isSelectMode) {
        devicePlacement.complete(svgPos);
        canvasMouseDownRef.current = null;
        return;
      }

      // Complete wire drawing (only in select mode)
      if (wireDrawing.isDrawing && isSelectMode) {
        wireDrawing.completeAtPoint(svgPos);
        canvasMouseDownRef.current = null;
        return;
      }

      // Start wire drawing from pin (only in edit mode with select mouse mode)
      if (isSelectMode) {
        const pin = wireDrawing.findPinAtPoint(svgPos);
        if (pin) {
          wireDrawing.startFromPin(pin);
          canvasMouseDownRef.current = null;
          return;
        }
      }

      // In pan mode, don't do any selection - just allow panning
      if (mode === "edit" && editMouseMode === "pan") {
        canvasMouseDownRef.current = null;
        return;
      }

      // Set highlighted pin in debug mode (for sniffer placement)
      if (mode === "debug") {
        const pin = wireDrawing.findPinAtPoint(svgPos);
        if (pin) {
          setHighlightedPin(pin);
          canvasMouseDownRef.current = null;
          return;
        } else {
          // Clear highlighted pin when clicking on background
          setHighlightedPin(null);
        }
      }

      // Clear selection if clicking on background (only in select mode)
      if (isSelectMode) {
        clearSelection();
      }
      canvasMouseDownRef.current = null;
    },
    [isPanning, screenToSvg, isSelectMode, wireDrawing, devicePlacement, clearSelection, deviceDrag.state.isDragging, rectangleSelectState.isSelecting, mode, setHighlightedPin, editMouseMode]
  );

  // Handle device mouse down (for dragging)
  const handleDeviceMouseDown = useCallback(
    (deviceId: DeviceId, e: React.MouseEvent) => {
      e.stopPropagation();

      // Don't start drag during wire drawing - let click handle wire completion
      if (wireDrawing.isDrawing) return;

      // Only drag in select mode
      if (!isSelectMode) return;

      const deviceIsSelected = isDeviceSelected(deviceId);

      movedInDragRef.current = false;
      if (deviceIsSelected) {
        // Start dragging the selected device, and with it what else is selected
        const svgPos = screenToSvg(e.clientX, e.clientY);
        deviceDrag.startDrag(deviceId, svgPos);
        companions.begin(deviceId);
      }
      // Selection is handled in click, not mouse down (so we can distinguish click from drag)
    },
    [isSelectMode, isDeviceSelected, screenToSvg, deviceDrag, wireDrawing.isDrawing, companions]
  );

  // Handle wire mouse down (for segment dragging)
  const handleWireMouseDown = useCallback(
    (wireId: WireId, e: React.MouseEvent) => {
      e.stopPropagation();

      // Only drag in select mode
      if (!isSelectMode) return;

      const svgPos = screenToSvg(e.clientX, e.clientY);
      startWireSegmentDrag(wireId, svgPos);
    },
    [isSelectMode, screenToSvg, startWireSegmentDrag]
  );

  // Handle decoration mouse down (for dragging)
  const handleDecorationMouseDown = useCallback(
    (decorationId: DecorationId, e: React.MouseEvent) => {
      e.stopPropagation();

      // Only handle in select mode
      if (!isSelectMode) return;

      movedInDragRef.current = false;
      // If decoration is already selected, start dragging, and with it what else is selected
      if (isDecorationSelected(decorationId)) {
        const svgPos = screenToSvg(e.clientX, e.clientY);
        startDecorationDrag(decorationId, svgPos);
        companions.begin(decorationId);
      }
    },
    [isSelectMode, isDecorationSelected, screenToSvg, startDecorationDrag, companions]
  );

  // Handle decoration click
  const handleDecorationClick = useCallback(
    (decorationId: DecorationId, e: React.MouseEvent) => {
      e.stopPropagation();

      // The click that ends a drag is no click on the decoration
      if (movedInDragRef.current) {
        movedInDragRef.current = false;
        return;
      }

      // Only handle selection in select mode
      if (!isSelectMode) return;

      selectClicked({ type: "decoration", decorationId }, decorationId, getSelectionModifier(e.shiftKey, e.ctrlKey || e.metaKey));
    },
    [isSelectMode, getSelectionModifier, selectClicked]
  );

  // Handle device click
  const handleDeviceClick = useCallback(
    (deviceId: DeviceId, e: React.MouseEvent) => {
      e.stopPropagation();

      // Don't select if we were dragging
      if (deviceDrag.state.isDragging) return;
      // The click that ends a drag is no click on the device: it selected the
      // dragged one alone, out of several that had just moved together.
      if (movedInDragRef.current) {
        movedInDragRef.current = false;
        return;
      }

      // If drawing wire, try to complete at the nearest pin on this device
      if (wireDrawing.isDrawing && isSelectMode) {
        const svgPos = screenToSvg(e.clientX, e.clientY);
        const pin = wireDrawing.findPinAtPoint(svgPos);
        if (pin && pin.deviceId === deviceId) {
          wireDrawing.completeAtPoint(svgPos);
        }
        // Don't select the device during wire drawing
        return;
      }

      // A click on a pin's own stub is a click on the pin. The stub is part
      // of the device's drawing, so this handler takes the click, and the
      // canvas, which is what starts a wire from a pin and what highlights one
      // in Debug, never hears of it: the device was selected instead, and in
      // Debug nothing happened at all.
      if (isSelectMode || mode === "debug") {
        const pin = wireDrawing.findPinAtPoint(screenToSvg(e.clientX, e.clientY));
        if (pin) {
          if (isSelectMode) wireDrawing.startFromPin(pin);
          else setHighlightedPin(pin);
          return;
        }
      }

      // Only handle selection in select mode
      if (!isSelectMode) return;

      selectClicked({ type: "device", deviceId }, deviceId, getSelectionModifier(e.shiftKey, e.ctrlKey || e.metaKey));
    },
    [isSelectMode, mode, setHighlightedPin, deviceDrag.state.isDragging, getSelectionModifier, selectClicked, wireDrawing, screenToSvg]
  );

  // Handle key down for escape
  const handleKeyDown = useCallback(
    (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        // Heard on the window, so not every Escape is the sheet's: a text box,
        // a dialog over the sheet, and an open list or menu each have their own.
        const target = e.target instanceof Element ? e.target : null;
        if (isInputField(e.target) || isInsideModal(e.target) || target?.closest('[role="dialog"], [role="alertdialog"], [role="listbox"], [role="menu"], [aria-expanded="true"]')) return;

        // Cancel decoration operations first
        if (decorationDragState.isDragging) {
          cancelDecorationDrag();
          companions.restore();
          return;
        }
        if (decorationResizeState.isResizing) {
          cancelDecorationResize();
          return;
        }
        if (decorationDrawState.isDrawing) {
          cancelDecorationDraw();
          return;
        }
        if (activeDecorationTool) {
          setActiveDecorationTool(null);
          return;
        }
        if (rectangleSelectState.isSelecting || isRectangleSelectingRef.current) {
          isRectangleSelectingRef.current = false;
          cancelRectangleSelect();
          canvasMouseDownRef.current = null;
          return;
        }
        if (wireSegmentDragState.isDragging) {
          cancelWireSegmentDrag();
          return;
        }
        if (deviceDrag.state.isDragging) {
          deviceDrag.cancelDrag();
          companions.restore();
          return;
        }
        if (wireDrawing.isDrawing) {
          wireDrawing.cancel();
          return;
        }
        if (devicePlacement.isPlacing) {
          devicePlacement.cancel();
          return;
        }
        // Clear selection on ESC in edit mode
        if (isSelectMode && selection !== null) {
          clearSelection();
        }
      }
    },
    [wireDrawing, devicePlacement, deviceDrag, rectangleSelectState.isSelecting, cancelRectangleSelect, isSelectMode, selection, clearSelection, wireSegmentDragState.isDragging, cancelWireSegmentDrag, decorationDrawState.isDrawing, cancelDecorationDraw, decorationResizeState.isResizing, cancelDecorationResize, decorationDragState.isDragging, cancelDecorationDrag, activeDecorationTool, setActiveDecorationTool, companions]
  );

  /*
   * Escape is heard on the window. It was the canvas's own key handler, so it
   * cancelled a tool or cleared the selection only while the canvas had the
   * focus, which it does not have after a click on a toolbar, a panel or a
   * row of the items list.
   */
  useEffect(() => {
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [handleKeyDown]);

  // Determine cursor style
  const getCursorStyle = () => {
    if (decorationDragState.isDragging) return "grabbing";
    if (decorationResizeState.isResizing) return "move";
    if (decorationDrawState.isDrawing) return "crosshair";
    if (activeDecorationTool) return "crosshair";
    if (rectangleSelectState.isSelecting) return "crosshair";
    if (wireSegmentDragState.isDragging) {
      // Show resize cursor based on drag axis
      return wireSegmentDragState.axis === "horizontal" ? "ns-resize" : "ew-resize";
    }
    if (deviceDrag.state.isDragging) return "grabbing";
    if (isPanning) return "grabbing";
    if (wireDrawing.isDrawing) return "crosshair";
    if (devicePlacement.isPlacing) return "cell";

    // In pan mode (edit with pan mouse mode, or run/debug), show grab cursor
    if (mode !== "edit" || editMouseMode === "pan") {
      return "grab";
    }

    // Check if hovering over selected device or decoration in select mode
    if (isSelectMode && (selection?.type === "device" || selection?.type === "decoration")) {
      return "move";
    }

    return "default";
  };

  // Render devices
  const renderedDevices = useMemo(() => {
    const devices: React.ReactElement[] = [];

    for (const deviceId of runtime.runtime.getAllDevices()) {
      const device = runtime.runtime.getDevice(deviceId);
      if (!device) continue;

      const position = positions.get(deviceId);
      if (!position) continue;

      const definition = getDeviceDefinition(device.type);
      if (!definition) continue;

      const Component = definition.Component as ComponentType<DeviceComponentProps>;
      const isSelected = selection?.type === "device" && selection.deviceId === deviceId;
      const isDragging = deviceDrag.isDraggingDevice(deviceId);

      // Get device layout for dimensions
      const layout = runtime.runtime.getDeviceLayout(deviceId);
      if (!layout) continue;

      // Get transform from position
      const transform = getEffectiveTransform(position.transform);
      const hasTransform = transform.rotation !== 0 || transform.flipH || transform.flipV;

      // Generate SVG transform string if device has a transform
      const svgTransform = hasTransform
        ? generateDeviceSVGTransform(position.x, position.y, layout.width, layout.height, transform)
        : undefined;

      // Device cursor depends on mode
      const deviceCursor = isSelectMode
        ? isSelected
          ? "move"
          : "pointer"
        : mode !== "edit" || editMouseMode === "pan"
          ? "grab"
          : "default";

      devices.push(
        <g
          key={deviceId}
          transform={svgTransform}
          onMouseDown={(e) => handleDeviceMouseDown(deviceId, e)}
          onClick={(e) => handleDeviceClick(deviceId, e)}
          style={{
            cursor: deviceCursor,
            opacity: isDragging ? 0.8 : 1,
          }}
        >
          <Component
            x={hasTransform ? 0 : position.x}
            y={hasTransform ? 0 : position.y}
            mode={mode}
            deviceId={deviceId}
            context={device.context}
            onConfigChange={(key, value) => runtime.setConfig(deviceId, key, value)}
            onClick={(clickId) => runtime.triggerClick(deviceId, clickId)}
            transform={hasTransform ? transform : undefined}
          />
        </g>
      );
    }

    return devices;
    // signalVersion is not read inside: it is what makes a tick, a stepped
    // level or a config change rebuild the device elements, now that the
    // runtime API object itself never changes identity.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [runtime, positions, selection, mode, editMouseMode, isSelectMode, handleDeviceClick, handleDeviceMouseDown, deviceDrag, signalVersion]);

  // Grid pattern for background (uses fixed 10px grid)
  const gridPattern = useMemo(
    () => (
      <defs>
        <pattern
          id="grid"
          width={GRID_SIZE}
          height={GRID_SIZE}
          patternUnits="userSpaceOnUse"
        >
          <circle cx={GRID_SIZE / 2} cy={GRID_SIZE / 2} r={0.5} fill="var(--border-default)" />
        </pattern>
      </defs>
    ),
    []
  );

  // Combined mouse down handler
  const handleCombinedMouseDown = useCallback(
    (e: React.MouseEvent) => {
      handleCanvasMouseDown(e);
      // Only start pan if panning is allowed
      if (isPanningAllowed) {
        zoomHandlers.onMouseDown(e);
      }
    },
    [handleCanvasMouseDown, zoomHandlers, isPanningAllowed]
  );

  // Track touch start for rectangle selection
  const touchStartRef = useRef<{ x: number; y: number; identifier: number } | null>(null);

  // Handle touch start for rectangle selection
  const handleTouchStart = useCallback(
    (e: React.TouchEvent) => {
      // In select mode with single touch, prepare for potential rectangle selection
      if (isSelectMode && e.touches.length === 1) {
        const touch = e.touches[0];
        const svgPos = screenToSvg(touch.clientX, touch.clientY);

        // Check if touching on a pin
        const pin = wireDrawing.findPinAtPoint(svgPos);
        if (!pin && !devicePlacement.isPlacing && !wireDrawing.isDrawing) {
          touchStartRef.current = { x: svgPos.x, y: svgPos.y, identifier: touch.identifier };
        }
      }

      // Also call zoom handlers for pinch-to-zoom (multi-touch)
      if (isPanningAllowed || e.touches.length > 1) {
        zoomHandlers.onTouchStart(e);
      }
    },
    [isSelectMode, screenToSvg, wireDrawing, devicePlacement.isPlacing, isPanningAllowed, zoomHandlers]
  );

  // Handle touch move for rectangle selection
  const handleTouchMove = useCallback(
    (e: React.TouchEvent) => {
      // Handle rectangle selection drag
      if (touchStartRef.current && isSelectMode && e.touches.length === 1) {
        const touch = Array.from(e.touches).find((t) => t.identifier === touchStartRef.current?.identifier);
        if (touch) {
          const svgPos = screenToSvg(touch.clientX, touch.clientY);
          const startPos = touchStartRef.current;
          const dx = svgPos.x - startPos.x;
          const dy = svgPos.y - startPos.y;
          const distance = Math.sqrt(dx * dx + dy * dy);

          if (!rectangleSelectState.isSelecting && distance > RECT_SELECT_THRESHOLD) {
            // Start rectangle selection: right drag = fully contained, left drag = partial overlap
            const selectMode = dx > 0 ? "left" : "right";
            // In touch mode, default to toggle behavior
            const modifier = getSelectionModifier(false, false);
            isRectangleSelectingRef.current = true;
            startRectangleSelect({ x: startPos.x, y: startPos.y }, selectMode, modifier);
            touchStartRef.current = null;
          } else if (rectangleSelectState.isSelecting) {
            updateRectangleSelect(svgPos);
          }
          return;
        }
      }

      // Update rectangle selection if in progress
      if (rectangleSelectState.isSelecting && e.touches.length === 1) {
        const touch = e.touches[0];
        const svgPos = screenToSvg(touch.clientX, touch.clientY);
        updateRectangleSelect(svgPos);
        return;
      }

      // Call zoom handlers for pan/pinch
      if (isPanningAllowed || e.touches.length > 1) {
        zoomHandlers.onTouchMove(e);
      }
    },
    [isSelectMode, screenToSvg, rectangleSelectState.isSelecting, startRectangleSelect, updateRectangleSelect, isPanningAllowed, zoomHandlers, getSelectionModifier]
  );

  // Handle touch end for rectangle selection
  const handleTouchEnd = useCallback(
    (e: React.TouchEvent) => {
      touchStartRef.current = null;

      if (rectangleSelectState.isSelecting || isRectangleSelectingRef.current) {
        isRectangleSelectingRef.current = false;
        completeRectangleSelect();
        return;
      }

      zoomHandlers.onTouchEnd();
    },
    [rectangleSelectState.isSelecting, completeRectangleSelect, zoomHandlers]
  );

  // Calculate transform for zoom/pan
  const transform = `translate(${zoomState.translateX}, ${zoomState.translateY}) scale(${zoomState.scale})`;

  return (
    <div
      ref={containerRef}
      style={{
        width: "100%",
        height: "100%",
        overflow: "hidden",
        backgroundColor: "var(--retro-dark)",
        cursor: getCursorStyle(),
        position: "relative",
      }}
      // A drawing worked with its own keys and a pointer, not a document to read through.
      role="application"
      aria-label="Schematic"
      tabIndex={0}
      onMouseDown={handleCombinedMouseDown}
      onMouseMove={handleMouseMove}
      onMouseUp={handleMouseUp}
      onMouseLeave={zoomHandlers.onMouseLeave}
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}
      onClick={handleCanvasClick}
    >
      <svg data-schematic-canvas width="100%" height="100%" style={{ display: "block" }}>
        {gridPattern}

        {/* Transformed content group */}
        <g data-export-root transform={transform}>
          {/* Grid background */}
          <rect
            data-export-exclude
            x={-10000}
            y={-10000}
            width={20000}
            height={20000}
            fill="url(#grid)"
            style={{ pointerEvents: "none" }}
          />

          {/* Decorations layer (behind wires) */}
          <DecorationsLayer
            onDecorationMouseDown={handleDecorationMouseDown}
            onDecorationClick={handleDecorationClick}
            toSheetPoint={screenToSvg}
          />

          {/* Wires layer */}
          <WiresLayer onWireMouseDown={handleWireMouseDown} />

          {/* Devices layer */}
          <g className="devices-layer">{renderedDevices}</g>

          {/* Interaction layer */}
          <InteractionLayer mousePosition={mousePosition} />
        </g>
      </svg>

      {/* Zoom controls overlay */}
      {showZoomControls && (
        <div
          style={{
            position: "absolute",
            bottom: 16,
            right: 16,
          }}
        >
          <ZoomControls
            zoomPercentage={zoomPercentage}
            onZoomIn={zoomActions.zoomIn}
            onZoomOut={zoomActions.zoomOut}
            onZoomTo={zoomActions.zoomTo}
            onFitToContent={handleFitToContent}
          />
        </div>
      )}
    </div>
  );
}

export const SchematicCanvas = memo(SchematicCanvasComponent);
SchematicCanvas.displayName = "SchematicCanvas";
