"use client";

import { useMemo } from "react";

import type { ArrangementScale } from "@/tools/chiptune/lib/arrangementGeometry";
import { rowToX, rulerMarks } from "@/tools/chiptune/lib/arrangementGeometry";
import type { SectionMarker } from "@/tools/chiptune/lib/types";

export interface ArrangementRulerProps {
  endRow: number;
  scale: ArrangementScale;
  width: number;
  sections?: SectionMarker[];
  onScrub?: (row: number) => void;
}

export const RULER_HEIGHT = 28;

/**
 * Bar numbers over the arrangement.
 *
 * Clicking it moves the playhead, which is what every DAW's ruler does and the
 * first thing anyone tries.
 */
export function ArrangementRuler({ endRow, scale, width, sections = [], onScrub }: ArrangementRulerProps) {
  const marks = useMemo(() => rulerMarks(0, endRow + scale.rowsPerBar, scale), [endRow, scale]);

  return (
    <div
      style={{ width, height: RULER_HEIGHT }}
      className={`relative bg-retro-navy/50 border-b border-retro-grid/30 select-none ${
        onScrub ? "cursor-pointer" : ""
      }`}
      onPointerDown={
        onScrub
          ? (event) => {
              const bounds = event.currentTarget.getBoundingClientRect();
              onScrub(Math.max(0, (event.clientX - bounds.left) / scale.pixelsPerRow));
            }
          : undefined
      }
    >
      {marks.map((mark) => (
        <div
          key={mark.row}
          className="absolute top-0 bottom-0 flex flex-col justify-end pointer-events-none"
          style={{ left: rowToX(mark.row, scale) }}
        >
          <div className={`w-px ${mark.isBar ? "h-3 bg-retro-grid" : "h-1.5 bg-retro-grid/50"}`} />
          {mark.isBar && (
            <span className="absolute top-0.5 left-1 text-[10px] font-mono text-gray-400">{mark.bar}</span>
          )}
        </div>
      ))}

      {sections.map((section) => (
        <div
          key={section.id}
          className="absolute top-0 h-full flex items-center pointer-events-none"
          style={{ left: rowToX(section.startRow, scale) }}
        >
          <span
            className="ml-1 px-1 py-0.5 rounded text-[9px] uppercase tracking-wider whitespace-nowrap"
            style={{ backgroundColor: `${section.color}33`, color: section.color }}
          >
            {section.name}
          </span>
        </div>
      ))}
    </div>
  );
}
