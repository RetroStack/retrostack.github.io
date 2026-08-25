"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import {
  clampNoteToPattern,
  isOnResizeHandle,
  noteAt,
  noteRect,
  rollHeight,
  rollWidth,
  xToRow,
  yToPitch,
  type PianoRollScale,
} from "@/tools/chiptune/lib/pianoRollGeometry";
import { snapRow } from "@/tools/chiptune/lib/arrangementGeometry";
import type { Pattern } from "@/tools/chiptune/lib/types";

export type RollTool = "draw" | "select" | "erase";

export interface PianoRollSurfaceProps {
  pattern: Pattern;
  scale: PianoRollScale;
  tool: RollTool;
  snapDivision: number;
  /** Length a freshly drawn note gets, so repeated entry needs no fiddling. */
  defaultLengthRows: number;
  readOnly: boolean;
  onSelectNotes: (ids: string[], additive: boolean) => void;
  onAddNote: (startRow: number, pitch: number, lengthRows: number) => void;
  onMoveNote: (noteId: string, startRow: number, pitch: number) => void;
  onResizeNote: (noteId: string, lengthRows: number) => void;
  onEraseNote: (noteId: string) => void;
  onAudition: (pitch: number) => void;
  /** Move the visible pitch window by a number of semitones. */
  onScrollPitch: (semitones: number) => void;
  onDragStart: () => void;
  onDragEnd: (label: string) => void;
}

type Gesture =
  | { kind: "none" }
  | { kind: "draw"; noteId: string | null; startRow: number; pitch: number; length: number }
  | { kind: "move"; noteId: string; grabRowOffset: number; lastRow: number; lastPitch: number; moved: boolean }
  | { kind: "resize"; noteId: string; startRow: number; lastLength: number; moved: boolean }
  | { kind: "marquee"; fromRow: number; fromPitch: number; toRow: number; toPitch: number };

const DRAW_PREVIEW = "rgba(0,245,255,0.4)";
const ERASE_PREVIEW = "rgba(255,42,109,0.4)";
const MARQUEE = "#00ffff";

/**
 * Pointer handling and the zero-latency preview layer.
 *
 * The preview is painted onto a second canvas directly from the pointer
 * handler, bypassing React state entirely — the same trick the character
 * editor's `PixelGrid` uses for hover feedback, and the reason drawing a note
 * feels immediate rather than a frame behind.
 *
 * Native touch listeners are registered with `{ passive: false }`, because
 * React's synthetic touch events are passive and `preventDefault` on them
 * throws on iPad.
 */
export function PianoRollSurface({
  pattern,
  scale,
  tool,
  snapDivision,
  defaultLengthRows,
  readOnly,
  onSelectNotes,
  onAddNote,
  onMoveNote,
  onResizeNote,
  onEraseNote,
  onAudition,
  onScrollPitch,
  onDragStart,
  onDragEnd,
}: PianoRollSurfaceProps) {
  const overlayRef = useRef<HTMLCanvasElement>(null);
  const gestureRef = useRef<Gesture>({ kind: "none" });
  const [cursor, setCursor] = useState<"crosshair" | "move" | "ew-resize" | "not-allowed">("crosshair");

  const width = rollWidth(pattern.lengthRows, scale);
  const height = rollHeight(scale);

  /** Paint the preview layer. Called from pointer handlers, never from render. */
  const paintOverlay = useCallback(
    (draw?: (ctx: CanvasRenderingContext2D) => void) => {
      const ctx = overlayRef.current?.getContext("2d");
      if (!ctx) return;
      ctx.clearRect(0, 0, width, height);
      draw?.(ctx);
    },
    [width, height],
  );

  const locate = useCallback(
    (clientX: number, clientY: number) => {
      const bounds = overlayRef.current?.getBoundingClientRect();
      if (!bounds) return null;
      return {
        row: xToRow(clientX - bounds.left, scale),
        pitch: yToPitch(clientY - bounds.top, scale),
      };
    },
    [scale],
  );

  const handlePointerDown = useCallback(
    (event: React.PointerEvent<HTMLCanvasElement>) => {
      if (event.button !== 0) return;
      const at = locate(event.clientX, event.clientY);
      if (!at) return;

      const hit = noteAt(pattern.notes, at.row, at.pitch);
      event.currentTarget.setPointerCapture(event.pointerId);

      if (readOnly) {
        if (hit) onSelectNotes([hit.id], event.shiftKey);
        return;
      }

      if (tool === "erase") {
        if (hit) onEraseNote(hit.id);
        gestureRef.current = { kind: "none" };
        return;
      }

      if (hit) {
        onSelectNotes([hit.id], event.shiftKey);
        if (isOnResizeHandle(hit, at.row, scale)) {
          gestureRef.current = {
            kind: "resize",
            noteId: hit.id,
            startRow: hit.startRow,
            lastLength: hit.lengthRows,
            moved: false,
          };
          onDragStart();
        } else {
          onAudition(hit.pitch);
          gestureRef.current = {
            kind: "move",
            noteId: hit.id,
            grabRowOffset: at.row - hit.startRow,
            lastRow: hit.startRow,
            lastPitch: hit.pitch,
            moved: false,
          };
          onDragStart();
        }
        return;
      }

      if (tool === "select") {
        gestureRef.current = { kind: "marquee", fromRow: at.row, fromPitch: at.pitch, toRow: at.row, toPitch: at.pitch };
        if (!event.shiftKey) onSelectNotes([], false);
        return;
      }

      // Draw: place a note immediately, then let the drag lengthen it.
      const placed = clampNoteToPattern(snapRow(at.row, snapDivision), defaultLengthRows, pattern.lengthRows);
      onAudition(at.pitch);
      onAddNote(placed.startRow, at.pitch, placed.lengthRows);
      gestureRef.current = {
        kind: "draw",
        noteId: null,
        startRow: placed.startRow,
        pitch: at.pitch,
        length: placed.lengthRows,
      };
    },
    [
      locate,
      pattern.notes,
      pattern.lengthRows,
      readOnly,
      tool,
      scale,
      snapDivision,
      defaultLengthRows,
      onSelectNotes,
      onEraseNote,
      onAddNote,
      onAudition,
      onDragStart,
    ],
  );

  const handlePointerMove = useCallback(
    (event: React.PointerEvent<HTMLCanvasElement>) => {
      const at = locate(event.clientX, event.clientY);
      if (!at) return;
      const gesture = gestureRef.current;

      if (gesture.kind === "none") {
        const hit = noteAt(pattern.notes, at.row, at.pitch);
        setCursor(
          readOnly
            ? "not-allowed"
            : tool === "erase"
              ? "crosshair"
              : hit
                ? isOnResizeHandle(hit, at.row, scale)
                  ? "ew-resize"
                  : "move"
                : "crosshair",
        );

        // Hover preview of the note that would be drawn.
        if (!readOnly && tool === "draw" && !hit) {
          const placed = clampNoteToPattern(snapRow(at.row, snapDivision), defaultLengthRows, pattern.lengthRows);
          paintOverlay((ctx) => {
            const rect = noteRect(
              { id: "", startRow: placed.startRow, lengthRows: placed.lengthRows, pitch: at.pitch, instrumentId: "", velocity: 1 },
              scale,
            );
            ctx.fillStyle = DRAW_PREVIEW;
            ctx.fillRect(rect.x, rect.y + 1, rect.width, Math.max(1, rect.height - 2));
          });
        } else if (!readOnly && tool === "erase" && hit) {
          paintOverlay((ctx) => {
            const rect = noteRect(hit, scale);
            ctx.fillStyle = ERASE_PREVIEW;
            ctx.fillRect(rect.x, rect.y + 1, rect.width, Math.max(1, rect.height - 2));
          });
        } else {
          paintOverlay();
        }
        return;
      }

      if (gesture.kind === "draw") {
        const wanted = Math.max(1, Math.round(snapRow(at.row, snapDivision) - gesture.startRow) + 1);
        const clamped = clampNoteToPattern(gesture.startRow, wanted, pattern.lengthRows);
        if (clamped.lengthRows === gesture.length) return;
        gesture.length = clamped.lengthRows;
        const note = noteAt(pattern.notes, gesture.startRow, gesture.pitch);
        if (note) onResizeNote(note.id, clamped.lengthRows);
        return;
      }

      if (gesture.kind === "move") {
        const row = clampNoteToPattern(
          snapRow(at.row - gesture.grabRowOffset, snapDivision),
          1,
          pattern.lengthRows,
        ).startRow;
        if (row === gesture.lastRow && at.pitch === gesture.lastPitch) return;
        if (!gesture.moved) gesture.moved = true;
        if (at.pitch !== gesture.lastPitch) onAudition(at.pitch);
        gesture.lastRow = row;
        gesture.lastPitch = at.pitch;
        onMoveNote(gesture.noteId, row, at.pitch);
        return;
      }

      if (gesture.kind === "resize") {
        const wanted = Math.max(1, Math.round(snapRow(at.row, snapDivision) - gesture.startRow) + 1);
        const clamped = clampNoteToPattern(gesture.startRow, wanted, pattern.lengthRows);
        if (clamped.lengthRows === gesture.lastLength) return;
        gesture.moved = true;
        gesture.lastLength = clamped.lengthRows;
        onResizeNote(gesture.noteId, clamped.lengthRows);
        return;
      }

      if (gesture.kind === "marquee") {
        gesture.toRow = at.row;
        gesture.toPitch = at.pitch;
        paintMarquee(paintOverlay, gesture, scale);
      }
    },
    [
      locate,
      pattern.notes,
      pattern.lengthRows,
      readOnly,
      tool,
      scale,
      snapDivision,
      defaultLengthRows,
      paintOverlay,
      onResizeNote,
      onMoveNote,
      onAudition,
    ],
  );

  const endGesture = useCallback(() => {
    const gesture = gestureRef.current;
    gestureRef.current = { kind: "none" };
    paintOverlay();

    if (gesture.kind === "draw") {
      onDragEnd("Drew note");
      return;
    }
    if (gesture.kind === "move") {
      onDragEnd(gesture.moved ? "Moved note" : "Selected note");
      return;
    }
    if (gesture.kind === "resize") {
      onDragEnd(gesture.moved ? "Resized note" : "Selected note");
      return;
    }
    if (gesture.kind === "marquee") {
      const lowRow = Math.min(gesture.fromRow, gesture.toRow);
      const highRow = Math.max(gesture.fromRow, gesture.toRow);
      const lowPitch = Math.min(gesture.fromPitch, gesture.toPitch);
      const highPitch = Math.max(gesture.fromPitch, gesture.toPitch);

      const caught = pattern.notes
        .filter(
          (note) =>
            note.pitch >= lowPitch &&
            note.pitch <= highPitch &&
            note.startRow + Math.max(1, note.lengthRows) > lowRow &&
            note.startRow < highRow,
        )
        .map((note) => note.id);
      onSelectNotes(caught, true);
    }
  }, [paintOverlay, pattern.notes, onDragEnd, onSelectNotes]);

  // Clear the preview when the pointer leaves, or it lingers over nothing.
  const handlePointerLeave = useCallback(() => {
    if (gestureRef.current.kind === "none") paintOverlay();
  }, [paintOverlay]);

  // React's synthetic touch events are passive, so `preventDefault` on them
  // throws on iPad. These have to be native listeners.
  useEffect(() => {
    const canvas = overlayRef.current;
    if (!canvas) return;

    const swallow = (event: TouchEvent) => event.preventDefault();
    canvas.addEventListener("touchstart", swallow, { passive: false });
    canvas.addEventListener("touchmove", swallow, { passive: false });
    return () => {
      canvas.removeEventListener("touchstart", swallow);
      canvas.removeEventListener("touchmove", swallow);
    };
  }, []);

  return (
    <canvas
      ref={overlayRef}
      data-testid="piano-roll-surface"
      width={width}
      height={height}
      style={{ imageRendering: "pixelated", touchAction: "none", cursor }}
      className="absolute top-0 left-0 z-10"
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={endGesture}
      onPointerCancel={endGesture}
      onPointerLeave={handlePointerLeave}
      onWheel={(event) => {
        // The roll shows a window onto a 128-key keyboard, so the wheel has to
        // move the window — there is nothing for the browser to scroll.
        if (event.ctrlKey || event.metaKey || event.deltaY === 0) return;
        onScrollPitch(event.deltaY > 0 ? -2 : 2);
      }}
    />
  );
}

/** The marquee: dashed cyan with corner markers, matching the character editor. */
function paintMarquee(
  paint: (draw?: (ctx: CanvasRenderingContext2D) => void) => void,
  gesture: Extract<Gesture, { kind: "marquee" }>,
  scale: PianoRollScale,
) {
  paint((ctx) => {
    const x1 = gesture.fromRow * scale.pixelsPerRow;
    const x2 = gesture.toRow * scale.pixelsPerRow;
    const y1 = (scale.topPitch - gesture.fromPitch) * scale.keyHeight;
    const y2 = (scale.topPitch - gesture.toPitch) * scale.keyHeight;

    const left = Math.min(x1, x2);
    const top = Math.min(y1, y2);
    const width = Math.abs(x2 - x1);
    const height = Math.abs(y2 - y1) + scale.keyHeight;

    ctx.strokeStyle = MARQUEE;
    ctx.lineWidth = 1;
    ctx.setLineDash([4, 4]);
    ctx.strokeRect(left + 0.5, top + 0.5, width, height);
    ctx.setLineDash([]);

    ctx.fillStyle = MARQUEE;
    for (const [cx, cy] of [
      [left, top],
      [left + width, top],
      [left, top + height],
      [left + width, top + height],
    ]) {
      ctx.fillRect(cx - 2, cy - 2, 4, 4);
    }
  });
}
