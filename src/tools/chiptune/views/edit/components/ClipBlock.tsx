"use client";

import type { ArrangementScale } from "@/tools/chiptune/lib/arrangementGeometry";
import { clipRect, repeatBoundaries, rowToX } from "@/tools/chiptune/lib/arrangementGeometry";
import type { ScheduledClip } from "@/tools/chiptune/lib/model/arrangement";

export interface ClipBlockProps {
  scheduled: ScheduledClip;
  trackIndex: number;
  color: string;
  scale: ArrangementScale;
  isSelected: boolean;
  onSelect: () => void;
  /** Move the clip a step along its lane: 1 later, -1 earlier. Left out where the song is not edited. */
  onNudge?: (direction: 1 | -1) => void;
  /** Take the clip off the lane. Left out where the song is not edited. */
  onRemove?: () => void;
}

/**
 * One clip on the arrangement.
 *
 * An HTML div rather than a canvas draw: clips number in the tens, and divs are
 * focusable, keyboard-navigable and assertable with Testing Library, none of
 * which a canvas rectangle is.
 *
 * Pointer selection is handled by the surface underneath, which hit-tests
 * against the resolved spans; this keeps only the keyboard path, so a clip is
 * reachable by tab and activated by Enter. The arrows move it along its lane
 * and Delete takes it away, as a drag and the inspector do for a pointer.
 * Plain arrows, as in the piano roll: Alt+Left is the browser's Back.
 */
export function ClipBlock({ scheduled, trackIndex, color, scale, isSelected, onSelect, onNudge, onRemove }: ClipBlockProps) {
  const rect = clipRect(scheduled.startRow, scheduled.endRow, trackIndex, scale);
  const empty = scheduled.endRow <= scheduled.startRow;
  const boundaries = repeatBoundaries(scheduled.startRow, scheduled.endRow, scheduled.pattern.lengthRows);

  return (
    <div
      role="button"
      tabIndex={0}
      aria-pressed={isSelected}
      aria-label={clipLabel(scheduled)}
      aria-keyshortcuts={onNudge || onRemove ? "ArrowLeft ArrowRight Delete" : undefined}
      data-clip-id={scheduled.clipId}
      onKeyDown={(event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          onSelect();
        } else if (onNudge && (event.key === "ArrowRight" || event.key === "ArrowLeft")) {
          // Claimed, so the pane does not scroll under the clip it is moving.
          event.preventDefault();
          onNudge(event.key === "ArrowRight" ? 1 : -1);
        } else if (onRemove && (event.key === "Delete" || event.key === "Backspace")) {
          event.preventDefault();
          onRemove();
        }
      }}
      style={{
        left: rect.left,
        width: rect.width,
        top: rect.top + 4,
        height: rect.height - 8,
        backgroundColor: empty ? "transparent" : `${color}33`,
        borderColor: empty ? "var(--retro-amber)" : color,
      }}
      className={`absolute rounded border overflow-hidden cursor-pointer transition-shadow ${
        empty ? "border-dashed" : ""
      } ${isSelected ? "ring-2 ring-retro-cyan ring-offset-2 ring-offset-retro-dark z-10" : ""}`}
    >
      {/* Repeat boundaries: the "regular boundaries for repetition" that make a
          looping clip legible instead of one long featureless block. */}
      {boundaries.map((row) => (
        <div
          key={row}
          className="absolute top-0 bottom-0 w-px"
          style={{ left: rowToX(row - scheduled.startRow, scale), backgroundColor: `${color}88` }}
        />
      ))}

      <span className="absolute inset-x-1 top-0.5 text-[10px] truncate pointer-events-none" style={{ color }}>
        {scheduled.pattern.name}
      </span>

      <span className="absolute bottom-0.5 left-1 text-[9px] font-mono text-gray-400 pointer-events-none">
        {badgeText(scheduled)}
      </span>

      {/* A clip that wanted to run longer than the next one allowed. Silent
          truncation is exactly the kind of thing that leaves a beginner unable
          to explain what they are hearing. */}
      {scheduled.truncated && (
        <span
          className="absolute bottom-0.5 right-1 text-[9px] text-retro-amber pointer-events-none"
          title="Cut short by the next clip"
        >
          cut
        </span>
      )}
    </div>
  );
}

function badgeText(scheduled: ScheduledClip): string {
  if (scheduled.endRow <= scheduled.startRow) return "empty";
  if (scheduled.endedBy === "natural" && scheduled.fullRepeats === 1 && scheduled.partialRows === 0) return "once";
  const partial = scheduled.partialRows > 0 ? "+" : "";
  return `×${scheduled.fullRepeats}${partial}`;
}

function clipLabel(scheduled: ScheduledClip): string {
  if (scheduled.endRow <= scheduled.startRow) return `${scheduled.pattern.name}, empty clip`;
  const passes = `${scheduled.fullRepeats} pass${scheduled.fullRepeats === 1 ? "" : "es"}`;
  const cut = scheduled.truncated ? ", cut short by the next clip" : "";
  return `${scheduled.pattern.name}, rows ${scheduled.startRow} to ${scheduled.endRow}, ${passes}${cut}`;
}
