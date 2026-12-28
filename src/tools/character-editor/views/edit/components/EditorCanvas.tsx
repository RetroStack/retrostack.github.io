/**
 * Editor Canvas Component
 *
 * Main editing surface for character pixels. The central component where
 * users draw/edit individual character bitmaps.
 *
 * Features:
 * - Click/drag painting with left mouse (toggle/set on)
 * - Right-click drag painting (set off/erase)
 * - Ctrl/Cmd+scroll wheel for zooming
 * - Pinch-to-zoom on touch devices
 * - Batch editing mode with mixed-pixel visualization
 * - Overlay layer for tracing from another character set
 *
 * @module tools/character-editor/views/edit/components/EditorCanvas
 */
"use client";

import { useMemo, useCallback, useRef, useState, useEffect } from "react";
import { CharacterDisplay } from "@/tools/character-editor/components/character/CharacterDisplay";
import { Character, CharacterSetConfig } from "@/tools/character-editor/lib/types";
import { NoCharacterIcon } from "@/core/components/icons/EditorIcons";
import { usePinchZoom } from "@/core/hooks/usePinchZoom";

/** Point for preview pixels */
interface PreviewPoint {
  row: number;
  col: number;
}

/** How far each arrow moves the pixel cursor: rows, then columns. */
const CURSOR_STEPS: Record<string, readonly [number, number]> = {
  ArrowUp: [-1, 0],
  ArrowDown: [1, 0],
  ArrowLeft: [0, -1],
  ArrowRight: [0, 1],
};

export interface EditorCanvasProps {
  /** Character being edited */
  character: Character | null;
  /** Character set configuration */
  config: CharacterSetConfig;
  /** Callback when a pixel is toggled (isRightClick for erase mode) */
  onPixelToggle?: (row: number, col: number, isRightClick?: boolean) => void;
  /** Callback when a pixel is set (during drag) */
  onPixelSet?: (row: number, col: number, value: boolean) => void;
  /** Callback when drag starts */
  onDragStart?: () => void;
  /** Callback when drag ends */
  onDragEnd?: () => void;
  /** Get pixel state for batch editing */
  getPixelState?: (row: number, col: number) => "same-on" | "same-off" | "mixed";
  /** Whether batch editing mode is active */
  batchMode?: boolean;
  /** Foreground color */
  foregroundColor?: string;
  /** Background color */
  backgroundColor?: string;
  /** Grid line color */
  gridColor?: string;
  /** Grid line thickness */
  gridThickness?: number;
  /** Zoom level (scale factor) */
  zoom?: number;
  /** Minimum zoom level */
  minZoom?: number;
  /** Maximum zoom level */
  maxZoom?: number;
  /** Callback when zoom changes (for scroll wheel zoom) */
  onZoomChange?: (zoom: number) => void;
  /** Callback when hovering over a pixel (returns coordinates) */
  onPixelHover?: (row: number, col: number) => void;
  /** Callback when mouse leaves the canvas */
  onPixelLeave?: () => void;
  /** Additional CSS classes */
  className?: string;
  /** Overlay character for tracing (optional) */
  overlayCharacter?: Character | null;
  /** Configuration of the overlay character set */
  overlayConfig?: CharacterSetConfig;
  /** Overlay rendering mode */
  overlayMode?: "stretch" | "pixel" | "side-by-side";
  /** Preview pixels for shape tools (line, rectangle, ellipse) */
  previewPixels?: PreviewPoint[];
  /** Value to show for preview pixels (true=foreground, false=background) */
  previewValue?: boolean;
  /** Style for preview rendering: "fill" for shape tools, "selection" for dashed border */
  previewStyle?: "fill" | "selection";
  /** Callback to get hover pixels for immediate rendering (bypasses React state for responsiveness) */
  getHoverPreview?: (row: number, col: number) => { pixels: PreviewPoint[]; type: "cursor" | "brush" };
  /** Selection move preview (pixels to draw and clear during drag) */
  selectionMovePreview?: {
    drawPixels: PreviewPoint[];
    clearPixels: PreviewPoint[];
    offset: { row: number; col: number };
  } | null;
  /** Callback to check if a point is in the selection (for cursor) */
  isPointInSelection?: (row: number, col: number) => boolean;
  /** Foreground color for selection move preview */
  selectionPreviewColor?: string;
}

/**
 * Main editing canvas for character pixels
 */
export function EditorCanvas({
  character,
  config,
  onPixelToggle,
  onPixelSet,
  onDragStart,
  onDragEnd,
  getPixelState,
  batchMode = false,
  foregroundColor = "#ffffff",
  backgroundColor = "#000000",
  gridColor = "#4a4a4a",
  gridThickness = 1,
  zoom = 20,
  minZoom = 8,
  maxZoom = 40,
  onZoomChange,
  onPixelHover,
  onPixelLeave,
  className = "",
  overlayCharacter,
  overlayConfig,
  overlayMode = "pixel",
  previewPixels = [],
  previewValue = true,
  previewStyle = "fill",
  getHoverPreview,
  selectionMovePreview,
  isPointInSelection,
  selectionPreviewColor = "#ffffff",
}: EditorCanvasProps) {
  const overlayCanvasRef = useRef<HTMLCanvasElement>(null);
  const previewCanvasRef = useRef<HTMLCanvasElement>(null);
  const hoverCanvasRef = useRef<HTMLCanvasElement>(null);
  const selectionMoveCanvasRef = useRef<HTMLCanvasElement>(null);
  const getHoverPreviewRef = useRef(getHoverPreview);
  const previewValueRef = useRef(previewValue);
  const [isDragging, setIsDragging] = useState(false);
  const [dragValue, setDragValue] = useState<boolean | null>(null);
  const [hoverPos, setHoverPos] = useState<{ row: number; col: number } | null>(null);

  // Use pinch-to-zoom hook
  const {
    handlers: pinchHandlers,
    containerRef,
  } = usePinchZoom({
    zoom,
    minZoom,
    maxZoom,
    onZoomChange: onZoomChange || (() => {}),
    sensitivity: 20,
  });

  // Keep refs in sync
  useEffect(() => {
    getHoverPreviewRef.current = getHoverPreview;
  }, [getHoverPreview]);
  useEffect(() => {
    previewValueRef.current = previewValue;
  }, [previewValue]);

  // Immediate hover preview drawing function (bypasses React render cycle)
  const drawHoverPreview = useCallback(
    (row: number, col: number) => {
      const canvas = hoverCanvasRef.current;
      if (!canvas || !getHoverPreviewRef.current) return;

      const ctx = canvas.getContext("2d");
      if (!ctx) return;

      // Don't show hover preview if there are active preview pixels (dragging)
      if (previewPixels.length > 0) return;

      const cellSize = zoom + gridThickness;
      const canvasWidth = config.width * cellSize + gridThickness;
      const canvasHeight = config.height * cellSize + gridThickness;

      // Ensure canvas size is correct
      if (canvas.width !== canvasWidth || canvas.height !== canvasHeight) {
        canvas.width = canvasWidth;
        canvas.height = canvasHeight;
      }

      // Clear canvas
      ctx.clearRect(0, 0, canvasWidth, canvasHeight);

      // Get hover preview from callback
      const preview = getHoverPreviewRef.current(row, col);
      if (!preview || preview.pixels.length === 0) return;

      if (preview.type === "brush") {
        // Brush preview - show actual brush shape with semi-transparent fill
        ctx.fillStyle = previewValueRef.current
          ? "rgba(0, 245, 255, 0.4)" // cyan for drawing
          : "rgba(255, 42, 109, 0.4)"; // pink for erasing

        for (const pixel of preview.pixels) {
          if (pixel.row >= 0 && pixel.row < config.height && pixel.col >= 0 && pixel.col < config.width) {
            const x = pixel.col * cellSize + gridThickness;
            const y = pixel.row * cellSize + gridThickness;
            ctx.fillRect(x, y, zoom, zoom);
          }
        }
      } else {
        // Cursor preview - show a crosshair/indicator (cyan for draw, pink for erase)
        const pixel = preview.pixels[0];
        if (pixel && pixel.row >= 0 && pixel.row < config.height && pixel.col >= 0 && pixel.col < config.width) {
          const x = pixel.col * cellSize + gridThickness;
          const y = pixel.row * cellSize + gridThickness;

          // Use cyan for drawing, pink for erasing
          const cursorColor = previewValueRef.current ? "#00f5ff" : "#ff2a6d";

          // Draw crosshair border
          ctx.strokeStyle = cursorColor;
          ctx.lineWidth = 2;
          ctx.strokeRect(x, y, zoom, zoom);

          // Draw corner accents
          ctx.fillStyle = cursorColor;
          const cornerSize = Math.min(4, Math.floor(zoom / 4));
          // Top-left
          ctx.fillRect(x, y, cornerSize, 2);
          ctx.fillRect(x, y, 2, cornerSize);
          // Top-right
          ctx.fillRect(x + zoom - cornerSize, y, cornerSize, 2);
          ctx.fillRect(x + zoom - 2, y, 2, cornerSize);
          // Bottom-left
          ctx.fillRect(x, y + zoom - 2, cornerSize, 2);
          ctx.fillRect(x, y + zoom - cornerSize, 2, cornerSize);
          // Bottom-right
          ctx.fillRect(x + zoom - cornerSize, y + zoom - 2, cornerSize, 2);
          ctx.fillRect(x + zoom - 2, y + zoom - cornerSize, 2, cornerSize);
        }
      }
    },
    [zoom, gridThickness, config.width, config.height, previewPixels.length],
  );

  // Clear hover preview
  const clearHoverPreview = useCallback(() => {
    const canvas = hoverCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
  }, []);

  // The pixel cursor's place: where the pointer last was, or where the keys have moved it.
  const cursorRef = useRef({ row: 0, col: 0 });
  // A press of the pointer inside the canvas focuses it too. The keys are the
  // page's then, as they were before the canvas could take the focus: Up and
  // Down go on being Previous and Next Character for whoever draws with the
  // pointer. Reached with Tab, the canvas has its cursor.
  const focusedByPointer = useRef(false);

  // Wrapped hover callback that also draws immediately and tracks position
  const handlePixelHover = useCallback(
    (row: number, col: number) => {
      cursorRef.current = { row, col };
      setHoverPos({ row, col });
      onPixelHover?.(row, col);
      if (getHoverPreviewRef.current) {
        drawHoverPreview(row, col);
      }
    },
    [onPixelHover, drawHoverPreview],
  );

  // Wrapped leave callback that also clears hover preview
  const handlePixelLeave = useCallback(() => {
    setHoverPos(null);
    onPixelLeave?.();
    clearHoverPreview();
  }, [onPixelLeave, clearHoverPreview]);

  // Calculate mixed pixels for batch editing display
  const mixedPixels = useMemo(() => {
    if (!batchMode || !getPixelState || !character) return undefined;

    const mixed = new Set<string>();
    for (let row = 0; row < config.height; row++) {
      for (let col = 0; col < config.width; col++) {
        if (getPixelState(row, col) === "mixed") {
          mixed.add(`${row},${col}`);
        }
      }
    }
    return mixed.size > 0 ? mixed : undefined;
  }, [batchMode, getPixelState, character, config.height, config.width]);

  // Calculate overlay canvas dimensions and render
  useEffect(() => {
    const canvas = overlayCanvasRef.current;
    if (!canvas || !overlayConfig) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    // Calculate main canvas dimensions (matching PixelGrid calculations)
    const mainWidth = config.width;
    const mainHeight = config.height;
    const overlayWidth = overlayConfig.width;
    const overlayHeight = overlayConfig.height;

    // Canvas dimensions should match the main character display (with grid)
    const cellSize = zoom + gridThickness;
    const canvasWidth = mainWidth * cellSize + gridThickness;
    const canvasHeight = mainHeight * cellSize + gridThickness;

    // Set canvas size
    canvas.width = canvasWidth;
    canvas.height = canvasHeight;

    // Clear canvas
    ctx.clearRect(0, 0, canvasWidth, canvasHeight);

    // If no overlay character at current index, nothing to draw
    if (!overlayCharacter) return;

    // Semi-transparent pink for overlay pixels
    const overlayColor = "rgba(255, 0, 128, 0.5)";
    ctx.fillStyle = overlayColor;

    if (overlayMode === "stretch") {
      // Stretch mode: shrink overlay to fit within current character's canvas area
      // Each overlay pixel is drawn at a smaller size to fit all pixels
      const availableWidth = mainWidth * cellSize;
      const availableHeight = mainHeight * cellSize;

      // Calculate pixel size to fit overlay within available space
      const pixelWidth = availableWidth / overlayWidth;
      const pixelHeight = availableHeight / overlayHeight;

      for (let row = 0; row < overlayHeight; row++) {
        for (let col = 0; col < overlayWidth; col++) {
          const isOn = overlayCharacter.pixels[row]?.[col] || false;
          if (isOn) {
            const x = gridThickness + col * pixelWidth;
            const y = gridThickness + row * pixelHeight;
            ctx.fillRect(x, y, pixelWidth, pixelHeight);
          }
        }
      }
    } else {
      // Pixel-by-pixel mode: draw at same scale, clip to visible area
      const maxRows = Math.min(overlayHeight, mainHeight);
      const maxCols = Math.min(overlayWidth, mainWidth);

      for (let row = 0; row < maxRows; row++) {
        for (let col = 0; col < maxCols; col++) {
          const isOn = overlayCharacter.pixels[row]?.[col] || false;
          if (isOn) {
            const x = col * cellSize + gridThickness;
            const y = row * cellSize + gridThickness;
            ctx.fillRect(x, y, zoom, zoom);
          }
        }
      }
    }
  }, [overlayCharacter, overlayConfig, overlayMode, config.width, config.height, zoom, gridThickness]);

  // Render preview pixels for shape tools
  useEffect(() => {
    const canvas = previewCanvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    // Calculate canvas dimensions
    const cellSize = zoom + gridThickness;
    const canvasWidth = config.width * cellSize + gridThickness;
    const canvasHeight = config.height * cellSize + gridThickness;

    canvas.width = canvasWidth;
    canvas.height = canvasHeight;

    // Clear canvas
    ctx.clearRect(0, 0, canvasWidth, canvasHeight);

    // If no preview pixels, nothing to draw
    if (previewPixels.length === 0) return;

    if (previewStyle === "selection") {
      // Selection style: draw dashed cyan border around the bounds
      // Calculate bounding box from preview pixels
      let minRow = Infinity,
        maxRow = -Infinity;
      let minCol = Infinity,
        maxCol = -Infinity;

      for (const { row, col } of previewPixels) {
        if (row >= 0 && row < config.height && col >= 0 && col < config.width) {
          minRow = Math.min(minRow, row);
          maxRow = Math.max(maxRow, row);
          minCol = Math.min(minCol, col);
          maxCol = Math.max(maxCol, col);
        }
      }

      if (minRow <= maxRow && minCol <= maxCol) {
        // Calculate pixel coordinates for the selection border
        const x = minCol * cellSize + gridThickness;
        const y = minRow * cellSize + gridThickness;
        const width = (maxCol - minCol + 1) * cellSize - gridThickness;
        const height = (maxRow - minRow + 1) * cellSize - gridThickness;

        // Draw dashed cyan border
        ctx.strokeStyle = "#00ffff"; // bright cyan for selection
        ctx.lineWidth = 1;
        ctx.setLineDash([4, 4]);
        ctx.strokeRect(x, y, width, height);

        // Draw corner markers for better visibility
        ctx.fillStyle = "#00ffff";
        const markerSize = 4;
        // Top-left
        ctx.fillRect(x, y, markerSize, 2);
        ctx.fillRect(x, y, 2, markerSize);
        // Top-right
        ctx.fillRect(x + width - markerSize, y, markerSize, 2);
        ctx.fillRect(x + width - 2, y, 2, markerSize);
        // Bottom-left
        ctx.fillRect(x, y + height - 2, markerSize, 2);
        ctx.fillRect(x, y + height - markerSize, 2, markerSize);
        // Bottom-right
        ctx.fillRect(x + width - markerSize, y + height - 2, markerSize, 2);
        ctx.fillRect(x + width - 2, y + height - markerSize, 2, markerSize);
      }
    } else {
      // Fill style: semi-transparent fill for each pixel
      const previewColor = previewValue
        ? "rgba(0, 245, 255, 0.5)" // cyan for drawing
        : "rgba(255, 42, 109, 0.5)"; // pink for erasing
      ctx.fillStyle = previewColor;

      // Draw each preview pixel
      for (const { row, col } of previewPixels) {
        if (row >= 0 && row < config.height && col >= 0 && col < config.width) {
          const x = col * cellSize + gridThickness;
          const y = row * cellSize + gridThickness;
          ctx.fillRect(x, y, zoom, zoom);
        }
      }
    }
  }, [previewPixels, previewValue, previewStyle, config.width, config.height, zoom, gridThickness]);

  // Render selection move preview
  useEffect(() => {
    const canvas = selectionMoveCanvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    // Calculate canvas dimensions
    const cellSize = zoom + gridThickness;
    const canvasWidth = config.width * cellSize + gridThickness;
    const canvasHeight = config.height * cellSize + gridThickness;

    canvas.width = canvasWidth;
    canvas.height = canvasHeight;

    // Clear canvas
    ctx.clearRect(0, 0, canvasWidth, canvasHeight);

    // If no selection move preview, nothing to draw
    if (!selectionMovePreview) return;
    if (selectionMovePreview.drawPixels.length === 0 && selectionMovePreview.clearPixels.length === 0) return;

    // First, draw background color where pixels will be cleared (original position)
    ctx.fillStyle = backgroundColor;
    for (const { row, col } of selectionMovePreview.clearPixels) {
      if (row >= 0 && row < config.height && col >= 0 && col < config.width) {
        const x = col * cellSize + gridThickness;
        const y = row * cellSize + gridThickness;
        ctx.fillRect(x, y, zoom, zoom);
      }
    }

    // Then, draw foreground color where pixels will be added (new position)
    ctx.fillStyle = selectionPreviewColor;
    for (const { row, col } of selectionMovePreview.drawPixels) {
      if (row >= 0 && row < config.height && col >= 0 && col < config.width) {
        const x = col * cellSize + gridThickness;
        const y = row * cellSize + gridThickness;
        ctx.fillRect(x, y, zoom, zoom);
      }
    }
  }, [selectionMovePreview, selectionPreviewColor, backgroundColor, config.width, config.height, zoom, gridThickness]);

  const handlePixelClick = useCallback(
    (row: number, col: number, isRightClick?: boolean) => {
      if (!isDragging) {
        // Start batch mode before any pixel changes
        onDragStart?.();
        // Pass the click to onPixelToggle with right-click info
        onPixelToggle?.(row, col, isRightClick);
        // Set drag value based on right-click (erase) or the new state (draw)
        if (isRightClick) {
          setDragValue(false);
        } else {
          const currentValue = character?.pixels[row]?.[col] ?? false;
          setDragValue(!currentValue);
        }
        setIsDragging(true);
      }
    },
    [isDragging, onPixelToggle, onDragStart, character],
  );

  const handlePixelDrag = useCallback(
    (row: number, col: number) => {
      if (isDragging && dragValue !== null && onPixelSet) {
        onPixelSet(row, col, dragValue);
      }
    },
    [isDragging, dragValue, onPixelSet],
  );

  const handleDragEnd = useCallback(() => {
    if (isDragging) {
      setIsDragging(false);
      setDragValue(null);
      onDragEnd?.();
    }
  }, [isDragging, onDragEnd]);

  // The canvas from the keyboard. The arrows move a pixel cursor, drawn where
  // the pointer's hover is drawn, and Space is the pointer's press at it:
  // down with the key and up with its release, through the handlers of a
  // click, so that holding it and moving drags as the pointer does.
  const cursorPlace = useCallback(
    (rowStep = 0, colStep = 0) => ({
      row: Math.min(Math.max(cursorRef.current.row + rowStep, 0), config.height - 1),
      col: Math.min(Math.max(cursorRef.current.col + colStep, 0), config.width - 1),
    }),
    [config.height, config.width],
  );

  const handleKeyDown = useCallback(
    (event: React.KeyboardEvent<HTMLDivElement>) => {
      if (event.target !== event.currentTarget || focusedByPointer.current) return;
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      const step = CURSOR_STEPS[event.key];
      if (step) {
        // Kept from the page, where Up and Down are Previous and Next Character.
        event.preventDefault();
        const { row, col } = cursorPlace(step[0], step[1]);
        handlePixelHover(row, col);
        handlePixelDrag(row, col);
      } else if (event.key === " ") {
        event.preventDefault();
        if (event.repeat) return;
        const { row, col } = cursorPlace();
        handlePixelClick(row, col, false);
      }
    },
    [cursorPlace, handlePixelHover, handlePixelDrag, handlePixelClick],
  );

  const handleKeyUp = useCallback(
    (event: React.KeyboardEvent<HTMLDivElement>) => {
      if (event.key === " " && event.target === event.currentTarget) handleDragEnd();
    },
    [handleDragEnd],
  );

  const handleFocus = useCallback(
    (event: React.FocusEvent<HTMLDivElement>) => {
      if (event.target !== event.currentTarget || focusedByPointer.current) return;
      const { row, col } = cursorPlace();
      handlePixelHover(row, col);
    },
    [cursorPlace, handlePixelHover],
  );

  const handleBlur = useCallback(
    (event: React.FocusEvent<HTMLDivElement>) => {
      if (event.target !== event.currentTarget) return;
      const hadCursor = !focusedByPointer.current;
      focusedByPointer.current = false;
      // A press that was being held ends here, and the keys' cursor goes with the focus.
      handleDragEnd();
      if (hadCursor) handlePixelLeave();
    },
    [handleDragEnd, handlePixelLeave],
  );

  // Handle scroll wheel zoom
  // Ctrl or Cmd with the wheel zooms the canvas, and only the canvas. The listener is on the
  // element itself and not React's onWheel: React listens for the wheel as a passive listener,
  // where preventDefault does nothing, so the page zoomed along (a trackpad pinch included).
  const wheelZoomRef = useRef({ zoom, minZoom, maxZoom, onZoomChange });
  useEffect(() => {
    wheelZoomRef.current = { zoom, minZoom, maxZoom, onZoomChange };
  }, [zoom, minZoom, maxZoom, onZoomChange]);
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    const handleWheel = (e: WheelEvent) => {
      if (!e.ctrlKey && !e.metaKey) return;
      e.preventDefault();
      const now = wheelZoomRef.current;
      const newZoom = Math.min(now.maxZoom, Math.max(now.minZoom, now.zoom + (e.deltaY > 0 ? -4 : 4)));
      if (newZoom !== now.zoom) now.onZoomChange?.(newZoom);
    };
    container.addEventListener("wheel", handleWheel, { passive: false });
    return () => container.removeEventListener("wheel", handleWheel);
  }, [containerRef]);


  if (!character) {
    return (
      <div className={`flex items-center justify-center h-full ${className}`}>
        <div className="text-center text-gray-400">
          <NoCharacterIcon className="w-16 h-16 mx-auto mb-4 opacity-50" />
          <p>No character selected</p>
        </div>
      </div>
    );
  }

  // Calculate canvas dimensions for overlays
  const cellSize = zoom + gridThickness;

  // Determine cursor based on whether hovering over selection
  const isOverSelection = hoverPos && isPointInSelection?.(hoverPos.row, hoverPos.col);
  const cursorStyle = isOverSelection ? "move" : "crosshair";

  return (
    <div
      ref={containerRef}
      data-testid="editor-canvas"
      className={`flex items-center justify-center w-full h-full overflow-hidden ${className}`}
      style={{ cursor: cursorStyle }}
      role="application"
      aria-label="Pixel editor canvas"
      aria-roledescription="Pixel editor"
      tabIndex={0}
      onPointerDownCapture={() => {
        focusedByPointer.current = true;
      }}
      onKeyDown={handleKeyDown}
      onKeyUp={handleKeyUp}
      onFocus={handleFocus}
      onBlur={handleBlur}
      onTouchStart={pinchHandlers.onTouchStart}
      onTouchMove={pinchHandlers.onTouchMove}
      onTouchEnd={pinchHandlers.onTouchEnd}
      onTouchCancel={pinchHandlers.onTouchCancel}
    >
      <div className="inline-block" onMouseLeave={handleDragEnd} onMouseUp={handleDragEnd}>
        <div className="relative">
          <CharacterDisplay
            character={character}
            mode="large"
            scale={zoom}
            foregroundColor={foregroundColor}
            backgroundColor={backgroundColor}
            gridColor={gridColor}
            gridThickness={gridThickness}
            onPixelClick={handlePixelClick}
            onPixelDrag={handlePixelDrag}
            onDragEnd={handleDragEnd}
            onPixelHover={handlePixelHover}
            onPixelLeave={handlePixelLeave}
            interactive={true}
            mixedPixels={mixedPixels}
          />
          {/* Overlay canvas for tracing another character set (not shown in side-by-side mode) */}
          {overlayConfig &&
            overlayMode !== "side-by-side" &&
            (() => {
              const w = config.width * cellSize + gridThickness;
              const h = config.height * cellSize + gridThickness;
              return (
                <canvas
                  ref={overlayCanvasRef}
                  className="absolute top-0 left-0 pointer-events-none"
                  style={{
                    imageRendering: "pixelated",
                    zIndex: 10,
                    width: w,
                    height: h,
                  }}
                />
              );
            })()}
          {/* Preview canvas for shape tools (line, rectangle, ellipse) */}
          {previewPixels.length > 0 && (
            <canvas
              ref={previewCanvasRef}
              className="absolute top-0 left-0 pointer-events-none"
              style={{
                imageRendering: "pixelated",
                zIndex: 12,
                width: config.width * cellSize + gridThickness,
                height: config.height * cellSize + gridThickness,
              }}
              aria-hidden="true"
            />
          )}
          {/* Hover preview canvas (shown when hovering before clicking) */}
          {getHoverPreview && (
            <canvas
              ref={hoverCanvasRef}
              className="absolute top-0 left-0 pointer-events-none"
              style={{
                imageRendering: "pixelated",
                zIndex: 11,
                width: config.width * cellSize + gridThickness,
                height: config.height * cellSize + gridThickness,
              }}
              aria-hidden="true"
            />
          )}
          {/* Selection move preview canvas (shown when dragging selection) */}
          {selectionMovePreview &&
            (selectionMovePreview.drawPixels.length > 0 || selectionMovePreview.clearPixels.length > 0) && (
              <canvas
                ref={selectionMoveCanvasRef}
                className="absolute top-0 left-0 pointer-events-none"
                style={{
                  imageRendering: "pixelated",
                  zIndex: 13,
                  width: config.width * cellSize + gridThickness,
                  height: config.height * cellSize + gridThickness,
                }}
                aria-hidden="true"
              />
            )}
        </div>
      </div>
    </div>
  );
}
