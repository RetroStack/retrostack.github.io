"use client";

import { useCallback, useRef, useState } from "react";

import type { ArrangementScale } from "@/tools/chiptune/lib/arrangementGeometry";
import { xToRow, yToTrackIndex } from "@/tools/chiptune/lib/arrangementGeometry";
import { createTargetRow, dragTargetRow } from "@/tools/chiptune/lib/clipDrag";
import type { Track, TrackId } from "@/tools/chiptune/lib/types";

/** What a hit test over the resolved timeline returns. */
export interface ClipHit {
  clipId: string;
  startRow: number;
}

export interface ArrangementSurfaceProps {
  tracks: Track[];
  scale: ArrangementScale;
  snapDivision: number;
  readOnly: boolean;
  children: React.ReactNode;
  /**
   * Which clip covers a row, over the *resolved* spans.
   *
   * A clip's extent is derived from what follows it, so hit-testing against
   * stored start rows alone would only ever catch its left edge.
   */
  findClipAt: (trackId: TrackId, row: number) => ClipHit | null;
  onSelectClip: (trackId: TrackId, clipId: string) => void;
  onCreateClip: (trackId: TrackId, startRow: number) => void;
  onMoveClip: (trackId: TrackId, clipId: string, startRow: number) => void;
  /** Called once at the start and end of a drag, to group it into one undo step. */
  onDragStart: () => void;
  onDragEnd: () => void;
}

interface MoveDrag {
  pointerId: number;
  trackId: TrackId;
  clipId: string;
  originRow: number;
  startX: number;
  lastRow: number;
  moved: boolean;
}

/**
 * Pointer handling over the arrangement lanes.
 *
 * Pointer events rather than `@dnd-kit`: its sortable and droppable model is
 * built around reordering discrete targets, and fights a continuous timeline
 * where the drop position is a number rather than a slot.
 *
 * The whole drag is one undo entry — `onDragStart`/`onDragEnd` bracket it —
 * because a drag that recorded one entry per pointer move would bury every other
 * edit in the history slider.
 */
export function ArrangementSurface({
  tracks,
  scale,
  snapDivision,
  readOnly,
  children,
  findClipAt,
  onSelectClip,
  onCreateClip,
  onMoveClip,
  onDragStart,
  onDragEnd,
}: ArrangementSurfaceProps) {
  const surfaceRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<MoveDrag | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  const locate = useCallback(
    (event: React.PointerEvent) => {
      const bounds = surfaceRef.current?.getBoundingClientRect();
      if (!bounds) return null;

      const x = event.clientX - bounds.left;
      const y = event.clientY - bounds.top;
      const trackIndex = yToTrackIndex(y, tracks.length, scale);
      if (trackIndex === null) return null;

      return { track: tracks[trackIndex], row: xToRow(x, scale), x };
    },
    [tracks, scale],
  );

  const handlePointerDown = useCallback(
    (event: React.PointerEvent) => {
      if (event.button !== 0) return;
      const hit = locate(event);
      if (!hit) return;

      const existing = findClipAt(hit.track.id, hit.row);

      if (existing) {
        onSelectClip(hit.track.id, existing.clipId);
        if (readOnly) return;

        event.currentTarget.setPointerCapture(event.pointerId);
        dragRef.current = {
          pointerId: event.pointerId,
          trackId: hit.track.id,
          clipId: existing.clipId,
          originRow: existing.startRow,
          startX: hit.x,
          lastRow: existing.startRow,
          moved: false,
        };
        return;
      }

      if (readOnly) return;
      const target = createTargetRow(hit.row, snapDivision, hit.track.clips);
      if (target !== null) onCreateClip(hit.track.id, target);
    },
    [locate, snapDivision, readOnly, findClipAt, onSelectClip, onCreateClip],
  );

  const handlePointerMove = useCallback(
    (event: React.PointerEvent) => {
      const drag = dragRef.current;
      if (!drag || drag.pointerId !== event.pointerId) return;

      const bounds = surfaceRef.current?.getBoundingClientRect();
      if (!bounds) return;

      const deltaRows = xToRow(event.clientX - bounds.left - drag.startX, scale);
      const track = tracks.find((entry) => entry.id === drag.trackId);
      if (!track) return;

      const row = dragTargetRow({
        originRow: drag.originRow,
        deltaRows,
        snapDivision,
        siblings: track.clips,
        clipId: drag.clipId,
      });
      if (row === drag.lastRow) return;

      // The batch opens on the first row that actually changes, so a click that
      // happens to wobble does not leave an empty entry in the history.
      if (!drag.moved) {
        drag.moved = true;
        setIsDragging(true);
        onDragStart();
      }
      drag.lastRow = row;
      onMoveClip(drag.trackId, drag.clipId, row);
    },
    [scale, tracks, snapDivision, onDragStart, onMoveClip],
  );

  const endDrag = useCallback(
    (event: React.PointerEvent) => {
      const drag = dragRef.current;
      if (!drag || drag.pointerId !== event.pointerId) return;
      dragRef.current = null;

      if (drag.moved) {
        setIsDragging(false);
        onDragEnd();
      }
    },
    [onDragEnd],
  );

  return (
    <div
      ref={surfaceRef}
      data-testid="arrangement-surface"
      className={`absolute inset-0 ${isDragging ? "cursor-grabbing" : readOnly ? "" : "cursor-crosshair"}`}
      style={{ touchAction: "none" }}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={endDrag}
      onPointerCancel={endDrag}
    >
      {children}
    </div>
  );
}
