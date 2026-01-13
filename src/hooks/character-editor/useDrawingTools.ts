/**
 * Drawing Tools Hook
 *
 * Manages drawing tool state and operations for the Character ROM Editor.
 * Supports: pencil, brush, line, rectangle, ellipse, flood fill, and selection.
 */

import { useState, useCallback, useRef } from "react";
import {
  DrawingTool,
  BrushSize,
  ShapeFillMode,
  Point,
  applyBrush,
  drawLine,
  drawRectangle,
  drawEllipse,
  floodFill,
  getPreviewPixels,
  snapToAngle,
  constrainToSquare,
  SelectionBounds,
  SelectionData,
  copySelection,
  pasteSelection,
  clearSelection,
  moveSelection,
  getSelectionOutlinePixels,
  getSelectionRect,
} from "@/lib/character-editor/drawing";
import { Character } from "@/lib/character-editor/types";
import { setPixel } from "@/lib/character-editor/transforms";

export interface DrawingToolState {
  /** Currently selected tool */
  tool: DrawingTool;
  /** Brush size (1-4) */
  brushSize: BrushSize;
  /** Shape fill mode (outline or filled) */
  fillMode: ShapeFillMode;
  /** Whether drawing with foreground (true) or erasing (false) */
  drawValue: boolean;
  /** Start point for shape drawing */
  startPoint: Point | null;
  /** Current end point during shape drawing */
  currentPoint: Point | null;
  /** Whether currently drawing a shape */
  isDrawingShape: boolean;
  /** Whether shift key is held (for angle snap / square constraint) */
  shiftHeld: boolean;
  /** Current selection bounds (if any) */
  selection: SelectionBounds | null;
  /** Whether currently making a new selection */
  isSelecting: boolean;
  /** Whether currently moving a selection */
  isMovingSelection: boolean;
  /** Clipboard data for copy/paste */
  clipboard: SelectionData | null;
}

export interface UseDrawingToolsOptions {
  /** Callback to get current character */
  getCharacter: () => Character;
  /** Callback to update character (will be batched) */
  updateCharacter: (char: Character) => void;
  /** Callback to start a batch operation */
  startBatch?: () => void;
  /** Callback to end a batch operation */
  endBatch?: (label?: string) => void;
}

export interface UseDrawingToolsResult {
  /** Current tool state */
  state: DrawingToolState;

  /** Select a drawing tool */
  setTool: (tool: DrawingTool) => void;
  /** Set brush size */
  setBrushSize: (size: BrushSize) => void;
  /** Set shape fill mode */
  setFillMode: (mode: ShapeFillMode) => void;
  /** Toggle between draw and erase mode */
  toggleDrawMode: () => void;
  /** Set draw value explicitly */
  setDrawValue: (value: boolean) => void;
  /** Set shift key state (for angle snap / square constraint) */
  setShiftHeld: (held: boolean) => void;

  /** Handle mouse/touch down on canvas */
  handlePointerDown: (row: number, col: number, isRightClick?: boolean) => void;
  /** Handle mouse/touch move on canvas */
  handlePointerMove: (row: number, col: number) => void;
  /** Handle mouse/touch up on canvas */
  handlePointerUp: () => void;
  /** Handle pointer leaving canvas */
  handlePointerLeave: () => void;

  /** Get pixels to preview (for shape tools) */
  getPreview: () => Point[];

  /** Check if tool is a shape tool (needs start/end points) */
  isShapeTool: (tool?: DrawingTool) => boolean;
  /** Check if tool supports brush size */
  supportsBrushSize: (tool?: DrawingTool) => boolean;
  /** Check if tool supports fill mode */
  supportsFillMode: (tool?: DrawingTool) => boolean;

  // Selection operations
  /** Clear the current selection */
  clearSelectionArea: () => void;
  /** Copy selection to clipboard */
  copyToClipboard: () => void;
  /** Cut selection (copy + clear) */
  cutSelection: () => void;
  /** Paste from clipboard at selection position */
  pasteFromClipboard: () => void;
  /** Delete pixels in selection */
  deleteSelection: () => void;
  /** Cancel/deselect current selection */
  cancelSelection: () => void;
  /** Check if there's an active selection */
  hasSelection: () => boolean;
  /** Check if clipboard has data */
  hasClipboard: () => boolean;
}

/**
 * Hook for managing drawing tools in the character editor
 */
export function useDrawingTools(
  options: UseDrawingToolsOptions
): UseDrawingToolsResult {
  const { getCharacter, updateCharacter, startBatch, endBatch } = options;

  // Tool state
  const [tool, setToolState] = useState<DrawingTool>("pencil");
  const [brushSize, setBrushSizeState] = useState<BrushSize>(1);
  const [fillMode, setFillModeState] = useState<ShapeFillMode>("outline");
  const [drawValue, setDrawValueState] = useState(true);
  const [shiftHeld, setShiftHeld] = useState(false);

  // Shape drawing state
  const [startPoint, setStartPoint] = useState<Point | null>(null);
  const [currentPoint, setCurrentPoint] = useState<Point | null>(null);
  const [isDrawingShape, setIsDrawingShape] = useState(false);

  // Selection state
  const [selection, setSelection] = useState<SelectionBounds | null>(null);
  const [isSelecting, setIsSelecting] = useState(false);
  const [isMovingSelection, setIsMovingSelection] = useState(false);
  const [clipboard, setClipboard] = useState<SelectionData | null>(null);
  const moveStartRef = useRef<Point | null>(null);

  // Track if we're in a batch operation
  const inBatchRef = useRef(false);
  const lastPixelRef = useRef<string | null>(null);

  // Tool type checks
  const isShapeTool = useCallback((t?: DrawingTool): boolean => {
    const checkTool = t ?? tool;
    return ["line", "rectangle", "ellipse"].includes(checkTool);
  }, [tool]);

  const supportsBrushSize = useCallback((t?: DrawingTool): boolean => {
    const checkTool = t ?? tool;
    return ["pencil", "brush", "line"].includes(checkTool);
  }, [tool]);

  const supportsFillMode = useCallback((t?: DrawingTool): boolean => {
    const checkTool = t ?? tool;
    return ["rectangle", "ellipse"].includes(checkTool);
  }, [tool]);

  // Tool setters
  const setTool = useCallback((newTool: DrawingTool) => {
    setToolState(newTool);
    // Reset drawing state when changing tools
    setStartPoint(null);
    setCurrentPoint(null);
    setIsDrawingShape(false);
    // Don't clear selection when switching away from select tool
    // (allows using other tools while maintaining selection)
    if (newTool !== "select") {
      setIsSelecting(false);
      setIsMovingSelection(false);
    }
  }, []);

  const setBrushSize = useCallback((size: BrushSize) => {
    setBrushSizeState(size);
  }, []);

  const setFillMode = useCallback((mode: ShapeFillMode) => {
    setFillModeState(mode);
  }, []);

  const toggleDrawMode = useCallback(() => {
    setDrawValueState((v) => !v);
  }, []);

  const setDrawValue = useCallback((value: boolean) => {
    setDrawValueState(value);
  }, []);

  // Helper to check if a point is inside the current selection
  const isPointInSelection = useCallback(
    (row: number, col: number): boolean => {
      if (!selection) return false;
      const rect = getSelectionRect(selection);
      return (
        row >= rect.minRow &&
        row <= rect.maxRow &&
        col >= rect.minCol &&
        col <= rect.maxCol
      );
    },
    [selection]
  );

  // Handle pointer down
  const handlePointerDown = useCallback(
    (row: number, col: number, isRightClick?: boolean) => {
      const value = isRightClick ? false : drawValue;

      if (tool === "select") {
        // Selection tool
        if (selection && isPointInSelection(row, col)) {
          // Clicking inside existing selection - start moving
          setIsMovingSelection(true);
          moveStartRef.current = { row, col };
        } else {
          // Start new selection
          setSelection({ startRow: row, startCol: col, endRow: row, endCol: col });
          setIsSelecting(true);
          setIsMovingSelection(false);
        }
      } else if (isShapeTool()) {
        // Start shape drawing
        setStartPoint({ row, col });
        setCurrentPoint({ row, col });
        setIsDrawingShape(true);
      } else if (tool === "fill") {
        // Flood fill is instant
        const character = getCharacter();
        const newChar = floodFill(character, row, col, value);
        updateCharacter(newChar);
      } else {
        // Pencil/brush - start batch and apply first stroke
        startBatch?.();
        inBatchRef.current = true;
        lastPixelRef.current = `${row},${col}`;

        const character = getCharacter();
        let newChar: Character;

        if (tool === "brush" && brushSize > 1) {
          newChar = applyBrush(character, row, col, brushSize, value);
        } else {
          newChar = setPixel(character, row, col, value);
        }

        updateCharacter(newChar);
      }
    },
    [tool, drawValue, brushSize, isShapeTool, getCharacter, updateCharacter, startBatch, selection, isPointInSelection]
  );

  // Handle pointer move
  const handlePointerMove = useCallback(
    (row: number, col: number) => {
      if (tool === "select" && isSelecting && selection) {
        // Update selection end point
        setSelection({
          ...selection,
          endRow: row,
          endCol: col,
        });
      } else if (tool === "select" && isMovingSelection && selection && moveStartRef.current) {
        // Move the selection
        const deltaRow = row - moveStartRef.current.row;
        const deltaCol = col - moveStartRef.current.col;

        if (deltaRow !== 0 || deltaCol !== 0) {
          // Move pixels in the character
          const character = getCharacter();
          const newChar = moveSelection(character, selection, deltaRow, deltaCol);
          updateCharacter(newChar);

          // Update selection bounds
          setSelection({
            startRow: selection.startRow + deltaRow,
            startCol: selection.startCol + deltaCol,
            endRow: selection.endRow + deltaRow,
            endCol: selection.endCol + deltaCol,
          });

          // Update move reference point
          moveStartRef.current = { row, col };
        }
      } else if (isShapeTool() && isDrawingShape) {
        // Update current point for shape preview
        setCurrentPoint({ row, col });
      } else if (inBatchRef.current) {
        // Continue pencil/brush stroke
        const pixelKey = `${row},${col}`;
        if (pixelKey === lastPixelRef.current) {
          return; // Same pixel, no action needed
        }
        lastPixelRef.current = pixelKey;

        const character = getCharacter();
        let newChar: Character;

        if (tool === "brush" && brushSize > 1) {
          newChar = applyBrush(character, row, col, brushSize, drawValue);
        } else {
          newChar = setPixel(character, row, col, drawValue);
        }

        updateCharacter(newChar);
      }
    },
    [tool, brushSize, drawValue, isShapeTool, isDrawingShape, isSelecting, isMovingSelection, selection, getCharacter, updateCharacter]
  );

  // Handle pointer up
  const handlePointerUp = useCallback(() => {
    if (tool === "select") {
      // End selection or move operation
      setIsSelecting(false);
      setIsMovingSelection(false);
      moveStartRef.current = null;
      return;
    }

    if (isShapeTool() && isDrawingShape && startPoint && currentPoint) {
      // Finalize shape drawing
      const character = getCharacter();
      let finalEndRow = currentPoint.row;
      let finalEndCol = currentPoint.col;

      // Apply constraints
      if (tool === "line" && shiftHeld) {
        const snapped = snapToAngle(
          startPoint.row,
          startPoint.col,
          currentPoint.row,
          currentPoint.col
        );
        finalEndRow = snapped.row;
        finalEndCol = snapped.col;
      }

      if ((tool === "rectangle" || tool === "ellipse") && shiftHeld) {
        const constrained = constrainToSquare(
          startPoint.row,
          startPoint.col,
          currentPoint.row,
          currentPoint.col
        );
        finalEndRow = constrained.row;
        finalEndCol = constrained.col;
      }

      let newChar: Character;

      switch (tool) {
        case "line":
          newChar = drawLine(
            character,
            startPoint.row,
            startPoint.col,
            finalEndRow,
            finalEndCol,
            drawValue,
            brushSize
          );
          break;
        case "rectangle":
          newChar = drawRectangle(
            character,
            startPoint.row,
            startPoint.col,
            finalEndRow,
            finalEndCol,
            drawValue,
            fillMode
          );
          break;
        case "ellipse":
          newChar = drawEllipse(
            character,
            startPoint.row,
            startPoint.col,
            finalEndRow,
            finalEndCol,
            drawValue,
            fillMode
          );
          break;
        default:
          newChar = character;
      }

      updateCharacter(newChar);

      // Reset shape state
      setStartPoint(null);
      setCurrentPoint(null);
      setIsDrawingShape(false);
    } else if (inBatchRef.current) {
      // End pencil/brush batch
      endBatch?.("Draw");
      inBatchRef.current = false;
      lastPixelRef.current = null;
    }
  }, [
    tool,
    isShapeTool,
    isDrawingShape,
    startPoint,
    currentPoint,
    shiftHeld,
    drawValue,
    brushSize,
    fillMode,
    getCharacter,
    updateCharacter,
    endBatch,
  ]);

  // Handle pointer leaving canvas
  const handlePointerLeave = useCallback(() => {
    // For selection tools, cancel active operations but keep selection
    if (tool === "select") {
      if (isSelecting) {
        // Cancel incomplete selection
        setSelection(null);
        setIsSelecting(false);
      }
      setIsMovingSelection(false);
      moveStartRef.current = null;
      return;
    }

    // For shape tools, cancel the operation
    if (isShapeTool() && isDrawingShape) {
      setStartPoint(null);
      setCurrentPoint(null);
      setIsDrawingShape(false);
    }

    // For brush tools, end the batch
    if (inBatchRef.current) {
      endBatch?.("Draw");
      inBatchRef.current = false;
      lastPixelRef.current = null;
    }
  }, [tool, isShapeTool, isDrawingShape, isSelecting, endBatch]);

  // Get preview pixels for shape tools and selection
  const getPreview = useCallback((): Point[] => {
    // Selection preview (marching ants)
    if (tool === "select" && selection) {
      return getSelectionOutlinePixels(selection);
    }

    if (!isDrawingShape || !startPoint || !currentPoint) {
      return [];
    }

    return getPreviewPixels(tool, startPoint.row, startPoint.col, currentPoint.row, currentPoint.col, {
      brushSize,
      fillMode,
      snapAngle: shiftHeld && tool === "line",
      constrainSquare: shiftHeld && (tool === "rectangle" || tool === "ellipse"),
    });
  }, [tool, selection, isDrawingShape, startPoint, currentPoint, brushSize, fillMode, shiftHeld]);

  // Selection operations
  const cancelSelection = useCallback(() => {
    setSelection(null);
    setIsSelecting(false);
    setIsMovingSelection(false);
    moveStartRef.current = null;
  }, []);

  const hasSelection = useCallback(() => {
    return selection !== null;
  }, [selection]);

  const hasClipboard = useCallback(() => {
    return clipboard !== null;
  }, [clipboard]);

  const copyToClipboard = useCallback(() => {
    if (!selection) return;
    const character = getCharacter();
    const data = copySelection(character, selection);
    setClipboard(data);
  }, [selection, getCharacter]);

  const deleteSelection = useCallback(() => {
    if (!selection) return;
    const character = getCharacter();
    const newChar = clearSelection(character, selection);
    updateCharacter(newChar);
  }, [selection, getCharacter, updateCharacter]);

  const cutSelection = useCallback(() => {
    copyToClipboard();
    deleteSelection();
  }, [copyToClipboard, deleteSelection]);

  const pasteFromClipboard = useCallback(() => {
    if (!clipboard) return;
    const character = getCharacter();
    // Paste at top-left of current selection, or at (0,0) if no selection
    const targetRow = selection ? getSelectionRect(selection).minRow : 0;
    const targetCol = selection ? getSelectionRect(selection).minCol : 0;
    const newChar = pasteSelection(character, clipboard, targetRow, targetCol);
    updateCharacter(newChar);

    // Update selection to cover pasted area
    setSelection({
      startRow: targetRow,
      startCol: targetCol,
      endRow: targetRow + clipboard.height - 1,
      endCol: targetCol + clipboard.width - 1,
    });
  }, [clipboard, selection, getCharacter, updateCharacter]);

  const clearSelectionArea = useCallback(() => {
    cancelSelection();
  }, [cancelSelection]);

  return {
    state: {
      tool,
      brushSize,
      fillMode,
      drawValue,
      startPoint,
      currentPoint,
      isDrawingShape,
      shiftHeld,
      selection,
      isSelecting,
      isMovingSelection,
      clipboard,
    },
    setTool,
    setBrushSize,
    setFillMode,
    toggleDrawMode,
    setDrawValue,
    setShiftHeld,
    handlePointerDown,
    handlePointerMove,
    handlePointerUp,
    handlePointerLeave,
    getPreview,
    isShapeTool,
    supportsBrushSize,
    supportsFillMode,
    // Selection operations
    clearSelectionArea,
    copyToClipboard,
    cutSelection,
    pasteFromClipboard,
    deleteSelection,
    cancelSelection,
    hasSelection,
    hasClipboard,
  };
}
