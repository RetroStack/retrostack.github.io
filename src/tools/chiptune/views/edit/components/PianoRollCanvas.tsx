"use client";

import { useEffect, useRef } from "react";

import { midiToName } from "@/tools/chiptune/lib/theory/pitch";
import {
  bottomPitch,
  isBlackKey,
  noteRect,
  pitchToY,
  rollHeight,
  rollWidth,
  rowToX,
  velocityAlpha,
  type PianoRollScale,
} from "@/tools/chiptune/lib/pianoRollGeometry";
import type { HarmonySpan } from "@/tools/chiptune/lib/model/chordTrack";
import type { Note, Pattern } from "@/tools/chiptune/lib/types";

export interface PianoRollCanvasProps {
  pattern: Pattern;
  scale: PianoRollScale;
  rowsPerBeat: number;
  rowsPerBar: number;
  /** Voice each note was allocated, for colouring; -1 means it was dropped. */
  voiceOf: (note: Note) => number;
  selectedNoteIds: ReadonlySet<string>;
  /** How far each note with a slide glides, in semitones, by note id. */
  slides?: ReadonlyMap<string, number>;
  /**
   * Harmony across the pattern, in pattern-local rows.
   *
   * Spans rather than one set, because the chord track means "in key" can change
   * partway along a pattern — which is the whole point of having one.
   */
  harmonySpans: readonly HarmonySpan[];
}

/** One colour per chip voice, so a line stays the same colour as it plays. */
export const VOICE_COLORS = ["#00f5ff", "#9d4edd", "#ffb800"] as const;
export const DROPPED_COLOR = "#f87171";

const BACKGROUND = "#0a0a1a";
const WHITE_ROW = "rgba(42,42,94,0.18)";
const BLACK_ROW = "rgba(10,10,26,0.6)";
const OUT_OF_SCALE_ROW = "rgba(10,10,26,0.85)";
const BEAT_LINE = "rgba(42,42,94,0.5)";
const BAR_LINE = "rgba(42,42,94,1)";
const OCTAVE_LINE = "rgba(42,42,94,0.8)";

/**
 * The pattern's notes, drawn on a canvas.
 *
 * Follows `PixelGrid`'s approach exactly: `imageRendering: pixelated`,
 * `touchAction: none`, and grid lines drawn **last, on top** so they are never
 * hidden by content. Interaction and the drag preview live on a second canvas
 * above this one, which is what keeps hover feedback off the React render path.
 */
export function PianoRollCanvas({
  pattern,
  scale,
  rowsPerBeat,
  rowsPerBar,
  voiceOf,
  selectedNoteIds,
  slides,
  harmonySpans,
}: PianoRollCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const width = rollWidth(pattern.lengthRows, scale);
  const height = rollHeight(scale);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;

    ctx.clearRect(0, 0, width, height);
    ctx.fillStyle = BACKGROUND;
    ctx.fillRect(0, 0, width, height);

    // Key rows, one horizontal band per pitch, split into columns wherever the
    // harmony changes. Rows the harmony leaves out are darkened rather than
    // blocked: this is an aid, and a beginner should still see that the notes
    // between the highlighted ones exist.
    const lowest = bottomPitch(scale);
    for (let pitch = lowest; pitch <= scale.topPitch; pitch++) {
      const y = pitchToY(pitch, scale);
      const pitchClass = ((pitch % 12) + 12) % 12;
      const inKeyColor = isBlackKey(pitch) ? BLACK_ROW : WHITE_ROW;

      for (const span of harmonySpans) {
        const x = rowToX(span.startRow, scale);
        const spanWidth = rowToX(span.endRow, scale) - x;
        const outside = span.classes !== null && !span.classes.has(pitchClass);
        ctx.fillStyle = outside ? OUT_OF_SCALE_ROW : inKeyColor;
        ctx.fillRect(x, y, spanWidth, scale.keyHeight);
      }

      // A pattern with no harmony at all still needs its row painted.
      if (harmonySpans.length === 0) {
        ctx.fillStyle = inKeyColor;
        ctx.fillRect(0, y, width, scale.keyHeight);
      }
    }

    // Notes, coloured by the voice they were allocated. A dropped note is red —
    // it is the one thing here that will not be heard.
    for (const note of pattern.notes) {
      const rect = noteRect(note, scale);
      const voice = voiceOf(note);
      const color = voice < 0 ? DROPPED_COLOR : VOICE_COLORS[voice % VOICE_COLORS.length];

      // A softer note is fainter, so how hard each is played shows without selecting it.
      ctx.fillStyle = `${color}${voice < 0 ? "44" : velocityAlpha(note.velocity)}`;
      ctx.fillRect(rect.x, rect.y + 1, rect.width, Math.max(1, rect.height - 2));

      if (voice < 0) {
        // Hatched, so a dropped note reads as wrong even in greyscale.
        ctx.strokeStyle = DROPPED_COLOR;
        ctx.lineWidth = 1;
        for (let offset = 0; offset < rect.width + rect.height; offset += 5) {
          ctx.beginPath();
          ctx.moveTo(rect.x + offset, rect.y);
          ctx.lineTo(rect.x + offset - rect.height, rect.y + rect.height);
          ctx.stroke();
        }
      }

      ctx.strokeStyle = selectedNoteIds.has(note.id) ? "#ffffff" : color;
      ctx.lineWidth = selectedNoteIds.has(note.id) ? 2 : 1;
      ctx.strokeRect(rect.x + 0.5, rect.y + 1.5, Math.max(1, rect.width - 1), Math.max(1, rect.height - 3));

      // A slide: a line from where the note starts to the pitch it has reached by its end.
      const glide = slides?.get(note.id);
      if (glide) {
        const middle = rect.y + rect.height / 2;
        ctx.strokeStyle = "rgba(255,255,255,0.9)";
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(rect.x, middle);
        ctx.lineTo(rect.x + rect.width, middle - glide * scale.keyHeight);
        ctx.stroke();
      }

      // Note names only when there is room for them.
      if (scale.keyHeight >= 12 && rect.width > 28) {
        ctx.fillStyle = "rgba(255,255,255,0.75)";
        ctx.font = "9px ui-monospace, monospace";
        ctx.textBaseline = "middle";
        ctx.fillText(midiToName(note.pitch), rect.x + 3, rect.y + rect.height / 2);
      }
    }

    // Grid last, on top — the same ordering PixelGrid uses, so a note never
    // hides the line that says which beat it is on.
    for (let row = 0; row <= pattern.lengthRows; row++) {
      const x = rowToX(row, scale);
      const isBar = rowsPerBar > 0 && row % rowsPerBar === 0;
      const isBeat = rowsPerBeat > 0 && row % rowsPerBeat === 0;
      if (!isBar && !isBeat && scale.pixelsPerRow < 6) continue;

      ctx.fillStyle = isBar ? BAR_LINE : isBeat ? BEAT_LINE : "rgba(42,42,94,0.25)";
      ctx.fillRect(x, 0, isBar ? 2 : 1, height);
    }

    for (let pitch = lowest; pitch <= scale.topPitch + 1; pitch++) {
      if (((pitch % 12) + 12) % 12 !== 0) continue;
      ctx.fillStyle = OCTAVE_LINE;
      ctx.fillRect(0, pitchToY(pitch, scale) + scale.keyHeight, width, 1);
    }
  }, [pattern, scale, rowsPerBeat, rowsPerBar, voiceOf, selectedNoteIds, slides, harmonySpans, width, height]);

  return (
    <canvas
      ref={canvasRef}
      width={width}
      height={height}
      style={{ imageRendering: "pixelated", touchAction: "none" }}
      className="absolute top-0 left-0"
      aria-hidden="true"
    />
  );
}
