/**
 * Editor Viewport Controls Component
 *
 * Combined zoom controls and color preset selector for the editor header.
 * Designed for use in the EditorPageLayout headerControlsSlot.
 *
 * @module tools/character-editor/components/editor/EditorViewportControls
 */
"use client";

import { ZoomControls } from "@/tools/character-editor/components/editor/ZoomControls";
import { ColorPresetSelector } from "@/tools/character-editor/components/selectors/ColorPresetSelector";
import type { CustomColors } from "@/tools/character-editor/lib/data/colorPresets";

export interface EditorViewportControlsProps {
  /** Current zoom level */
  zoom: number;
  /** Minimum zoom level */
  minZoom?: number;
  /** Maximum zoom level */
  maxZoom?: number;
  /** Zoom step increment */
  zoomStep?: number;
  /** Callback when zoom changes */
  onZoomChange: (zoom: number) => void;
  /** Callback when zoom-to-fit is requested */
  onZoomToFit: () => void;
  /** Current colors */
  colors: CustomColors;
  /** Callback when colors change */
  onColorsChange: (colors: CustomColors) => void;
  /** Additional CSS classes */
  className?: string;
}

/**
 * Combined zoom and color controls for the editor header
 */
export function EditorViewportControls({
  zoom,
  minZoom = 8,
  maxZoom = 40,
  zoomStep = 4,
  onZoomChange,
  onZoomToFit,
  colors,
  onColorsChange,
  className = "",
}: EditorViewportControlsProps) {
  return (
    <div className={`flex items-center gap-4 ${className}`}>
      <ZoomControls
        zoom={zoom}
        minZoom={minZoom}
        maxZoom={maxZoom}
        zoomStep={zoomStep}
        onZoomChange={onZoomChange}
        onZoomToFit={onZoomToFit}
      />
      <ColorPresetSelector colors={colors} onColorsChange={onColorsChange} />
    </div>
  );
}
