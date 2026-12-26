"use client";

import { useEffect, useMemo, useRef, useState } from "react";

import { NumberField } from "@/core/components/NumberField";
import { SingleSelectDropdown } from "@/core/components/SingleSelectDropdown";
import { ToggleSwitch } from "@/core/components/ToggleSwitch";
import { resolveTrackTimeline, resolveSongEndRow } from "@/tools/chiptune/lib/model/arrangement";
import { barBeatOf } from "@/tools/chiptune/lib/model/position";
// A pattern's name is held to what a track's is.
import { TRACK_NAME_MAX_LENGTH, trackNameFrom } from "@/tools/chiptune/lib/model/trackName";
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
  /** A name for the clip's pattern, already held to what a name may be. */
  onRenamePattern?: (name: string) => void;
  /** Give this clip a copy of its pattern, which it then plays. */
  onDuplicatePattern?: () => void;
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
  onRenamePattern,
  onDuplicatePattern,
}: ClipInspectorProps) {
  const clip = track?.clips.find((entry) => entry.id === clipId) ?? null;
  const pattern = clip ? song.patterns[clip.patternId] : undefined;
  /** The pattern's name as it is being typed, while it is. */
  const [draft, setDraft] = useState<string | null>(null);
  const nameBox = useRef<HTMLInputElement>(null);
  // Enter and Escape close the box, and a box that closes can be told it lost the focus: the name is taken once.
  const settled = useRef(true);
  const renaming = draft !== null;

  useEffect(() => {
    if (!renaming) return;
    nameBox.current?.focus();
    nameBox.current?.select();
  }, [renaming]);

  const finishRenaming = (take: boolean) => {
    if (settled.current || draft === null) return;
    settled.current = true;
    setDraft(null);
    const name = trackNameFrom(draft);
    if (take && pattern && name && name !== pattern.name) onRenamePattern?.(name);
  };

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
          {renaming && (
            <input
              ref={nameBox}
              type="text"
              aria-label="Pattern name"
              value={draft}
              maxLength={TRACK_NAME_MAX_LENGTH}
              onChange={(event) => setDraft(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter") finishRenaming(true);
                else if (event.key === "Escape") finishRenaming(false);
              }}
              onBlur={() => finishRenaming(true)}
              className="w-full mt-2 px-2 py-1.5 bg-retro-dark border border-retro-cyan/60 rounded text-xs text-white focus:outline-none"
            />
          )}
          {/* A pattern is every clip's that plays it: its name is one for all of them, and a copy is this clip's alone. */}
          {!readOnly && pattern && (onRenamePattern || onDuplicatePattern) && (
            <div className="flex gap-2 mt-2">
              {onRenamePattern && (
                <button
                  type="button"
                  onClick={() => {
                    settled.current = false;
                    setDraft(pattern.name);
                  }}
                  className="flex-1 px-2 py-1.5 text-xs rounded text-gray-300 bg-retro-grid/20 hover:bg-retro-grid/40 transition-colors touch-target"
                >
                  Rename
                </button>
              )}
              {onDuplicatePattern && (
                <button
                  type="button"
                  onClick={onDuplicatePattern}
                  title="Give this clip a copy of the pattern, to change by itself"
                  className="flex-1 px-2 py-1.5 text-xs rounded text-gray-300 bg-retro-grid/20 hover:bg-retro-grid/40 transition-colors touch-target"
                >
                  Duplicate
                </button>
              )}
            </div>
          )}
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
              <NumberField
                min={1}
                max={999}
                value={clip.repeats}
                disabled={readOnly}
                onCommit={onRepeatsChange}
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
              <NumberField
                min={-24}
                max={24}
                value={clip.transposeSemitones}
                disabled={readOnly}
                onCommit={onTransposeChange}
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
