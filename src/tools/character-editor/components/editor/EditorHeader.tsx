/**
 * Editor Header Component
 *
 * Consolidated header bar for the character editor containing:
 * - Back button to return to library
 * - Character set name with dirty indicator
 * - Current character info (index, ASCII value, control char name)
 * - Zoom controls with slider
 * - Color preset selector for foreground/background colors
 *
 * Uses shared editor components from core:
 * - DirtyIndicator
 * - ReadOnlyBadge
 *
 * @module tools/character-editor/components/editor/EditorHeader
 */
"use client";

import { ColorPresetSelector } from "../selectors/ColorPresetSelector";
import { CharacterInfoSlot } from "./CharacterInfoSlot";
import { CustomColors } from "@/tools/character-editor/lib/data/colorPresets";
import { ArrowLeftIcon } from "@/core/components/icons/ArrowIcons";
import { DirtyIndicator } from "@/core/editor/components/DirtyIndicator";
import { ReadOnlyBadge } from "@/core/editor/components/ReadOnlyBadge";
import { ZoomControls } from "@/tools/character-editor/components/editor/ZoomControls";

export interface EditorHeaderProps {
  /** Character set name */
  characterSetName: string;
  /** Whether this is a built-in (read-only) character set */
  isBuiltIn?: boolean;
  /** Whether there are unsaved changes */
  isDirty: boolean;
  /** Current character index (0-based) */
  characterIndex: number;
  /** Total number of characters */
  totalCharacters: number;
  /** Whether batch mode is active */
  batchMode?: boolean;
  /** Current zoom level */
  zoom: number;
  /** Minimum zoom level */
  minZoom?: number;
  /** Maximum zoom level */
  maxZoom?: number;
  /** Zoom step */
  zoomStep?: number;
  /** Callback when zoom changes */
  onZoomChange: (zoom: number) => void;
  /** Callback when zoom to fit is requested */
  onZoomToFit: () => void;
  /** Current colors */
  colors: CustomColors;
  /** Callback when colors change */
  onColorsChange: (colors: CustomColors) => void;
  /** Callback when back button is clicked */
  onBack: () => void;
  /** Additional CSS classes */
  className?: string;
}

/**
 * Consolidated header bar for the character editor
 * Contains: back button, set name, character info, zoom, and color controls
 */
export function EditorHeader({
  characterSetName,
  isBuiltIn = false,
  isDirty,
  characterIndex,
  totalCharacters,
  batchMode = false,
  zoom,
  minZoom = 8,
  maxZoom = 40,
  zoomStep = 4,
  onZoomChange,
  onZoomToFit,
  colors,
  onColorsChange,
  onBack,
  className = "",
}: EditorHeaderProps) {
  return (
    <div
      data-testid="editor-header"
      className={`flex items-center gap-4 px-4 py-2 bg-retro-navy/50 border-b border-retro-grid/50 ${className}`}
    >
      {/* Back button */}
      <button
        onClick={onBack}
        className="flex items-center gap-1 text-xs text-gray-400 hover:text-retro-cyan transition-colors whitespace-nowrap"
      >
        <ArrowLeftIcon className="w-3 h-3" />
        <span className="hidden lg:inline">Back</span>
      </button>

      {/* Character set name with read-only/dirty indicator */}
      <div className="flex items-center gap-2 text-sm text-gray-300 min-w-0">
        <span className="hidden lg:inline truncate max-w-[200px]" title={characterSetName}>
          {characterSetName}
        </span>
        {isBuiltIn && (
          <ReadOnlyBadge
            tooltip="Built-in character sets are read-only. Use 'Save As' to create an editable copy."
          />
        )}
        <DirtyIndicator isDirty={isDirty} />
      </div>

      {/* Divider */}
      <div className="w-px h-4 bg-retro-grid/50 hidden lg:block" />

      {/* Character info */}
      <div className="hidden lg:block">
        <CharacterInfoSlot
          characterIndex={characterIndex}
          totalCharacters={totalCharacters}
          batchMode={batchMode}
        />
      </div>

      {/* Flexible spacer */}
      <div className="flex-1" />

      {/* Zoom controls */}
      <ZoomControls
        zoom={zoom}
        minZoom={minZoom}
        maxZoom={maxZoom}
        zoomStep={zoomStep}
        onZoomChange={onZoomChange}
        onZoomToFit={onZoomToFit}
      />

      {/* Color preset selector */}
      <ColorPresetSelector colors={colors} onColorsChange={onColorsChange} />
    </div>
  );
}
