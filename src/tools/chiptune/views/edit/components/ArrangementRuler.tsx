"use client";

import { useMemo, useState } from "react";

import type { ArrangementScale } from "@/tools/chiptune/lib/arrangementGeometry";
import { rowToX, rulerMarks } from "@/tools/chiptune/lib/arrangementGeometry";
import { SECTION_NAME_MAX_LENGTH, sectionNameFrom } from "@/tools/chiptune/lib/model/sectionMarkers";
import type { SectionId, SectionMarker } from "@/tools/chiptune/lib/types";

export interface ArrangementRulerProps {
  endRow: number;
  scale: ArrangementScale;
  width: number;
  sections?: SectionMarker[];
  onScrub?: (row: number) => void;
  /** Where the playhead is, for the keyboard's slider to start from. */
  getPositionRow?: () => number;
  /** A name typed into a marker, already held to what a name may be. Left out where the song is not edited. */
  onRenameSection?: (sectionId: SectionId, name: string) => void;
  /** Take a marker off the ruler. */
  onRemoveSection?: (sectionId: SectionId) => void;
}

export const RULER_HEIGHT = 28;

/**
 * Bar numbers over the arrangement.
 *
 * Clicking it moves the playhead, which is what every DAW's ruler does and the
 * first thing anyone tries.
 */
export function ArrangementRuler({ endRow, scale, width, sections = [], onScrub, getPositionRow, onRenameSection, onRemoveSection }: ArrangementRulerProps) {
  const marks = useMemo(() => rulerMarks(0, endRow + scale.rowsPerBar, scale), [endRow, scale]);
  // The keyboard's way to what a click on the ruler does: a slider over the bars, one bar to an arrow.
  const lastBar = Math.floor(endRow / scale.rowsPerBar) + 1;
  const barAt = (row: number) => Math.min(lastBar, Math.max(1, Math.floor(row / scale.rowsPerBar) + 1));
  const [bar, setBar] = useState(() => barAt(getPositionRow?.() ?? 0));
  const goToBar = (next: number) => {
    const held = Math.min(lastBar, Math.max(1, next));
    if (held === bar) return;
    setBar(held);
    onScrub?.((held - 1) * scale.rowsPerBar);
  };
  /** The marker whose name is being typed, and what has been typed. */
  const [editing, setEditing] = useState<{ sectionId: SectionId; draft: string } | null>(null);
  const editable = Boolean(onRenameSection && onRemoveSection);

  /** Take the name that was typed: once, and only a name that is one and is new. */
  const commit = (section: SectionMarker) => {
    if (editing?.sectionId !== section.id) return;
    const name = sectionNameFrom(editing.draft);
    setEditing(null);
    if (name !== null && name !== section.name) onRenameSection?.(section.id, name);
  };

  return (
    <div
      data-testid="arrangement-ruler"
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
      {onScrub && (
        // Over the ruler and out of a pointer's way: a press goes through it to the ruler, as before.
        <div
          role="slider"
          tabIndex={0}
          aria-label="Play position"
          aria-valuemin={1}
          aria-valuemax={lastBar}
          aria-valuenow={bar}
          aria-valuetext={`Bar ${bar}`}
          // The playhead may have moved since: start from where it is.
          onFocus={() => setBar(barAt(getPositionRow?.() ?? 0))}
          onKeyDown={(event) => {
            const steps: Record<string, number> = { ArrowRight: bar + 1, ArrowUp: bar + 1, ArrowLeft: bar - 1, ArrowDown: bar - 1, Home: 1, End: lastBar };
            if (!(event.key in steps)) return;
            event.preventDefault();
            goToBar(steps[event.key]!);
          }}
          className="absolute inset-0 pointer-events-none focus-visible:outline focus-visible:outline-1 focus-visible:-outline-offset-1 focus-visible:outline-retro-cyan"
        />
      )}

      {marks.map((mark) => (
        <div
          key={mark.row}
          className="absolute top-0 bottom-0 flex flex-col justify-end pointer-events-none"
          style={{ left: rowToX(mark.row, scale) }}
        >
          <div className={`w-px ${mark.isBar ? "h-3 bg-retro-grid" : "h-1.5 bg-retro-grid/50"}`} />
          {/* `leading-none` so the number's line box does not reach down into
              the section band below it. */}
          {mark.isBar && (
            <span className="absolute top-0.5 left-1 text-[10px] leading-none font-mono text-gray-400">
              {mark.bar}
            </span>
          )}
        </div>
      ))}

      {/* Sections sit in the lower band. A section starts on a bar by
          definition, so centring them put every name on top of that bar's
          number — the ruler read "1INTRO" and "9VERSE". Two bands is what keeps
          both readable in 28px. */}
      {sections.map((section) => {
        const chip = "ml-1 px-1 rounded text-[9px] leading-[13px] uppercase tracking-wider whitespace-nowrap";
        const tint = { backgroundColor: `${section.color}33`, color: section.color };
        return (
          <div
            key={section.id}
            className={`absolute bottom-0 flex items-end ${editable ? "" : "pointer-events-none"}`}
            style={{ left: rowToX(section.startRow, scale) }}
            // A press on a marker is for the marker: the playhead stays where it is.
            onPointerDown={editable ? (event) => event.stopPropagation() : undefined}
          >
            {!editable ? (
              <span className={chip} style={tint}>
                {section.name}
              </span>
            ) : editing?.sectionId === section.id ? (
              <>
                <input
                  autoFocus
                  aria-label="Section name"
                  value={editing.draft}
                  maxLength={SECTION_NAME_MAX_LENGTH}
                  onChange={(event) => setEditing({ sectionId: section.id, draft: event.target.value })}
                  onBlur={() => commit(section)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter") commit(section);
                    if (event.key === "Escape") setEditing(null);
                  }}
                  className="ml-1 w-24 px-1 rounded bg-retro-dark border border-retro-cyan text-[10px] leading-[13px] text-white focus:outline-none"
                />
                <button
                  type="button"
                  aria-label="Delete Section"
                  title="Delete this section marker"
                  // Before the box is left, so leaving it does not take a name for a marker that is going.
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={() => {
                    setEditing(null);
                    onRemoveSection?.(section.id);
                  }}
                  className="ml-0.5 px-1 rounded text-[10px] leading-[13px] text-gray-300 hover:text-status-error hover:bg-retro-purple/30 transition-colors"
                >
                  ×
                </button>
              </>
            ) : (
              <button
                type="button"
                aria-label={`Edit section ${section.name}`}
                title="Rename or delete this section marker"
                onClick={() => setEditing({ sectionId: section.id, draft: section.name })}
                className={`${chip} hover:brightness-125 focus-visible:outline focus-visible:outline-1 focus-visible:outline-retro-cyan`}
                style={tint}
              >
                {section.name}
              </button>
            )}
          </div>
        );
      })}
    </div>
  );
}
