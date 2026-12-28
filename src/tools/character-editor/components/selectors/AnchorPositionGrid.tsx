"use client";

import { useId } from "react";
import { AnchorPoint } from "@/tools/character-editor/lib/types";
import { getAnchorPositions, getAnchorPositionLabel } from "@/tools/character-editor/lib/presets";

export interface AnchorPositionGridProps {
  /** Currently selected anchor position */
  value: AnchorPoint;
  /** Callback when anchor position changes */
  onChange: (anchor: AnchorPoint) => void;
  /** Optional label text */
  label?: string;
  /** Optional description text */
  description?: string;
}

// Get anchor positions from centralized presets
const ANCHOR_POSITIONS = getAnchorPositions();

/** The chosen position's look, in the accent of the dialog it stands in. */
const ACCENTS = {
  amber: { button: "border-retro-amber bg-retro-amber/20", dot: "bg-retro-amber" },
  cyan: { button: "border-retro-cyan bg-retro-cyan/20", dot: "bg-retro-cyan" },
} as const;

/**
 * The nine positions as a 3x3 of buttons, under whatever heading the caller
 * gives them. Each is named for its position and says whether it is the one
 * chosen: a tooltip and a color were all they had.
 */
export function AnchorButtons({
  value,
  onChange,
  accent = "amber",
}: {
  value: AnchorPoint;
  onChange: (anchor: AnchorPoint) => void;
  accent?: keyof typeof ACCENTS;
}) {
  return (
    <div className="grid grid-cols-3 gap-1 w-32 mx-auto">
      {ANCHOR_POSITIONS.map((pos) => {
        const isSelected = value === pos;
        return (
          <button
            key={pos}
            type="button"
            onClick={() => onChange(pos)}
            aria-label={getAnchorPositionLabel(pos)}
            aria-pressed={isSelected}
            className={`
              w-10 h-10 rounded border-2 transition-all
              flex items-center justify-center
              ${isSelected ? ACCENTS[accent].button : "border-retro-grid/50 bg-retro-dark hover:border-retro-grid"}
            `}
            title={getAnchorPositionLabel(pos)}
          >
            <div
              className={`
                w-3 h-3 rounded-sm transition-colors
                ${isSelected ? ACCENTS[accent].dot : "bg-gray-600"}
              `}
            />
          </button>
        );
      })}
    </div>
  );
}

/**
 * 3x3 grid for selecting anchor positions
 * Used for resize and scale operations
 */
export function AnchorPositionGrid({
  value,
  onChange,
  label = "Anchor Position",
  description,
}: AnchorPositionGridProps) {
  // The heading names the nine positions as a group: it was a label of nothing.
  const labelId = useId();
  return (
    <div role="group" aria-labelledby={labelId}>
      <span id={labelId} className="block text-sm text-gray-300 mb-2">{label}</span>
      {description && <p className="text-xs text-gray-400 mb-3">{description}</p>}
      <AnchorButtons value={value} onChange={onChange} />
    </div>
  );
}
