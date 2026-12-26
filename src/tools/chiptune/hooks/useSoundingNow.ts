"use client";

import { useEffect, useMemo, useRef, useState } from "react";

import { useLatest } from "@/core/hooks/useLatest";
import { resolveSongTimeline } from "@/tools/chiptune/lib/model/arrangement";
import { pitchesSoundingAt, voicesInUseAt } from "@/tools/chiptune/lib/model/sounding";
import type { Song, TrackId } from "@/tools/chiptune/lib/types";

export interface SoundingNow {
  /** How many of its chip's voices each track is holding. */
  voicesInUse: Record<TrackId, number>;
  /** The pitches the open clip's pattern is playing. */
  activePitches: ReadonlySet<number>;
}

export interface UseSoundingNowOptions {
  song: Song | null;
  /** The clip open in the piano roll, whose keys light. */
  clipId: string | null;
  getPositionRow: () => number;
  isPlaying: boolean;
}

const NO_PITCHES: ReadonlySet<number> = new Set();

/**
 * What is sounding now, for the track rail's voices meter and the piano
 * roll's keys.
 *
 * It reads the playing position on every animation frame, as the playhead
 * does, and tells React only when what it says has changed: a meter that
 * re-rendered the editor sixty times a second would be heard as well as seen.
 * A song that is not playing sounds nothing, wherever its position rests.
 */
export function useSoundingNow({ song, clipId, getPositionRow, isPlaying }: UseSoundingNowOptions): SoundingNow {
  const timeline = useMemo(() => (song ? resolveSongTimeline(song) : null), [song]);
  const silent = useMemo<SoundingNow>(
    () => ({ voicesInUse: Object.fromEntries((song?.tracks ?? []).map((track) => [track.id, 0])), activePitches: NO_PITCHES }),
    [song],
  );
  const [playing, setPlaying] = useState<SoundingNow | null>(null);
  /** What the state holds, as text: the comparison that keeps a frame with nothing new from rendering. */
  const held = useRef("");
  // Read through a ref: a position source that is a new function on every render must not restart the loop.
  const position = useLatest(getPositionRow);

  useEffect(() => {
    if (!isPlaying || !song || !timeline) return;
    const read = () => {
      const row = position.current();
      const voicesInUse = voicesInUseAt(song, timeline, row);
      const pitches = pitchesSoundingAt(timeline, clipId, row);
      const next = JSON.stringify([voicesInUse, pitches]);
      if (next === held.current) return;
      held.current = next;
      setPlaying({ voicesInUse, activePitches: new Set(pitches) });
    };
    let handle = requestAnimationFrame(function step() {
      read();
      handle = requestAnimationFrame(step);
    });
    return () => {
      cancelAnimationFrame(handle);
      // The next run reads afresh: what is held was read for this song, clip and run.
      held.current = "";
    };
  }, [song, timeline, clipId, isPlaying, position]);

  return (isPlaying && playing) || silent;
}
