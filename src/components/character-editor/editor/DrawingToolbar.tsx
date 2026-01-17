/**
 * Drawing Toolbar Component
 *
 * Vertical toolbar for drawing tools in the character editor.
 * Displays tool selection buttons and tool options (brush size, fill mode).
 *
 * Tools:
 * - Pencil: Single pixel drawing
 * - Brush: Multi-pixel brush (1-4px sizes)
 * - Line: Straight lines with angle snapping
 * - Rectangle: Rectangle shapes (outline/filled)
 * - Ellipse: Ellipse shapes (outline/filled)
 * - Fill: Flood fill tool
 *
 * @module components/character-editor/editor/DrawingToolbar
 */
"use client";

import { useCallback } from "react";
import { DrawingTool, BrushSize, ShapeFillMode } from "@/lib/character-editor/drawing";
import {
  PencilIcon,
  BrushIcon,
  LineIcon,
  RectangleIcon,
  EllipseIcon,
  FillBucketIcon,
  EraserIcon,
  OutlineModeIcon,
  FilledModeIcon,
  SelectionIcon,
} from "@/components/ui/icons/DrawingIcons";
import { Tooltip } from "@/components/ui/Tooltip";

export interface DrawingToolbarProps {
  /** Currently selected tool */
  selectedTool: DrawingTool;
  /** Callback when tool is selected */
  onToolSelect: (tool: DrawingTool) => void;
  /** Current brush size */
  brushSize: BrushSize;
  /** Callback when brush size changes */
  onBrushSizeChange: (size: BrushSize) => void;
  /** Current shape fill mode */
  fillMode: ShapeFillMode;
  /** Callback when fill mode changes */
  onFillModeChange: (mode: ShapeFillMode) => void;
  /** Whether drawing (true) or erasing (false) */
  drawValue: boolean;
  /** Callback to toggle draw/erase mode */
  onToggleDrawMode: () => void;
  /** Whether toolbar is disabled */
  disabled?: boolean;
  /** Additional CSS classes */
  className?: string;
  /** Whether brush size is applicable for current tool */
  showBrushSize?: boolean;
  /** Whether fill mode is applicable for current tool */
  showFillMode?: boolean;
}

interface ToolButtonProps {
  tool: DrawingTool;
  selectedTool: DrawingTool;
  onClick: (tool: DrawingTool) => void;
  disabled?: boolean;
  tooltip: string;
  shortcut?: string;
  icon: React.ReactNode;
}

function ToolButton({ tool, selectedTool, onClick, disabled, tooltip, shortcut, icon }: ToolButtonProps) {
  const isSelected = tool === selectedTool;

  return (
    <Tooltip content={tooltip} shortcut={shortcut} position="right">
      <button
        onClick={() => onClick(tool)}
        disabled={disabled}
        className={`
          p-2.5 rounded transition-colors touch-target
          ${
            isSelected
              ? "bg-retro-amber/20 text-retro-amber border border-retro-amber/50 shadow-sm shadow-retro-amber/20"
              : "text-gray-400 hover:text-retro-cyan hover:bg-retro-purple/30 border border-transparent"
          }
          ${
            disabled
              ? "text-gray-600 cursor-not-allowed"
              : "text-gray-400 hover:text-retro-cyan hover:bg-retro-purple/30"
          }
        `}
        aria-pressed={isSelected}
        aria-label={tooltip}
      >
        {icon}
      </button>
    </Tooltip>
  );
}

interface FillModeToggleProps {
  fillMode: ShapeFillMode;
  onFillModeChange: (mode: ShapeFillMode) => void;
  disabled?: boolean;
}

/**
 * Toggle button for fill mode (outline/filled)
 * Shows current mode icon, amber when filled
 */
function FillModeToggle({ fillMode, onFillModeChange, disabled }: FillModeToggleProps) {
  const isFilled = fillMode === "filled";

  const handleToggle = useCallback(() => {
    onFillModeChange(isFilled ? "outline" : "filled");
  }, [isFilled, onFillModeChange]);

  return (
    <Tooltip content={isFilled ? "Filled (click for outline)" : "Outline (click for filled)"} position="right">
      <button
        onClick={handleToggle}
        disabled={disabled}
        className={`
          p-2.5 rounded transition-all duration-150 touch-target
          ${
            isFilled
              ? "bg-retro-amber/20 text-retro-amber border border-retro-amber/50"
              : "text-gray-400 hover:text-white hover:bg-gray-700/50 border border-transparent"
          }
          ${disabled ? "opacity-50 cursor-not-allowed" : "cursor-pointer"}
          active:scale-95
        `}
        aria-pressed={isFilled}
        aria-label={isFilled ? "Filled mode" : "Outline mode"}
      >
        {isFilled ? <FilledModeIcon className="w-5 h-5" /> : <OutlineModeIcon className="w-5 h-5" />}
      </button>
    </Tooltip>
  );
}

/**
 * Drawing toolbar with tool selection and options
 */
export function DrawingToolbar({
  selectedTool,
  onToolSelect,
  brushSize,
  onBrushSizeChange,
  fillMode,
  onFillModeChange,
  drawValue,
  onToggleDrawMode,
  disabled = false,
  className = "",
  showBrushSize = true,
  showFillMode = false,
}: DrawingToolbarProps) {
  const handleToolClick = useCallback(
    (tool: DrawingTool) => {
      onToolSelect(tool);
    },
    [onToolSelect],
  );

  const brushSizes: BrushSize[] = [1, 2, 3, 4];

  return (
    <div
      className={`
        flex flex-col items-center gap-1 py-2 px-1 bg-retro-navy/50 border-r border-retro-grid/30
        ${className}
      `}
      role="toolbar"
      aria-label="Drawing tools"
    >
      {/* Draw/Erase mode toggle */}
      <Tooltip content={drawValue ? "Drawing mode (click to erase)" : "Erase mode (click to draw)"} position="right">
        <button
          onClick={onToggleDrawMode}
          disabled={disabled}
          className={`
            p-2 rounded transition-all duration-150 mb-1
            ${drawValue ? "" : "bg-amber-500/20 text-amber-400 border border-amber-500/50"}
            ${disabled ? "opacity-50 cursor-not-allowed" : "cursor-pointer"}
          `}
          aria-pressed={!drawValue}
          aria-label={drawValue ? "Drawing mode" : "Erase mode"}
        >
          <EraserIcon className={`w-6 h-6 ${drawValue ? "opacity-50" : ""}`} />
        </button>
      </Tooltip>

      <div className="w-full h-px bg-retro-grid/30 my-1" />

      {/* Tool buttons */}
      <div className="flex items-center justify-center gap-1">
        <ToolButton
          tool="pencil"
          selectedTool={selectedTool}
          onClick={handleToolClick}
          disabled={disabled}
          tooltip="Pencil"
          shortcut="P"
          icon={<PencilIcon className="w-6 h-6" />}
        />
      </div>
      <div className="flex items-center justify-center gap-1">
        <ToolButton
          tool="brush"
          selectedTool={selectedTool}
          onClick={handleToolClick}
          disabled={disabled}
          tooltip="Brush"
          shortcut="B"
          icon={<BrushIcon className="w-6 h-6" />}
        />
      </div>
      <div className="flex items-center justify-center gap-1">
        <ToolButton
          tool="select"
          selectedTool={selectedTool}
          onClick={handleToolClick}
          disabled={disabled}
          tooltip="Selection"
          shortcut="S"
          icon={<SelectionIcon className="w-6 h-6" />}
        />
      </div>
      <div className="flex items-center justify-center gap-1">
        <ToolButton
          tool="line"
          selectedTool={selectedTool}
          onClick={handleToolClick}
          disabled={disabled}
          tooltip="Line (Shift for 45°)"
          shortcut="L"
          icon={<LineIcon className="w-6 h-6" />}
        />
      </div>
      <div className="flex items-center justify-center gap-1">
        <ToolButton
          tool="rectangle"
          selectedTool={selectedTool}
          onClick={handleToolClick}
          disabled={disabled}
          tooltip="Rectangle (Shift for square)"
          shortcut="R"
          icon={<RectangleIcon className="w-6 h-6" />}
        />
      </div>
      <div className="flex items-center justify-center gap-1">
        <ToolButton
          tool="ellipse"
          selectedTool={selectedTool}
          onClick={handleToolClick}
          disabled={disabled}
          tooltip="Ellipse (Shift for circle)"
          shortcut="E"
          icon={<EllipseIcon className="w-6 h-6" />}
        />
      </div>
      <div className="flex items-center justify-center gap-1">
        <ToolButton
          tool="fill"
          selectedTool={selectedTool}
          onClick={handleToolClick}
          disabled={disabled}
          tooltip="Fill"
          shortcut="F"
          icon={<FillBucketIcon className="w-6 h-6" />}
        />
      </div>

      {/* Brush size selector (for brush, line, rectangle, ellipse) */}
      {showBrushSize && (
        <>
          <div className="w-full h-px bg-retro-grid/30 my-1" />
          <div className="text-[9px] text-gray-500 uppercase tracking-wider mb-1">Size</div>
          <div className="flex flex-wrap gap-0.5 justify-center max-w-[48px]">
            {brushSizes.map((size) => (
              <Tooltip key={size} content={`${size}x${size} pixels`} position="right">
                <button
                  onClick={() => onBrushSizeChange(size)}
                  disabled={disabled}
                  className={`
                    w-5 h-5 rounded text-xs font-mono transition-all duration-150
                    ${
                      brushSize === size
                        ? "bg-retro-amber/20 text-retro-amber border border-retro-amber/50"
                        : "text-gray-400 hover:text-white hover:bg-gray-700/50 border border-transparent"
                    }
                    ${disabled ? "opacity-50 cursor-not-allowed" : "cursor-pointer"}
                  `}
                  aria-pressed={brushSize === size}
                  aria-label={`Brush size ${size}x${size}`}
                >
                  {size}
                </button>
              </Tooltip>
            ))}
          </div>
        </>
      )}

      {/* Fill mode selector (for rectangle, ellipse) */}
      {showFillMode && (
        <>
          <div className="w-full h-px bg-retro-grid/30 my-1" />
          <div className="text-[9px] text-gray-500 uppercase tracking-wider mb-1">Fill</div>
          <FillModeToggle fillMode={fillMode} onFillModeChange={onFillModeChange} disabled={disabled} />
        </>
      )}
    </div>
  );
}
