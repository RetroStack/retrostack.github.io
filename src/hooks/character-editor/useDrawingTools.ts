/**
 * Drawing Tools Hook
 *
 * Manages drawing tool state and operations for the Character ROM Editor.
 * Supports: pencil, brush, line, rectangle, ellipse, and flood fill.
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

  // Handle pointer down
  const handlePointerDown = useCallback(
    (row: number, col: number, isRightClick?: boolean) => {
      const value = isRightClick ? false : drawValue;

      if (isShapeTool()) {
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
    [tool, drawValue, brushSize, isShapeTool, getCharacter, updateCharacter, startBatch]
  );

  // Handle pointer move
  const handlePointerMove = useCallback(
    (row: number, col: number) => {
      if (isShapeTool() && isDrawingShape) {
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
    [tool, brushSize, drawValue, isShapeTool, isDrawingShape, getCharacter, updateCharacter]
  );

  // Handle pointer up
  const handlePointerUp = useCallback(() => {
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
  }, [isShapeTool, isDrawingShape, endBatch]);

  // Get preview pixels for shape tools
  const getPreview = useCallback((): Point[] => {
    if (!isDrawingShape || !startPoint || !currentPoint) {
      return [];
    }

    return getPreviewPixels(tool, startPoint.row, startPoint.col, currentPoint.row, currentPoint.col, {
      brushSize,
      fillMode,
      snapAngle: shiftHeld && tool === "line",
      constrainSquare: shiftHeld && (tool === "rectangle" || tool === "ellipse"),
    });
  }, [isDrawingShape, startPoint, currentPoint, tool, brushSize, fillMode, shiftHeld]);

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
  };
}
