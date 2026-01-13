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
    <Tooltip content={`${tooltip}${shortcut ? ` (${shortcut})` : ""}`} position="right">
      <button
        onClick={() => onClick(tool)}
        disabled={disabled}
        className={`
          p-2 rounded transition-all duration-150
          ${isSelected
            ? "bg-retro-pink/20 text-retro-pink border border-retro-pink/50 shadow-sm shadow-retro-pink/20"
            : "text-gray-400 hover:text-white hover:bg-gray-700/50 border border-transparent"
          }
          ${disabled ? "opacity-50 cursor-not-allowed" : "cursor-pointer"}
        `}
        aria-pressed={isSelected}
        aria-label={tooltip}
      >
        {icon}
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
    [onToolSelect]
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
            ${drawValue
              ? "bg-retro-cyan/20 text-retro-cyan border border-retro-cyan/50"
              : "bg-red-500/20 text-red-400 border border-red-500/50"
            }
            ${disabled ? "opacity-50 cursor-not-allowed" : "cursor-pointer"}
          `}
          aria-pressed={!drawValue}
          aria-label={drawValue ? "Drawing mode" : "Erase mode"}
        >
          <EraserIcon className={`w-4 h-4 ${drawValue ? "opacity-50" : ""}`} />
        </button>
      </Tooltip>

      <div className="w-full h-px bg-retro-grid/30 my-1" />

      {/* Tool buttons */}
      <ToolButton
        tool="pencil"
        selectedTool={selectedTool}
        onClick={handleToolClick}
        disabled={disabled}
        tooltip="Pencil"
        shortcut="P"
        icon={<PencilIcon className="w-4 h-4" />}
      />

      <ToolButton
        tool="brush"
        selectedTool={selectedTool}
        onClick={handleToolClick}
        disabled={disabled}
        tooltip="Brush"
        shortcut="B"
        icon={<BrushIcon className="w-4 h-4" />}
      />

      <ToolButton
        tool="line"
        selectedTool={selectedTool}
        onClick={handleToolClick}
        disabled={disabled}
        tooltip="Line (Shift for 45°)"
        shortcut="L"
        icon={<LineIcon className="w-4 h-4" />}
      />

      <ToolButton
        tool="rectangle"
        selectedTool={selectedTool}
        onClick={handleToolClick}
        disabled={disabled}
        tooltip="Rectangle (Shift for square)"
        shortcut="R"
        icon={<RectangleIcon className="w-4 h-4" />}
      />

      <ToolButton
        tool="ellipse"
        selectedTool={selectedTool}
        onClick={handleToolClick}
        disabled={disabled}
        tooltip="Ellipse (Shift for circle)"
        shortcut="E"
        icon={<EllipseIcon className="w-4 h-4" />}
      />

      <ToolButton
        tool="fill"
        selectedTool={selectedTool}
        onClick={handleToolClick}
        disabled={disabled}
        tooltip="Fill"
        shortcut="F"
        icon={<FillBucketIcon className="w-4 h-4" />}
      />

      <ToolButton
        tool="select"
        selectedTool={selectedTool}
        onClick={handleToolClick}
        disabled={disabled}
        tooltip="Selection"
        shortcut="S"
        icon={<SelectionIcon className="w-4 h-4" />}
      />

      {/* Brush size selector (for pencil, brush, line) */}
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
                    ${brushSize === size
                      ? "bg-retro-cyan/20 text-retro-cyan border border-retro-cyan/50"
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
          <div className="flex gap-0.5">
            <Tooltip content="Outline only" position="right">
              <button
                onClick={() => onFillModeChange("outline")}
                disabled={disabled}
                className={`
                  p-1.5 rounded transition-all duration-150
                  ${fillMode === "outline"
                    ? "bg-retro-violet/20 text-retro-violet border border-retro-violet/50"
                    : "text-gray-400 hover:text-white hover:bg-gray-700/50 border border-transparent"
                  }
                  ${disabled ? "opacity-50 cursor-not-allowed" : "cursor-pointer"}
                `}
                aria-pressed={fillMode === "outline"}
                aria-label="Outline mode"
              >
                <OutlineModeIcon className="w-4 h-4" />
              </button>
            </Tooltip>
            <Tooltip content="Filled shape" position="right">
              <button
                onClick={() => onFillModeChange("filled")}
                disabled={disabled}
                className={`
                  p-1.5 rounded transition-all duration-150
                  ${fillMode === "filled"
                    ? "bg-retro-violet/20 text-retro-violet border border-retro-violet/50"
                    : "text-gray-400 hover:text-white hover:bg-gray-700/50 border border-transparent"
                  }
                  ${disabled ? "opacity-50 cursor-not-allowed" : "cursor-pointer"}
                `}
                aria-pressed={fillMode === "filled"}
                aria-label="Filled mode"
              >
                <FilledModeIcon className="w-4 h-4" />
              </button>
            </Tooltip>
          </div>
        </>
      )}
    </div>
  );
}
