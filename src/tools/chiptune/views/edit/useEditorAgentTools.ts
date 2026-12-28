/**
 * The editor's agent tools, bound to the editor page's state.
 *
 * Every edit goes through `editor.edit`, the door the page's controls use, so
 * it builds on the latest song, lands in the history with the label the
 * control would give it, and marks the song unsaved. A built-in song is
 * refused before anything is changed, as its disabled controls refuse it.
 *
 * A binding reads the page through `latest.current`, never through the
 * render it was made in: what a render held is out of date as soon as a call
 * waits for anything.
 *
 * @module tools/chiptune/views/edit/useEditorAgentTools
 */

import { URL_LENGTH_MESSAGES } from "@/core/lib/storage/sharingUtils";
import { READ_ONLY_SONG, SONG_SAVED, couldNotDuplicate, couldNotSave } from "@/tools/chiptune/lib/messages";
import { ITEM_MESSAGES } from "@/core/library/lib/messages";
import { navigateAfterCall } from "@/core/agent/lib/navigation";
import { NO_AUDIO } from "@/tools/chiptune/lib/playback/engine";
import { useAgentTools } from "@/core/agent/hooks/useAgentTools";
import { ensureUserActivation } from "@/core/agent/lib/activation";
import { textOutput } from "@/core/agent/lib/files";
import { deleteQuestion, quoteName } from "@/core/agent/lib/confirmText";
import { AgentToolError } from "@/core/agent/lib/registry";
import { trackNameFrom } from "@/tools/chiptune/lib/model/trackName";
import { songNameFrom } from "@/tools/chiptune/lib/model/songName";
import type { ToastContextType } from "@/core/components/toast/ToastProvider";
import type { QualityTier } from "@/core/lib/audio/dsp";
import { describePattern, describeSongStructure, drumSteps, parsePitch } from "@/tools/chiptune/lib/agent/editor/describe";
import { applyInstrumentChanges } from "@/tools/chiptune/lib/agent/editor/instrument";
import { chipOfPattern, editNotes, setDrumSteps, writeNotes } from "@/tools/chiptune/lib/agent/editor/notes";
import { EDITOR_SPECS } from "@/tools/chiptune/lib/agent/editor/specs";
import { chiptuneGoTo } from "@/tools/chiptune/lib/agent/navigation";
import { chiptunePageHref, goToBinding } from "@/tools/chiptune/lib/agent/navigation";
import { ALL_PRESETS, findPreset, presetsForChip } from "@/tools/chiptune/lib/audio/instruments/presets";
import type { UsePlaybackResult } from "@/tools/chiptune/hooks/usePlayback";
import type { UseSongSnapshotsResult } from "@/tools/chiptune/hooks/useSongSnapshots";
import { orNull, resolveByIdOrName, watchForNewEntry } from "@/core/agent/lib/lookup";
import { resolveSongEndRow, resolveSongTimeline } from "@/tools/chiptune/lib/model/arrangement";
import { pitchesSoundingAt, voicesInUseAt } from "@/tools/chiptune/lib/model/sounding";
import type { UseSongEditorResult } from "@/tools/chiptune/hooks/useSongEditor";
import { ZOOM_LEVELS } from "@/tools/chiptune/lib/arrangementGeometry";
import { SNAP_DIVISIONS } from "@/tools/chiptune/lib/clipDrag";
import type { InspectorTab } from "@/tools/chiptune/lib/inspectorTabs";
import { explainSilence, findSongIssues, type IssueTarget } from "@/tools/chiptune/lib/model/diagnostics";
import { formatBarBeat } from "@/tools/chiptune/lib/model/position";
import { DEFAULT_VISIBLE_PITCHES, HIGHEST_PITCH, KEY_HEIGHTS, LOWEST_PITCH } from "@/tools/chiptune/lib/pianoRollGeometry";
import { QUALITY_LABELS } from "@/tools/chiptune/lib/playback/quality";
import { nextChordSlot } from "@/tools/chiptune/lib/model/chordTrack";
import { resolveDefaultInstrument, type InstrumentChoice } from "@/tools/chiptune/lib/model/defaultInstrument";
import { chipSettingsOfOtherChip, hasChipSettings } from "@/tools/chiptune/lib/model/chipConfig";
import { addClipWithNewPattern, choosePreset, duplicateClipPattern, duplicatePattern, setChipConfig, setTrackFlag } from "@/tools/chiptune/lib/model/editorActions";
import { rowsPerBarOf } from "@/tools/chiptune/lib/model/position";
import { barNumberOf, sectionNameFrom, sectionOnBar, sectionTaken } from "@/tools/chiptune/lib/model/sectionMarkers";
import {
  addChord,
  addClip,
  addSection,
  addTrack,
  moveClip,
  removeChord,
  removeClip,
  removeSection,
  updateSection,
  setClipLoopMode,
  setClipRepeats,
  setMasterVolume,
  setPatternLength,
  setTempo,
  setSwing,
  setKey,
  setLengthBars,
  setLimiter,
  renameSong,
  clearChords,
  updateChord,
  updateClip,
  updatePattern,
  updateTrack,
  moveTrack,
  removeTrack,
  removePattern,
  upsertInstrument,
  type SongEdit,
} from "@/tools/chiptune/lib/model/reducers";
import { encodeSongFile, shareLinkFor, SONG_FILE_EXTENSION, SONG_FILE_MIME } from "@/tools/chiptune/lib/export/songFile";
import { toFileName } from "@/tools/chiptune/lib/export/renderJob";
import { NOTE_LENGTH_STEPS, PATTERN_LENGTHS } from "@/tools/chiptune/lib/patternOptions";
import { commonChords } from "@/tools/chiptune/lib/theory/chords";
import { midiToName, NOTE_NAMES } from "@/tools/chiptune/lib/theory/pitch";
import { peakLevel, rmsLevel } from "@/core/lib/audio/mix";
import type { Clip, Song, SongKey, Track, TrackId } from "@/tools/chiptune/lib/types";
import type { RollTool } from "@/tools/chiptune/views/edit/components/PianoRollSurface";
import { SHARE_PATH } from "@/tools/chiptune/views/edit/modals/ShareModal";
import { newId } from "@/core/lib/id";
import { useLatest } from "@/core/hooks/useLatest";

export interface EditorAgentState {
  editor: Pick<
    UseSongEditorResult,
    | "song"
    | "loading"
    | "error"
    | "isReadOnly"
    | "isDirty"
    | "edit"
    | "undo"
    | "redo"
    | "canUndo"
    | "canRedo"
    | "history"
    | "historyIndex"
    | "jumpToHistory"
    | "clearHistory"
    | "save"
    | "duplicate"
  >;
  /** The open clip and the track it is on, which the pattern editor follows. */
  clipLocation: { track: Track; clip: Clip } | null;
  selectedTrackId: TrackId | null;
  selectTrack(id: TrackId | null): void;
  selectClip(id: string | null): void;
  /** What the page does about its selection when a track is deleted. */
  forgetTrack(id: TrackId): void;
  /** The song's snapshots, as the Snapshots dialog lists them. */
  snapshots: Pick<UseSongSnapshotsResult, "snapshots" | "loading" | "maxSnapshots" | "isAtCapacity" | "lastActionError">;
  /** What the Snapshots dialog does with them. */
  snapshotActions: {
    create(name: string): Promise<boolean>;
    restore(snapshotId: string): Promise<boolean>;
    remove(snapshotId: string): Promise<boolean>;
    removeAll(): Promise<boolean>;
    rename(snapshotId: string, name: string): Promise<boolean>;
  };
  /** The instrument the open clip draws new notes with. */
  defaultInstrumentId: string | null;
  /** The pattern toolbar's note length. */
  defaultNoteLength: number;
  rememberInstrumentChoice(choice: InstrumentChoice): void;
  push(href: string): void;
  toast: ToastContextType;
  playback: Pick<
    UsePlaybackResult,
    | "isPlaying"
    | "isReady"
    | "lastError"
    | "loop"
    | "play"
    | "pause"
    | "stop"
    | "setLoop"
    | "seekRow"
    | "audition"
    | "getPositionFrame"
    | "frameToRow"
    | "getTrackPeaks"
    | "analyser"
    | "stats"
  >;
  quality: QualityTier;
  /** Go where an issue points, as clicking its row does. */
  goTo(target: IssueTarget): void;
  /** Close the pattern pane, as its Close button does. */
  closePattern(): void;
  selectNotes(ids: string[]): void;
  view: {
    zoomIndex: number;
    setZoomIndex(index: number): void;
    /** The zoom at which the whole song shows, as the Zoom to fit button sets. */
    zoomIndexToFit(): number;
    snapDivision: number;
    setSnapDivision(rows: number): void;
    rollTool: RollTool;
    setRollTool(tool: RollTool): void;
    setDefaultNoteLength(rows: number): void;
    keyHeightIndex: number;
    setKeyHeightIndex(index: number): void;
    topPitch: number;
    setTopPitch(pitch: number): void;
    snapToKey: boolean;
    setSnapToKey(on: boolean): void;
    /** What In key follows here, or null when the song gives it nothing. */
    harmonyLabel: string | null;
    inspectorTab: InspectorTab;
    setInspectorTab(tab: InspectorTab): void;
    /** Choose the playback quality, as the status bar's Quality does. */
    setQuality(tier: QualityTier): void;
  };
  recovery: { available: boolean; recover(): void; discard(): void };
}

/** What the scope draws, as numbers: the waveform's peak and level, and the loudest frequency. */
function scopeReading(analyser: AnalyserNode | null) {
  if (!analyser || typeof analyser.getFloatTimeDomainData !== "function") return null;
  const wave = new Float32Array(analyser.fftSize);
  analyser.getFloatTimeDomainData(wave);
  const peak = peakLevel(wave);
  const rms = rmsLevel(wave);
  const spectrum = new Float32Array(analyser.frequencyBinCount);
  analyser.getFloatFrequencyData(spectrum);
  const loudest = spectrum.reduce((best, level, bin) => (level > spectrum[best] ? bin : best), 0);
  const round = (value: number) => Math.round(value * 1000) / 1000;
  return { peak: round(peak), rms: round(rms), loudestHz: Math.round((loudest * analyser.context.sampleRate) / analyser.fftSize) };
}

const DOCUMENT_SPECS = EDITOR_SPECS.filter((spec) => spec.name !== chiptuneGoTo.name) as unknown as readonly Exclude<
  (typeof EDITOR_SPECS)[number],
  typeof chiptuneGoTo
>[];

/** Several reducer steps as one history entry, labelled by what they did. */
function steps(song: Song, run: (step: (edit: SongEdit) => Song) => void): SongEdit {
  let current = song;
  const labels: string[] = [];
  run((edit) => {
    current = edit.song;
    labels.push(edit.label);
    return current;
  });
  if (labels.length === 0) throw new AgentToolError("invalid-input", "Nothing to change: give at least one setting.");
  return { song: current, label: labels.join("; ") };
}

const startingAt = (song: Song, trackId: string, row: number) =>
  song.tracks.find((track) => track.id === trackId)?.clips.find((clip) => clip.startRow === row)?.id ?? null;

export function useEditorAgentTools(state: EditorAgentState): void {
  const latest = useLatest(state);

  const song = (): Song => {
    if (latest.current.editor.song) return latest.current.editor.song;
    throw new AgentToolError("conflict", latest.current.editor.error ?? "No song is open.");
  };

  /** Apply an edit built from the latest song, as the controls do, and return what it made. */
  const apply = <T extends SongEdit>(produce: (current: Song) => T): T => {
    song();
    if (latest.current.editor.isReadOnly) {
      throw new AgentToolError(
        "conflict",
        "This is a built-in song, so it cannot be changed. Duplicate it (chiptune_duplicate_song) and edit the copy.",
      );
    }
    let made: T | undefined;
    latest.current.editor.edit((current) => (made = produce(current)));
    if (!made) throw new AgentToolError("conflict", "No song is open.");
    return made;
  };

  /** A built-in song is not edited, so nothing of it is kept or gone back to. */
  const writable = () => {
    song();
    if (latest.current.editor.isReadOnly) {
      throw new AgentToolError("conflict", "This is a built-in song, so it keeps no snapshots. Duplicate it (chiptune_duplicate_song) and work on the copy.");
    }
  };
  const snapshotOf = (ref: string) =>
    resolveByIdOrName(latest.current.snapshots.snapshots, ref, {
      id: (entry) => entry.id,
      name: (entry) => entry.name,
      one: "snapshot",
      many: "snapshots",
      listTool: "chiptune_list_snapshots",
    });
  const snapshotOrNull = (ref: string) => orNull(() => snapshotOf(ref));
  const loadedSnapshots = (ctx: { waitFor(predicate: () => boolean, options?: { what?: string }): Promise<void> }) => {
    song();
    return ctx.waitFor(() => !latest.current.snapshots.loading, { what: "the snapshots" });
  };
  /** A write the store did not take, with its reason: that ten are kept, that storage is full. */
  const snapshotFailed = (what: string): never => {
    throw new AgentToolError("failed", latest.current.snapshots.lastActionError() ?? `Could not ${what}.`);
  };

  const patternIdOf = (given: string | undefined): string => {
    const id = given ?? latest.current.clipLocation?.clip.patternId;
    if (!id) throw new AgentToolError("invalid-input", "No clip is open in the editor; give patternId (see chiptune_get_song).");
    if (!song().patterns[id]) throw new AgentToolError("not-found", `No pattern "${id}" in this song (see chiptune_get_song).`);
    return id;
  };

  /** What new notes in a pattern play with: the open clip's choice, or what the roll would pick. */
  const instrumentFor = (patternId: string): string | null => {
    if (patternId === latest.current.clipLocation?.clip.patternId) return latest.current.defaultInstrumentId;
    const current = song();
    const track = current.tracks.find((entry) => entry.clips.some((clip) => clip.patternId === patternId)) ?? null;
    return resolveDefaultInstrument({ song: current, pattern: current.patterns[patternId], track, choice: null });
  };

  const trackOf = (trackId: string | undefined): Track => {
    if (!trackId) throw new AgentToolError("invalid-input", "Give trackId (see chiptune_get_song).");
    const track = song().tracks.find((entry) => entry.id === trackId);
    if (!track) throw new AgentToolError("not-found", `No track "${trackId}" in this song.`);
    return track;
  };

  const clipOf = (clipId: string | undefined): { track: Track; clip: Clip } => {
    if (!clipId) throw new AgentToolError("invalid-input", "Give clipId (see chiptune_get_song).");
    for (const track of song().tracks) {
      const clip = track.clips.find((entry) => entry.id === clipId);
      if (clip) return { track, clip };
    }
    throw new AgentToolError("not-found", `No clip "${clipId}" in this song.`);
  };

  const rowFree = (track: Track, row: number, except?: string) => {
    // Two clips on one row would leave one of them with no length, so the
    // arrangement refuses the row, and so does this.
    if (track.clips.some((clip) => clip.startRow === row && clip.id !== except)) {
      throw new AgentToolError("conflict", `A clip already starts at row ${row} on "${track.name}".`);
    }
  };

  const instrumentIdOf = (given: string | undefined): string => {
    const id = given ?? latest.current.defaultInstrumentId;
    if (!id) throw new AgentToolError("invalid-input", "No clip or track is open to take the instrument from; give instrumentId.");
    if (!song().instruments[id]) throw new AgentToolError("not-found", `No instrument "${id}" in this song (see chiptune_get_song).`);
    return id;
  };

  useAgentTools(
    DOCUMENT_SPECS,
    {
      chiptune_get_song: () => {
        const current = song();
        return {
          ...describeSongStructure(current),
          readOnly: latest.current.editor.isReadOnly,
          dirty: latest.current.editor.isDirty,
          // The history slider: one entry per change, and where the song stands.
          history: {
            index: latest.current.editor.historyIndex,
            canUndo: latest.current.editor.canUndo,
            canRedo: latest.current.editor.canRedo,
            entries: latest.current.editor.history.map((entry) => entry.label ?? null),
          },
          open: {
            trackId: latest.current.selectedTrackId,
            clipId: latest.current.clipLocation?.clip.id ?? null,
            patternId: latest.current.clipLocation?.clip.patternId ?? null,
            instrumentId: latest.current.defaultInstrumentId,
          },
          // The chord picker's "Fits this song", offered while the song has a key.
          ...(current.key
            ? { chordsThatFit: commonChords(current.key).map(({ numeral, root, quality, label }) => ({ numeral, root: NOTE_NAMES[root], quality, label })) }
            : {}),
        };
      },
      chiptune_get_pattern: ({ patternId, offset, limit }) => describePattern(song(), patternIdOf(patternId), { offset, limit }),
      chiptune_write_notes: ({ patternId, voices, replace, startRow }) => {
        const id = patternIdOf(patternId);
        const made = apply((current) => writeNotes(current, id, voices, { replace: replace ?? true, startRow, instrumentId: instrumentFor(id) }));
        return { patternId: id, change: made.label, added: made.added, notes: made.song.patterns[id].notes.length };
      },
      chiptune_edit_notes: ({ patternId, add, update, remove }) => {
        const id = patternIdOf(patternId);
        const made = apply((current) =>
          editNotes(current, id, { add, update, remove }, { instrumentId: instrumentFor(id), lengthRows: latest.current.defaultNoteLength }),
        );
        return { patternId: id, change: made.label, added: made.added, notes: made.song.patterns[id].notes.length };
      },
      chiptune_set_drums: ({ patternId, lanes }) => {
        const id = patternIdOf(patternId);
        const made = apply((current) => setDrumSteps(current, id, lanes));
        return { patternId: id, drums: drumSteps(made.song.patterns[id], made.song.tempo.rowsPerBeat) };
      },
      chiptune_edit_pattern: ({ op = "update", patternId, clipId, name, lengthRows, editorMode }) => {
        if (op === "duplicate") {
          // With a clip, what the Clip tab's Duplicate does: the copy is that clip's, which then plays it.
          const forClip = clipId === undefined ? null : clipOf(clipId);
          const made = forClip
            ? apply((current) => duplicateClipPattern(current, forClip.track.id, forClip.clip.id))
            : apply((current) => duplicatePattern(current, patternIdOf(patternId)));
          const copy = made.song.patterns[made.patternId ?? ""];
          if (!copy) throw new AgentToolError("failed", "The pattern could not be duplicated.");
          return { patternId: copy.id, name: copy.name, lengthRows: copy.lengthRows, notes: copy.notes.length, clipId: forClip?.clip.id ?? null, change: made.label };
        }
        const id = patternIdOf(patternId);
        if (op === "remove") {
          const current = song();
          const pattern = current.patterns[id];
          const players = current.tracks.reduce((count, track) => count + track.clips.filter((clip) => clip.patternId === id).length, 0);
          // The model would take those clips with it. A pattern is deleted when nothing plays it, as the Issues row does.
          if (players > 0) {
            throw new AgentToolError(
              "conflict",
              `${quoteName(pattern.name)} is played by ${players === 1 ? "1 clip. Remove the clip or point it" : `${players} clips. Remove the clips or point them`} at another pattern first (chiptune_edit_clip).`,
            );
          }
          const made = apply((now) => removePattern(now, id));
          return { patternId: id, name: pattern.name, change: made.label };
        }
        if (lengthRows !== undefined && !(PATTERN_LENGTHS as readonly number[]).includes(lengthRows)) {
          throw new AgentToolError("invalid-input", `A pattern is ${PATTERN_LENGTHS.join(", ")} rows long; ${lengthRows} is not offered.`);
        }
        const named = name === undefined ? undefined : trackNameFrom(name);
        if (named === null) throw new AgentToolError("invalid-input", "Give a name with something in it.");
        const made = apply((current) =>
          steps(current, (step) => {
            let next = current;
            if (named !== undefined && named !== current.patterns[id].name) next = step(updatePattern(next, id, { name: named }, "Renamed pattern"));
            if (editorMode !== undefined) {
              next = step(updatePattern(next, id, { editorMode }, editorMode === "drums" ? "Switched to drums" : "Switched to notes"));
            }
            if (lengthRows !== undefined) step(setPatternLength(next, id, lengthRows));
          }),
        );
        const pattern = made.song.patterns[id];
        return { patternId: id, name: pattern.name, lengthRows: pattern.lengthRows, editorMode: pattern.editorMode, notes: pattern.notes.length };
      },
      chiptune_edit_clip: ({ op, clipId, trackId, startRow, patternId, loopMode, repeats, transposeSemitones }) => {
        if (patternId !== undefined && !song().patterns[patternId]) throw new AgentToolError("not-found", `No pattern "${patternId}" in this song.`);
        const settings = (current: Song, track: string, clip: string, step: (edit: SongEdit) => Song) => {
          let next = current;
          if (loopMode !== undefined) next = step(setClipLoopMode(next, track, clip, loopMode));
          if (repeats !== undefined) next = step(setClipRepeats(next, track, clip, repeats));
          if (transposeSemitones !== undefined) next = step(updateClip(next, track, clip, { transposeSemitones }, "Transposed clip"));
          return next;
        };

        if (op === "add") {
          const track = trackOf(trackId);
          if (startRow === undefined) throw new AgentToolError("invalid-input", "Give startRow for the new clip.");
          rowFree(track, startRow);
          let added: { clipId: string | null; patternId: string } = { clipId: null, patternId: patternId ?? "" };
          apply((current) =>
            steps(current, (step) => {
              // A new clip gets a pattern of its own unless one is named, as a click on the lane does.
              const placed = patternId
                ? { ...addClip(current, track.id, patternId, startRow), patternId }
                : addClipWithNewPattern(current, track.id, startRow);
              const next = step(placed);
              added = { clipId: startingAt(next, track.id, startRow), patternId: placed.patternId };
              if (added.clipId) settings(next, track.id, added.clipId, step);
            }),
          );
          latest.current.selectTrack(track.id);
          latest.current.selectClip(added.clipId);
          return { clipId: added.clipId, patternId: added.patternId, trackId: track.id, startRow };
        }

        const { track, clip } = clipOf(clipId);
        if (op === "remove") {
          apply((current) => removeClip(current, track.id, clip.id));
          return { removed: clip.id };
        }
        if (startRow !== undefined && startRow !== clip.startRow) rowFree(track, startRow, clip.id);
        const made = apply((current) =>
          steps(current, (step) => {
            let next = current;
            if (startRow !== undefined && startRow !== clip.startRow) next = step(moveClip(next, track.id, clip.id, startRow));
            next = settings(next, track.id, clip.id, step);
            if (patternId !== undefined) step(updateClip(next, track.id, clip.id, { patternId }, "Changed clip pattern"));
          }),
        );
        return { clipId: clip.id, change: made.label, clip: made.song.tracks.find((entry) => entry.id === track.id)?.clips.find((entry) => entry.id === clip.id) };
      },
      chiptune_edit_track: ({ op, chip, trackId, volume, pan, muted, soloed, name, toIndex, chipConfig }) => {
        if (op === "add") {
          if (!chip) throw new AgentToolError("invalid-input", "Give chip, ay or sid, for the new track.");
          const made = apply((current) => addTrack(current, chip));
          const track = made.song.tracks[made.song.tracks.length - 1];
          latest.current.selectTrack(track.id);
          return { trackId: track.id, name: track.name, chip };
        }
        const track = trackOf(trackId);
        if (op === "remove") {
          const made = apply((current) => removeTrack(current, track.id));
          // As the rail's Delete does once its question is answered.
          latest.current.forgetTrack(track.id);
          return { trackId: track.id, name: track.name, change: made.label, tracks: made.song.tracks.length };
        }
        if (op === "move") {
          const tracks = song().tracks;
          const places = `this song's tracks are at 0 to ${tracks.length - 1}.`;
          if (toIndex === undefined) throw new AgentToolError("invalid-input", `Give toIndex, the track's place in the rail: ${places}`);
          if (toIndex >= tracks.length) throw new AgentToolError("invalid-input", `toIndex ${toIndex} is past the last track; ${places}`);
          // A move to where it is would be a step in the history that changes nothing.
          if (tracks[toIndex]?.id === track.id) throw new AgentToolError("invalid-input", `${quoteName(track.name)} is already at ${toIndex}; ${places}`);
          const made = apply((current) => moveTrack(current, track.id, toIndex));
          return { trackId: track.id, name: track.name, change: made.label, index: toIndex };
        }
        const named = name === undefined ? undefined : trackNameFrom(name);
        if (named === null) throw new AgentToolError("invalid-input", "Give a name with something in it.");
        const notThisChips = chipConfig ? chipSettingsOfOtherChip(track.chip, chipConfig) : [];
        if (notThisChips.length > 0) {
          const [is, takes] =
            track.chip === "ay"
              ? ["an AY", "An AY takes variant, stereoMode and clockHz."]
              : ["a SID", "A SID takes model, filterCharacter, filter, volume and clockHz."];
          throw new AgentToolError("invalid-input", `${quoteName(track.name)} is ${is} track, which has no ${notThisChips.join(" or ")}. ${takes}`);
        }
        const made = apply((current) =>
          steps(current, (step) => {
            let next = current;
            if (named !== undefined && named !== track.name) next = step(updateTrack(next, track.id, { name: named }, "Renamed track"));
            if (chipConfig && hasChipSettings(chipConfig)) next = step(setChipConfig(next, track.id, chipConfig));
            if (muted !== undefined) next = step(setTrackFlag(next, track.id, "muted", muted));
            if (soloed !== undefined) next = step(setTrackFlag(next, track.id, "soloed", soloed));
            if (volume !== undefined) next = step(updateTrack(next, track.id, { volume }, "Changed track level"));
            if (pan !== undefined) step(updateTrack(next, track.id, { pan }, "Changed track pan"));
          }),
        );
        const changed = made.song.tracks.find((entry) => entry.id === track.id);
        return {
          trackId: track.id,
          name: changed?.name,
          change: made.label,
          volume: changed?.volume,
          pan: changed?.pan,
          muted: changed?.muted,
          soloed: changed?.soloed,
          chipConfig: changed?.chipConfig,
        };
      },
      chiptune_list_snapshots: async (_input, ctx) => {
        await loadedSnapshots(ctx);
        const { snapshots, maxSnapshots } = latest.current.snapshots;
        return {
          max: maxSnapshots,
          snapshots: snapshots.map(({ id, name, trackCount, noteCount, createdAt }) => ({ id, name, tracks: trackCount, notes: noteCount, created: new Date(createdAt).toISOString() })),
        };
      },
      chiptune_create_snapshot: async ({ name }, ctx) => {
        writable();
        await loadedSnapshots(ctx);
        if (latest.current.snapshots.isAtCapacity) throw new AgentToolError("conflict", `The song has its ${latest.current.snapshots.maxSnapshots} snapshots; delete one first.`);
        // The new one is the one that was not there before: an older snapshot may have its name.
        const added = watchForNewEntry(() => latest.current.snapshots.snapshots);
        if (!(await latest.current.snapshotActions.create(name))) return snapshotFailed("create the snapshot");
        return { id: (await added(ctx, "the new snapshot")).id, name };
      },
      chiptune_restore_snapshot: async ({ id }, ctx) => {
        writable();
        await loadedSnapshots(ctx);
        const found = snapshotOf(id);
        if (!(await latest.current.snapshotActions.restore(found.id))) return snapshotFailed("restore the snapshot");
        const label = `Restored snapshot ${found.name}`;
        await ctx.waitFor(() => latest.current.editor.history[latest.current.editor.historyIndex]?.label === label, { what: "the restored song" });
        return { restored: found.name, unsavedChanges: latest.current.editor.isDirty };
      },
      chiptune_rename_snapshot: async ({ id, name }, ctx) => {
        await loadedSnapshots(ctx);
        const found = snapshotOf(id);
        if (!(await latest.current.snapshotActions.rename(found.id, name))) return snapshotFailed("rename the snapshot");
        return { id: found.id, name };
      },
      chiptune_delete_snapshot: {
        run: async ({ id, all }, ctx) => {
          if ((id === undefined) === !all) throw new AgentToolError("invalid-input", "Give id or all.");
          await loadedSnapshots(ctx);
          if (all) {
            const deletedCount = latest.current.snapshots.snapshots.length;
            // With none there is nothing to delete, and nothing was asked.
            if (deletedCount > 0 && !(await latest.current.snapshotActions.removeAll())) return snapshotFailed("delete the snapshots");
            return { deletedCount };
          }
          const found = snapshotOf(id!);
          if (!(await latest.current.snapshotActions.remove(found.id))) return snapshotFailed("delete the snapshot");
          return { deleted: found.id };
        },
        // Asked unless the loaded list shows the call deletes nothing, or is one that fails: while the list loads, ask.
        // The snapshot is found as the delete finds it. An exact match on the name let one written in another case go unasked.
        needsConfirm: ({ id, all }) => {
          if ((id === undefined) === !all) return false;
          const { snapshots, loading } = latest.current.snapshots;
          return loading || (all ? snapshots.length > 0 : snapshotOrNull(id!) !== null);
        },
        // The question names what goes, as it is called: the name given may be written another way.
        confirmation: ({ id, all }) => {
          const names = all ? latest.current.snapshots.snapshots.map((entry) => entry.name) : [snapshotOrNull(id!)?.name ?? id!];
          // While the list loads there are no names to give, and the spec's own question stands.
          if (names.length === 0) return undefined;
          return deleteQuestion(names, "snapshots", names.length === 1 ? "deleted, and undo cannot bring it back." : "deleted, and undo cannot bring them back.");
        },
      },
      chiptune_edit_chords: ({ op, chordId, root, quality }) => {
        if (op === "clear") {
          const cleared = song().chords.length;
          // Clearing an empty lane would be a step in the history that changes nothing.
          if (cleared === 0) throw new AgentToolError("conflict", "The chord lane has no chords to clear.");
          return { change: apply(clearChords).label, cleared };
        }
        const pitchClass = root === undefined ? undefined : NOTE_NAMES.indexOf(root);
        if (op === "add") {
          if (pitchClass === undefined || !quality) throw new AgentToolError("invalid-input", "Give root and quality for the new chord.");
          let added = "";
          const made = apply((current) => {
            // Where the lane's + puts it: after the last chord, a bar long.
            const placed = addChord(current, { ...nextChordSlot(current, rowsPerBarOf(current.tempo)), root: pitchClass, quality });
            added = placed.chordId;
            return placed;
          });
          const chord = made.song.chords.find((entry) => entry.id === added);
          return { chordId: added, startRow: chord?.startRow, lengthRows: chord?.lengthRows, change: made.label };
        }
        if (!chordId || !song().chords.some((chord) => chord.id === chordId)) {
          throw new AgentToolError("not-found", `No chord "${chordId ?? ""}" in this song (see chiptune_get_song).`);
        }
        if (op === "remove") return { change: apply((current) => removeChord(current, chordId)).label };
        if (pitchClass === undefined && !quality) throw new AgentToolError("invalid-input", "Give root or quality to change.");
        const made = apply((current) =>
          updateChord(current, chordId, { ...(pitchClass !== undefined ? { root: pitchClass } : {}), ...(quality ? { quality } : {}) }),
        );
        return { chordId, change: made.label };
      },
      chiptune_edit_sections: ({ op, sectionId, bar, name }) => {
        const now = song();
        const named = name === undefined ? undefined : sectionNameFrom(name);
        if (named === null) throw new AgentToolError("invalid-input", "Give a name with something in it.");
        // A marker is put where the playhead can be: inside the song.
        const rowsPerBar = rowsPerBarOf(now.tempo);
        const bars = Math.max(1, Math.ceil(resolveSongEndRow(now) / rowsPerBar));
        if (bar !== undefined && bar > bars) {
          throw new AgentToolError("invalid-input", `The song has ${bars} ${bars === 1 ? "bar" : "bars"}; give a bar it has, or make the song longer (chiptune_set_song).`);
        }
        const row = bar === undefined ? undefined : (bar - 1) * rowsPerBar;
        const free = (target: number, except?: string) => {
          const there = sectionOnBar(now, target, except);
          if (there) throw new AgentToolError("conflict", `${sectionTaken(barNumberOf(now, target), there.name)} Rename or move that one.`);
        };
        const described = (after: Song, id: string, change: string) => {
          const marker = after.sections.find((section) => section.id === id);
          return { sectionId: id, name: marker?.name, bar: marker ? barNumberOf(after, marker.startRow) : undefined, startRow: marker?.startRow, change };
        };
        if (op === "add") {
          if (row === undefined) throw new AgentToolError("invalid-input", "Give the bar the new marker starts on.");
          free(row);
          let added = "";
          const made = apply((current) => {
            const placed = addSection(current, row, named);
            added = placed.sectionId;
            return placed;
          });
          return described(made.song, added, made.label);
        }
        const target = now.sections.find((section) => section.id === sectionId);
        if (!target) throw new AgentToolError("not-found", `No section "${sectionId ?? ""}" in this song (see chiptune_get_song).`);
        if (op === "remove") return { change: apply((current) => removeSection(current, target.id)).label };
        if (named === undefined && row === undefined) throw new AgentToolError("invalid-input", "Give name or bar to change.");
        if (row !== undefined) free(row, target.id);
        const made = apply((current) =>
          updateSection(current, target.id, { ...(named !== undefined ? { name: named } : {}), ...(row !== undefined ? { startRow: row } : {}) }),
        );
        return described(made.song, target.id, made.label);
      },
      chiptune_set_song: ({ name, keyRoot, scale, lengthBars, limiter, bpm, swing, masterVolume }) => {
        const now = song();
        const named = name === undefined ? undefined : songNameFrom(name);
        if (named === null) throw new AgentToolError("invalid-input", "Give a name with something in it.");
        // The key the song is to have: null for none, undefined where the call says nothing of it.
        let key: SongKey | null | undefined;
        if (keyRoot === "none") {
          if (scale !== undefined) throw new AgentToolError("invalid-input", "A song with no key has no scale; give keyRoot none alone, or a root with the scale.");
          key = null;
        } else if (keyRoot !== undefined || scale !== undefined) {
          if (keyRoot === undefined && !now.key) throw new AgentToolError("invalid-input", "The song has no key; give keyRoot with the scale.");
          key = { root: keyRoot !== undefined ? NOTE_NAMES.indexOf(keyRoot) : now.key!.root, scale: scale ?? now.key?.scale ?? "major" };
        }
        const made = apply((current) =>
          steps(current, (step) => {
            let next = current;
            if (named !== undefined && named !== current.metadata.name) next = step(renameSong(next, named));
            if (key !== undefined) next = step(setKey(next, key));
            if (lengthBars !== undefined) next = step(setLengthBars(next, lengthBars));
            if (limiter !== undefined) next = step(setLimiter(next, limiter));
            if (bpm !== undefined) next = step(setTempo(next, bpm));
            if (swing !== undefined) next = step(setSwing(next, swing));
            if (masterVolume !== undefined) step(setMasterVolume(next, masterVolume));
          }),
        );
        const set = made.song;
        return {
          name: set.metadata.name,
          key: set.key ? { root: NOTE_NAMES[set.key.root], scale: set.key.scale } : null,
          lengthBars: set.lengthBars,
          limiter: set.master.limiter,
          bpm: set.tempo.bpm,
          swing: set.tempo.swing,
          masterVolume: set.master.volume,
          change: made.label,
        };
      },
      chiptune_get_instrument: ({ instrumentId }) => {
        const current = song();
        const id = instrumentIdOf(instrumentId);
        const usedBy = Object.values(current.patterns)
          .filter((pattern) => pattern.notes.some((note) => note.instrumentId === id))
          .map((pattern) => pattern.id);
        return { ...current.instruments[id], usedBy };
      },
      chiptune_list_presets: ({ chip }) =>
        (chip ? presetsForChip(chip) : ALL_PRESETS).map(({ id, name, chip: presetChip, category }) => ({ id, name, chip: presetChip, category })),
      chiptune_set_instrument: ({ instrumentId, changes }) => {
        const id = instrumentIdOf(instrumentId);
        let changed = song().instruments[id];
        apply((current) => {
          changed = applyInstrumentChanges(current.instruments[id], changes);
          return upsertInstrument(current, changed);
        });
        return changed;
      },
      chiptune_choose_preset: ({ presetId, patternId }) => {
        const preset = findPreset(presetId);
        if (!preset) throw new AgentToolError("not-found", `No preset "${presetId}" (see chiptune_list_presets).`);
        const id = patternIdOf(patternId);
        const chip = chipOfPattern(song(), id);
        if (chip && chip !== preset.chip) {
          throw new AgentToolError("conflict", `"${preset.name}" is for the ${preset.chip.toUpperCase()} chip; this pattern plays on ${chip.toUpperCase()}.`);
        }
        const instrumentId = newId();
        apply((current) => choosePreset(current, preset, id, instrumentId));
        // Remembered, as the Sound tab remembers it, so new notes in this pattern use the copy.
        latest.current.rememberInstrumentChoice({ patternId: id, instrumentId });
        return { instrumentId, name: preset.name, patternId: id };
      },
      chiptune_history: ({ action, index }) => {
        song();
        let to: number;
        if (action === "undo") {
          if (!latest.current.editor.canUndo) throw new AgentToolError("conflict", "There is nothing to undo.");
          to = latest.current.editor.historyIndex - 1;
          latest.current.editor.undo();
        } else if (action === "redo") {
          if (!latest.current.editor.canRedo) throw new AgentToolError("conflict", "There is nothing to redo.");
          to = latest.current.editor.historyIndex + 1;
          latest.current.editor.redo();
        } else {
          if (index === undefined || index >= latest.current.editor.history.length) {
            throw new AgentToolError("invalid-input", `Give index, from 0 to ${latest.current.editor.history.length - 1}.`);
          }
          to = index;
          latest.current.editor.jumpToHistory(index);
        }
        return { index: to, label: latest.current.editor.history[to]?.label ?? null, entries: latest.current.editor.history.length };
      },
      chiptune_clear_history: {
        run: () => {
          song();
          latest.current.editor.clearHistory();
          return { cleared: true };
        },
        // Nothing is lost when there is nothing to undo or redo.
        needsConfirm: () => latest.current.editor.history.length > 1,
      },
      chiptune_save: async () => {
        const current = song();
        if (latest.current.editor.isReadOnly) throw new AgentToolError("conflict", READ_ONLY_SONG);
        try {
          await latest.current.editor.save();
        } catch (caught) {
          // The user is told what the agent is told: the toast said only that it had failed.
          latest.current.toast.error(couldNotSave(caught));
          throw new AgentToolError("failed", couldNotSave(caught));
        }
        latest.current.toast.success(SONG_SAVED);
        return { saved: current.metadata.name };
      },
      chiptune_duplicate_song: async ({ id, name, open }) => {
        const current = song();
        // The library copies any song; here there is the one that is open.
        if (current.metadata.id !== id && current.metadata.name.trim().toLowerCase() !== id.trim().toLowerCase()) {
          throw new AgentToolError("conflict", `"${id}" is not the open song, "${current.metadata.name}"; copy other songs from the library (chiptune_go_to).`);
        }
        let copyId: string | null;
        try {
          copyId = await latest.current.editor.duplicate(name);
        } catch (caught) {
          // The user is told what the agent is told.
          latest.current.toast.error(couldNotDuplicate(caught));
          throw new AgentToolError("failed", couldNotDuplicate(caught));
        }
        if (!copyId) throw new AgentToolError("conflict", "No song is open.");
        latest.current.toast.success(ITEM_MESSAGES.duplicated(current.metadata.name));
        return open === false ? { id: copyId } : navigateAfterCall(latest.current.push, chiptunePageHref("edit", copyId), { id: copyId });
      },
      chiptune_save_file: ({ offset, limit, download }) => {
        const current = song();
        const file = textOutput(encodeSongFile(current), {
          name: toFileName(current.metadata.name, SONG_FILE_EXTENSION),
          type: SONG_FILE_MIME,
          download,
          offset,
          limit,
        });
        if (download) latest.current.toast.success("Song file saved");
        return file;
      },
      chiptune_share_link: () => {
        const { url, status, tooBig } = shareLinkFor(song(), window.location.origin, SHARE_PATH);
        return {
          url,
          characters: url.length,
          status,
          tooBig,
          // What the dialog says of the link's length, and for one too large the tool that makes the file.
          ...(tooBig ? { note: URL_LENGTH_MESSAGES.error, advice: "chiptune_save_file saves the song as a file to send." } : {}),
          ...(!tooBig && status === "warning" ? { note: URL_LENGTH_MESSAGES.warning } : {}),
        };
      },
      chiptune_transport: async ({ action, loop, row }, ctx) => {
        const current = song();
        const { playback } = latest.current;
        if (action === "play") {
          // The transport is off until the song has a track to play.
          if (current.tracks.length === 0) throw new AgentToolError("conflict", "The song has no tracks to play; add one with chiptune_edit_track.");
          ensureUserActivation("play the song", (message) => latest.current.toast.info(message));
          await playback.play();
          // Started, or said why not: a browser with no audio to give does not start, and the wait ran out its time.
          await ctx.waitFor(() => latest.current.playback.isPlaying || latest.current.playback.lastError !== null, { what: "the song to start" });
          const stopped = latest.current.playback.lastError;
          if (stopped !== null) throw new AgentToolError(stopped === NO_AUDIO ? "unavailable" : "failed", stopped);
        } else if (action === "pause") {
          playback.pause();
        } else if (action === "stop") {
          playback.stop();
        } else if (action === "loop") {
          if (loop === undefined) throw new AgentToolError("invalid-input", "Give loop: true or false.");
          playback.setLoop(loop);
        } else {
          if (row === undefined) throw new AgentToolError("invalid-input", "Give the row to move the playhead to.");
          // The ruler moves the playhead only once the audio has started.
          if (!playback.isReady) throw new AgentToolError("conflict", "Play the song first; the playhead moves once the audio has started.");
          playback.seekRow(row);
        }
        return { action };
      },
      chiptune_audition: ({ pitches, instrumentId }) => {
        const current = song();
        const id = instrumentId ?? latest.current.defaultInstrumentId;
        if (!id) throw new AgentToolError("invalid-input", "No clip or track is open to take the sound from; give instrumentId.");
        const instrument = current.instruments[id] ?? findPreset(id);
        if (!instrument) throw new AgentToolError("not-found", `No instrument or preset "${id}" (see chiptune_get_song and chiptune_list_presets).`);
        const values = (pitches ?? ["60"]).map(parsePitch);
        // Heard through the open clip's chip when it is the instrument's, as the roll's keys are.
        const open = latest.current.clipLocation?.track;
        const track = open?.chip === instrument.chip ? open : current.tracks.find((entry) => entry.chip === instrument.chip);
        ensureUserActivation("play notes", (message) => latest.current.toast.info(message));
        // Together: each audition stops the one before it.
        latest.current.playback.audition(values, instrument, track?.chipConfig);
        return { played: values.map(midiToName), instrumentId: instrument.id };
      },
      chiptune_get_playback: () => {
        const current = song();
        const { playback } = latest.current;
        const row = playback.frameToRow(playback.getPositionFrame());
        const position = Math.floor(row);
        const peaks = playback.getTrackPeaks();
        // What the rail's voices meter and the roll's lit keys show: nothing is held while the song is not playing.
        const timeline = playback.isPlaying ? resolveSongTimeline(current) : null;
        const inUse = timeline ? voicesInUseAt(current, timeline, row) : {};
        const keys = timeline ? pitchesSoundingAt(timeline, latest.current.clipLocation?.clip.id ?? null, row) : [];
        return {
          playing: playback.isPlaying,
          loop: playback.loop,
          started: playback.isReady,
          lastError: playback.lastError,
          position: { row: position, at: formatBarBeat(position, current.tempo) },
          levels: current.tracks.map((track, index) => ({ trackId: track.id, level: peaks[index] ?? 0 })),
          voices: current.tracks.map((track) => ({ trackId: track.id, inUse: inUse[track.id] ?? 0 })),
          keys: keys.map(midiToName),
          scope: scopeReading(playback.analyser),
          quality: QUALITY_LABELS[latest.current.quality],
          stats: playback.stats,
        };
      },
      chiptune_get_issues: ({ trackId, clipId }) => {
        const current = song();
        if (trackId !== undefined) trackOf(trackId);
        // A clip is explained on its own track.
        const clipTrackId = clipId === undefined ? undefined : clipOf(clipId).track.id;
        if (trackId !== undefined && clipTrackId !== undefined && clipTrackId !== trackId) {
          throw new AgentToolError("invalid-input", `Clip "${clipId}" is on track "${clipTrackId}", not "${trackId}".`);
        }
        const issues = findSongIssues(current);
        // The panel's "Why can't I hear this?" asks about the selected track and clip.
        const silent = trackId ?? clipTrackId ?? latest.current.selectedTrackId;
        const clip = clipId ?? (trackId === undefined ? latest.current.clipLocation?.clip.id : undefined);
        return {
          counts: {
            errors: issues.filter((issue) => issue.severity === "error").length,
            warnings: issues.filter((issue) => issue.severity === "warning").length,
            notes: issues.filter((issue) => issue.severity === "info").length,
          },
          issues: issues.map(({ kind, severity, message, fix, target }) => ({ kind, severity, message, fix, target })),
          ...(silent ? { whySilent: { trackId: silent, clipId: clip ?? null, answer: explainSilence(current, silent, clip) } } : {}),
        };
      },
      chiptune_set_view: ({ trackId, clipId, patternId, noteIds, closePattern, zoom, snap, tool, noteLength, keyHeight, topPitch, inKey, inspector, quality }) => {
        const current = song();
        const { view } = latest.current;
        if (closePattern && (clipId !== undefined || patternId !== undefined || noteIds !== undefined)) {
          throw new AgentToolError("invalid-input", "closePattern closes the pattern editor; give it without clipId, patternId or noteIds.");
        }
        if (trackId !== undefined) trackOf(trackId);
        // Opening a clip selects its track too, as clicking the clip does.
        const clipTrackId = clipId === undefined ? undefined : clipOf(clipId).track.id;
        if (patternId !== undefined && !current.patterns[patternId]) throw new AgentToolError("not-found", `No pattern "${patternId}" in this song.`);
        if (snap !== undefined && !(SNAP_DIVISIONS as readonly number[]).includes(snap)) {
          throw new AgentToolError("invalid-input", `Snap is ${SNAP_DIVISIONS.join(", ")} rows; ${snap} is not offered.`);
        }
        if (noteLength !== undefined && !(NOTE_LENGTH_STEPS as readonly number[]).includes(noteLength)) {
          throw new AgentToolError("invalid-input", `A drawn note is ${NOTE_LENGTH_STEPS.join(", ")} rows long; ${noteLength} is not offered.`);
        }
        if (inKey && !view.harmonyLabel) {
          throw new AgentToolError("conflict", "In key follows a chord or the song's key, and there is neither under the open clip.");
        }
        const pitchWindow = topPitch === undefined ? view.topPitch : parsePitch(topPitch);

        if (trackId !== undefined || clipId !== undefined || patternId !== undefined) latest.current.goTo({ trackId: trackId ?? clipTrackId, clipId, patternId });
        if (closePattern) latest.current.closePattern();
        if (noteIds !== undefined) latest.current.selectNotes(noteIds);
        const zoomIndex =
          zoom === undefined ? view.zoomIndex : zoom === "fit" ? view.zoomIndexToFit() : Math.max(0, Math.min(ZOOM_LEVELS.length - 1, view.zoomIndex + (zoom === "in" ? 1 : -1)));
        const keyHeightIndex =
          keyHeight === undefined ? view.keyHeightIndex : Math.max(0, Math.min(KEY_HEIGHTS.length - 1, view.keyHeightIndex + (keyHeight === "taller" ? 1 : -1)));
        // Scrolling stops where the lowest key would leave the window.
        const top = Math.max(LOWEST_PITCH + DEFAULT_VISIBLE_PITCHES - 1, Math.min(HIGHEST_PITCH, pitchWindow));
        view.setZoomIndex(zoomIndex);
        view.setKeyHeightIndex(keyHeightIndex);
        view.setTopPitch(top);
        if (snap !== undefined) view.setSnapDivision(snap);
        if (tool !== undefined) view.setRollTool(tool);
        if (noteLength !== undefined) view.setDefaultNoteLength(noteLength);
        if (inKey !== undefined) view.setSnapToKey(inKey);
        if (inspector !== undefined) view.setInspectorTab(inspector);
        if (quality !== undefined) view.setQuality(quality);
        return {
          zoom: ZOOM_LEVELS[zoomIndex],
          snap: snap ?? view.snapDivision,
          tool: tool ?? view.rollTool,
          noteLength: noteLength ?? latest.current.defaultNoteLength,
          keyHeight: KEY_HEIGHTS[keyHeightIndex],
          topPitch: midiToName(top),
          inKey: inKey ?? view.snapToKey,
          inspector: inspector ?? view.inspectorTab,
          // As chiptune_get_playback names it.
          quality: QUALITY_LABELS[quality ?? latest.current.quality],
        };
      },
      chiptune_recover: {
        run: ({ action }) => {
          if (!latest.current.recovery.available) throw new AgentToolError("conflict", "No changes from a previous session are waiting to be recovered.");
          if (action === "recover") latest.current.recovery.recover();
          else latest.current.recovery.discard();
          return { action };
        },
        needsConfirm: () => latest.current.recovery.available,
      },
    },
    { enabled: state.editor.song !== null, ready: !state.editor.loading },
  );

  // Leaving works from the error screen too, so it is registered whatever loaded.
  useAgentTools([chiptuneGoTo] as const, { chiptune_go_to: (input) => goToBinding(latest.current.push)(input) }, { ready: !state.editor.loading });
}
