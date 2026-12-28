/**
 * Character ROM Detection Panel
 *
 * Displays detected character ROM regions in the current binary file.
 * Allows users to open regions in the Character Editor.
 *
 * @module tools/binary-editor/views/edit/components/CharacterRomPanel
 */
"use client";

import { couldNot } from "@/core/lib/storage/storageErrors";
import { useState, useCallback } from "react";
import { Button } from "@/core/components/Button";
import {
  detectCharacterRomRegions,
  PANEL_DETECTION_OPTIONS,
  getConfidenceLevel,
  formatRegionSize,
  type CharacterRomRegion,
} from "@/tools/binary-editor/lib/analysis/characterRom";
import { navigateToCharacterEditor } from "@/tools/binary-editor/lib/utils/crossNavigation";
import type { RomLoadAddresses } from "@/core/lib/rom/handoff";
import { formatOffsetHex } from "@/tools/binary-editor/lib/utils/conversion";
import { handoffTooLargeMessage } from "@/tools/binary-editor/lib/storage/keys";
import { useToast } from "@/core/components/toast/useToast";
import { ExternalLinkIcon } from "@/core/components/icons/NavigationIcons";
import { SpinnerIcon } from "@/core/components/icons/StatusIcons";
import { SearchIcon } from "@/core/components/icons/ViewIcons";
import { createLogger } from "@/core/lib/log";

const log = createLogger("binary-editor");

/**
 * Props for CharacterRomPanel
 */
export interface CharacterRomPanelProps {
  /** Binary data to analyze */
  data: Uint8Array;
  /** Original filename */
  fileName: string;
  /** Callback when a region is selected for highlighting */
  onSelectRegion?: (startOffset: number, endOffset: number) => void;
  /** Currently highlighted region */
  highlightedRegion?: { start: number; end: number } | null;
  /** What "Back to Binary Editor" leads to from a region's import: the library's document, or the file kept for it. */
  returnsTo?: { documentId?: string; addresses?: RomLoadAddresses };
}

/**
 * Get confidence color class
 */
function getConfidenceColor(confidence: number): string {
  if (confidence >= 0.7) return "text-green-400";
  if (confidence >= 0.5) return "text-yellow-400";
  return "text-orange-400";
}

/**
 * Get confidence badge class
 */
function getConfidenceBadgeClass(confidence: number): string {
  if (confidence >= 0.7) return "bg-green-500/20 text-green-400 border-green-500/30";
  if (confidence >= 0.5) return "bg-yellow-500/20 text-yellow-400 border-yellow-500/30";
  return "bg-orange-500/20 text-orange-400 border-orange-500/30";
}

/**
 * Character ROM Detection Panel
 */
export function CharacterRomPanel({ data, fileName, onSelectRegion, highlightedRegion, returnsTo }: CharacterRomPanelProps) {
  const toast = useToast();
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [regions, setRegions] = useState<CharacterRomRegion[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Analyze the data for character ROM regions
  const handleAnalyze = useCallback(() => {
    if (data.length === 0) {
      setError("No data to analyze");
      return;
    }

    setIsAnalyzing(true);
    setError(null);

    // Use setTimeout to allow UI to update
    setTimeout(() => {
      try {
        const detected = detectCharacterRomRegions(data, PANEL_DETECTION_OPTIONS);
        setRegions(detected);
        if (detected.length === 0) {
          setError("No character ROM regions detected");
        }
      } catch (err) {
        setError(couldNot("analyze the data", err));
        log.error("character ROM detection failed:", err);
      } finally {
        setIsAnalyzing(false);
      }
    }, 10);
  }, [data]);

  // Handle opening a region in the Character Editor
  const handleOpenInCharEditor = useCallback(
    (region: CharacterRomRegion) => {
      if (!navigateToCharacterEditor(data, region, fileName, undefined, returnsTo)) {
        toast.error(
          handoffTooLargeMessage(),
        );
      }
    },
    [data, fileName, returnsTo, toast],
  );

  // Handle selecting a region for highlighting
  const handleSelectRegion = useCallback(
    (region: CharacterRomRegion) => {
      onSelectRegion?.(region.startOffset, region.endOffset);
    },
    [onSelectRegion],
  );

  // Check if a region is currently highlighted
  const isRegionHighlighted = useCallback(
    (region: CharacterRomRegion): boolean => {
      if (!highlightedRegion) return false;
      return highlightedRegion.start === region.startOffset && highlightedRegion.end === region.endOffset;
    },
    [highlightedRegion],
  );

  return (
    <div className="p-4 space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-medium text-white">Character ROM Detection</h3>
      </div>

      {/* Analyze button */}
      {regions === null && !isAnalyzing && (
        <div className="space-y-3">
          <p className="text-xs text-gray-400">
            Analyze the file to detect character ROM regions that can be opened in the Character ROM Editor.
          </p>
          <Button variant="cyan" size="sm" onClick={handleAnalyze} className="w-full">
            <SearchIcon className="w-4 h-4 mr-2" />
            Detect Character ROM Regions
          </Button>
        </div>
      )}

      {/* Loading state */}
      {isAnalyzing && (
        <div className="flex items-center gap-2 text-gray-400">
          <SpinnerIcon className="w-4 h-4 animate-spin" />
          <span className="text-sm">Analyzing...</span>
        </div>
      )}

      {/* Error state */}
      {error && (
        <div className="text-sm text-gray-400 italic">
          {error}
          <button onClick={handleAnalyze} className="ml-2 text-retro-cyan hover:underline">
            Try again
          </button>
        </div>
      )}

      {/* Results */}
      {regions && regions.length > 0 && (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs text-gray-400">
              {regions.length} region{regions.length !== 1 ? "s" : ""} found
            </span>
            <button onClick={handleAnalyze} className="text-xs text-retro-cyan hover:underline">
              Re-analyze
            </button>
          </div>

          {/* Region list */}
          <div className="space-y-2">
            {regions.map((region, index) => (
              <RegionCard
                key={`${region.startOffset}-${region.endOffset}`}
                region={region}
                index={index}
                isHighlighted={isRegionHighlighted(region)}
                onSelect={() => handleSelectRegion(region)}
                onOpenInCharEditor={() => handleOpenInCharEditor(region)}
              />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

/**
 * Props for RegionCard
 */
interface RegionCardProps {
  region: CharacterRomRegion;
  index: number;
  isHighlighted: boolean;
  onSelect: () => void;
  onOpenInCharEditor: () => void;
}

/**
 * Card displaying a single detected region
 */
function RegionCard({ region, index, isHighlighted, onSelect, onOpenInCharEditor }: RegionCardProps) {
  return (
    <div
      className={`
        p-3 rounded border transition-colors cursor-pointer
        ${
          isHighlighted
            ? "border-retro-cyan bg-retro-cyan/10"
            : "border-retro-grid/30 bg-retro-dark/50 hover:border-retro-cyan/50"
        }
      `}
      onClick={onSelect}
    >
      <div className="flex items-start justify-between mb-2">
        <div className="flex items-center gap-2">
          <span className="text-xs text-gray-400">#{index + 1}</span>
          <span
            className={`
              text-xs px-1.5 py-0.5 rounded border
              ${getConfidenceBadgeClass(region.confidence)}
            `}
          >
            {getConfidenceLevel(region.confidence)}
          </span>
        </div>
        <span className={`text-xs ${getConfidenceColor(region.confidence)}`}>
          {(region.confidence * 100).toFixed(0)}%
        </span>
      </div>

      <div className="space-y-1 text-xs">
        <div className="flex justify-between text-gray-400">
          <span>Format:</span>
          <span className="text-white font-mono">
            {region.config.width}×{region.config.height}
          </span>
        </div>
        <div className="flex justify-between text-gray-400">
          <span>Characters:</span>
          <span className="text-white font-mono">{region.characterCount}</span>
        </div>
        <div className="flex justify-between text-gray-400">
          <span>Offset:</span>
          <span className="text-retro-cyan font-mono">{formatOffsetHex(region.startOffset)}</span>
        </div>
        <div className="flex justify-between text-gray-400">
          <span>Size:</span>
          <span className="text-white font-mono">{formatRegionSize(region.endOffset - region.startOffset)}</span>
        </div>
      </div>

      {/* The card's own click, for the keyboard: a div takes no Tab and no Enter. */}
      <button
        type="button"
        aria-pressed={isHighlighted}
        onClick={(e) => {
          e.stopPropagation();
          onSelect();
        }}
        className="
          mt-3 w-full py-1.5 px-2 text-xs font-medium
          bg-retro-cyan/10 text-retro-cyan border border-retro-cyan/30
          rounded hover:bg-retro-cyan/20 transition-colors
        "
      >
        Show in Grid
      </button>

      {/* Open in Character Editor button */}
      <button
        onClick={(e) => {
          e.stopPropagation();
          onOpenInCharEditor();
        }}
        className="
          mt-2 w-full py-1.5 px-2 text-xs font-medium
          bg-retro-pink/20 text-retro-pink border border-retro-pink/30
          rounded hover:bg-retro-pink/30 transition-colors
          flex items-center justify-center gap-1
        "
      >
        <ExternalLinkIcon className="w-3.5 h-3.5" />
        Open in Character ROM Editor
      </button>
    </div>
  );
}
