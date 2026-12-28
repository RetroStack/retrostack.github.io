/**
 * Every editing feature of Chiptune Studio's editor, and the agent tool that
 * serves it.
 *
 * The catalogues are the reducers every edit is made from, the editor's
 * compound edits, the instruments' settings, the toolbar's document actions,
 * the keyboard shortcuts, the inspector's tabs and the handler props of
 * every panel the page renders, so a new one of any fails typecheck until it
 * is mapped. What none of those name is listed by hand at the end.
 *
 * @module tools/chiptune/lib/agent/editor/coverage
 */

import type { AgentCoverageMap, SurfaceToolName } from "@/core/agent/lib/coverage";
import type { DocumentActionId } from "@/core/editor/lib/types";
import type { EditorHistorySliderProps } from "@/core/editor/sections/EditorHistorySlider";
import type { ChiptuneShortcutHandlers } from "@/tools/chiptune/hooks/useChiptuneShortcuts";
import type { AGENT_SURFACES } from "@/tools/chiptune/lib/agent/editor/specs";
import type { InspectorTab } from "@/tools/chiptune/lib/inspectorTabs";
import type * as EditorActions from "@/tools/chiptune/lib/model/editorActions";
import type * as Reducers from "@/tools/chiptune/lib/model/reducers";
import type { AyInstrument, SidInstrument } from "@/tools/chiptune/lib/types";
import type { ArrangementGridProps } from "@/tools/chiptune/views/edit/components/ArrangementGrid";
import type { AyInstrumentPanelProps } from "@/tools/chiptune/views/edit/components/AyInstrumentPanel";
import type { ChordLaneProps } from "@/tools/chiptune/views/edit/components/ChordLane";
import type { ClipInspectorProps } from "@/tools/chiptune/views/edit/components/ClipInspector";
import type { DrumGridProps } from "@/tools/chiptune/views/edit/components/DrumGrid";
import type { HelpPanelProps } from "@/tools/chiptune/views/edit/components/HelpPanel";
import type { InstrumentInspectorProps } from "@/tools/chiptune/views/edit/components/InstrumentInspector";
import type { IssuesPanelProps } from "@/tools/chiptune/views/edit/components/IssuesPanel";
import type { MacroEditorProps } from "@/tools/chiptune/views/edit/components/MacroEditor";
import type { MixerProps } from "@/tools/chiptune/views/edit/components/Mixer";
import type { PatternToolbarProps } from "@/tools/chiptune/views/edit/components/PatternToolbar";
import type { PianoRollProps } from "@/tools/chiptune/views/edit/components/PianoRoll";
import type { PresetPickerProps } from "@/tools/chiptune/views/edit/components/PresetPicker";
import type { ShareModalProps } from "@/tools/chiptune/views/edit/modals/ShareModal";
import type { SidInstrumentPanelProps } from "@/tools/chiptune/views/edit/components/SidInstrumentPanel";
import type { TrackRailProps } from "@/tools/chiptune/views/edit/components/TrackRail";
import type { TransportControlsProps } from "@/tools/chiptune/views/edit/components/TransportControls";

type EditorToolName = SurfaceToolName<typeof AGENT_SURFACES>;
type Handlers<Props> = Extract<keyof Props, `on${string}`>;

const REDUCERS: AgentCoverageMap<keyof typeof Reducers, EditorToolName> = {
  addTrack: { tool: "chiptune_edit_track", op: "add" },
  removeTrack: { tool: "chiptune_edit_track", op: "remove" },
  updateTrack: { tool: "chiptune_edit_track", op: "update, with a track's name" },
  moveTrack: { tool: "chiptune_edit_track", op: "move" },
  addPattern: { tool: "chiptune_edit_clip", op: "add" },
  updatePattern: { tool: "chiptune_edit_pattern", op: "editorMode and name" },
  setPatternLength: { tool: "chiptune_edit_pattern", op: "lengthRows" },
  removePattern: { tool: "chiptune_edit_pattern", op: "remove, of a pattern no clip plays" },
  addClip: { tool: "chiptune_edit_clip", op: "add" },
  moveClip: { tool: "chiptune_edit_clip", op: "update startRow" },
  updateClip: { tool: "chiptune_edit_clip", op: "update" },
  setClipLoopMode: { tool: "chiptune_edit_clip", op: "update loopMode" },
  setClipRepeats: { tool: "chiptune_edit_clip", op: "update repeats" },
  removeClip: { tool: "chiptune_edit_clip", op: "remove" },
  addNote: { tool: "chiptune_edit_notes", op: "add" },
  updateNote: { tool: "chiptune_edit_notes", op: "update" },
  setNotesVelocity: { tool: "chiptune_edit_notes", op: "update velocity" },
  removeNote: { tool: "chiptune_edit_notes", op: "remove" },
  removeNotes: { tool: "chiptune_edit_notes", op: "remove" },
  setTempo: { tool: "chiptune_set_song", op: "bpm" },
  setSwing: { tool: "chiptune_set_song", op: "swing" },
  setLengthBars: { tool: "chiptune_set_song", op: "lengthBars" },
  setKey: { tool: "chiptune_set_song", op: "keyRoot and scale" },
  addChord: { tool: "chiptune_edit_chords", op: "add" },
  updateChord: { tool: "chiptune_edit_chords", op: "update" },
  removeChord: { tool: "chiptune_edit_chords", op: "remove" },
  clearChords: { tool: "chiptune_edit_chords", op: "clear" },
  setMasterVolume: { tool: "chiptune_set_song", op: "masterVolume" },
  addSection: { tool: "chiptune_edit_sections", op: "add" },
  updateSection: { tool: "chiptune_edit_sections", op: "update" },
  removeSection: { tool: "chiptune_edit_sections", op: "remove" },
  renameSong: { tool: "chiptune_set_song", op: "name" },
  setLimiter: { tool: "chiptune_set_song", op: "limiter" },
  restoreSong: { tool: "chiptune_restore_snapshot" },
  upsertInstrument: { tool: "chiptune_set_instrument" },
};

const COMPOUND_EDITS: AgentCoverageMap<keyof typeof EditorActions, EditorToolName> = {
  addClipWithNewPattern: { tool: "chiptune_edit_clip", op: "add" },
  duplicatePattern: { tool: "chiptune_edit_pattern", op: "duplicate" },
  duplicateClipPattern: { tool: "chiptune_edit_pattern", op: "duplicate with clipId" },
  setChipConfig: { tool: "chiptune_edit_track", op: "update chipConfig" },
  setSlideToNext: { tool: "chiptune_edit_notes", op: "slide" },
  setTrackFlag: { tool: "chiptune_edit_track", op: "update muted/soloed" },
  toggleTrackFlag: { tool: "chiptune_edit_track", op: "update muted/soloed" },
  choosePreset: { tool: "chiptune_choose_preset" },
  addDrumHit: { tool: "chiptune_set_drums" },
};

const INSTRUMENT_SETTINGS: AgentCoverageMap<keyof AyInstrument | keyof SidInstrument, EditorToolName> = {
  id: { excluded: "Its identity, which notes point at, not a setting" },
  chip: { excluded: "Fixed by the preset it was copied from; a track's chip decides which instruments it plays" },
  name: { tool: "chiptune_set_instrument", op: "name" },
  category: { tool: "chiptune_set_instrument", op: "category" },
  pitch: { tool: "chiptune_set_instrument", op: "pitch" },
  arpeggio: { tool: "chiptune_set_instrument", op: "arpeggio" },
  vibrato: { tool: "chiptune_set_instrument", op: "vibrato" },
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
  duplicate: { tool: "chiptune_duplicate_song" },
  delete: { excluded: NOT_OFFERED },
  editMetadata: { tool: "chiptune_set_song", op: "Song Settings: name, key, lengthBars and limiter" },
  notes: { excluded: NOT_OFFERED },
  reset: { excluded: NOT_OFFERED },
  snapshots: { tool: "chiptune_list_snapshots", op: "with create, restore, rename and delete as tools of their own" },
  import: { excluded: NOT_OFFERED },
  tips: { excluded: NOT_OFFERED },
};

const HISTORY_SLIDER: AgentCoverageMap<Handlers<EditorHistorySliderProps>, EditorToolName> = {
  onJump: { tool: "chiptune_history", op: "jump" },
  onClear: { tool: "chiptune_clear_history" },
};

const SHORTCUTS: AgentCoverageMap<keyof ChiptuneShortcutHandlers, EditorToolName> = {
  playPause: { tool: "chiptune_transport", op: "play or pause" },
  stop: { tool: "chiptune_transport", op: "stop" },
  save: { tool: "chiptune_save" },
  undo: { tool: "chiptune_history", op: "undo" },
  redo: { tool: "chiptune_history", op: "redo" },
  help: { excluded: "Opens the help sheet; agents read the tools' descriptions instead" },
  setTool: { tool: "chiptune_set_view", op: "tool" },
};

const INSPECTOR_TABS: AgentCoverageMap<InspectorTab, EditorToolName> = {
  clip: { tool: "chiptune_set_view", op: "inspector" },
  instrument: { tool: "chiptune_set_view", op: "inspector" },
  scope: { tool: "chiptune_set_view", op: "inspector" },
};

/** Closing a panel: agents read and act without opening one. */
const CLOSES = { excluded: "Closes a panel; agents read and act without opening one" };
/** A drag is grouped into one undo step; an agent's call is one step already. */
const DRAG = { excluded: "Groups a drag into one undo step; every agent call is one step already" };
const INSTRUMENT_CHANGE = { tool: "chiptune_set_instrument" } as const;

const PANELS = {
  trackRail: {
    onSelect: { tool: "chiptune_set_view", op: "trackId" },
    onToggleMute: { tool: "chiptune_edit_track", op: "update muted" },
    onToggleSolo: { tool: "chiptune_edit_track", op: "update soloed" },
    onAddTrack: { tool: "chiptune_edit_track", op: "add" },
    onRename: { tool: "chiptune_edit_track", op: "update name" },
    onMove: { tool: "chiptune_edit_track", op: "move" },
    onDelete: { tool: "chiptune_edit_track", op: "remove" },
    onChipSettings: { tool: "chiptune_edit_track", op: "update chipConfig" },
    onAddClip: { tool: "chiptune_edit_clip", op: "add" },
    onAddSection: { tool: "chiptune_edit_sections", op: "add" },
  } satisfies AgentCoverageMap<Handlers<TrackRailProps>, EditorToolName>,
  clipInspector: {
    onLoopModeChange: { tool: "chiptune_edit_clip", op: "loopMode" },
    onRepeatsChange: { tool: "chiptune_edit_clip", op: "repeats" },
    onTransposeChange: { tool: "chiptune_edit_clip", op: "transposeSemitones" },
    onPatternChange: { tool: "chiptune_edit_clip", op: "patternId" },
    onRemove: { tool: "chiptune_edit_clip", op: "remove" },
    onRenamePattern: { tool: "chiptune_edit_pattern", op: "name" },
    onDuplicatePattern: { tool: "chiptune_edit_pattern", op: "duplicate with clipId" },
    onOpenPattern: { tool: "chiptune_set_view", op: "tool: draw" },
  } satisfies AgentCoverageMap<Handlers<ClipInspectorProps>, EditorToolName>,
  instrumentInspector: {
    onChange: INSTRUMENT_CHANGE,
    onSelectPreset: { tool: "chiptune_choose_preset" },
    onAudition: { tool: "chiptune_audition" },
  } satisfies AgentCoverageMap<Handlers<InstrumentInspectorProps>, EditorToolName>,
  presetPicker: {
    onSelect: { tool: "chiptune_choose_preset" },
    onAudition: { tool: "chiptune_audition" },
  } satisfies AgentCoverageMap<Handlers<PresetPickerProps>, EditorToolName>,
  ayPanel: { onChange: INSTRUMENT_CHANGE } satisfies AgentCoverageMap<Handlers<AyInstrumentPanelProps>, EditorToolName>,
  sidPanel: { onChange: INSTRUMENT_CHANGE } satisfies AgentCoverageMap<Handlers<SidInstrumentPanelProps>, EditorToolName>,
  macroEditor: { onChange: INSTRUMENT_CHANGE } satisfies AgentCoverageMap<Handlers<MacroEditorProps>, EditorToolName>,
  patternToolbar: {
    onToolChange: { tool: "chiptune_set_view", op: "tool" },
    onEditorModeChange: { tool: "chiptune_edit_pattern", op: "editorMode" },
    onNoteLengthChange: { tool: "chiptune_set_view", op: "noteLength" },
    onLengthRowsChange: { tool: "chiptune_edit_pattern", op: "lengthRows" },
    onKeyHeightIndexChange: { tool: "chiptune_set_view", op: "keyHeight" },
    onSnapToKeyChange: { tool: "chiptune_set_view", op: "inKey" },
    onVelocityChange: { tool: "chiptune_edit_notes", op: "update velocity" },
    onSlideChange: { tool: "chiptune_edit_notes", op: "update slide" },
    onClose: { tool: "chiptune_set_view", op: "closePattern" },
  } satisfies AgentCoverageMap<Handlers<PatternToolbarProps>, EditorToolName>,
  drumGrid: {
    onAddNote: { tool: "chiptune_set_drums" },
    onEraseNote: { tool: "chiptune_set_drums" },
    onAudition: { tool: "chiptune_audition" },
  } satisfies AgentCoverageMap<Handlers<DrumGridProps>, EditorToolName>,
  pianoRoll: {
    onSelectNotes: { tool: "chiptune_set_view", op: "noteIds" },
    onAddNote: { tool: "chiptune_edit_notes", op: "add" },
    onMoveNote: { tool: "chiptune_edit_notes", op: "update" },
    onResizeNote: { tool: "chiptune_edit_notes", op: "update lengthRows" },
    onEraseNote: { tool: "chiptune_edit_notes", op: "remove" },
    onAudition: { tool: "chiptune_audition" },
    onScrollPitch: { tool: "chiptune_set_view", op: "topPitch" },
    onZoom: { tool: "chiptune_set_view", op: "zoom" },
    onDragStart: DRAG,
    onDragEnd: DRAG,
  } satisfies AgentCoverageMap<Handlers<PianoRollProps>, EditorToolName>,
  arrangement: {
    onSelectClip: { tool: "chiptune_set_view", op: "clipId" },
    onCreateClip: { tool: "chiptune_edit_clip", op: "add" },
    onMoveClip: { tool: "chiptune_edit_clip", op: "update startRow" },
    onRemoveClip: { tool: "chiptune_edit_clip", op: "remove" },
    onDragStart: DRAG,
    onDragEnd: DRAG,
    onScrub: { tool: "chiptune_transport", op: "seek" },
    onRenameSection: { tool: "chiptune_edit_sections", op: "update name" },
    onRemoveSection: { tool: "chiptune_edit_sections", op: "remove" },
    onZoom: { tool: "chiptune_set_view", op: "zoom" },
  } satisfies AgentCoverageMap<Handlers<ArrangementGridProps>, EditorToolName>,
  chordLane: {
    onAddingChange: { excluded: "Opens the chord picker; chiptune_edit_chords takes the chord directly" },
    onAddChord: { tool: "chiptune_edit_chords", op: "add" },
    onChangeChord: { tool: "chiptune_edit_chords", op: "update" },
    onRemoveChord: { tool: "chiptune_edit_chords", op: "remove" },
    onAuditionChord: { tool: "chiptune_audition" },
  } satisfies AgentCoverageMap<Handlers<ChordLaneProps>, EditorToolName>,
  transport: {
    onPlay: { tool: "chiptune_transport", op: "play" },
    onPause: { tool: "chiptune_transport", op: "pause" },
    onStop: { tool: "chiptune_transport", op: "stop" },
    onSkipBack: { tool: "chiptune_transport", op: "seek, to row 0" },
    onLoopToggle: { tool: "chiptune_transport", op: "loop" },
    onTempoChange: { tool: "chiptune_set_song", op: "bpm" },
    onSwingChange: { tool: "chiptune_set_song", op: "swing" },
  } satisfies AgentCoverageMap<Handlers<TransportControlsProps>, EditorToolName>,
  mixer: {
    onClose: CLOSES,
    onTrackVolume: { tool: "chiptune_edit_track", op: "update volume" },
    onTrackPan: { tool: "chiptune_edit_track", op: "update pan" },
    onToggleMute: { tool: "chiptune_edit_track", op: "update muted" },
    onToggleSolo: { tool: "chiptune_edit_track", op: "update soloed" },
    onMasterVolume: { tool: "chiptune_set_song", op: "masterVolume" },
  } satisfies AgentCoverageMap<Handlers<MixerProps>, EditorToolName>,
  issuesPanel: {
    onClose: CLOSES,
    onGoTo: { tool: "chiptune_set_view", op: "trackId, clipId, patternId and noteIds" },
    onDeletePattern: { tool: "chiptune_edit_pattern", op: "remove" },
  } satisfies AgentCoverageMap<Handlers<IssuesPanelProps>, EditorToolName>,
  shareModal: {
    onClose: CLOSES,
    onSaveFile: { tool: "chiptune_save_file", op: "what chiptune_share_link's advice points to when the song is too large for a link" },
  } satisfies AgentCoverageMap<Handlers<ShareModalProps>, EditorToolName>,
  helpPanel: { onClose: CLOSES } satisfies AgentCoverageMap<Handlers<HelpPanelProps>, EditorToolName>,
};

/** What the page shows or does that no catalogue above names. */
type PageFeature =
  | "empty-song-chip-choice"
  | "issues-count"
  | "why-silent"
  | "recovery-dialog"
  | "position-readout"
  | "playhead"
  | "level-meters"
  | "voices-meter"
  | "sounding-keys"
  | "scope-signal"
  | "scope-mode-and-colour"
  | "quality-tier"
  | "audio-debug-panel"
  | "chords-that-fit"
  | "note-list-keyboard"
  | "glossary"
  | "back-to-songs"
  | "error-screen-back";

const FEATURES: AgentCoverageMap<PageFeature, EditorToolName> = {
  "empty-song-chip-choice": { tool: "chiptune_edit_track", op: "add" },
  "issues-count": { tool: "chiptune_get_issues", op: "counts" },
  "why-silent": { tool: "chiptune_get_issues", op: "whySilent" },
  "recovery-dialog": { tool: "chiptune_recover" },
  "position-readout": { tool: "chiptune_get_playback", op: "position" },
  playhead: { tool: "chiptune_get_playback", op: "position" },
  "level-meters": { tool: "chiptune_get_playback", op: "levels" },
  "voices-meter": { tool: "chiptune_get_playback", op: "voices" },
  "sounding-keys": { tool: "chiptune_get_playback", op: "keys" },
  "scope-signal": { tool: "chiptune_get_playback", op: "scope" },
  "scope-mode-and-colour": { excluded: "The scope's own display preferences; chiptune_get_playback reads the signal it draws" },
  "quality-tier": { tool: "chiptune_set_view", op: "quality; chiptune_get_playback reads it" },
  "audio-debug-panel": { tool: "chiptune_get_playback", op: "stats" },
  "chords-that-fit": { tool: "chiptune_get_song", op: "chordsThatFit" },
  "note-list-keyboard": { tool: "chiptune_edit_notes", op: "the note list's moves, resizes, adds and deletes" },
  glossary: { excluded: "The glossary of terms; agents read the tools' descriptions instead" },
  "back-to-songs": { tool: "chiptune_go_to", op: "library" },
  "error-screen-back": { tool: "chiptune_go_to", op: "library" },
};

export const AGENT_COVERAGE = {
  reducers: REDUCERS,
  compoundEdits: COMPOUND_EDITS,
  instrumentSettings: INSTRUMENT_SETTINGS,
  toolbar: TOOLBAR,
  historySlider: HISTORY_SLIDER,
  shortcuts: SHORTCUTS,
  inspectorTabs: INSPECTOR_TABS,
  ...PANELS,
  features: FEATURES,
};
