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
import { s } from "@/core/agent/lib/schema";
import { defineAgentTool } from "@/core/agent/lib/types";
import { DRUM_LANE_IDS } from "@/tools/chiptune/lib/agent/editor/notes";
import { chiptuneGoTo } from "@/tools/chiptune/lib/agent/navigation";
import { PATTERN_LENGTHS } from "@/tools/chiptune/lib/patternOptions";
import { CHORD_ORDER } from "@/tools/chiptune/lib/theory/chords";
import type { ChordQuality } from "@/tools/chiptune/lib/types";
import { NOTE_NAMES } from "@/tools/chiptune/lib/theory/pitch";

const patternId = s.string({ description: "Default: the pattern of the clip open in the editor", minLength: 1 });
const pitch = s.string({ description: "A note name such as C-4, C#4 or Db4, or a MIDI number", minLength: 1 });
const row = (what: string) => s.integer({ minimum: 0, description: what });
/** The chord picker's qualities, in its order. */
const QUALITIES = CHORD_ORDER as readonly ChordQuality[] as readonly [ChordQuality, ...ChordQuality[]];

export const chiptuneGetSong = defineAgentTool({
  name: "chiptune_get_song",
  title: "Read the song",
  description:
    "Read the open song: tempo, tracks with their clips, patterns, instruments, chords, and what is open. Returns the ids the other tools take.",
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
    "Write a pattern's notes as rows of text: a note (C-4) or chord ([C-4 E-4 G-4]) starts, . holds, - stops. One voice per text, each a row per token.",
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
});

export const chiptuneEditNotes = defineAgentTool({
  name: "chiptune_edit_notes",
  title: "Edit notes",
  description: "Add, move, resize or delete single notes, as drawing, dragging and erasing in the piano roll do.",
  inputSchema: s.object({
    patternId,
    add: s.array(
      s.object(
        {
          startRow: row("Row in the pattern"),
          pitch,
          lengthRows: s.integer({ minimum: 1, description: "Default: the toolbar's note length" }),
          instrumentId: s.string({ minLength: 1, description: "Default: the one the pattern plays with" }),
        },
        { required: ["startRow", "pitch"] },
      ),
      { maxItems: 256 },
    ),
    update: s.array(
      s.object({ id: s.string({ minLength: 1 }), startRow: row("Move to this row"), pitch, lengthRows: s.integer({ minimum: 1 }) }, { required: ["id"] }),
      { maxItems: 256 },
    ),
    remove: s.array(s.string({ minLength: 1 }), { maxItems: 256 }),
  }),
  effect: "edit",
});

export const chiptuneSetDrums = defineAgentTool({
  name: "chiptune_set_drums",
  title: "Set drum steps",
  description: "Set a drum pattern's lanes as step strings, x for a hit and . for none, as clicking the drum grid does.",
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
});

export const chiptuneEditPattern = defineAgentTool({
  name: "chiptune_edit_pattern",
  title: "Change a pattern",
  description: "Change a pattern's length, or show it as notes or as a drum grid. A shorter length drops the notes past its end.",
  inputSchema: s.object({
    patternId,
    lengthRows: s.integer({ minimum: PATTERN_LENGTHS[0], maximum: PATTERN_LENGTHS[PATTERN_LENGTHS.length - 1], description: `One of ${PATTERN_LENGTHS.join(", ")}` }),
    editorMode: s.enumOf(["piano", "drums"]),
  }),
  effect: "edit",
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
});

export const chiptuneEditTrack = defineAgentTool({
  name: "chiptune_edit_track",
  title: "Edit a track",
  description: "Add an AY or SID track, or change a track's level, pan, mute or solo, as the rail and mixer do.",
  inputSchema: s.object(
    {
      op: s.enumOf(["add", "update"]),
      chip: s.enumOf(["ay", "sid"], { description: "For add" }),
      trackId: s.string({ minLength: 1, description: "For update" }),
      volume: s.number({ minimum: 0, maximum: 1 }),
      pan: s.number({ minimum: -1, maximum: 1, description: "-1 is left, 1 is right" }),
      muted: s.boolean(),
      soloed: s.boolean(),
    },
    { required: ["op"] },
  ),
  effect: "edit",
});

export const chiptuneEditChords = defineAgentTool({
  name: "chiptune_edit_chords",
  title: "Edit the chord lane",
  description: "Add, change or remove a chord on the chord lane. A new chord goes after the last one, a bar long.",
  inputSchema: s.object(
    {
      op: s.enumOf(["add", "update", "remove"]),
      chordId: s.string({ minLength: 1, description: "For update and remove" }),
      root: s.enumOf(NOTE_NAMES),
      quality: s.enumOf(QUALITIES),
    },
    { required: ["op"] },
  ),
  effect: "edit",
});

export const chiptuneSetSong = defineAgentTool({
  name: "chiptune_set_song",
  title: "Change tempo or master",
  description: "Change the song's tempo, as the transport's BPM box does, or its master level, as the mixer does.",
  inputSchema: s.object({ bpm: s.integer({ minimum: 40, maximum: 300 }), masterVolume: s.number({ minimum: 0, maximum: 1 }) }),
  effect: "edit",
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
  chiptuneSetSong,
  chiptuneGoTo,
] as const;

export const AGENT_SURFACES = {
  "/tools/chiptune-studio/edit": EDITOR_SPECS,
} satisfies AgentSurfaces;
