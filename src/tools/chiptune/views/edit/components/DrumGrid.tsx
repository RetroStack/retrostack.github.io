"use client";

import { useCallback, useMemo, useState } from "react";

import { useGridKeyboardNavigation } from "@/core/hooks/useGridKeyboardNavigation";
import {
  cellKey,
  DRUM_LANES,
  DRUM_NOTE_ROWS,
  drumGridCells,
  isBarStep,
  isBeatStep,
  notesOutsideGrid,
  stepCount,
  stepToRow,
  type DrumLane,
} from "@/tools/chiptune/lib/drumGrid";
import type { ChipKind, Note, Pattern, SongTempo } from "@/tools/chiptune/lib/types";

export interface DrumGridProps {
  pattern: Pattern;
  tempo: SongTempo;
  chip: ChipKind;
  readOnly: boolean;
  onAddNote: (startRow: number, pitch: number, lengthRows: number, instrumentId: string) => void;
  onEraseNote: (noteId: string) => void;
  onAudition: (pitch: number, instrumentId: string) => void;
}

/**
 * A drum machine, in place of the piano roll.
 *
 * One row per drum, one column per sixteenth, click to toggle — the layout
 * every drum machine has used since 1980, and the reason it is here is that a
 * kick is not a pitch. Asking a beginner to know that a kick "is" C-1 before
 * they can place one is the single most confusing thing in a music tool.
 *
 * Buttons rather than a canvas: sixty-four cells is nothing to the DOM, and it
 * makes the grid keyboard-navigable and screen-reader-legible for free, which
 * the roll needed a whole parallel layer to achieve.
 *
 * The cells are one stop for Tab, and the arrows move between them, as in the
 * site's other grids. A stop each was sixty-four to a bar.
 */
export function DrumGrid({ pattern, tempo, chip, readOnly, onAddNote, onEraseNote, onAudition }: DrumGridProps) {
  const steps = stepCount(pattern, tempo.rowsPerBeat);
  const cells = useMemo(() => drumGridCells(pattern, tempo.rowsPerBeat), [pattern, tempo.rowsPerBeat]);
  const stranded = useMemo(() => notesOutsideGrid(pattern), [pattern]);

  /** The cell the focus was last on, counted along the drums' rows: where Tab comes back to. */
  const [focused, setFocused] = useState(0);
  const cellCount = DRUM_LANES.length * steps;
  const stop = Math.min(focused, cellCount - 1);
  const { handleKeyDown, containerRef } = useGridKeyboardNavigation({
    itemCount: cellCount,
    columns: steps,
    currentIndex: stop,
    onNavigate: setFocused,
    // The cells only: a drum's name is a button too, and is not a place in the grid.
    itemSelector: "[data-drum-cell]",
  });

  const toggle = useCallback(
    (lane: DrumLane, step: number, existing: Note | undefined) => {
      const instrumentId = lane.presets[chip];
      if (existing) {
        onEraseNote(existing.id);
        return;
      }
      onAddNote(stepToRow(step, tempo.rowsPerBeat), lane.pitch, DRUM_NOTE_ROWS, instrumentId);
      onAudition(lane.pitch, instrumentId);
    },
    [chip, tempo.rowsPerBeat, onAddNote, onEraseNote, onAudition],
  );

  return (
    <div className="flex-1 min-h-0 overflow-auto bg-retro-dark p-3" data-testid="drum-grid">
      <div
        ref={containerRef}
        className="inline-flex flex-col gap-1"
        onKeyDown={(event) => {
          if ((event.target as HTMLElement).hasAttribute("data-drum-cell")) handleKeyDown(event);
        }}
      >
        <StepNumbers steps={steps} beatsPerBar={tempo.beatsPerBar} />

        {DRUM_LANES.map((lane, laneIndex) => (
          <div key={lane.id} className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => onAudition(lane.pitch, lane.presets[chip])}
              className="w-20 flex-shrink-0 text-left text-[10px] text-gray-400 hover:text-retro-cyan transition-colors touch-target"
              title={`Hear the ${lane.name.toLowerCase()}`}
            >
              {lane.name}
            </button>

            {Array.from({ length: steps }, (_, step) => {
              const existing = cells.get(cellKey(lane.id, step));
              return (
                <StepCell
                  key={step}
                  lane={lane}
                  step={step}
                  beatsPerBar={tempo.beatsPerBar}
                  isOn={Boolean(existing)}
                  disabled={readOnly}
                  isStop={laneIndex * steps + step === stop}
                  onFocus={() => setFocused(laneIndex * steps + step)}
                  onToggle={() => toggle(lane, step, existing)}
                />
              );
            })}
          </div>
        ))}
      </div>

      {stranded.length > 0 && (
        <p className="mt-4 max-w-md rounded border border-retro-amber/40 bg-retro-amber/10 px-3 py-2 text-xs text-retro-amber-text">
          {stranded.length} note{stranded.length === 1 ? "" : "s"} in this pattern {stranded.length === 1 ? "is" : "are"}{" "}
          not on a drum sound, so {stranded.length === 1 ? "it is" : "they are"} not shown here. Switch back to the
          piano roll to see {stranded.length === 1 ? "it" : "them"} — nothing has been lost.
        </p>
      )}
    </div>
  );
}

function StepNumbers({ steps, beatsPerBar }: { steps: number; beatsPerBar: number }) {
  return (
    <div className="flex items-center gap-1">
      <span className="w-20 flex-shrink-0" />
      {Array.from({ length: steps }, (_, step) => (
        <span
          key={step}
          className={`w-7 text-center text-[8px] font-mono ${
            isBarStep(step, beatsPerBar) ? "text-retro-cyan" : isBeatStep(step) ? "text-gray-400" : "text-gray-600"
          }`}
        >
          {isBeatStep(step) ? step / 4 + 1 : "·"}
        </span>
      ))}
    </div>
  );
}

function StepCell({
  lane,
  step,
  beatsPerBar,
  isOn,
  disabled,
  isStop,
  onFocus,
  onToggle,
}: {
  lane: DrumLane;
  step: number;
  beatsPerBar: number;
  isOn: boolean;
  disabled: boolean;
  /** The one cell Tab stops on. */
  isStop: boolean;
  onFocus: () => void;
  onToggle: () => void;
}) {
  // Beats and bars are tinted rather than outlined: at sixteen cells across, a
  // border per group turns the grid into a ladder.
  const emphasis = isBarStep(step, beatsPerBar)
    ? "bg-retro-navy/70"
    : isBeatStep(step)
      ? "bg-retro-navy/50"
      : "bg-retro-navy/25";

  return (
    <button
      type="button"
      onClick={onToggle}
      onFocus={onFocus}
      disabled={disabled}
      tabIndex={isStop ? 0 : -1}
      data-drum-cell=""
      aria-pressed={isOn}
      aria-label={`${lane.name}, step ${step + 1}`}
      className={`w-7 h-7 rounded-sm transition-colors disabled:cursor-not-allowed ${
        isOn ? "bg-retro-cyan hover:bg-retro-cyan/80" : `${emphasis} hover:bg-retro-purple/40`
      }`}
    />
  );
}
