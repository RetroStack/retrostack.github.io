/**
 * The agent tools on Chiptune Studio's editor: the song as the arrangement,
 * the pattern editor and the inspector show it, and every edit their
 * controls make.
 *
 * Tools that act on a pattern take its id, and default to the pattern of the
 * clip open in the editor.
 *
 * @module tools/chiptune/lib/agent/editor/specs
 */

import type { AgentSurfaces } from "@/core/agent/lib/coverage";
import { downloadArgument, pageArguments } from "@/core/agent/lib/files";
import { s } from "@/core/agent/lib/schema";
import { defineAgentTool } from "@/core/agent/lib/types";
import { INSTRUMENT_CHANGES } from "@/tools/chiptune/lib/agent/editor/instrument";
import { DRUM_LANE_IDS } from "@/tools/chiptune/lib/agent/editor/notes";
import { chiptuneDuplicateSong } from "@/tools/chiptune/lib/agent/duplicate";
import { chiptuneGoTo } from "@/tools/chiptune/lib/agent/navigation";
import { INSPECTOR_TAB_IDS } from "@/tools/chiptune/lib/inspectorTabs";
import { PATTERN_LENGTHS } from "@/tools/chiptune/lib/patternOptions";
import { CHORD_ORDER } from "@/tools/chiptune/lib/theory/chords";
import type { ChordQuality } from "@/tools/chiptune/lib/types";
import { TRACK_NAME_MAX_LENGTH } from "@/tools/chiptune/lib/model/trackName";
import { SONG_NAME_MAX_LENGTH } from "@/tools/chiptune/lib/model/songName";
import { SECTION_NAME_MAX_LENGTH } from "@/tools/chiptune/lib/model/sectionMarkers";
import { QUALITY_TIERS } from "@/tools/chiptune/lib/playback/quality";
import type { QualityTier } from "@/core/lib/audio/dsp";
import { MAX_LENGTH_BARS } from "@/tools/chiptune/lib/model/defaults";
import { SCALE_ORDER } from "@/tools/chiptune/lib/theory/scales";
import type { ScaleId } from "@/tools/chiptune/lib/types";
import { NOTE_NAMES } from "@/tools/chiptune/lib/theory/pitch";

const patternId = s.string({ description: "Default: the pattern of the clip open in the editor", minLength: 1 });
const pitch = s.string({ description: "A note name such as C-4, C#4 or Db4, or a MIDI number", minLength: 1 });
const row = (what: string) => s.integer({ minimum: 0, description: what });
const slide = s.boolean({ description: "Glide over the note into the one that follows on its voice, as the toolbar's Slide does; false takes it away" });
const velocity = s.number({ minimum: 0, maximum: 1, description: "How hard the note is played, from 0 to 1 (default 1): its level on the chip" });
/** The chord picker's qualities, in its order. */
const QUALITIES = CHORD_ORDER as readonly ChordQuality[] as readonly [ChordQuality, ...ChordQuality[]];

export const chiptuneGetSong = defineAgentTool({
  name: "chiptune_get_song",
  title: "Read the song",
  description:
    "Read the open song: tempo, tracks and clips, patterns, instruments, chords, sections, what is open. Returns the ids the other tools take.",
  inputSchema: s.object({}),
  effect: "read",
  untrustedOutput: true,
});

export const chiptuneGetPattern = defineAgentTool({
  name: "chiptune_get_pattern",
  title: "Read a pattern",
  description: "Read a pattern's notes and the chip voice each plays on. Lists the notes past three voices, which never sound.",
  inputSchema: s.object({ patternId, offset: s.integer({ minimum: 0 }), limit: s.integer({ minimum: 1, maximum: 500 }) }),
  effect: "read",
  untrustedOutput: true,
});

export const chiptuneWriteNotes = defineAgentTool({
  name: "chiptune_write_notes",
  title: "Write notes",
  description:
    'Write a pattern\'s notes as text: a note (C-4) or chord ([C-4 E-4 G-4]) starts, "." holds, "-" stops. One voice per text, each a row per token.',
  inputSchema: s.object(
    {
      patternId,
      voices: s.array(
        s.object(
          {
            text: s.string({ minLength: 1, description: "One token per row, e.g. C-4 . . . E-4 . - ." }),
            instrumentId: s.string({ description: "An instrument or preset id; default: the one the pattern plays with", minLength: 1 }),
            transpose: s.integer({ minimum: -48, maximum: 48 }),
          },
          { required: ["text"] },
        ),
        { minItems: 1, maxItems: 8 },
      ),
      replace: s.boolean({ description: "Replace the pattern's notes (default true) or add to them" }),
      startRow: row("Row the text starts on (default 0)"),
    },
    { required: ["voices"] },
  ),
  effect: "edit",
  untrustedOutput: true,
});

export const chiptuneEditNotes = defineAgentTool({
  name: "chiptune_edit_notes",
  title: "Edit notes",
  description: "Add, move, resize or delete single notes, or set their velocity or slide, as the piano roll does.",
  inputSchema: s.object({
    patternId,
    add: s.array(
      s.object(
        {
          startRow: row("Row in the pattern"),
          pitch,
          lengthRows: s.integer({ minimum: 1, description: "Default: the toolbar's note length" }),
          instrumentId: s.string({ minLength: 1, description: "Default: the one the pattern plays with" }),
          velocity,
          slide,
        },
        { required: ["startRow", "pitch"] },
      ),
      { maxItems: 256 },
    ),
    update: s.array(
      s.object({ id: s.string({ minLength: 1 }), startRow: row("Move to this row"), pitch, lengthRows: s.integer({ minimum: 1 }), velocity, slide }, { required: ["id"] }),
      { maxItems: 256 },
    ),
    remove: s.array(s.string({ minLength: 1 }), { maxItems: 256 }),
  }),
  effect: "edit",
  untrustedOutput: true,
});

export const chiptuneSetDrums = defineAgentTool({
  name: "chiptune_set_drums",
  title: "Set drum steps",
  description: 'Set a drum pattern\'s lanes as step strings, x for a hit and "." for none, as the drum grid does.',
  inputSchema: s.object(
    {
      patternId,
      lanes: s.object(
        Object.fromEntries(DRUM_LANE_IDS.map((lane) => [lane, s.string({ description: "One character per step" })])),
        { description: "Lanes not given keep their steps" },
      ),
    },
    { required: ["lanes"] },
  ),
  effect: "edit",
  untrustedOutput: true,
});

export const chiptuneEditPattern = defineAgentTool({
  name: "chiptune_edit_pattern",
  title: "Change a pattern",
  description:
    "Change a pattern's name, length or view, duplicate it, or delete one that no clip plays. A shorter length drops the notes past its end. duplicate with clipId gives that clip the copy, as the Clip tab's Duplicate does.",
  inputSchema: s.object({
    op: s.enumOf(["update", "duplicate", "remove"], { description: "Default update" }),
    patternId,
    clipId: s.string({ minLength: 1, description: "For duplicate: the clip to give the copy to, in place of patternId" }),
    name: s.string({ maxLength: TRACK_NAME_MAX_LENGTH, description: "For update" }),
    lengthRows: s.integer({ minimum: PATTERN_LENGTHS[0], maximum: PATTERN_LENGTHS[PATTERN_LENGTHS.length - 1], description: `One of ${PATTERN_LENGTHS.join(", ")}` }),
    editorMode: s.enumOf(["piano", "drums"]),
  }),
  effect: "edit",
  untrustedOutput: true,
});

export const chiptuneEditClip = defineAgentTool({
  name: "chiptune_edit_clip",
  title: "Edit a clip",
  description:
    "Add, move, repeat, transpose, repoint or delete a clip on a track. A new clip gets a new pattern unless one is given.",
  inputSchema: s.object(
    {
      op: s.enumOf(["add", "update", "remove"]),
      clipId: s.string({ minLength: 1, description: "For update and remove" }),
      trackId: s.string({ minLength: 1, description: "For add" }),
      startRow: row("For add, where it starts; for update, where to move it"),
      patternId: s.string({ minLength: 1, description: "The pattern it plays" }),
      loopMode: s.enumOf(["once", "untilNext"], { description: "untilNext repeats until the next clip starts" }),
      repeats: s.integer({ minimum: 1, maximum: 999, description: "Passes, when it plays once" }),
      transposeSemitones: s.integer({ minimum: -24, maximum: 24 }),
    },
    { required: ["op"] },
  ),
  effect: "edit",
  untrustedOutput: true,
});

export const chiptuneEditTrack = defineAgentTool({
  name: "chiptune_edit_track",
  title: "Edit a track",
  description:
    "Add an AY or SID track, or change, name, move or delete one, as the rail and the mixer do. update takes a level, pan, mute, solo, name and chipConfig, the chip's own settings. remove takes the track's clips with it, and undo brings them back.",
  inputSchema: s.object(
    {
      op: s.enumOf(["add", "update", "remove", "move"]),
      chip: s.enumOf(["ay", "sid"], { description: "For add" }),
      trackId: s.string({ minLength: 1, description: "For update, remove and move" }),
      name: s.string({ maxLength: TRACK_NAME_MAX_LENGTH, description: "For update: the track's name" }),
      toIndex: s.integer({ minimum: 0, description: "For move: the track's place in the rail, counted from 0" }),
      volume: s.number({ minimum: 0, maximum: 1 }),
      pan: s.number({ minimum: -1, maximum: 1, description: "-1 is left, 1 is right" }),
      muted: s.boolean(),
      soloed: s.boolean(),
      chipConfig: s.object(
        {
          clockHz: s.integer({ minimum: 100000, maximum: 8000000, description: "Either chip" }),
          variant: s.enumOf(["ay-3-8910", "ym2149"], { description: "AY" }),
          stereoMode: s.enumOf(["mono", "abc", "acb"], { description: "AY" }),
          model: s.enumOf(["6581", "8580"], { description: "SID" }),
          filterCharacter: s.enumOf(["6581-average", "6581-bright", "8580-linear"], { description: "SID: the filter's cutoff curve" }),
          filter: s.object(
            {
              cutoff: s.integer({ minimum: 0, maximum: 2047 }),
              resonance: s.integer({ minimum: 0, maximum: 15 }),
              lowpass: s.boolean(),
              bandpass: s.boolean(),
              highpass: s.boolean(),
            },
            { description: "SID: the chip's one filter, shared by every instrument routed through it" },
          ),
          volume: s.integer({ minimum: 0, maximum: 15, description: "SID: the chip's master volume" }),
        },
        { description: "For update: the settings to change of the track's chip, as its Chip Settings do; the rest are kept" },
      ),
    },
    { required: ["op"] },
  ),
  effect: "edit",
  untrustedOutput: true,
});

export const chiptuneEditChords = defineAgentTool({
  name: "chiptune_edit_chords",
  title: "Edit the chord lane",
  description: "Add, change or remove a chord on the chord lane, or clear it. A new chord goes after the last one, a bar long.",
  inputSchema: s.object(
    {
      op: s.enumOf(["add", "update", "remove", "clear"]),
      chordId: s.string({ minLength: 1, description: "For update and remove" }),
      root: s.enumOf(NOTE_NAMES),
      quality: s.enumOf(QUALITIES),
    },
    { required: ["op"] },
  ),
  effect: "edit",
  untrustedOutput: true,
});

export const chiptuneEditSections = defineAgentTool({
  name: "chiptune_edit_sections",
  title: "Edit the section markers",
  description:
    "Add, rename, move or remove a section marker on the ruler, such as Intro or Chorus. A marker starts on a bar and a bar holds one; chiptune_get_song lists them.",
  inputSchema: s.object(
    {
      op: s.enumOf(["add", "update", "remove"]),
      sectionId: s.string({ minLength: 1, description: "For update and remove" }),
      bar: s.integer({ minimum: 1, maximum: MAX_LENGTH_BARS, description: "The bar the marker starts on, counted from 1: needed for add; on update it moves the marker" }),
      name: s.string({ maxLength: SECTION_NAME_MAX_LENGTH, description: 'The marker\'s name (a new one is "Section" unless named)' }),
    },
    { required: ["op"] },
  ),
  effect: "edit",
  untrustedOutput: true,
});

const SCALES = SCALE_ORDER as readonly [ScaleId, ...ScaleId[]];
const SET_SONG_DESCRIPTION =
  "Change the song's name, key, length, limiter, tempo, swing or master level, as its controls do. The chords chiptune_get_song offers as fitting are its key's.";

export const chiptuneSetSong = defineAgentTool({
  name: "chiptune_set_song",
  title: "Change the song's settings",
  description: SET_SONG_DESCRIPTION,
  inputSchema: s.object({
    name: s.string({ maxLength: SONG_NAME_MAX_LENGTH }),
    keyRoot: s.enumOf([...NOTE_NAMES, "none"], { description: "The key's root, or none for no key; a song given its first key is major unless scale says otherwise" }),
    scale: s.enumOf(SCALES, { description: "The key's scale: with keyRoot, or alone to keep the root" }),
    lengthBars: s.integer({ minimum: 0, maximum: MAX_LENGTH_BARS, description: "0 is as long as the arrangement" }),
    limiter: s.boolean({ description: "Hold the master back from clipping" }),
    bpm: s.integer({ minimum: 40, maximum: 300 }),
    swing: s.number({ minimum: 0, maximum: 1, description: "How late every second row plays, as a share of half a row: 0 is straight" }),
    masterVolume: s.number({ minimum: 0, maximum: 1 }),
  }),
  effect: "edit",
  // Its result gives the song's name, and a history label that quotes it.
  untrustedOutput: true,
});

export const chiptuneGetInstrument = defineAgentTool({
  name: "chiptune_get_instrument",
  title: "Read an instrument",
  description: "Read an instrument's settings as the Sound tab shows them. Default: the one the open clip draws with.",
  inputSchema: s.object({ instrumentId: s.string({ minLength: 1 }) }),
  effect: "read",
  untrustedOutput: true,
});

export const chiptuneListPresets = defineAgentTool({
  name: "chiptune_list_presets",
  title: "List the presets",
  description: "List the preset sounds for a chip, by category, as the Sound tab's picker groups them.",
  inputSchema: s.object({ chip: s.enumOf(["ay", "sid"], { description: "Default: both" }) }),
  effect: "read",
  untrustedOutput: false,
});

export const chiptuneSetInstrument = defineAgentTool({
  name: "chiptune_set_instrument",
  title: "Change an instrument",
  description: "Change an instrument's settings with the Sound tab's controls, at their ranges. Fields left out keep their values.",
  inputSchema: s.object(
    { instrumentId: s.string({ minLength: 1, description: "Default: the one the open clip draws with" }), changes: INSTRUMENT_CHANGES },
    { required: ["changes"] },
  ),
  effect: "edit",
  untrustedOutput: true,
});

export const chiptuneChoosePreset = defineAgentTool({
  name: "chiptune_choose_preset",
  title: "Choose a preset",
  description: "Give a pattern a preset sound, as picking one in the Sound tab does. The song gets its own copy, which the notes then play.",
  inputSchema: s.object({ presetId: s.string({ minLength: 1 }), patternId }, { required: ["presetId"] }),
  effect: "edit",
  untrustedOutput: true,
});

export const chiptuneHistory = defineAgentTool({
  name: "chiptune_history",
  title: "Undo, redo or jump",
  description: "Undo or redo a change, or jump to any point in the history, as the toolbar and history slider do.",
  inputSchema: s.object(
    {
      action: s.enumOf(["undo", "redo", "jump"]),
      index: s.integer({ minimum: 0, description: "For jump: an entry of chiptune_get_song's history" }),
    },
    { required: ["action"] },
  ),
  effect: "edit",
  untrustedOutput: true,
});

export const chiptuneClearHistory = defineAgentTool({
  name: "chiptune_clear_history",
  title: "Clear the history",
  description: "Clear the undo history, keeping the song as it is, as the history slider's bin does. The user confirms first.",
  inputSchema: s.object({}),
  effect: "destructive",
  untrustedOutput: false,
  confirm: () => ({
    title: "Clear the undo history?",
    message: "The song stays as it is, but none of its changes can be undone afterwards.",
    confirmLabel: "Clear",
  }),
});

export const chiptuneSave = defineAgentTool({
  name: "chiptune_save",
  title: "Save the song",
  description: "Save the song to the library, as Save does. A built-in song cannot be saved; duplicate it first (chiptune_duplicate_song).",
  inputSchema: s.object({}),
  effect: "edit",
  untrustedOutput: true,
});

export const chiptuneSaveFile = defineAgentTool({
  name: "chiptune_save_file",
  title: "Save as a file",
  description: "Get the song as a .rsong.json file, as Save as file does: its text a page at a time, or downloaded.",
  inputSchema: s.object({ ...pageArguments, download: downloadArgument }),
  effect: "export",
  untrustedOutput: true,
});

export const chiptuneShareLink = defineAgentTool({
  name: "chiptune_share_link",
  title: "Get the share link",
  description: "Get a link that carries the whole song, as Share does, and whether it is short enough to send.",
  inputSchema: s.object({}),
  effect: "export",
  untrustedOutput: true,
});

export const chiptuneTransport = defineAgentTool({
  name: "chiptune_transport",
  title: "Play, pause or stop",
  description: "Play, pause or stop the song, loop it, or move the playhead, as the transport and the ruler do.",
  inputSchema: s.object(
    {
      action: s.enumOf(["play", "pause", "stop", "loop", "seek"]),
      loop: s.boolean({ description: "For loop: on or off" }),
      row: row("For seek: the song row to move the playhead to"),
    },
    { required: ["action"] },
  ),
  effect: "view",
  untrustedOutput: false,
});

export const chiptuneAudition = defineAgentTool({
  name: "chiptune_audition",
  title: "Hear notes",
  description: "Play up to three notes now, as a piano key, a chord, a drum lane or the Sound tab's Play does.",
  inputSchema: s.object({
    pitches: s.array(pitch, { minItems: 1, maxItems: 3, description: "Default: middle C, as the Sound tab's Play" }),
    instrumentId: s.string({ minLength: 1, description: "An instrument or preset id; default: the one the open clip draws with" }),
  }),
  effect: "view",
  untrustedOutput: true,
});

export const chiptuneGetPlayback = defineAgentTool({
  name: "chiptune_get_playback",
  title: "Read the playback",
  description:
    "Read the transport and meters: playing, looping, position, levels, voices in use, scope and quality. lastError says why playback stopped by itself. voices is how many of its chip's three voices each track is holding now, and keys the notes the open clip is playing, as the roll's keyboard lights them.",
  inputSchema: s.object({}),
  effect: "read",
  untrustedOutput: true,
});

export const chiptuneGetIssues = defineAgentTool({
  name: "chiptune_get_issues",
  title: "Read the issues",
  description: "List what is wrong with the song and how to fix it, as the Issues panel does. Says why a track is silent.",
  inputSchema: s.object({
    trackId: s.string({ minLength: 1, description: "Explain why this track is silent; default: the selected track" }),
    clipId: s.string({ minLength: 1, description: "Explain why this clip of it is silent" }),
  }),
  effect: "read",
  untrustedOutput: true,
});

export const chiptuneSetView = defineAgentTool({
  name: "chiptune_set_view",
  title: "Change the view",
  description:
    "Select a track, clip or notes, or change how the editor shows them. Covers zoom, snap, the roll's tool, note length, key height, pitch window, In key, the inspector tab and the playback quality.",
  inputSchema: s.object({
    trackId: s.string({ minLength: 1, description: "Select a track, as clicking it in the rail does" }),
    clipId: s.string({ minLength: 1, description: "Open a clip in the pattern editor" }),
    patternId: s.string({ minLength: 1, description: "Open the first clip that plays a pattern" }),
    noteIds: s.array(s.string({ minLength: 1 }), { maxItems: 256, description: "Select notes in the open pattern" }),
    closePattern: s.boolean({ description: "Close the pattern editor, as its Close button does; the clip stays in the song" }),
    zoom: s.enumOf(["in", "out", "fit"]),
    snap: s.integer({ minimum: 0, maximum: 16, description: "Rows: 0 (off), 1, 2, 4, 8 or 16" }),
    tool: s.enumOf(["draw", "select", "erase"]),
    noteLength: s.integer({ minimum: 1, maximum: 32, description: "Rows a drawn note takes: 1, 2, 4, 8, 16 or 32" }),
    keyHeight: s.enumOf(["taller", "shorter"]),
    topPitch: s.string({ minLength: 1, description: "The highest pitch the roll shows, as scrolling sets it" }),
    inKey: s.boolean({ description: "Keep drawn notes to the chord or key, as the toolbar's In key does" }),
    inspector: s.enumOf(INSPECTOR_TAB_IDS),
    quality: s.enumOf(QUALITY_TIERS as [QualityTier, ...QualityTier[]], {
      description: "The playback quality this browser remembers; fast is lightest. A change stops playback, and the next play uses it",
    }),
  }),
  effect: "view",
  untrustedOutput: true,
});

export const chiptuneRecover = defineAgentTool({
  name: "chiptune_recover",
  title: "Recover unsaved changes",
  description: "Recover or discard the changes a previous session left unsaved, as the recovery dialog does. The user confirms first.",
  inputSchema: s.object({ action: s.enumOf(["recover", "discard"]) }, { required: ["action"] }),
  effect: "destructive",
  untrustedOutput: false,
  confirm: ({ action }) =>
    action === "recover"
      ? { title: "Recover the unsaved changes?", message: "The song in the editor is replaced by the version a previous session left unsaved.", confirmLabel: "Recover" }
      : { title: "Discard the unsaved changes?", message: "The version a previous session left unsaved is deleted for good.", confirmLabel: "Discard" },
});

const SNAPSHOT = s.string({ minLength: 1, maxLength: 200, description: "A snapshot's id, or its exact name" });
const SNAPSHOT_NAME = s.string({ minLength: 1, maxLength: 100 });

export const chiptuneListSnapshots = defineAgentTool({
  name: "chiptune_list_snapshots",
  title: "List the snapshots",
  description: "List the song's snapshots, newest first, as the Snapshots dialog does. A built-in song has none.",
  inputSchema: s.object({}),
  effect: "read",
  untrustedOutput: true,
});

export const chiptuneCreateSnapshot = defineAgentTool({
  name: "chiptune_create_snapshot",
  title: "Save a snapshot",
  description: "Save the song as it is as a named snapshot. Ten are kept for a song.",
  inputSchema: s.object({ name: SNAPSHOT_NAME }, { required: ["name"] }),
  effect: "edit",
  untrustedOutput: true,
});

export const chiptuneRestoreSnapshot = defineAgentTool({
  name: "chiptune_restore_snapshot",
  title: "Restore a snapshot",
  description: "Take the song back to a snapshot. One step that undo takes back, and unsaved until saved.",
  inputSchema: s.object({ id: SNAPSHOT }, { required: ["id"] }),
  effect: "edit",
  untrustedOutput: true,
});

export const chiptuneRenameSnapshot = defineAgentTool({
  name: "chiptune_rename_snapshot",
  title: "Rename a snapshot",
  description: "Rename a snapshot.",
  inputSchema: s.object({ id: SNAPSHOT, name: SNAPSHOT_NAME }, { required: ["id", "name"] }),
  effect: "edit",
  untrustedOutput: true,
});

export const chiptuneDeleteSnapshot = defineAgentTool({
  name: "chiptune_delete_snapshot",
  title: "Delete a snapshot",
  description: "Delete a snapshot, or all of the song's. Undo cannot bring them back. Give id or all.",
  inputSchema: s.object({ id: SNAPSHOT, all: s.boolean({ description: "Every snapshot of the song" }) }),
  effect: "destructive",
  untrustedOutput: true,
  confirm: ({ all }) =>
    all
      ? { title: "Delete All Snapshots?", message: "Every snapshot of this song is deleted. Undo cannot bring them back.", confirmLabel: "Delete All" }
      : { title: "Delete Snapshot?", message: "Undo cannot bring it back.", confirmLabel: "Delete" },
});

export const EDITOR_SPECS = [
  chiptuneGetSong,
  chiptuneGetPattern,
  chiptuneWriteNotes,
  chiptuneEditNotes,
  chiptuneSetDrums,
  chiptuneEditPattern,
  chiptuneEditClip,
  chiptuneEditTrack,
  chiptuneEditChords,
  chiptuneEditSections,
  chiptuneSetSong,
  chiptuneGetInstrument,
  chiptuneListPresets,
  chiptuneSetInstrument,
  chiptuneChoosePreset,
  chiptuneHistory,
  chiptuneClearHistory,
  chiptuneListSnapshots,
  chiptuneCreateSnapshot,
  chiptuneRestoreSnapshot,
  chiptuneRenameSnapshot,
  chiptuneDeleteSnapshot,
  chiptuneSave,
  chiptuneDuplicateSong,
  chiptuneSaveFile,
  chiptuneShareLink,
  chiptuneTransport,
  chiptuneAudition,
  chiptuneGetPlayback,
  chiptuneGetIssues,
  chiptuneSetView,
  chiptuneRecover,
  chiptuneGoTo,
] as const;

export const AGENT_SURFACES = {
  "/tools/chiptune-studio/edit": EDITOR_SPECS,
} satisfies AgentSurfaces;
