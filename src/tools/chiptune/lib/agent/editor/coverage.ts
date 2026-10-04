/**
 * Every editing feature of Chiptune Studio's editor, and the agent tool that
 * serves it.
 *
 * The catalogues are the reducers every edit is made from, the editor's
 * compound edits, the instruments' settings, the toolbar's document actions
 * and the history slider's controls, so a new one of any fails typecheck
 * until it is mapped.
 *
 * @module tools/chiptune/lib/agent/editor/coverage
 */

import type { AgentCoverageMap, SurfaceToolName } from "@/core/agent/lib/coverage";
import type { DocumentActionId } from "@/core/editor/lib/types";
import type { EditorHistorySliderProps } from "@/core/editor/sections/EditorHistorySlider";
import type { AGENT_SURFACES } from "@/tools/chiptune/lib/agent/editor/specs";
import type * as EditorActions from "@/tools/chiptune/lib/model/editorActions";
import type * as Reducers from "@/tools/chiptune/lib/model/reducers";
import type { AyInstrument, SidInstrument } from "@/tools/chiptune/lib/types";

type EditorToolName = SurfaceToolName<typeof AGENT_SURFACES>;
type Handlers<Props> = Extract<keyof Props, `on${string}`>;

/** A model operation no control in the editor reaches; serving it would add a feature. */
const NO_CONTROL = "No control in the editor reaches it, so it is a suggested addition, not a served feature";

const REDUCERS: AgentCoverageMap<keyof typeof Reducers, EditorToolName> = {
  addTrack: { tool: "chiptune_edit_track", op: "add" },
  removeTrack: { excluded: NO_CONTROL },
  updateTrack: { tool: "chiptune_edit_track", op: "update" },
  moveTrack: { excluded: NO_CONTROL },
  addPattern: { tool: "chiptune_edit_clip", op: "add" },
  updatePattern: { tool: "chiptune_edit_pattern", op: "editorMode" },
  setPatternLength: { tool: "chiptune_edit_pattern", op: "lengthRows" },
  removePattern: { excluded: NO_CONTROL },
  addClip: { tool: "chiptune_edit_clip", op: "add" },
  moveClip: { tool: "chiptune_edit_clip", op: "update startRow" },
  updateClip: { tool: "chiptune_edit_clip", op: "update" },
  setClipLoopMode: { tool: "chiptune_edit_clip", op: "update loopMode" },
  setClipRepeats: { tool: "chiptune_edit_clip", op: "update repeats" },
  removeClip: { tool: "chiptune_edit_clip", op: "remove" },
  addNote: { tool: "chiptune_edit_notes", op: "add" },
  updateNote: { tool: "chiptune_edit_notes", op: "update" },
  removeNote: { tool: "chiptune_edit_notes", op: "remove" },
  removeNotes: { tool: "chiptune_edit_notes", op: "remove" },
  setTempo: { tool: "chiptune_set_song", op: "bpm" },
  setSwing: { excluded: NO_CONTROL },
  setLengthBars: { excluded: NO_CONTROL },
  setKey: { excluded: NO_CONTROL },
  addChord: { tool: "chiptune_edit_chords", op: "add" },
  updateChord: { tool: "chiptune_edit_chords", op: "update" },
  removeChord: { tool: "chiptune_edit_chords", op: "remove" },
  clearChords: { excluded: NO_CONTROL },
  setMasterVolume: { tool: "chiptune_set_song", op: "masterVolume" },
  renameSong: { excluded: NO_CONTROL },
  upsertInstrument: { tool: "chiptune_set_instrument" },
};

const COMPOUND_EDITS: AgentCoverageMap<keyof typeof EditorActions, EditorToolName> = {
  addClipWithNewPattern: { tool: "chiptune_edit_clip", op: "add" },
  setTrackFlag: { tool: "chiptune_edit_track", op: "update muted/soloed" },
  toggleTrackFlag: { tool: "chiptune_edit_track", op: "update muted/soloed" },
  choosePreset: { tool: "chiptune_choose_preset" },
  addDrumHit: { tool: "chiptune_set_drums" },
};

const INSTRUMENT_SETTINGS: AgentCoverageMap<keyof AyInstrument | keyof SidInstrument, EditorToolName> = {
  id: { excluded: "Its identity, which notes point at, not a setting" },
  chip: { excluded: "Fixed by the preset it was copied from; a track's chip decides which instruments it plays" },
  name: { excluded: NO_CONTROL },
  category: { excluded: NO_CONTROL },
  pitch: { excluded: NO_CONTROL },
  arpeggio: { tool: "chiptune_set_instrument", op: "arpeggio" },
  vibrato: { tool: "chiptune_set_instrument", op: "vibrato depth and rate; the delay has no control" },
  volume: { tool: "chiptune_set_instrument", op: "volume" },
  toneEnabled: { tool: "chiptune_set_instrument", op: "toneEnabled" },
  noiseEnabled: { tool: "chiptune_set_instrument", op: "noiseEnabled" },
  noisePeriod: { tool: "chiptune_set_instrument", op: "noisePeriod" },
  noiseMacro: { tool: "chiptune_set_instrument", op: "noiseMacro" },
  hardwareEnvelope: { tool: "chiptune_set_instrument", op: "hardwareEnvelope" },
  waveform: { tool: "chiptune_set_instrument", op: "waveform" },
  pulseWidth: { tool: "chiptune_set_instrument", op: "pulseWidth" },
  pulseWidthMacro: { tool: "chiptune_set_instrument", op: "pulseWidthMacro" },
  adsr: { tool: "chiptune_set_instrument", op: "adsr" },
  gateOffOnNoteEnd: { tool: "chiptune_set_instrument", op: "gateOffOnNoteEnd" },
  ringMod: { tool: "chiptune_set_instrument", op: "ringMod" },
  hardSync: { tool: "chiptune_set_instrument", op: "hardSync" },
  routeThroughFilter: { tool: "chiptune_set_instrument", op: "routeThroughFilter" },
};

/** A document action the shared toolbar knows that this editor does not offer. */
const NOT_OFFERED = "The editor's toolbar does not offer this action";

const TOOLBAR: AgentCoverageMap<DocumentActionId, EditorToolName> = {
  save: { tool: "chiptune_save" },
  saveAs: { tool: "chiptune_save_file" },
  undo: { tool: "chiptune_history", op: "undo" },
  redo: { tool: "chiptune_history", op: "redo" },
  export: { tool: "chiptune_go_to", op: "export" },
  share: { tool: "chiptune_share_link" },
  keyboardShortcuts: { excluded: "The keyboard help sheet; agents read the tools' descriptions instead" },
  new: { excluded: NOT_OFFERED },
  duplicate: { excluded: NOT_OFFERED },
  delete: { excluded: NOT_OFFERED },
  editMetadata: { excluded: NOT_OFFERED },
  notes: { excluded: NOT_OFFERED },
  reset: { excluded: NOT_OFFERED },
  snapshots: { excluded: NOT_OFFERED },
  import: { excluded: NOT_OFFERED },
  tips: { excluded: NOT_OFFERED },
};

const HISTORY_SLIDER: AgentCoverageMap<Handlers<EditorHistorySliderProps>, EditorToolName> = {
  onJump: { tool: "chiptune_history", op: "jump" },
  onClear: { tool: "chiptune_clear_history" },
};

export const AGENT_COVERAGE = {
  reducers: REDUCERS,
  compoundEdits: COMPOUND_EDITS,
  instrumentSettings: INSTRUMENT_SETTINGS,
  toolbar: TOOLBAR,
  historySlider: HISTORY_SLIDER,
};
