"use client";

import { useMemo } from "react";

import type { ArrangementScale } from "@/tools/chiptune/lib/arrangementGeometry";
import { arrangementWidth, laneTop, rowToX, rulerMarks } from "@/tools/chiptune/lib/arrangementGeometry";
import { resolveSongEndRow, resolveSongTimeline } from "@/tools/chiptune/lib/model/arrangement";
import type { Song, TrackId } from "@/tools/chiptune/lib/types";
import { ArrangementPlayhead } from "@/tools/chiptune/views/edit/components/ArrangementPlayhead";
import { ArrangementRuler, RULER_HEIGHT } from "@/tools/chiptune/views/edit/components/ArrangementRuler";
import { ClipBlock } from "@/tools/chiptune/views/edit/components/ClipBlock";

export interface ArrangementGridProps {
  song: Song;
  scale: ArrangementScale;
  selectedClipId: string | null;
  isPlaying: boolean;
  getPositionRow: () => number;
  onSelectClip: (trackId: TrackId, clipId: string) => void;
  onScrub: (row: number) => void;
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
  selectedClipId,
  isPlaying,
  getPositionRow,
  onSelectClip,
  onScrub,
}: ArrangementGridProps) {
  const endRow = useMemo(() => resolveSongEndRow(song), [song]);
  const timeline = useMemo(() => resolveSongTimeline(song), [song]);
  const width = arrangementWidth(endRow, scale);
  const lanesHeight = song.tracks.length * scale.laneHeight;

  const gridLines = useMemo(
    () => rulerMarks(0, endRow + scale.rowsPerBar, scale, 12),
    [endRow, scale],
  );

  return (
    <div className="flex-1 min-h-0 overflow-auto bg-retro-dark" data-testid="arrangement-grid">
      <div style={{ width }} className="relative">
        <ArrangementRuler
          endRow={endRow}
          scale={scale}
          width={width}
          sections={song.sections}
          onScrub={onScrub}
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
              />
            )),
          )}
        </div>

        <ArrangementPlayhead
          getPositionRow={getPositionRow}
          scale={scale}
          isPlaying={isPlaying}
          height={RULER_HEIGHT + lanesHeight}
        />
      </div>
    </div>
  );
}
