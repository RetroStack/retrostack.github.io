/**
 * The editor's agent tools, bound to the editor page's state.
 *
 * Every edit goes through `editor.edit`, the door the page's controls use, so
 * it builds on the latest song, lands in the history with the label the
 * control would give it, and marks the song unsaved. A built-in song is
 * refused before anything is changed, as its disabled controls refuse it.
 *
 * @module tools/chiptune/views/edit/useEditorAgentTools
 */

import { useAgentTools } from "@/core/agent/hooks/useAgentTools";
import { textOutput } from "@/core/agent/lib/files";
import { AgentToolError } from "@/core/agent/lib/registry";
import type { ToastContextType } from "@/core/components/toast/ToastProvider";
import { describePattern, describeSongStructure, drumSteps } from "@/tools/chiptune/lib/agent/editor/describe";
import { applyInstrumentChanges } from "@/tools/chiptune/lib/agent/editor/instrument";
import { chipOfPattern, editNotes, setDrumSteps, writeNotes } from "@/tools/chiptune/lib/agent/editor/notes";
import { EDITOR_SPECS } from "@/tools/chiptune/lib/agent/editor/specs";
import { chiptuneGoTo } from "@/tools/chiptune/lib/agent/navigation";
import { goToBinding } from "@/tools/chiptune/lib/agent/navigation";
import { ALL_PRESETS, findPreset, presetsForChip } from "@/tools/chiptune/lib/audio/instruments/presets";
import type { UseSongEditorResult } from "@/tools/chiptune/hooks/useSongEditor";
import { nextChordSlot } from "@/tools/chiptune/lib/model/chordTrack";
import { resolveDefaultInstrument, type InstrumentChoice } from "@/tools/chiptune/lib/model/defaultInstrument";
import { generateId } from "@/tools/chiptune/lib/model/defaults";
import { addClipWithNewPattern, choosePreset, setTrackFlag } from "@/tools/chiptune/lib/model/editorActions";
import { rowsPerBarOf } from "@/tools/chiptune/lib/model/position";
import {
  addChord,
  addClip,
  addTrack,
  moveClip,
  removeChord,
  removeClip,
  setClipLoopMode,
  setClipRepeats,
  setMasterVolume,
  setPatternLength,
  setTempo,
  updateChord,
  updateClip,
  updatePattern,
  updateTrack,
  upsertInstrument,
  type SongEdit,
} from "@/tools/chiptune/lib/model/reducers";
import { encodeSongFile, shareLinkFor, SONG_FILE_EXTENSION, SONG_FILE_MIME } from "@/tools/chiptune/lib/export/songFile";
import { toFileName } from "@/tools/chiptune/lib/export/renderJob";
import { PATTERN_LENGTHS } from "@/tools/chiptune/lib/patternOptions";
import { commonChords } from "@/tools/chiptune/lib/theory/chords";
import { NOTE_NAMES } from "@/tools/chiptune/lib/theory/pitch";
import type { Clip, Song, Track, TrackId } from "@/tools/chiptune/lib/types";
import { SHARE_PATH } from "@/tools/chiptune/views/edit/components/ShareModal";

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
  >;
  /** The open clip and the track it is on, which the pattern editor follows. */
  clipLocation: { track: Track; clip: Clip } | null;
  selectedTrackId: TrackId | null;
  selectTrack(id: TrackId | null): void;
  selectClip(id: string | null): void;
  /** The instrument the open clip draws new notes with. */
  defaultInstrumentId: string | null;
  /** The pattern toolbar's note length. */
  defaultNoteLength: number;
  rememberInstrumentChoice(choice: InstrumentChoice): void;
  push(href: string): void;
  toast: ToastContextType;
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
  const { editor } = state;

  const song = (): Song => {
    if (editor.song) return editor.song;
    throw new AgentToolError("unavailable", editor.error ?? "No song is open.");
  };

  /** Apply an edit built from the latest song, as the controls do, and return what it made. */
  const apply = <T extends SongEdit>(produce: (current: Song) => T): T => {
    song();
    if (editor.isReadOnly) {
      throw new AgentToolError(
        "conflict",
        "This is a built-in song, so it cannot be changed. Duplicate it in the library (chiptune_duplicate_song) and edit the copy.",
      );
    }
    let made: T | undefined;
    editor.edit((current) => (made = produce(current)));
    if (!made) throw new AgentToolError("unavailable", "No song is open.");
    return made;
  };

  const patternIdOf = (given: string | undefined): string => {
    const id = given ?? state.clipLocation?.clip.patternId;
    if (!id) throw new AgentToolError("invalid-input", "No clip is open in the editor; give patternId (see chiptune_get_song).");
    if (!song().patterns[id]) throw new AgentToolError("not-found", `No pattern "${id}" in this song (see chiptune_get_song).`);
    return id;
  };

  /** What new notes in a pattern play with: the open clip's choice, or what the roll would pick. */
  const instrumentFor = (patternId: string): string | null => {
    if (patternId === state.clipLocation?.clip.patternId) return state.defaultInstrumentId;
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
    const id = given ?? state.defaultInstrumentId;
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
          readOnly: editor.isReadOnly,
          dirty: editor.isDirty,
          // The history slider: one entry per change, and where the song stands.
          history: {
            index: editor.historyIndex,
            canUndo: editor.canUndo,
            canRedo: editor.canRedo,
            entries: editor.history.map((entry) => entry.label ?? null),
          },
          open: {
            trackId: state.selectedTrackId,
            clipId: state.clipLocation?.clip.id ?? null,
            patternId: state.clipLocation?.clip.patternId ?? null,
            instrumentId: state.defaultInstrumentId,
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
          editNotes(current, id, { add, update, remove }, { instrumentId: instrumentFor(id), lengthRows: state.defaultNoteLength }),
        );
        return { patternId: id, change: made.label, added: made.added, notes: made.song.patterns[id].notes.length };
      },
      chiptune_set_drums: ({ patternId, lanes }) => {
        const id = patternIdOf(patternId);
        const made = apply((current) => setDrumSteps(current, id, lanes));
        return { patternId: id, drums: drumSteps(made.song.patterns[id], made.song.tempo.rowsPerBeat) };
      },
      chiptune_edit_pattern: ({ patternId, lengthRows, editorMode }) => {
        const id = patternIdOf(patternId);
        if (lengthRows !== undefined && !(PATTERN_LENGTHS as readonly number[]).includes(lengthRows)) {
          throw new AgentToolError("invalid-input", `A pattern is ${PATTERN_LENGTHS.join(", ")} rows long; ${lengthRows} is not offered.`);
        }
        const made = apply((current) =>
          steps(current, (step) => {
            let next = current;
            if (editorMode !== undefined) {
              next = step(updatePattern(next, id, { editorMode }, editorMode === "drums" ? "Switched to drums" : "Switched to notes"));
            }
            if (lengthRows !== undefined) step(setPatternLength(next, id, lengthRows));
          }),
        );
        const pattern = made.song.patterns[id];
        return { patternId: id, lengthRows: pattern.lengthRows, editorMode: pattern.editorMode, notes: pattern.notes.length };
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
          state.selectTrack(track.id);
          state.selectClip(added.clipId);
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
      chiptune_edit_track: ({ op, chip, trackId, volume, pan, muted, soloed }) => {
        if (op === "add") {
          if (!chip) throw new AgentToolError("invalid-input", "Give chip, ay or sid, for the new track.");
          const made = apply((current) => addTrack(current, chip));
          const track = made.song.tracks[made.song.tracks.length - 1];
          state.selectTrack(track.id);
          return { trackId: track.id, name: track.name, chip };
        }
        const track = trackOf(trackId);
        const made = apply((current) =>
          steps(current, (step) => {
            let next = current;
            if (muted !== undefined) next = step(setTrackFlag(next, track.id, "muted", muted));
            if (soloed !== undefined) next = step(setTrackFlag(next, track.id, "soloed", soloed));
            if (volume !== undefined) next = step(updateTrack(next, track.id, { volume }, "Changed track level"));
            if (pan !== undefined) step(updateTrack(next, track.id, { pan }, "Changed track pan"));
          }),
        );
        const changed = made.song.tracks.find((entry) => entry.id === track.id);
        return { trackId: track.id, change: made.label, volume: changed?.volume, pan: changed?.pan, muted: changed?.muted, soloed: changed?.soloed };
      },
      chiptune_edit_chords: ({ op, chordId, root, quality }) => {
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
      chiptune_set_song: ({ bpm, masterVolume }) => {
        const made = apply((current) =>
          steps(current, (step) => {
            let next = current;
            if (bpm !== undefined) next = step(setTempo(next, bpm));
            if (masterVolume !== undefined) step(setMasterVolume(next, masterVolume));
          }),
        );
        return { bpm: made.song.tempo.bpm, masterVolume: made.song.master.volume, change: made.label };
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
        const instrumentId = generateId();
        apply((current) => choosePreset(current, preset, id, instrumentId));
        // Remembered, as the Sound tab remembers it, so new notes in this pattern use the copy.
        state.rememberInstrumentChoice({ patternId: id, instrumentId });
        return { instrumentId, name: preset.name, patternId: id };
      },
      chiptune_history: ({ action, index }) => {
        song();
        let to: number;
        if (action === "undo") {
          if (!editor.canUndo) throw new AgentToolError("conflict", "There is nothing to undo.");
          to = editor.historyIndex - 1;
          editor.undo();
        } else if (action === "redo") {
          if (!editor.canRedo) throw new AgentToolError("conflict", "There is nothing to redo.");
          to = editor.historyIndex + 1;
          editor.redo();
        } else {
          if (index === undefined || index >= editor.history.length) {
            throw new AgentToolError("invalid-input", `Give index, from 0 to ${editor.history.length - 1}.`);
          }
          to = index;
          editor.jumpToHistory(index);
        }
        return { index: to, label: editor.history[to]?.label ?? null, entries: editor.history.length };
      },
      chiptune_clear_history: {
        run: () => {
          song();
          editor.clearHistory();
          return { cleared: true };
        },
        // Nothing is lost when there is nothing to undo or redo.
        needsConfirm: () => editor.history.length > 1,
      },
      chiptune_save: async () => {
        const current = song();
        if (editor.isReadOnly) throw new AgentToolError("conflict", "Built-in songs are read-only. Duplicate it to make changes.");
        try {
          await editor.save();
        } catch (caught) {
          state.toast.error("Failed to save song");
          throw new AgentToolError("failed", caught instanceof Error ? caught.message : "The song could not be saved.");
        }
        state.toast.success("Song saved");
        return { saved: current.metadata.name };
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
        if (download) state.toast.success("Song file saved");
        return file;
      },
      chiptune_share_link: () => {
        const { url, status, tooBig } = shareLinkFor(song(), window.location.origin, SHARE_PATH);
        return {
          url,
          characters: url.length,
          status,
          tooBig,
          ...(tooBig ? { advice: "Too large for a link: save it as a file (chiptune_save_file) and send that." } : {}),
        };
      },
    },
    { enabled: editor.song !== null, ready: !editor.loading },
  );

  // Leaving works from the error screen too, so it is registered whatever loaded.
  useAgentTools([chiptuneGoTo] as const, { chiptune_go_to: goToBinding(state.push) }, { ready: !editor.loading });
}
