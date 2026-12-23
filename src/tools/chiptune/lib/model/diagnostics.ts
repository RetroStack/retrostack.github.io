/**
 * Everything wrong with a song, in one list.
 *
 * Silent failure is the worst failure mode an audio tool has, and it is where
 * someone who does not read music loses hours: a note that will not play, a clip
 * with no length, a track another track's solo has silenced. Each of those is
 * invisible on the arrangement and inexplicable from the sound.
 *
 * Pure, so the whole rule set is testable without rendering anything.
 */

import { clampMidi, frequencyToMidi, midiToFrequency, midiToName } from "@/tools/chiptune/lib/theory/pitch";
import { resolveSongEndRow, resolveSongTimeline } from "@/tools/chiptune/lib/model/arrangement";
import { allocateVoices } from "@/tools/chiptune/lib/model/voiceAllocator";
import { RENDER_FRAME_RATE } from "@/tools/chiptune/lib/audio/renderer";
import type { ChipConfig, Song, Track } from "@/tools/chiptune/lib/types";
import { isAyConfig, VOICES_PER_CHIP } from "@/tools/chiptune/lib/types";

export type IssueSeverity = "error" | "warning" | "info";

export type IssueKind =
  | "no-tracks"
  | "dropped-notes"
  | "empty-clip"
  | "empty-pattern"
  | "unused-pattern"
  | "out-of-range"
  | "muted-track"
  | "silenced-by-solo"
  | "silent-track"
  | "silent-master"
  | "truncated-clip"
  | "rows-shorter-than-step";

/** Where an issue lives, so a row can click through to the thing it is about. */
export interface IssueTarget {
  trackId?: string;
  clipId?: string;
  patternId?: string;
  noteId?: string;
}

export interface SongIssue {
  id: string;
  kind: IssueKind;
  severity: IssueSeverity;
  /** What is wrong, in one sentence. */
  message: string;
  /** What to do about it. */
  fix: string;
  target: IssueTarget;
}

/**
 * The pitches a chip can actually play in tune.
 *
 * Both chips can be *driven* far outside this, but the pitch stops being the one
 * asked for: the AY's 12-bit tone divider quantises badly at the top, and the
 * SID's 16-bit frequency register simply runs out.
 */
export interface PitchRange {
  lowest: number;
  highest: number;
}

/**
 * Coarsest tone divider that still lands within half a semitone.
 *
 * Adjacent dividers differ by a ratio of `p / (p - 1)`; half a semitone is
 * `2^(1/24)`, so the smallest usable divider is where that ratio drops below it.
 */
const MIN_ACCURATE_AY_PERIOD = Math.ceil(1 / (1 - 2 ** (-1 / 24)));

const AY_MAX_PERIOD = 0xfff;
const SID_MAX_FREQUENCY_REGISTER = 0xffff;

export function chipPitchRange(config: ChipConfig): PitchRange {
  if (isAyConfig(config)) {
    const highestHz = config.clockHz / (16 * MIN_ACCURATE_AY_PERIOD);
    const lowestHz = config.clockHz / (16 * AY_MAX_PERIOD);
    return { lowest: Math.ceil(frequencyToMidi(lowestHz)), highest: Math.floor(frequencyToMidi(highestHz)) };
  }

  const highestHz = (SID_MAX_FREQUENCY_REGISTER * config.clockHz) / 2 ** 24;
  // The bottom of a SID's range is far below hearing, so the low end is never
  // the limit in practice — the MIDI floor is.
  return { lowest: 0, highest: Math.floor(frequencyToMidi(highestHz)) };
}

/** Whether a track can be heard at all, given mutes, solos and volumes. */
export function isTrackAudible(song: Song, track: Track): boolean {
  if (track.muted || track.volume <= 0) return false;
  const anySoloed = song.tracks.some((entry) => entry.soloed);
  return !anySoloed || track.soloed;
}

function issue(
  kind: IssueKind,
  severity: IssueSeverity,
  message: string,
  fix: string,
  target: IssueTarget,
  suffix = "",
): SongIssue {
  const key = [kind, target.trackId, target.clipId, target.patternId, target.noteId, suffix]
    .filter(Boolean)
    .join(":");
  return { id: key, kind, severity, message, fix, target };
}

/**
 * Every problem in a song.
 *
 * Ordered most severe first, so the list reads as a priority queue rather than
 * as a dump.
 */
export function findSongIssues(song: Song): SongIssue[] {
  const issues: SongIssue[] = [];

  if (song.tracks.length === 0) {
    issues.push(
      issue("no-tracks", "info", "This song has no tracks yet.", "Add a track to start writing.", {}),
    );
    return issues;
  }

  if (song.master.volume <= 0) {
    issues.push(
      issue(
        "silent-master",
        "error",
        "The master volume is at zero, so nothing will be heard.",
        "Raise the master volume in the mixer.",
        {},
      ),
    );
  }

  // The chips are driven in steps, and a row can be shorter than one. Notes a
  // row long then share steps: each is cut to one step, and two on one voice
  // in the same step leave only the second.
  const stepMs = 1000 / RENDER_FRAME_RATE;
  const rowMs = 60_000 / Math.max(1, song.tempo.bpm * song.tempo.rowsPerBeat);
  if (rowMs < stepMs) {
    issues.push(
      issue(
        "rows-shorter-than-step",
        "warning",
        `At ${song.tempo.bpm} BPM with ${song.tempo.rowsPerBeat} rows to the beat, a row lasts ${Number(rowMs.toFixed(1))} ms: less than the ${stepMs} ms step the chips are driven at.`,
        "Notes a row long are cut to one step, and may be lost where two share one. Lower the tempo, or use fewer rows to the beat.",
        {},
      ),
    );
  }

  const anySoloed = song.tracks.some((track) => track.soloed);
  const timeline = resolveSongTimeline(song);
  const usedPatterns = new Set<string>();

  for (const track of song.tracks) {
    if (track.muted) {
      issues.push(
        issue("muted-track", "warning", `"${track.name}" is muted.`, "Unmute it on the track rail.", {
          trackId: track.id,
        }),
      );
    } else if (anySoloed && !track.soloed) {
      issues.push(
        issue(
          "silenced-by-solo",
          "warning",
          `"${track.name}" is silent because another track is soloed.`,
          "Turn off the other track's solo, or solo this one too.",
          { trackId: track.id },
        ),
      );
    }

    if (track.volume <= 0 && !track.muted) {
      issues.push(
        issue(
          "silent-track",
          "warning",
          `"${track.name}" has its volume at zero.`,
          "Raise the track volume in the mixer.",
          { trackId: track.id },
        ),
      );
    }

    for (const scheduled of timeline.get(track.id) ?? []) {
      usedPatterns.add(scheduled.patternId);

      if (scheduled.endRow <= scheduled.startRow) {
        issues.push(
          issue(
            "empty-clip",
            "error",
            `A clip on "${track.name}" has no length, so it never plays.`,
            "Move the next clip later, or give its pattern some rows.",
            { trackId: track.id, clipId: scheduled.clipId },
          ),
        );
        continue;
      }

      if (scheduled.pattern.notes.length === 0) {
        issues.push(
          issue(
            "empty-pattern",
            "warning",
            `"${scheduled.pattern.name}" on "${track.name}" has no notes.`,
            "Open it and draw some, or remove the clip.",
            { trackId: track.id, clipId: scheduled.clipId, patternId: scheduled.patternId },
          ),
        );
      }

      if (scheduled.truncated) {
        issues.push(
          issue(
            "truncated-clip",
            "info",
            `"${scheduled.pattern.name}" on "${track.name}" is cut short by the next clip.`,
            "Move the next clip later if you meant it to finish.",
            { trackId: track.id, clipId: scheduled.clipId },
          ),
        );
      }
    }
  }

  // Voice limits and pitch ranges are properties of a pattern played on a
  // track's chip, so they are checked once per pattern rather than per pass.
  for (const track of song.tracks) {
    const range = chipPitchRange(track.chipConfig);
    const scheduledClips = timeline.get(track.id) ?? [];
    const patternIds = new Set(scheduledClips.map((scheduled) => scheduled.patternId));

    for (const patternId of patternIds) {
      const pattern = song.patterns[patternId];
      if (!pattern) continue;

      const { dropped } = allocateVoices(pattern.notes, VOICES_PER_CHIP);
      for (const noteId of dropped) {
        const note = pattern.notes.find((entry) => entry.id === noteId);
        issues.push(
          issue(
            "dropped-notes",
            "error",
            `A note in "${pattern.name}" will not play: "${track.name}" already has all ${VOICES_PER_CHIP} voices in use.`,
            "Move it, shorten an overlapping note, or put it on another track.",
            { trackId: track.id, patternId, noteId },
            note ? `${note.startRow}-${note.pitch}` : "",
          ),
        );
      }

      /*
       * The range is checked against what plays, and a clip plays its pattern
       * transposed: once for each transposition the pattern is played at, and
       * leading to the first clip that has it, since the clip is where the
       * transposition is. Checked as written, a clip transposed out of range
       * went unwarned, and one transposed into range kept its warning.
       */
      const transposedBy = new Map<number, string>();
      for (const scheduled of scheduledClips) {
        if (scheduled.patternId !== patternId || transposedBy.has(scheduled.transposeSemitones)) continue;
        transposedBy.set(scheduled.transposeSemitones, scheduled.clipId);
      }

      for (const [transpose, clipId] of transposedBy) {
        for (const note of pattern.notes) {
          const played = clampMidi(note.pitch + transpose);
          if (played >= range.lowest && played <= range.highest) continue;
          const direction = played > range.highest ? "above" : "below";
          const written =
            transpose === 0 ? "" : ` (written ${midiToName(note.pitch)}, clip transposed ${transpose > 0 ? "+" : ""}${transpose})`;
          issues.push(
            issue(
              "out-of-range",
              "warning",
              `${midiToName(played)} in "${pattern.name}"${written} is ${direction} what this chip plays in tune (${midiToName(range.lowest)} to ${midiToName(range.highest)}).`,
              "Move it into range, or transpose the clip.",
              transpose === 0 ? { trackId: track.id, patternId, noteId: note.id } : { trackId: track.id, clipId, patternId, noteId: note.id },
              transpose === 0 ? "" : `transposed${transpose}`,
            ),
          );
        }
      }
    }
  }

  for (const pattern of Object.values(song.patterns)) {
    if (usedPatterns.has(pattern.id)) continue;
    issues.push(
      issue(
        "unused-pattern",
        "info",
        `"${pattern.name}" is not used by any clip.`,
        "Drop it onto a track, or delete it.",
        { patternId: pattern.id },
      ),
    );
  }

  const order: Record<IssueSeverity, number> = { error: 0, warning: 1, info: 2 };
  return issues.sort((a, b) => order[a.severity] - order[b.severity]);
}

/**
 * Why a particular track or clip cannot be heard.
 *
 * Walks the audible chain in order and names the *first* thing that breaks it,
 * rather than listing everything — a beginner needs one thing to fix, not a
 * report.
 */
export function explainSilence(song: Song, trackId: string, clipId?: string): string {
  const track = song.tracks.find((entry) => entry.id === trackId);
  if (!track) return "That track is no longer in the song.";

  if (song.master.volume <= 0) return "The master volume is at zero, so nothing in the song will be heard.";
  if (track.muted) return `"${track.name}" is muted. Unmute it on the track rail.`;

  const anySoloed = song.tracks.some((entry) => entry.soloed);
  if (anySoloed && !track.soloed) {
    const soloed = song.tracks.find((entry) => entry.soloed);
    return `"${soloed?.name}" is soloed, which silences every other track including this one.`;
  }

  if (track.volume <= 0) return `"${track.name}" has its volume at zero. Raise it in the mixer.`;

  const scheduled = resolveSongTimeline(song).get(track.id) ?? [];
  if (scheduled.length === 0) return `"${track.name}" has no clips on it yet.`;

  const target = clipId ? scheduled.find((entry) => entry.clipId === clipId) : scheduled[0];
  if (!target) return "That clip is no longer on this track.";

  if (target.endRow <= target.startRow) {
    return "That clip has no length — the next clip starts on the same row, or its pattern has no rows.";
  }
  if (target.pattern.notes.length === 0) return `"${target.pattern.name}" has no notes in it yet.`;

  const { dropped } = allocateVoices(target.pattern.notes, VOICES_PER_CHIP);
  if (dropped.length === target.pattern.notes.length) {
    return `Every note in "${target.pattern.name}" is past the chip's ${VOICES_PER_CHIP}-voice limit.`;
  }

  const range = chipPitchRange(track.chipConfig);
  // By the pitch that plays: the clip's transposition is part of it.
  const inRange = target.pattern.notes.filter((note) => {
    const played = clampMidi(note.pitch + target.transposeSemitones);
    return played >= range.lowest && played <= range.highest;
  });
  if (inRange.length === 0) {
    return `Every note in "${target.pattern.name}" is outside what this chip plays in tune (${midiToName(range.lowest)} to ${midiToName(range.highest)}).`;
  }

  if (resolveSongEndRow(song) <= target.startRow) {
    return "The song ends before this clip starts. Lengthen the song, or move the clip earlier.";
  }

  return "Nothing is obviously blocking this — it should be audible. Press play and check the position.";
}

/** Highest frequency this chip can hold in tune, for the range warnings. */
export function highestAccurateFrequency(config: ChipConfig): number {
  return midiToFrequency(chipPitchRange(config).highest);
}
