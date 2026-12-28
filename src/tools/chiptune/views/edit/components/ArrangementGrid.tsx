"use client";

import { useCallback, useImperativeHandle, useMemo, useRef, type ReactNode, type Ref } from "react";

import type { ArrangementScale } from "@/tools/chiptune/lib/arrangementGeometry";
import { arrangementWidth, laneTop, rowToX, rulerMarks } from "@/tools/chiptune/lib/arrangementGeometry";
import { resolveSongEndRow, resolveSongTimeline, scheduledClipAt } from "@/tools/chiptune/lib/model/arrangement";
import { dragTargetRow } from "@/tools/chiptune/lib/clipDrag";
import type { SectionId, Song, Track, TrackId } from "@/tools/chiptune/lib/types";
import { ArrangementPlayhead } from "@/tools/chiptune/views/edit/components/ArrangementPlayhead";
import { ArrangementRuler, RULER_HEIGHT } from "@/tools/chiptune/views/edit/components/ArrangementRuler";
import { ArrangementSurface } from "@/tools/chiptune/views/edit/components/ArrangementSurface";
import { CHORD_LANE_HEIGHT } from "@/tools/chiptune/views/edit/components/ChordLane";
import { ClipBlock } from "@/tools/chiptune/views/edit/components/ClipBlock";
import { useModWheelZoom } from "@/tools/chiptune/views/edit/components/useModWheelZoom";

export interface ArrangementGridProps {
  song: Song;
  scale: ArrangementScale;
  snapDivision: number;
  selectedClipId: string | null;
  isPlaying: boolean;
  readOnly: boolean;
  getPositionRow: () => number;
  onSelectClip: (trackId: TrackId, clipId: string) => void;
  onCreateClip: (trackId: TrackId, startRow: number) => void;
  onMoveClip: (trackId: TrackId, clipId: string, startRow: number) => void;
  /** Take a clip off its lane: Delete on a focused clip. */
  onRemoveClip?: (trackId: TrackId, clipId: string) => void;
  onDragStart: () => void;
  onDragEnd: () => void;
  onScrub: (row: number) => void;
  /** A section marker's new name, and a marker to take off: the ruler's. */
  onRenameSection?: (sectionId: SectionId, name: string) => void;
  onRemoveSection?: (sectionId: SectionId) => void;
  /** Mod+Wheel over the timeline: 1 to zoom in, -1 to zoom out. */
  onZoom?: (direction: 1 | -1) => void;
  /** The chord lane, rendered inside this component's scroll container. */
  chordLane?: ReactNode;
  /** The scroll container, whose width is what a song is fitted into. */
  scrollRef?: Ref<HTMLDivElement>;
}

/**
 * The arrangement: one lane per track, clips laid along them.
 *
 * The clip timeline is derived here rather than stored — a clip's end depends on
 * what comes after it, so a stored end goes stale the moment the next clip moves.
 */
export function ArrangementGrid({
  song,
  scale,
  snapDivision,
  selectedClipId,
  isPlaying,
  readOnly,
  getPositionRow,
  onSelectClip,
  onCreateClip,
  onMoveClip,
  onRemoveClip,
  onDragStart,
  onDragEnd,
  onScrub,
  onRenameSection,
  onRemoveSection,
  onZoom,
  chordLane,
  scrollRef,
}: ArrangementGridProps) {
  // The pane is this component's, for the wheel over it, and the page's, for fitting a song into.
  const pane = useRef<HTMLDivElement>(null);
  useImperativeHandle(scrollRef, () => pane.current as HTMLDivElement, []);
  useModWheelZoom(pane, onZoom);

  const endRow = useMemo(() => resolveSongEndRow(song), [song]);
  const timeline = useMemo(() => resolveSongTimeline(song), [song]);
  const width = arrangementWidth(endRow, scale);
  const lanesHeight = song.tracks.length * scale.laneHeight;

  const gridLines = useMemo(() => rulerMarks(0, endRow + scale.rowsPerBar, scale, 12), [endRow, scale]);

  const findClipAt = useCallback(
    (trackId: TrackId, row: number) => {
      const hit = scheduledClipAt(timeline.get(trackId) ?? [], row);
      return hit ? { clipId: hit.clipId, startRow: hit.startRow } : null;
    },
    [timeline],
  );

  /**
   * An arrow on a focused clip: a drag of one snap (a row, with the snap off),
   * to where a drag would drop it. One step of the history, and none for a
   * move the lane refuses.
   */
  const nudgeClip = useCallback(
    (track: Track, clipId: string, direction: 1 | -1) => {
      const clip = track.clips.find((entry) => entry.id === clipId);
      if (!clip) return;
      const row = dragTargetRow({ originRow: clip.startRow, deltaRows: direction * Math.max(1, snapDivision), snapDivision, siblings: track.clips, clipId });
      if (row === clip.startRow) return;
      onDragStart();
      onMoveClip(track.id, clipId, row);
      onDragEnd();
    },
    [snapDivision, onDragStart, onMoveClip, onDragEnd],
  );

  /** Delete on a focused clip. The focus goes to the clip beside it first: a block that is gone leaves the keyboard nowhere. */
  const removeClip = useCallback(
    (trackId: TrackId, clipId: string) => {
      const lane = timeline.get(trackId) ?? [];
      const at = lane.findIndex((entry) => entry.clipId === clipId);
      const beside = lane[at + 1] ?? lane[at - 1];
      // Matched as a value: a clip's id comes from the song's file, and is not written into a selector.
      if (beside) [...(pane.current?.querySelectorAll<HTMLElement>("[data-clip-id]") ?? [])].find((block) => block.dataset.clipId === beside.clipId)?.focus();
      onRemoveClip?.(trackId, clipId);
    },
    [timeline, onRemoveClip],
  );

  return (
    <div ref={pane} className="flex-1 min-h-0 overflow-auto bg-retro-dark" data-testid="arrangement-grid">
      <div style={{ width }} className="relative">
        {/* Inside the scroll container, above the ruler: a chord has to stay
            over the bar it names when the arrangement is scrolled. */}
        {chordLane}

        <ArrangementRuler
          endRow={endRow}
          scale={scale}
          width={width}
          sections={song.sections}
          onScrub={onScrub}
          getPositionRow={getPositionRow}
          onRenameSection={readOnly ? undefined : onRenameSection}
          onRemoveSection={readOnly ? undefined : onRemoveSection}
        />

        <div style={{ height: lanesHeight }} className="relative">
          {/* Grid lines under everything, bars brighter than beats. */}
          {gridLines.map((mark) => (
            <div
              key={mark.row}
              className={`absolute top-0 bottom-0 w-px pointer-events-none ${
                mark.isBar ? "bg-retro-grid/40" : "bg-retro-grid/15"
              }`}
              style={{ left: rowToX(mark.row, scale) }}
            />
          ))}

          {song.tracks.map((track, index) => (
            <div
              key={track.id}
              className="absolute left-0 right-0 border-b border-retro-grid/20 pointer-events-none"
              style={{ top: laneTop(index, scale), height: scale.laneHeight }}
            />
          ))}

          <ArrangementSurface
            tracks={song.tracks}
            scale={scale}
            snapDivision={snapDivision}
            readOnly={readOnly}
            findClipAt={findClipAt}
            onSelectClip={onSelectClip}
            onCreateClip={onCreateClip}
            onMoveClip={onMoveClip}
            onDragStart={onDragStart}
            onDragEnd={onDragEnd}
          >
            {song.tracks.map((track, index) =>
              (timeline.get(track.id) ?? []).map((scheduled) => (
                <ClipBlock
                  key={scheduled.clipId}
                  scheduled={scheduled}
                  trackIndex={index}
                  color={track.color}
                  scale={scale}
                  isSelected={scheduled.clipId === selectedClipId}
                  onSelect={() => onSelectClip(track.id, scheduled.clipId)}
                  onNudge={readOnly ? undefined : (direction) => nudgeClip(track, scheduled.clipId, direction)}
                  onRemove={readOnly || !onRemoveClip ? undefined : () => removeClip(track.id, scheduled.clipId)}
                />
              )),
            )}
          </ArrangementSurface>
        </div>

        {/* The playhead starts at the top of this container, which begins with
            the chord lane — so its height has to count the chord lane too, or it
            stops short of the last track by exactly that much. */}
        <ArrangementPlayhead
          getPositionRow={getPositionRow}
          scale={scale}
          isPlaying={isPlaying}
          height={CHORD_LANE_HEIGHT + RULER_HEIGHT + lanesHeight}
        />
      </div>
    </div>
  );
}
