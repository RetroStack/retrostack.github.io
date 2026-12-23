"use client";

import { useMemo } from "react";

import { SingleSelectDropdown } from "@/core/components/SingleSelectDropdown";
import { ToggleSwitch } from "@/core/components/ToggleSwitch";
import { resolveTrackTimeline, resolveSongEndRow } from "@/tools/chiptune/lib/model/arrangement";
import { barBeatOf } from "@/tools/chiptune/lib/model/position";
import type { ClipLoopMode, Song, Track } from "@/tools/chiptune/lib/types";

export interface ClipInspectorProps {
  song: Song;
  track: Track | null;
  clipId: string | null;
  readOnly: boolean;
  onLoopModeChange: (mode: ClipLoopMode) => void;
  onRepeatsChange: (repeats: number) => void;
  onTransposeChange: (semitones: number) => void;
  onPatternChange: (patternId: string) => void;
  onRemove: () => void;
  onOpenPattern: () => void;
}

/**
 * What the selected clip does.
 *
 * The loop rules are the part of this tool most likely to surprise someone, so
 * the panel states the resolved outcome in words — where the clip actually ends
 * and why — rather than only offering the switches that caused it.
 */
export function ClipInspector({
  song,
  track,
  clipId,
  readOnly,
  onLoopModeChange,
  onRepeatsChange,
  onTransposeChange,
  onPatternChange,
  onRemove,
  onOpenPattern,
}: ClipInspectorProps) {
  const clip = track?.clips.find((entry) => entry.id === clipId) ?? null;

  const scheduled = useMemo(() => {
    if (!track || !clipId) return null;
    const timeline = resolveTrackTimeline(track, song.patterns, resolveSongEndRow(song));
    return timeline.find((entry) => entry.clipId === clipId) ?? null;
  }, [song, track, clipId]);

  if (!track || !clip || !scheduled) {
    return (
      <div className="p-3 text-xs text-gray-400">
        Select a clip to change how it loops, or click an empty part of a lane to add one.
      </div>
    );
  }

  const patternOptions = Object.values(song.patterns).map((pattern) => ({
    value: pattern.id,
    label: `${pattern.name} (${pattern.lengthRows} rows)`,
  }));

  return (
    <div className="flex flex-col h-full">
      <div className="p-3 border-b border-retro-grid/30">
        <div className="text-sm font-medium text-gray-300">Clip</div>
        <div className="text-xs text-gray-400 font-mono">{track.name}</div>
      </div>

      <div className="flex-1 overflow-y-auto">
        <Section title="Pattern">
          <SingleSelectDropdown
            ariaLabel="Pattern"
            options={patternOptions}
            value={clip.patternId}
            onChange={onPatternChange}
            disabled={readOnly}
          />
          <button
            onClick={onOpenPattern}
            className="w-full mt-2 px-2 py-1.5 text-xs rounded bg-retro-cyan/10 text-retro-cyan hover:bg-retro-cyan/20 transition-colors touch-target"
          >
            Edit notes
          </button>
        </Section>

        <Section title="Looping">
          <label className="flex items-center justify-between gap-2 text-xs text-gray-300">
            Repeat until the next clip
            <ToggleSwitch
              checked={clip.loopMode === "untilNext"}
              onChange={(checked) => onLoopModeChange(checked ? "untilNext" : "once")}
              disabled={readOnly}
              aria-label="Repeat until the next clip"
            />
          </label>

          {clip.loopMode === "once" && (
            <label className="flex items-center justify-between gap-2 mt-2 text-xs text-gray-400">
              Passes
              <input
                type="number"
                min={1}
                max={999}
                value={clip.repeats}
                disabled={readOnly}
                onChange={(event) => onRepeatsChange(Math.max(1, Math.round(Number(event.target.value) || 1)))}
                className="w-16 px-2 py-1 bg-retro-dark border border-retro-grid/50 rounded font-mono text-xs text-white focus:outline-none focus:border-retro-cyan"
              />
            </label>
          )}

          <ResolvedOutcome
            song={song}
            startRow={scheduled.startRow}
            endRow={scheduled.endRow}
            endedBy={scheduled.endedBy}
            truncated={scheduled.truncated}
            fullRepeats={scheduled.fullRepeats}
            partialRows={scheduled.partialRows}
          />
        </Section>

        <Section title="Pitch">
          <label className="flex items-center justify-between gap-2 text-xs text-gray-400">
            Transpose
            <span className="flex items-center gap-1">
              <input
                type="number"
                min={-24}
                max={24}
                value={clip.transposeSemitones}
                disabled={readOnly}
                onChange={(event) =>
                  onTransposeChange(Math.max(-24, Math.min(24, Math.round(Number(event.target.value) || 0))))
                }
                className="w-16 px-2 py-1 bg-retro-dark border border-retro-grid/50 rounded font-mono text-xs text-white focus:outline-none focus:border-retro-cyan"
              />
              <span className="text-[10px] text-gray-500">semitones</span>
            </span>
          </label>
        </Section>
      </div>

      {!readOnly && (
        <div className="p-2 border-t border-retro-grid/30">
          <button
            onClick={onRemove}
            className="w-full px-2 py-1.5 text-xs rounded text-red-400 hover:bg-red-500/10 transition-colors touch-target"
          >
            Remove clip
          </button>
        </div>
      )}
    </div>
  );
}

/**
 * Where this clip actually ends, and why.
 *
 * "Repeat until next" and "play once" produce very different results depending
 * on what happens to be next, and neither switch shows that. Stating it is the
 * difference between a loop rule that is learnable and one that is a mystery.
 */
function ResolvedOutcome({
  song,
  startRow,
  endRow,
  endedBy,
  truncated,
  fullRepeats,
  partialRows,
}: {
  song: Song;
  startRow: number;
  endRow: number;
  endedBy: "natural" | "next-clip" | "song-end";
  truncated: boolean;
  fullRepeats: number;
  partialRows: number;
}) {
  if (endRow <= startRow) {
    return (
      <p className="mt-2 text-[10px] text-retro-amber">
        This clip has no length, so nothing plays. Its pattern is empty, or the next clip starts on the same row.
      </p>
    );
  }

  const from = barBeatOf(startRow, song.tempo);
  const to = barBeatOf(endRow, song.tempo);
  const reason =
    endedBy === "next-clip"
      ? "stopping where the next clip starts"
      : endedBy === "song-end"
        ? "running to the end of the song"
        : "ending on its own";

  return (
    <p className="mt-2 text-[10px] text-gray-400">
      Bar {from.bar} to bar {to.bar}, {reason}. {fullRepeats} full pass{fullRepeats === 1 ? "" : "es"}
      {partialRows > 0 ? ` and ${partialRows} more rows` : ""}.
      {truncated && <span className="text-retro-amber"> The next clip cuts it short.</span>}
    </p>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="p-3 border-b border-retro-grid/30">
      <div className="text-[10px] text-gray-400 uppercase tracking-wider mb-2">{title}</div>
      {children}
    </div>
  );
}
