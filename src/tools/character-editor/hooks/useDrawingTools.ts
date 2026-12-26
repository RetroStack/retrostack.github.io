/**
 * Drawing Tools Hook
 *
 * Manages drawing tool state and operations for the Character ROM Editor.
 * Supports: pencil, brush, line, rectangle, ellipse, flood fill, and selection.
 */

import { useState, useCallback, useEffect, useRef } from "react";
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
  fillSelectionArea,
  invertSelection as invertSelectionPixels,
  getSelectionOutlinePixels,
  getSelectionRect,
} from "@/tools/character-editor/lib/drawing";
import { Character } from "@/tools/character-editor/lib/types";
import { setPixel } from "@/tools/character-editor/lib/transforms";

/** Pending move state for non-destructive selection moving */
export interface PendingMove {
  /** Original character before move started */
  originalCharacter: Character;
  /** Original selection bounds before move started */
  originalSelection: SelectionBounds;
  /** Current offset from original position */
  offset: Point;
  /**
   * Which character the move was made on, when the host says which one it
   * shows. The move is committed there even if another is on screen by then.
   */
  characterIndex?: number;
}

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
  /** Pending move state (non-destructive preview) */
  pendingMove: PendingMove | null;
}

export interface UseDrawingToolsOptions {
  /** Callback to get current character */
  getCharacter: () => Character;
  /**
   * Callback to update character (will be batched). `index` names the
   * character a selection move was made on; without it, the one on screen.
   */
  updateCharacter: (char: Character, index?: number) => void;
  /** Which character `getCharacter` returns, for a host that shows one of several */
  getCharacterIndex?: () => number;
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
  /** Check if tool supports draw/erase mode toggle */
  supportsDrawModeToggle: (tool?: DrawingTool) => boolean;

  // Selection operations
  /** Clear the pixels in the selection, which stays: Delete, by another name */
  clearSelectionArea: () => void;
  /** Light every pixel in the selection */
  fillSelection: () => void;
  /** Flip every pixel in the selection */
  invertSelection: () => void;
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
  /** Check if a point is inside the current selection (for cursor) */
  isPointInSelection: (row: number, col: number) => boolean;
  /** Commit pending move (apply to character) */
  commitMove: () => void;
  /** Cancel pending move (restore original) */
  cancelMove: () => void;
  /** Get preview pixels for pending move (pixels to draw and clear) */
  getSelectionMovePreview: () => { drawPixels: Point[]; clearPixels: Point[]; offset: Point } | null;
}

/**
 * Hook for managing drawing tools in the character editor
 */
export function useDrawingTools(options: UseDrawingToolsOptions): UseDrawingToolsResult {
  const { getCharacter, getCharacterIndex, updateCharacter, startBatch, endBatch } = options;

  // Tool state
  const [tool, setToolState] = useState<DrawingTool>("pencil");
  const [brushSize, setBrushSizeState] = useState<BrushSize>(1);
  const [fillMode, setFillModeState] = useState<ShapeFillMode>("outline");
  const [drawValue, setDrawValueState] = useState(true);
  const [shiftHeld, setShiftHeld] = useState(false);

  // Shift constrains the shape tools, as their tooltips say. The key is
  // followed on the window: the canvas does not hold the keyboard, and it may
  // go down or up in the middle of a drag. Every key event says whether it is
  // down. One that goes to another window says nothing, so losing the keyboard
  // counts as letting go.
  useEffect(() => {
    const follow = (event: KeyboardEvent) => setShiftHeld(event.shiftKey);
    const letGo = () => setShiftHeld(false);
    window.addEventListener("keydown", follow);
    window.addEventListener("keyup", follow);
    window.addEventListener("blur", letGo);
    return () => {
      window.removeEventListener("keydown", follow);
      window.removeEventListener("keyup", follow);
      window.removeEventListener("blur", letGo);
    };
  }, []);

  // Shape drawing state
  const [startPoint, setStartPoint] = useState<Point | null>(null);
  const [currentPoint, setCurrentPoint] = useState<Point | null>(null);
  const [isDrawingShape, setIsDrawingShape] = useState(false);

  // Selection state
  const [selection, setSelection] = useState<SelectionBounds | null>(null);
  const [isSelecting, setIsSelecting] = useState(false);
  const [isMovingSelection, setIsMovingSelection] = useState(false);
  const [clipboard, setClipboard] = useState<SelectionData | null>(null);
  const [pendingMove, setPendingMove] = useState<PendingMove | null>(null);
  const moveStartRef = useRef<Point | null>(null);

  // Track if we're in a batch operation
  const inBatchRef = useRef(false);
  const lastPixelRef = useRef<string | null>(null);

  // Tool type checks
  const isShapeTool = useCallback(
    (t?: DrawingTool): boolean => {
      const checkTool = t ?? tool;
      return ["line", "rectangle", "ellipse"].includes(checkTool);
    },
    [tool],
  );

  const supportsBrushSize = useCallback(
    (t?: DrawingTool): boolean => {
      const checkTool = t ?? tool;
      return ["brush", "line", "rectangle", "ellipse"].includes(checkTool);
    },
    [tool],
  );

  const supportsFillMode = useCallback(
    (t?: DrawingTool): boolean => {
      const checkTool = t ?? tool;
      return ["rectangle", "ellipse"].includes(checkTool);
    },
    [tool],
  );

  const supportsDrawModeToggle = useCallback(
    (t?: DrawingTool): boolean => {
      const checkTool = t ?? tool;
      // Pencil always toggles pixels, so draw/erase mode doesn't apply
      // Selection tool also doesn't use draw/erase mode
      return !["pencil", "select"].includes(checkTool);
    },
    [tool],
  );

  // Tool setters
  const setTool = useCallback(
    (newTool: DrawingTool) => {
      // Auto-commit pending move when switching tools
      if (pendingMove && (pendingMove.offset.row !== 0 || pendingMove.offset.col !== 0)) {
        // Apply the move
        const newChar = moveSelection(
          pendingMove.originalCharacter,
          pendingMove.originalSelection,
          pendingMove.offset.row,
          pendingMove.offset.col,
        );
        updateCharacter(newChar, pendingMove.characterIndex);
      }
      setPendingMove(null);

      setToolState(newTool);
      // Reset drawing state when changing tools
      setStartPoint(null);
      setCurrentPoint(null);
      setIsDrawingShape(false);
      // Clear selection when switching away from select tool
      if (newTool !== "select") {
        setSelection(null);
        setIsSelecting(false);
        setIsMovingSelection(false);
      }
    },
    [pendingMove, updateCharacter],
  );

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
      return row >= rect.minRow && row <= rect.maxRow && col >= rect.minCol && col <= rect.maxCol;
    },
    [selection],
  );

  // Internal commit move function (applies pending move to character)
  const commitMoveInternal = useCallback(
    (clearSelection = false) => {
      if (!pendingMove || (pendingMove.offset.row === 0 && pendingMove.offset.col === 0)) {
        // No move to commit
        setPendingMove(null);
        if (clearSelection) {
          setSelection(null);
        }
        return;
      }

      // Apply the move to the original character
      const newChar = moveSelection(
        pendingMove.originalCharacter,
        pendingMove.originalSelection,
        pendingMove.offset.row,
        pendingMove.offset.col,
      );
      // To the character the move was made on. The page commits a pending
      // move when the user goes to another character, and by then "the
      // current character" is that other one.
      updateCharacter(newChar, pendingMove.characterIndex);
      setPendingMove(null);
      if (clearSelection) {
        setSelection(null);
      }
    },
    [pendingMove, updateCharacter],
  );

  // Public commit move function (clears selection)
  const commitMove = useCallback(() => {
    commitMoveInternal(true);
  }, [commitMoveInternal]);

  // Cancel move function (restores original state and clears selection)
  const cancelMove = useCallback(() => {
    if (!pendingMove) return;

    // Restore original character
    updateCharacter(pendingMove.originalCharacter, pendingMove.characterIndex);
    // Clear selection
    setSelection(null);
    setPendingMove(null);
  }, [pendingMove, updateCharacter]);

  // Get preview for selection move (pixels to draw and pixels to clear)
  const getSelectionMovePreview = useCallback((): {
    drawPixels: Point[];
    clearPixels: Point[];
    offset: Point;
  } | null => {
    if (!pendingMove || !selection) return null;
    if (pendingMove.offset.row === 0 && pendingMove.offset.col === 0) return null;

    const rect = getSelectionRect(pendingMove.originalSelection);
    const drawPixels: Point[] = [];
    const clearPixels: Point[] = [];

    // Clear ALL pixels in the original selection rectangle
    for (let row = rect.minRow; row <= rect.maxRow; row++) {
      for (let col = rect.minCol; col <= rect.maxCol; col++) {
        clearPixels.push({ row, col });
      }
    }

    // Process pixels at new position
    // - ON pixels: add to drawPixels (will be drawn)
    // - OFF pixels: add to clearPixels (will clear/overwrite any existing pixel at destination)
    for (let row = rect.minRow; row <= rect.maxRow; row++) {
      for (let col = rect.minCol; col <= rect.maxCol; col++) {
        const isOn = pendingMove.originalCharacter.pixels[row]?.[col];
        const destRow = row + pendingMove.offset.row;
        const destCol = col + pendingMove.offset.col;

        if (isOn) {
          drawPixels.push({ row: destRow, col: destCol });
        } else {
          // OFF pixels at destination also need to be cleared
          // This ensures the preview shows exact result of paste
          clearPixels.push({ row: destRow, col: destCol });
        }
      }
    }

    return { drawPixels, clearPixels, offset: pendingMove.offset };
  }, [pendingMove, selection]);

  // Track the effective draw value for current stroke (used for pencil toggle mode)
  const strokeValueRef = useRef<boolean>(true);

  // Handle pointer down
  const handlePointerDown = useCallback(
    (row: number, col: number, isRightClick?: boolean) => {
      // Determine draw value based on tool:
      // - Pencil: toggles pixel (opposite of current pixel state)
      // - Brush: uses drawValue, right-click inverts it
      // - Other tools: use drawValue, right-click erases
      let value: boolean;
      if (tool === "pencil") {
        // Pencil toggles - get current pixel state and use opposite
        const character = getCharacter();
        const currentPixelState = character.pixels[row]?.[col] ?? false;
        value = !currentPixelState;
      } else if (tool === "brush") {
        // Brush: right-click inverts the draw mode
        value = isRightClick ? !drawValue : drawValue;
      } else {
        // Other tools: right-click erases
        value = isRightClick ? false : drawValue;
      }

      // Store the stroke value for continuous drawing
      strokeValueRef.current = value;

      if (tool === "select") {
        // Selection tool
        if (selection && isPointInSelection(row, col)) {
          // Clicking inside existing selection - start moving
          setIsMovingSelection(true);
          moveStartRef.current = { row, col };
          // Initialize pending move if not already in one
          if (!pendingMove) {
            setPendingMove({
              originalCharacter: getCharacter(),
              originalSelection: selection,
              offset: { row: 0, col: 0 },
              characterIndex: getCharacterIndex?.(),
            });
          }
        } else {
          // Commit any pending move before starting new selection
          if (pendingMove) {
            commitMoveInternal();
          }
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
    [
      tool,
      drawValue,
      brushSize,
      isShapeTool,
      getCharacter,
      getCharacterIndex,
      updateCharacter,
      startBatch,
      selection,
      isPointInSelection,
      pendingMove,
      commitMoveInternal,
    ],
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
      } else if (tool === "select" && isMovingSelection && selection && moveStartRef.current && pendingMove) {
        // Move the selection (update offset for preview)
        const deltaRow = row - moveStartRef.current.row;
        const deltaCol = col - moveStartRef.current.col;

        if (deltaRow !== 0 || deltaCol !== 0) {
          // Update the pending move offset
          setPendingMove({
            ...pendingMove,
            offset: {
              row: pendingMove.offset.row + deltaRow,
              col: pendingMove.offset.col + deltaCol,
            },
          });

          // Update selection bounds to track current position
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
        // The pointer says where it is, not where it has been: a line from the pixel it was
        // on last joins the two. Setting this pixel alone left gaps in a quick stroke.
        const [lastRow, lastCol] = (lastPixelRef.current ?? pixelKey).split(",").map(Number) as [number, number];
        lastPixelRef.current = pixelKey;

        // Use the stroke value established at pointer down
        const value = strokeValueRef.current;

        updateCharacter(drawLine(getCharacter(), lastRow, lastCol, row, col, value, tool === "brush" ? brushSize : 1));
      }
    },
    [
      tool,
      brushSize,
      drawValue,
      isShapeTool,
      isDrawingShape,
      isSelecting,
      isMovingSelection,
      selection,
      pendingMove,
      getCharacter,
      updateCharacter,
    ],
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
        const snapped = snapToAngle(startPoint.row, startPoint.col, currentPoint.row, currentPoint.col);
        finalEndRow = snapped.row;
        finalEndCol = snapped.col;
      }

      if ((tool === "rectangle" || tool === "ellipse") && shiftHeld) {
        const constrained = constrainToSquare(startPoint.row, startPoint.col, currentPoint.row, currentPoint.col);
        finalEndRow = constrained.row;
        finalEndCol = constrained.col;
      }

      let newChar: Character;

      switch (tool) {
        case "line":
          newChar = drawLine(character, startPoint.row, startPoint.col, finalEndRow, finalEndCol, drawValue, brushSize);
          break;
        case "rectangle":
          newChar = drawRectangle(
            character,
            startPoint.row,
            startPoint.col,
            finalEndRow,
            finalEndCol,
            drawValue,
            fillMode,
            brushSize,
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
            fillMode,
            brushSize,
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

  // It let go of the selection, which is what Dismiss does, and cleared nothing.
  const clearSelectionArea = deleteSelection;

  const fillSelection = useCallback(() => {
    if (!selection) return;
    updateCharacter(fillSelectionArea(getCharacter(), selection, true));
  }, [selection, getCharacter, updateCharacter]);

  const invertSelection = useCallback(() => {
    if (!selection) return;
    updateCharacter(invertSelectionPixels(getCharacter(), selection));
  }, [selection, getCharacter, updateCharacter]);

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
      pendingMove,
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
    supportsDrawModeToggle,
    // Selection operations
    clearSelectionArea,
    fillSelection,
    invertSelection,
    copyToClipboard,
    cutSelection,
    pasteFromClipboard,
    deleteSelection,
    cancelSelection,
    hasSelection,
    hasClipboard,
    isPointInSelection,
    commitMove,
    cancelMove,
    getSelectionMovePreview,
  };
}
