/**
 * Zoom Controls Component
 *
 * Zoom controls for the character editor interface.
 * Features zoom in/out buttons and optional zoom-to-fit button.
 *
 * @module tools/character-editor/components/editor/ZoomControls
 */
"use client";

import { Tooltip } from "@/core/components/Tooltip";
import { ZoomInIcon, ZoomOutIcon, ZoomToFitIcon } from "@/core/components/icons/UIIcons";

export interface ZoomControlsProps {
  /** Current zoom level */
  zoom: number;
  /** Minimum zoom level (default: 8) */
  minZoom?: number;
  /** Maximum zoom level (default: 40) */
  maxZoom?: number;
  /** Zoom step increment (default: 4) */
  zoomStep?: number;
  /** Callback when zoom changes */
  onZoomChange: (zoom: number) => void;
  /** Callback when zoom-to-fit is requested (optional) */
  onZoomToFit?: () => void;
  /** Whether to show the zoom value (default: true) */
  showValue?: boolean;
  /** Unit suffix for zoom display (default: "x") */
  zoomUnit?: string;
  /** Additional CSS classes */
  className?: string;
}

/**
 * Zoom controls with increment/decrement buttons and optional zoom-to-fit
 */
export function ZoomControls({
  zoom,
  minZoom = 8,
  maxZoom = 40,
  zoomStep = 4,
  onZoomChange,
  onZoomToFit,
  showValue = true,
  zoomUnit = "x",
  className = "",
}: ZoomControlsProps) {
  const handleZoomIn = () => {
    if (zoom < maxZoom) {
      onZoomChange(Math.min(zoom + zoomStep, maxZoom));
    }
  };

  const handleZoomOut = () => {
    if (zoom > minZoom) {
      onZoomChange(Math.max(zoom - zoomStep, minZoom));
    }
  };

  return (
    <div data-testid="zoom-controls" className={`flex items-center gap-1 ${className}`}>
      <Tooltip content="Zoom out" shortcut="-">
        <button
          onClick={handleZoomOut}
          disabled={zoom <= minZoom}
          className="p-1 text-gray-400 hover:text-retro-cyan disabled:opacity-30 disabled:cursor-not-allowed"
          aria-label="Zoom out"
        >
          <ZoomOutIcon className="w-6 h-6" />
        </button>
      </Tooltip>
      {showValue && (
        <span className="text-s text-gray-500 w-10 text-center">
          {zoom}{zoomUnit}
        </span>
      )}
      <Tooltip content="Zoom in" shortcut="+">
        <button
          onClick={handleZoomIn}
          disabled={zoom >= maxZoom}
          className="p-1 text-gray-400 hover:text-retro-cyan disabled:opacity-30 disabled:cursor-not-allowed"
          aria-label="Zoom in"
        >
          <ZoomInIcon className="w-6 h-6" />
        </button>
      </Tooltip>
      {onZoomToFit && (
        <Tooltip content="Zoom to fit" shortcut="0">
          <button
            onClick={onZoomToFit}
            className="p-1 text-gray-400 hover:text-retro-cyan ml-1"
            aria-label="Zoom to fit"
          >
            <ZoomToFitIcon className="w-6 h-6" />
          </button>
        </Tooltip>
      )}
    </div>
  );
}
