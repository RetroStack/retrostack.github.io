"use client";

import { useMemo } from "react";

import { resolveSongEndRow, resolveSongTimeline } from "@/tools/chiptune/lib/model/arrangement";
import type { SerializedSong } from "@/tools/chiptune/lib/storage/interfaces";

/**
 * A miniature of the song's arrangement.
 *
 * The library card needs to show what a song *is* at a glance, and a track-by-
 * track picture of where its clips sit does that far better than a name and a
 * tempo. It is the same role the character grid preview plays on a character
 * set's card.
 *
 * Drawn as plain divs rather than a canvas: at a handful of tracks and clips the
 * element count is trivial, and divs keep it inspectable and themeable.
 *
 * `w-full` is load-bearing. The card hosts this in a `flex justify-center` slot
 * that sizes its child by content, and a lane's only children are absolutely
 * positioned with percentage widths — which contribute nothing to intrinsic
 * width. Without it the whole preview collapses to its own padding, and the
 * lanes lay out against a zero-width containing block, so the card shows an
 * empty box. That is what it did until this comment was written.
 */
export function SongPreview({ song, className = "" }: { song: SerializedSong; className?: string }) {
  const lanes = useMemo(() => {
    const endRow = Math.max(1, resolveSongEndRow(song));
    const timeline = resolveSongTimeline(song);

    return song.tracks.slice(0, 4).map((track) => ({
      id: track.id,
      color: track.color,
      muted: track.muted,
      blocks: (timeline.get(track.id) ?? [])
        .filter((clip) => clip.endRow > clip.startRow)
        .map((clip) => ({
          id: clip.clipId,
          left: (clip.startRow / endRow) * 100,
          width: Math.max(1.5, ((clip.endRow - clip.startRow) / endRow) * 100),
          looping: clip.endedBy !== "natural",
        })),
    }));
  }, [song]);

  if (lanes.length === 0) {
    return (
      <div className={`flex w-full items-center justify-center h-16 text-[10px] text-gray-600 ${className}`}>
        No tracks yet
      </div>
    );
  }

  return (
    <div className={`flex w-full flex-col justify-center gap-1 h-16 px-2 ${className}`} aria-hidden="true">
      {lanes.map((lane) => (
        <div key={lane.id} className="relative h-2.5 rounded-sm bg-retro-navy/60 overflow-hidden">
          {lane.blocks.map((block) => (
            <div
              key={block.id}
              className="absolute inset-y-0 rounded-sm"
              style={{
                left: `${block.left}%`,
                width: `${block.width}%`,
                backgroundColor: lane.color,
                opacity: lane.muted ? 0.25 : block.looping ? 0.9 : 0.65,
              }}
            />
          ))}
        </div>
      ))}
      {song.tracks.length > 4 && (
        <div className="text-[8px] text-gray-600 leading-none">+{song.tracks.length - 4} more</div>
      )}
    </div>
  );
}
