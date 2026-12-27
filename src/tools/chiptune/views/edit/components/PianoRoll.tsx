"use client";

import { useCallback, useEffect, useMemo, useRef } from "react";

import {
  rollHeight,
  rollScrollTop,
  rollWidth,
  rowToX,
  type PianoRollScale,
} from "@/tools/chiptune/lib/pianoRollGeometry";
import { allocateVoices } from "@/tools/chiptune/lib/model/voiceAllocator";
import { slideIntervals } from "@/tools/chiptune/lib/model/slides";
import { harmonySpans as computeHarmonySpans } from "@/tools/chiptune/lib/model/chordTrack";
import type { Note, Pattern, Song, SongTempo } from "@/tools/chiptune/lib/types";
import { PianoKeys } from "@/tools/chiptune/views/edit/components/PianoKeys";
import { PianoRollCanvas } from "@/tools/chiptune/views/edit/components/PianoRollCanvas";
import { PianoRollNoteList } from "@/tools/chiptune/views/edit/components/PianoRollNoteList";
import { PianoRollSurface, type RollTool } from "@/tools/chiptune/views/edit/components/PianoRollSurface";
import { useModWheelZoom } from "@/tools/chiptune/views/edit/components/useModWheelZoom";

export interface PianoRollProps {
  song: Song;
  /**
   * Where the pattern's row zero sits on the song timeline.
   *
   * A pattern is edited through one clip, and that placement is what makes "the
   * chord under this column" answerable at all.
   */
  clipStartRow: number;
  pattern: Pattern;
  scale: PianoRollScale;
  tempo: SongTempo;
  rowsPerBeat: number;
  rowsPerBar: number;
  tool: RollTool;
  snapDivision: number;
  /** Rows per snap step, for the keyboard layer's arrow keys. */
  snapRows: number;
  defaultLengthRows: number;
  readOnly: boolean;
  selectedNoteIds: ReadonlySet<string>;
  /** The pitches this pattern is playing now, lit on the keyboard. */
  activePitches?: ReadonlySet<number>;
  onSelectNotes: (ids: string[], additive: boolean) => void;
  onAddNote: (startRow: number, pitch: number, lengthRows: number) => string | undefined;
  onMoveNote: (noteId: string, startRow: number, pitch: number) => void;
  onResizeNote: (noteId: string, lengthRows: number) => void;
  onEraseNote: (noteId: string) => void;
  onAudition: (pitch: number) => void;
  onScrollPitch: (semitones: number) => void;
  /** Mod+Wheel over the roll: 1 to zoom in, -1 to zoom out. */
  onZoom?: (direction: 1 | -1) => void;
  onDragStart: () => void;
  onDragEnd: (label: string) => void;
}

/**
 * The pattern editor.
 *
 * Three layers: the keyboard, the drawn grid and notes, and a transparent
 * surface on top that handles pointers and paints the drag preview. Only the
 * middle layer re-renders when the song changes; the top one never does.
 */
export function PianoRoll({
  song,
  clipStartRow,
  pattern,
  scale,
  tempo,
  rowsPerBeat,
  rowsPerBar,
  tool,
  snapDivision,
  snapRows,
  defaultLengthRows,
  readOnly,
  selectedNoteIds,
  activePitches,
  onSelectNotes,
  onAddNote,
  onMoveNote,
  onResizeNote,
  onEraseNote,
  onAudition,
  onScrollPitch,
  onZoom,
  onDragStart,
  onDragEnd,
}: PianoRollProps) {
  /**
   * Which voice each note landed on.
   *
   * The colouring is the honest picture of what the chip will do: three voices,
   * and anything that did not fit is drawn as dropped rather than quietly not
   * playing.
   */
  const voiceByNote = useMemo(() => {
    const { assignment } = allocateVoices(pattern.notes);
    return assignment;
  }, [pattern.notes]);

  const voiceOf = useCallback((note: Note) => voiceByNote.get(note.id) ?? -1, [voiceByNote]);

  /** Where each slide lands now, which is what plays: drawn as a line across its note. */
  const slides = useMemo(() => slideIntervals(pattern.notes), [pattern.notes]);

  /**
   * Which pitches the harmony suggests, column by column.
   *
   * The chord track's answer changes partway along a pattern, which is exactly
   * what a single global scale cannot express and the reason the roll takes
   * spans rather than one set.
   */
  const spans = useMemo(
    () => computeHarmonySpans(song, clipStartRow, pattern.lengthRows),
    [song, clipStartRow, pattern.lengthRows],
  );

  const scrollRef = useRef<HTMLDivElement>(null);

  /**
   * Open a pattern showing its notes.
   *
   * Keyed on the pattern rather than its contents, so this runs when a clip is
   * opened and not every time a note is drawn — scrolling out from under someone
   * mid-edit would be worse than the problem it solves.
   */
  useEffect(() => {
    const element = scrollRef.current;
    if (!element) return;

    const top = rollScrollTop(
      pattern.notes.map((note) => note.pitch),
      scale,
      element.clientHeight,
    );
    if (top !== null) element.scrollTop = top;
    // The window's own position is not among these: moving it by the wheel
    // must not send the pane back to the notes.
    // eslint-disable-next-line react-hooks/exhaustive-deps -- see the note above
  }, [pattern.id, scale.keyHeight, scale.visiblePitches]);

  /*
   * One wheel, one scroll.
   *
   * The roll is a window of keys onto the whole keyboard, and taller than its
   * pane. The wheel scrolls the pane, as it does anything tall; when the pane
   * is at its top or bottom, the window moves on instead, so every key is a
   * wheel away. It used to do both at every step. A native listener, because
   * React's `onWheel` is passive and cannot keep the page behind from
   * scrolling when the window is what moves.
   */
  const scrollPitch = useRef(onScrollPitch);
  useEffect(() => {
    scrollPitch.current = onScrollPitch;
  }, [onScrollPitch]);
  useEffect(() => {
    const element = scrollRef.current;
    if (!element) return;

    const onWheel = (event: WheelEvent) => {
      // With Ctrl or Cmd held it is a zoom, which `useModWheelZoom` takes.
      if (event.ctrlKey || event.metaKey || event.deltaY === 0) return;
      const down = event.deltaY > 0;
      const atEnd = down ? element.scrollTop + element.clientHeight >= element.scrollHeight - 1 : element.scrollTop <= 0;
      if (!atEnd) return;
      event.preventDefault();
      scrollPitch.current(down ? -2 : 2);
    };
    element.addEventListener("wheel", onWheel, { passive: false });
    return () => element.removeEventListener("wheel", onWheel);
  }, []);

  useModWheelZoom(scrollRef, onZoom);

  return (
    <div ref={scrollRef} className="flex-1 min-h-0 flex overflow-auto bg-retro-dark" data-testid="piano-roll">
      <div className="sticky left-0 z-20">
        <PianoKeys scale={scale} activePitches={activePitches} onAudition={readOnly ? undefined : onAudition} />
      </div>

      <div
        className="relative"
        style={{ width: rollWidth(pattern.lengthRows, scale), height: rollHeight(scale), minWidth: rowToX(1, scale) }}
      >
        <PianoRollCanvas
          pattern={pattern}
          scale={scale}
          rowsPerBeat={rowsPerBeat}
          rowsPerBar={rowsPerBar}
          voiceOf={voiceOf}
          selectedNoteIds={selectedNoteIds}
          slides={slides}
          harmonySpans={spans}
        />

        <PianoRollSurface
          pattern={pattern}
          scale={scale}
          tool={tool}
          snapDivision={snapDivision}
          defaultLengthRows={defaultLengthRows}
          readOnly={readOnly}
          onSelectNotes={onSelectNotes}
          onAddNote={onAddNote}
          onMoveNote={onMoveNote}
          onResizeNote={onResizeNote}
          onEraseNote={onEraseNote}
          onAudition={onAudition}
          onDragStart={onDragStart}
          onDragEnd={onDragEnd}
        />

        {/* Last, so it sits above the surface in the tab order as well as in
            paint order — the surface is not focusable, so nothing competes. */}
        <PianoRollNoteList
          pattern={pattern}
          scale={scale}
          tempo={tempo}
          snapRows={snapRows}
          defaultLengthRows={defaultLengthRows}
          readOnly={readOnly}
          selectedNoteIds={selectedNoteIds}
          onSelectNotes={onSelectNotes}
          onAddNote={onAddNote}
          onMoveNote={onMoveNote}
          onResizeNote={onResizeNote}
          onEraseNote={onEraseNote}
          onAudition={onAudition}
        />
      </div>
    </div>
  );
}
