"use client";

import { createLogger } from "@/core/lib/log";
import { READ_ONLY_SONG, SONG_SAVED, couldNotDuplicate, couldNotSave, BACK_TO_LIBRARY } from "@/tools/chiptune/lib/messages";
import { ITEM_MESSAGES } from "@/core/library/lib/messages";
import { useCallback, useEffect, useMemo, useState, useRef } from "react";
import { useRouter, useSearchParams } from "next/navigation";

import { useAgentLeaveGuard } from "@/core/agent/hooks/useAgentLeaveGuard";
import { EditorPageLayout } from "@/core/editor/layout/EditorPageLayout";
import { AutoSaveFailedBadge } from "@/core/editor/components/AutoSaveFailedBadge";
import { RECOVERY_COPY_NOT_SAVED, useAutoSaveFailureNotice } from "@/core/editor/hooks/useAutoSaveFailureNotice";
import { useEditorDocumentActions } from "@/core/editor/hooks/useEditorDocumentActions";
import type { EditorResponsiveConfig } from "@/core/editor/lib/types";
import { useToast } from "@/core/components/toast/useToast";
import { ConfirmDialog } from "@/core/components/ConfirmDialog";
import { RecoverChangesDialog } from "@/core/components/dialogs/RecoverChangesDialog";
import { MusicNoteIcon } from "@/core/components/icons/MusicIcons";
import { PlusIcon } from "@/core/components/icons/ActionIcons";
import { ZoomControls } from "@/core/components/ZoomControls";
import { AudioDebugHud } from "@/tools/chiptune/views/edit/components/AudioDebugHud";
import { useChiptuneShortcuts } from "@/tools/chiptune/hooks/useChiptuneShortcuts";
import { usePlayback } from "@/tools/chiptune/hooks/usePlayback";
import { deleteTrackMessage } from "@/tools/chiptune/lib/model/trackName";
import { selectionVelocity } from "@/tools/chiptune/lib/model/velocity";
import { selectionSlide } from "@/tools/chiptune/lib/model/slides";
import { useSoundingNow } from "@/tools/chiptune/hooks/useSoundingNow";
import { useSongSnapshots } from "@/tools/chiptune/hooks/useSongSnapshots";
import { useSongEditor } from "@/tools/chiptune/hooks/useSongEditor";
import { QUALITY_DESCRIPTIONS, QUALITY_LABELS, QUALITY_TIERS, readQualityPreference, writeQualityPreference } from "@/tools/chiptune/lib/playback/quality";
import { readEditorPreferences, writeEditorPreferences } from "@/tools/chiptune/lib/storage/preferences";
import { barNumberOf, sectionOnBar, sectionTaken } from "@/tools/chiptune/lib/model/sectionMarkers";
import type { QualityTier } from "@/core/lib/audio/dsp";
import {
  addChord,
  addSection,
  addTrack,
  removeChord,
  removeSection,
  removeClip,
  moveClip,
  setClipLoopMode,
  setClipRepeats,
  setMasterVolume,
  setTempo,
  setSwing,
  setKey,
  setLengthBars,
  setLimiter,
  clearChords,
  updateChord,
  updateSection,
  updateClip,
  updateTrack,
  moveTrack,
  removeTrack,
  restoreSong,
  removePattern,
  setNotesVelocity,
} from "@/tools/chiptune/lib/model/reducers";
import {
  addClipWithNewPattern,
  duplicateClipPattern,
  setChipConfig,
  setSlideToNext,
  addDrumHit,
  choosePreset,
  toggleTrackFlag,
} from "@/tools/chiptune/lib/model/editorActions";
import { resolveDefaultInstrument } from "@/tools/chiptune/lib/model/defaultInstrument";
import { CHIPTUNE_BASE_PATH, editHref, exportHref } from "@/tools/chiptune/lib/toolConfig";
import { INSPECTOR_TAB_LABELS, type InspectorTab } from "@/tools/chiptune/lib/inspectorTabs";
import { TransportControls } from "@/tools/chiptune/views/edit/components/TransportControls";
import { EditGestureProvider } from "@/tools/chiptune/views/edit/components/editGesture";
import { useEditorAgentTools } from "@/tools/chiptune/views/edit/useEditorAgentTools";
import { ArrangementGrid } from "@/tools/chiptune/views/edit/components/ArrangementGrid";
import { ChordLane, ChordRailHeader } from "@/tools/chiptune/views/edit/components/ChordLane";
import { DrumGrid } from "@/tools/chiptune/views/edit/components/DrumGrid";
import { TrackRail } from "@/tools/chiptune/views/edit/components/TrackRail";
import { PositionReadout } from "@/tools/chiptune/views/edit/components/PositionReadout";
import { ClipInspector } from "@/tools/chiptune/views/edit/components/ClipInspector";
import { InstrumentInspector } from "@/tools/chiptune/views/edit/components/InstrumentInspector";
import { HelpPanel } from "@/tools/chiptune/views/edit/components/HelpPanel";
import { IssuesButton, IssuesPanel } from "@/tools/chiptune/views/edit/components/IssuesPanel";
import { Mixer } from "@/tools/chiptune/views/edit/components/Mixer";
import { Scope } from "@/tools/chiptune/views/edit/components/Scope";
import { ShareModal } from "@/tools/chiptune/views/edit/modals/ShareModal";
import { SongSnapshotsModal } from "@/tools/chiptune/views/edit/modals/SongSnapshotsModal";
import { SongSettingsModal } from "@/tools/chiptune/views/edit/modals/SongSettingsModal";
import { ChipSettingsModal } from "@/tools/chiptune/views/edit/modals/ChipSettingsModal";
import { encodeSongFile, SONG_FILE_EXTENSION, SONG_FILE_MIME } from "@/tools/chiptune/lib/export/songFile";
import { toFileName } from "@/tools/chiptune/lib/export/renderJob";
import { downloadText } from "@/core/lib/downloadFile";
import type { IssueTarget } from "@/tools/chiptune/lib/model/diagnostics";
import { TabbedPanel } from "@/core/components/TabbedPanel";
import { updatePattern, upsertInstrument } from "@/tools/chiptune/lib/model/reducers";
import { defaultInstrumentFor, findPreset } from "@/tools/chiptune/lib/audio/instruments/presets";
import type { Instrument } from "@/tools/chiptune/lib/types";
import { PianoRoll } from "@/tools/chiptune/views/edit/components/PianoRoll";
import { PatternToolbar } from "@/tools/chiptune/views/edit/components/PatternToolbar";
import type { RollTool } from "@/tools/chiptune/views/edit/components/PianoRollSurface";
import {
  DEFAULT_KEY_HEIGHT_INDEX,
  DEFAULT_TOP_PITCH,
  DEFAULT_VISIBLE_PITCHES,
  HIGHEST_PITCH,
  KEY_HEIGHTS,
  LOWEST_PITCH,
  type PianoRollScale,
} from "@/tools/chiptune/lib/pianoRollGeometry";
import { createNote } from "@/tools/chiptune/lib/model/defaults";
import { addNote, removeNote, setPatternLength, updateNote } from "@/tools/chiptune/lib/model/reducers";
import { nextClipRow, SNAP_DIVISIONS, snapLabel } from "@/tools/chiptune/lib/clipDrag";
import { SingleSelectDropdown } from "@/core/components/SingleSelectDropdown";
import {
  arrangementWidth,
  DEFAULT_LANE_HEIGHT,
  DEFAULT_ZOOM_INDEX,
  fitZoomIndex,
  stepZoomIndex,
  zoomLabel,
  ZOOM_LEVELS,
  type ArrangementScale,
} from "@/tools/chiptune/lib/arrangementGeometry";
import { resolveSongEndRow } from "@/tools/chiptune/lib/model/arrangement";
import { rowsPerBarOf } from "@/tools/chiptune/lib/model/position";
import { chordAt, labelOf, snapToHarmony } from "@/tools/chiptune/lib/model/chordTrack";
import { SCALE_LABELS } from "@/tools/chiptune/lib/theory/scales";
import { midiToName } from "@/tools/chiptune/lib/theory/pitch";
import { PREVIEW_PITCH } from "@/tools/chiptune/lib/instrumentPreview";
import type { ChipKind, ClipLoopMode, Song, TrackId } from "@/tools/chiptune/lib/types";
import type { SongEdit } from "@/tools/chiptune/lib/model/reducers";
import { newId } from "@/core/lib/id";

const log = createLogger("chiptune");

/** What leaving with unsaved changes asks, from the back button or an agent. */
const UNSAVED_WARNING = {
  title: "Leave without saving?",
  message: "This song has changes that have not been saved.",
  confirmLabel: "Leave",
};

/**
 * Chiptune Studio's editor.
 *
 * One route with a `view` query parameter rather than a route per view: a single
 * mount means one undo stack, one auto-save and one `AudioEngine`, and drilling
 * into an instrument does not re-read the song from IndexedDB.
 */
export function Page() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const toast = useToast();

  // A song is a file under its own id: Files opens one with `?file=`, and every older link names it with `?id=`.
  const songId = searchParams.get("id") ?? searchParams.get("file");
  const editor = useSongEditor({ songId });
  const [quality, setQuality] = useState<QualityTier>(() => readQualityPreference());
  /*
   * The tempo a built-in is being listened at.
   *
   * A built-in cannot be edited, and its tempo box used to edit it all the
   * same: the song was marked changed, Save refused it, and leaving asked
   * about unsaved work. Trying a song faster or slower is still worth having,
   * so on a built-in the box sets what playback hears and leaves the song
   * alone. It is kept with the song's id, and so does not follow to the next.
   */
  const [listening, setListening] = useState<{ songId: string; bpm: number } | null>(null);
  const heardSong = useMemo(() => {
    const opened = editor.song;
    if (!opened || !editor.isReadOnly || listening?.songId !== opened.metadata.id) return opened;
    return setTempo(opened, listening.bpm).song;
  }, [editor.song, editor.isReadOnly, listening]);

  // Playback that stops by itself says why, once: the engine keeps the reason, and the transport shows it until the next play.
  const sayPlaybackFailed = useCallback((message: string) => toast.error(message), [toast]);
  const playback = usePlayback(heardSong, { quality, onFailure: sayPlaybackFailed });

  /**
   * The playback quality is this browser's, not the song's: remembered here,
   * and no edit. An engine is built for one tier, so the one in use ends and
   * the next Play builds another, from where the song was.
   */
  const { resetEngine } = playback;
  const handleQualityChange = useCallback(
    (tier: QualityTier) => {
      if (tier === quality) return;
      writeQualityPreference(tier);
      setQuality(tier);
      resetEngine();
    },
    [quality, resetEngine],
  );

  const { song, isDirty, isReadOnly, save, duplicate, edit } = editor;

  const [selectedTrackId, setSelectedTrackId] = useState<TrackId | null>(null);
  const [selectedClipId, setSelectedClipId] = useState<string | null>(null);
  const [zoomIndex, setZoomIndex] = useState(DEFAULT_ZOOM_INDEX);
  const arrangementRef = useRef<HTMLDivElement>(null);
  /**
   * The zoom at which the whole song shows in the arrangement.
   *
   * What "Zoom to fit" and the agent's `zoom: "fit"` both set. They set the
   * zoom a song opens at, whatever its length, and fitted nothing.
   */
  /** Mod+Wheel over the timeline or the roll: one step of the zoom they share. */
  const handleWheelZoom = useCallback(
    (direction: 1 | -1) => setZoomIndex((index) => Math.max(0, Math.min(ZOOM_LEVELS.length - 1, index + direction))),
    [],
  );

  const zoomIndexToFit = useCallback(() => {
    const opened = editor.song;
    return fitZoomIndex(opened ? resolveSongEndRow(opened) : 0, arrangementRef.current?.clientWidth ?? 0);
  }, [editor.song]);
  // The snap and the note length are as the roll was last used, in this browser.
  const [snapDivision, setSnapDivision] = useState(() => readEditorPreferences().snapDivision);
  const [rollTool, setRollTool] = useState<RollTool>("draw");
  const [keyHeightIndex, setKeyHeightIndex] = useState(DEFAULT_KEY_HEIGHT_INDEX);
  const [topPitch, setTopPitch] = useState(DEFAULT_TOP_PITCH);
  const [defaultNoteLength, setDefaultNoteLength] = useState(() => readEditorPreferences().defaultNoteLength);
  // Written from here, whoever set them: the status bar, the toolbar, a drawn note or an agent.
  useEffect(() => writeEditorPreferences({ snapDivision, defaultNoteLength }), [snapDivision, defaultNoteLength]);
  /**
   * The instrument the user picked in the Sound panel, and the pattern they
   * picked it for.
   *
   * Choosing a preset used to repoint the pattern's existing notes and nothing
   * else, while the "which instrument am I drawing with" question was answered
   * by reading `notes[0].instrumentId`. On an empty pattern that is a no-op on
   * both counts: history recorded "Chose Bell", the document went dirty, the
   * header still read "Square Lead", the next note was saved with the old
   * instrument, and Bell was written into the file as an orphan nothing
   * referenced.
   *
   * The pattern id is carried alongside so the choice does not follow the user
   * to a different clip, whose own notes should decide what it is made of.
   */
  const [chosenInstrument, setChosenInstrument] = useState<{
    patternId: string | null;
    instrumentId: string;
  } | null>(null);
  const [snapToKey, setSnapToKey] = useState(false);
  const [selectedNoteIds, setSelectedNoteIds] = useState<ReadonlySet<string>>(new Set());
  const [issuesOpen, setIssuesOpen] = useState(false);
  // Lives here because the button that opens the picker is in the track rail
  // while the picker itself opens under the chord lane.
  const [isAddingChord, setIsAddingChord] = useState(false);
  const [mixerOpen, setMixerOpen] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const [snapshotsOpen, setSnapshotsOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  /** The track whose Chip Settings are shown. */
  const [chipSettingsFor, setChipSettingsFor] = useState<TrackId | null>(null);
  const [helpOpen, setHelpOpen] = useState(false);
  const [inspectorTab, setInspectorTab] = useState<InspectorTab>("clip");

  // Snap off still has to mean *something* to an arrow key, so the keyboard
  // layer falls back to one row — the finest move the model allows.
  const snapRows = Math.max(1, snapDivision);

  const scale: ArrangementScale = useMemo(
    () => ({
      pixelsPerRow: ZOOM_LEVELS[zoomIndex],
      laneHeight: DEFAULT_LANE_HEIGHT,
      rowsPerBar: song ? rowsPerBarOf(song.tempo) : 16,
    }),
    [zoomIndex, song],
  );

  const handleAddTrack = useCallback(
    (chip: ChipKind) => {
      edit((current) => {
        const result = addTrack(current, chip);
        setSelectedTrackId(result.song.tracks[result.song.tracks.length - 1].id);
        return result;
      });
    },
    [edit],
  );

  const handleSelectClip = useCallback((trackId: TrackId, clipId: string) => {
    setSelectedTrackId(trackId);
    setSelectedClipId(clipId);
  }, []);

  /** Close the pattern pane. The clip and its track stay as they are; the notes picked in it are let go. */
  const handleClosePattern = useCallback(() => {
    setSelectedClipId(null);
    setSelectedNoteIds(new Set());
  }, []);

  // Mute and solo are reachable from both the track rail and the mixer, so the
  // two share one handler rather than each toggling the flag its own way.
  const handleToggleMute = useCallback(
    (trackId: TrackId) => edit((current) => toggleTrackFlag(current, trackId, "muted")),
    [edit],
  );

  const handleRenameTrack = useCallback(
    (trackId: TrackId, name: string) => edit((current) => updateTrack(current, trackId, { name }, "Renamed track")),
    [edit],
  );

  const handleMoveTrack = useCallback(
    (trackId: TrackId, toIndex: number) => edit((current) => moveTrack(current, trackId, toIndex)),
    [edit],
  );

  const handleToggleSolo = useCallback(
    (trackId: TrackId) => edit((current) => toggleTrackFlag(current, trackId, "soloed")),
    [edit],
  );

  /** A new clip on a pattern of its own; see `addClipWithNewPattern`. */
  const handleCreateClip = useCallback(
    (trackId: TrackId, startRow: number) => {
      edit((current) => {
        const placed = addClipWithNewPattern(current, trackId, startRow);
        setSelectedTrackId(trackId);
        setSelectedClipId(placed.clipId);
        return placed;
      });
    },
    [edit],
  );

  const handleMoveClip = useCallback(
    (trackId: TrackId, clipId: string, startRow: number) => {
      edit((current) => moveClip(current, trackId, clipId, startRow));
    },
    [edit],
  );

  /** Add Clip in a track's menu: a lane takes a click, and the keyboard has none to give. After the track's last clip. */
  const handleAddClipToTrack = useCallback(
    (trackId: TrackId) => {
      const track = song?.tracks.find((entry) => entry.id === trackId);
      if (song && track) handleCreateClip(trackId, nextClipRow(track.clips, song.patterns, snapDivision));
    },
    [song, snapDivision, handleCreateClip],
  );

  const selectedTrack = useMemo(
    () => song?.tracks.find((track) => track.id === selectedTrackId) ?? null,
    [song, selectedTrackId],
  );

  /*
   * The open clip, wherever it is, and the track that owns it.
   *
   * The clip was looked up in the *selected track* only, so clicking a different
   * track in the left rail — to change its volume, or mute it — made the id
   * stale and the pattern editor unmounted. The clip was still open by any
   * reasonable reading; the lookup had simply stopped being able to find it.
   *
   * Everything scoped to the open clip — the instrument it draws with, the chip
   * an audition plays through, the track an edit is applied to, the drum grid's
   * kit, and the Clip and Sound tabs — follows the clip's own track rather than
   * the rail's selection, or a clip on track A would be edited into track B.
   * The rail's selection is for what has no clip: adding a track, the chord
   * audition, the subject of an issue.
   */
  const clipLocation = useMemo(
    () =>
      (song?.tracks ?? [])
        .flatMap((track) => track.clips.map((clip) => ({ track, clip })))
        .find((entry) => entry.clip.id === selectedClipId) ?? null,
    [song, selectedClipId],
  );

  const selectedClip = useMemo(
    () => clipLocation?.clip ?? null,
    [clipLocation],
  );

  /** What was selected on a track that is gone is let go of: its row, and the clip open in the pattern editor. */
  const forgetTrack = useCallback(
    (trackId: TrackId) => {
      setSelectedTrackId((selected) => (selected === trackId ? null : selected));
      setChipSettingsFor((shown) => (shown === trackId ? null : shown));
      if (clipLocation?.track.id === trackId) setSelectedClipId(null);
    },
    [clipLocation],
  );

  /** The track the Delete Track question is about. */
  const [trackToDelete, setTrackToDelete] = useState<TrackId | null>(null);
  const deleting = useMemo(() => song?.tracks.find((track) => track.id === trackToDelete) ?? null, [song, trackToDelete]);

  const handleDeleteTrack = useCallback(() => {
    if (!deleting) return;
    edit((current) => removeTrack(current, deleting.id));
    forgetTrack(deleting.id);
    setTrackToDelete(null);
    toast.success(`Deleted track "${deleting.name}"`);
  }, [deleting, edit, forgetTrack, toast]);

  const selectedPattern = useMemo(
    () => (selectedClip ? (song?.patterns[selectedClip.patternId] ?? null) : null),
    [song, selectedClip],
  );

  /**
   * Where the open pattern sits on the song timeline.
   *
   * The roll needs it to know which chord is under each column — a pattern has
   * no position of its own, only the clip that plays it does.
   */
  const selectedClipStartRow = selectedClip?.startRow ?? 0;

  /**
   * What "in key" currently means, for the toolbar's toggle.
   *
   * The chord if one covers the clip's start, otherwise the song's key — the
   * same order `snapToHarmony` resolves in, so the label never claims something
   * different from what the button would do.
   */
  const harmonyLabel = useMemo(() => {
    if (!song) return null;
    const chord = chordAt(song, selectedClipStartRow);
    if (chord) return labelOf(chord);
    return song.key ? `${midiToName(song.key.root + 60).slice(0, -2)} ${SCALE_LABELS[song.key.scale]}` : null;
  }, [song, selectedClipStartRow]);

  const rollScale: PianoRollScale = useMemo(
    () => ({
      pixelsPerRow: ZOOM_LEVELS[Math.min(ZOOM_LEVELS.length - 1, zoomIndex + 2)],
      keyHeight: KEY_HEIGHTS[keyHeightIndex],
      topPitch,
      visiblePitches: DEFAULT_VISIBLE_PITCHES,
    }),
    [zoomIndex, keyHeightIndex, topPitch],
  );

  /**
   * The instrument a newly drawn note gets.
   *
   * Whatever the pattern already uses, so a second note matches the first; the
   * track's chip decides the fallback, since an AY instrument on a SID voice
   * would simply be ignored by the driver.
   */
  /** The track the open clip lives on; the rail's selection when none is open. */
  const clipTrack = clipLocation?.track ?? selectedTrack;

  const defaultInstrumentId = useMemo(
    () =>
      resolveDefaultInstrument({
        song,
        pattern: selectedPattern,
        track: clipTrack,
        choice: chosenInstrument,
      }),
    [chosenInstrument, selectedPattern, song, clipTrack],
  );

  const auditionNote = useCallback(
    (pitch: number) => {
      if (!song || !clipTrack) return;
      const instrument = defaultInstrumentId ? song.instruments[defaultInstrumentId] : null;
      if (!instrument) return;
      playback.audition(pitch, instrument, clipTrack.chipConfig);
    },
    [song, clipTrack, defaultInstrumentId, playback],
  );

  /**
   * Round a pitch to what the harmony under it suggests.
   *
   * Off by default and never applied to a note that already fits, so this is a
   * guide rather than a cage — someone who meant the note they drew still gets
   * it, because the correction only ever moves a pitch that was outside.
   */
  const applyHarmony = useCallback(
    (localRow: number, pitch: number) => {
      if (!snapToKey || !song) return pitch;
      return snapToHarmony(song, selectedClipStartRow + localRow, pitch);
    },
    [snapToKey, song, selectedClipStartRow],
  );

  /**
   * Add a note, and say which note it is.
   *
   * The id is returned because the keyboard layer has to focus what it just
   * created — otherwise Enter adds notes forever and no other key has anything
   * to act on. The note is built here rather than inside the reducer, which is
   * what makes the id knowable before the edit is applied.
   */
  const handleAddNote = useCallback(
    (startRow: number, pitch: number, lengthRows: number): string | undefined => {
      if (!selectedPattern || !defaultInstrumentId) return undefined;
      const note = createNote({
        startRow,
        pitch: applyHarmony(startRow, pitch),
        lengthRows,
        instrumentId: defaultInstrumentId,
      });

      edit((current) => addNote(current, selectedPattern.id, note));
      setDefaultNoteLength(lengthRows);
      return note.id;
    },
    [edit, selectedPattern, defaultInstrumentId, applyHarmony],
  );

  /** A drum hit names its own instrument; see `addDrumHit`. */
  const handleAddDrumHit = useCallback(
    (startRow: number, pitch: number, lengthRows: number, instrumentId: string) => {
      if (!selectedPattern) return;
      edit((current) => addDrumHit(current, selectedPattern.id, { startRow, pitch, lengthRows }, instrumentId));
    },
    [edit, selectedPattern],
  );

  const auditionDrum = useCallback(
    (pitch: number, instrumentId: string) => {
      if (!song || !clipTrack) return;
      const instrument = song.instruments[instrumentId] ?? findPreset(instrumentId);
      if (!instrument) return;
      playback.audition(pitch, instrument, clipTrack.chipConfig);
    },
    [song, clipTrack, playback],
  );

  /**
   * Hear a chord rather than only reading its name.
   *
   * Three notes at once, which is exactly what one chip holds — and the whole
   * point for someone who does not know what "F minor" sounds like.
   */
  const auditionChord = useCallback(
    (pitches: number[]) => {
      if (!song) return;
      const track = selectedTrack ?? song.tracks[0];
      if (!track) return;
      const instrument =
        Object.values(song.instruments).find((entry) => entry.chip === track.chip) ??
        defaultInstrumentFor(track.chip);
      // One audition: each new one stops the last, so a pitch at a time is only the last pitch.
      playback.audition(pitches, instrument, track.chipConfig);
    },
    [song, selectedTrack, playback],
  );

  const handleMoveNote = useCallback(
    (noteId: string, startRow: number, pitch: number) => {
      if (!selectedPattern) return;
      const corrected = applyHarmony(startRow, pitch);
      edit((current) =>
        updateNote(current, selectedPattern.id, noteId, { startRow, pitch: corrected }, "Moved note"),
      );
    },
    [edit, selectedPattern, applyHarmony],
  );

  const handleResizeNote = useCallback(
    (noteId: string, lengthRows: number) => {
      if (!selectedPattern) return;
      edit((current) => updateNote(current, selectedPattern.id, noteId, { lengthRows }, "Resized note"));
      setDefaultNoteLength(lengthRows);
    },
    [edit, selectedPattern],
  );

  const handleEraseNote = useCallback(
    (noteId: string) => {
      if (!selectedPattern) return;
      edit((current) => removeNote(current, selectedPattern.id, noteId));
    },
    [edit, selectedPattern],
  );

  // The crash copy is written unattended. When it cannot be, say so once.
  useAutoSaveFailureNotice(editor.autoSave.saveFailed, RECOVERY_COPY_NOT_SAVED.detail);

  /**
   * Take the crash copy the auto-save left behind.
   *
   * `recover()` reads and clears the slot; `recoverSong` puts the song back and
   * marks it dirty, so the recovered version still has to be saved deliberately.
   */
  const handleRecover = useCallback(() => {
    const data = editor.autoSave.recover();
    if (data?.song) {
      editor.recoverSong(data.song);
      toast.success("Changes recovered");
    } else {
      // The slot validated on mount but produced nothing usable, so drop it
      // rather than offering the same broken payload on every load.
      editor.autoSave.discard();
      toast.error("Those changes could not be recovered");
    }
  }, [editor, toast]);

  /** An issue row clicks through to whatever it is about. */
  const handleGoToIssue = useCallback(
    (target: IssueTarget) => {
      if (target.trackId) setSelectedTrackId(target.trackId);
      if (target.clipId) {
        setSelectedClipId(target.clipId);
      } else if (target.patternId && song) {
        // A pattern-level issue has no clip of its own; land on the first clip
        // that plays it, so the roll opens on the notes the issue is about.
        for (const track of song.tracks) {
          const clip = track.clips.find((entry) => entry.patternId === target.patternId);
          if (!clip) continue;
          setSelectedTrackId(track.id);
          setSelectedClipId(clip.id);
          break;
        }
      }
      if (target.noteId) setSelectedNoteIds(new Set([target.noteId]));
    },
    [song],
  );

  const handleSelectNotes = useCallback((ids: string[], additive: boolean) => {
    setSelectedNoteIds((previous) => (additive ? new Set([...previous, ...ids]) : new Set(ids)));
  }, []);

  const selectedInstrument = useMemo(
    () => (defaultInstrumentId ? (song?.instruments[defaultInstrumentId] ?? null) : null),
    [song, defaultInstrumentId],
  );

  const handleInstrumentChange = useCallback(
    (instrument: Instrument) => edit((current) => upsertInstrument(current, instrument)),
    [edit],
  );

  /**
   * Take a preset from the Sound panel; `choosePreset` copies it into the song.
   *
   * No `!selectedPattern` guard. It used to bail there, so with a track
   * selected but no clip open a preset click did nothing at all — no history
   * entry, no dirty flag, no feedback — while dragging a parameter slider in the
   * same panel and the same state worked, because `handleInstrumentChange` never
   * had that guard. Two controls side by side, one of them silently inert.
   */
  const handleSelectPreset = useCallback(
    (preset: Instrument) => {
      const patternId = selectedPattern?.id ?? null;
      const id = newId();
      edit((current) => choosePreset(current, preset, patternId, id));

      // Remember it, or an empty pattern forgets the choice the instant it is
      // made: nothing references the copy, so reading it back off `notes[0]`
      // returns whatever the track used before.
      setChosenInstrument({ patternId, instrumentId: id });
    },
    [edit, selectedPattern],
  );

  /** Every clip control acts on the current selection, so they share this guard. */
  const onSelectedClip = useCallback(
    (produce: (song: Song, trackId: TrackId, clipId: string) => SongEdit) => {
      if (!clipLocation) return;
      edit((current) => produce(current, clipLocation.track.id, clipLocation.clip.id));
    },
    [edit, clipLocation],
  );

  const handleSave = useCallback(async () => {
    if (isReadOnly) {
      toast.error(READ_ONLY_SONG);
      return;
    }
    try {
      await save();
      toast.success(SONG_SAVED);
    } catch (caught) {
      log.error("the song could not be saved:", caught);
      toast.error(couldNotSave(caught));
    }
  }, [isReadOnly, save, toast]);

  /** Duplicate: a copy of the song as it is here, saved and opened. On a built-in it is how the song is changed. */
  const handleDuplicate = useCallback(async () => {
    if (!song) return;
    try {
      const copyId = await duplicate();
      if (!copyId) return;
      toast.success(ITEM_MESSAGES.duplicated(song.metadata.name));
      router.push(editHref(copyId));
    } catch (caught) {
      log.error("the song could not be duplicated:", caught);
      toast.error(couldNotDuplicate(caught));
    }
  }, [song, duplicate, toast, router]);

  useChiptuneShortcuts({
    // Off while a panel or the recovery question is open over the song. They
    // were never switched off: Ctrl+Z undid the song behind the mixer, Space
    // started it playing from under the help, and Escape stopped playback as
    // well as closing whatever it was pressed to close.
    enabled: !helpOpen && !mixerOpen && !shareOpen && !issuesOpen && !editor.autoSave.hasRecoveryData,
    handlers: {
      playPause: () => (playback.isPlaying ? playback.pause() : play()),
      stop: playback.stop,
      save: () => void handleSave(),
      undo: editor.undo,
      redo: editor.redo,
      help: () => setHelpOpen(true),
      setTool: setRollTool,
    },
    readOnly: isReadOnly,
  });

  useAgentLeaveGuard(isDirty, UNSAVED_WARNING);

  // Named saves of the song. A built-in is not edited, and has none.
  const snapshots = useSongSnapshots(isReadOnly ? null : songId);

  /** What the Snapshots dialog does, and an agent's snapshot tools with it: each says how it went. */
  const snapshotActions = useMemo(() => {
    const couldNot = (what: string) => snapshots.lastActionError() ?? `Could not ${what} the snapshot.`;
    return {
      create: async (name: string) => {
        const created = song !== null && (await snapshots.createSnapshot(name, song));
        if (created) toast.success(`Snapshot "${name}" created`);
        else toast.error(couldNot("create"));
        return created;
      },
      restore: async (snapshotId: string) => {
        const name = snapshots.snapshots.find((snapshot) => snapshot.id === snapshotId)?.name ?? "";
        const restored = await snapshots.restoreSnapshot(snapshotId);
        if (!restored) {
          toast.error(couldNot("restore"));
          return false;
        }
        edit((current) => restoreSong(current, restored, name));
        toast.success(`Restored "${name}". Not saved yet.`);
        return true;
      },
      remove: async (snapshotId: string) => {
        const deleted = await snapshots.deleteSnapshot(snapshotId);
        if (deleted) toast.success("Snapshot deleted");
        else toast.error(couldNot("delete"));
        return deleted;
      },
      removeAll: async () => {
        const deleted = await snapshots.deleteAllSnapshots();
        if (deleted) toast.success("All snapshots deleted");
        else toast.error(snapshots.lastActionError() ?? "Could not delete the snapshots.");
        return deleted;
      },
      rename: async (snapshotId: string, name: string) => {
        const renamed = await snapshots.renameSnapshot(snapshotId, name);
        if (!renamed) toast.error(couldNot("rename"));
        return renamed;
      },
    };
  }, [snapshots, song, edit, toast]);

  useEditorAgentTools({
    editor,
    clipLocation,
    selectedTrackId,
    selectTrack: setSelectedTrackId,
    selectClip: setSelectedClipId,
    forgetTrack,
    snapshots,
    snapshotActions,
    defaultInstrumentId,
    defaultNoteLength,
    rememberInstrumentChoice: setChosenInstrument,
    push: router.push,
    toast,
    playback,
    quality,
    goTo: handleGoToIssue,
    closePattern: handleClosePattern,
    selectNotes: (ids) => handleSelectNotes(ids, false),
    view: {
      zoomIndex,
      setZoomIndex,
      zoomIndexToFit,
      snapDivision,
      setSnapDivision,
      rollTool,
      setRollTool,
      setDefaultNoteLength,
      keyHeightIndex,
      setKeyHeightIndex,
      topPitch,
      setTopPitch,
      snapToKey,
      setSnapToKey,
      harmonyLabel,
      inspectorTab,
      setInspectorTab,
      setQuality: handleQualityChange,
    },
    recovery: { available: editor.autoSave.hasRecoveryData, recover: handleRecover, discard: editor.autoSave.discard },
  });

  /**
   * Start playback.
   *
   * A browser that will not give the page audio is the engine's to report
   * (`onFailure` above), and it no longer rejects for that. What is caught
   * here is anything else, so that a press of Play never does nothing.
   */
  const play = useCallback(() => {
    playback.play().catch((caught: unknown) => {
      log.error("playback could not start:", caught);
      toast.error("Playback could not start");
    });
  }, [playback, toast]);

  const getPositionRow = useCallback(
    () => playback.frameToRow(playback.getPositionFrame()),
    [playback],
  );

  /** Add Section: a marker at the bar the playhead is in. A bar holds one, so a bar that has one says so. */
  const handleAddSection = useCallback(() => {
    if (!song) return;
    const row = getPositionRow();
    const there = sectionOnBar(song, row);
    if (there) toast.error(sectionTaken(barNumberOf(song, row), there.name));
    else edit((current) => addSection(current, row));
  }, [song, getPositionRow, toast, edit]);

  // The rail's voices meter and the roll's keys, followed from the playing position.
  const sounding = useSoundingNow({ song, clipId: selectedClipId, getPositionRow, isPlaying: playback.isPlaying });

  /** Save the song as a file, which is the form that survives a cleared browser. */
  const handleSaveFile = useCallback(() => {
    if (!song) return;
    downloadText(encodeSongFile(song), toFileName(song.metadata.name, SONG_FILE_EXTENSION), SONG_FILE_MIME);
    toast.success("Song file saved");
  }, [song, toast]);

  const { toolbarItems } = useEditorDocumentActions({
    documentName: song?.metadata.name ?? "",
    isDirty,
    isReadOnly,
    isSaving: editor.isSaving,
    canUndo: editor.canUndo,
    canRedo: editor.canRedo,
    handlers: {
      save: () => void handleSave(),
      undo: editor.undo,
      redo: editor.redo,
      // An address that names no song has none to export: it went to the export page for "null".
      export: () => {
        if (songId) router.push(exportHref([songId]));
      },
      saveAs: handleSaveFile,
      duplicate: () => void handleDuplicate(),
      share: () => setShareOpen(true),
      // A built-in is not edited, so there is nothing of it to keep or to go back to, and none of its settings to change.
      ...(isReadOnly ? {} : { snapshots: () => setSnapshotsOpen(true), editMetadata: () => setSettingsOpen(true) }),
      keyboardShortcuts: () => setHelpOpen(true),
    },
    // A built-in is changed by copying it, so there the action says what it is for.
    labelOverrides: { saveAs: "Save as file", export: "Export audio", editMetadata: "Song Settings", ...(isReadOnly ? { duplicate: "Duplicate to Edit" } : {}) },
    // The catalogue's keys for these are not the studio's: they do nothing
    // here, and E picks the eraser. A tooltip names a key only if it works.
    shortcutOverrides: { saveAs: "", export: "", share: "", snapshots: "", editMetadata: "" },
    tooltipOverrides: {
      saveAs: `Save a .${SONG_FILE_EXTENSION} file you can keep or send`,
      duplicate: isReadOnly ? "Make a copy of this song that you can change" : "Make a copy of this song, with its unsaved changes, and open it",
      export: "Render this song to WAV",
      share: "Copy a link that contains the whole song",
      editMetadata: "The song's name, key, length and limiter",
    },
  });

  const responsiveConfig: EditorResponsiveConfig = useMemo(() => ({ showHistorySlider: true, showStatusBar: true }), []);

  // A fader's sweep or a macro's stroke is one step of history, as a clip's drag is.
  const { startBatch, endBatch } = editor;
  const editGesture = useMemo(() => ({ start: startBatch, end: () => endBatch() }), [startBatch, endBatch]);

  if (editor.loading) {
    return <CentredMessage message="Loading song…" spinner />;
  }

  if (editor.error || !song) {
    return (
      <CentredMessage
        message={editor.error ?? "That song could not be opened."}
        action={{ label: BACK_TO_LIBRARY, onClick: () => router.push(`${CHIPTUNE_BASE_PATH}/`) }}
      />
    );
  }

  return (
    <EditGestureProvider value={editGesture}>
      <EditorPageLayout
        toolName="Chiptune Studio"
        pageTitle={`${song.metadata.name} - Chiptune Studio`}
        documentName={song.metadata.name}
        isDirty={isDirty}
        isReadOnly={isReadOnly}
        readOnlyLabel="Built-in"
        readOnlyTooltip={READ_ONLY_SONG}
        backPath={`${CHIPTUNE_BASE_PATH}/`}
        backLabel={BACK_TO_LIBRARY}
        showUnsavedWarning={isDirty}
        unsavedWarningTitle={UNSAVED_WARNING.title}
        unsavedWarningMessage={UNSAVED_WARNING.message}
        toolbarItems={toolbarItems}
        leftSidebar={
          <TrackRail
            tracks={song.tracks}
            selectedTrackId={selectedTrackId}
            laneHeight={DEFAULT_LANE_HEIGHT}
            voicesInUse={sounding.voicesInUse}
            onSelect={setSelectedTrackId}
            onToggleMute={handleToggleMute}
            onToggleSolo={handleToggleSolo}
            onAddTrack={handleAddTrack}
            onRename={handleRenameTrack}
            onMove={handleMoveTrack}
            onDelete={setTrackToDelete}
            onChipSettings={setChipSettingsFor}
            onAddClip={handleAddClipToTrack}
            onAddSection={isReadOnly ? undefined : handleAddSection}
            chordHeaderSlot={
              <ChordRailHeader
                readOnly={isReadOnly}
                isAdding={isAddingChord}
                onAddingChange={setIsAddingChord}
                hasChords={song.chords.length > 0}
                onClear={() => edit(clearChords)}
              />
            }
            disabled={isReadOnly}
          />
        }
        leftSidebarWidth="240px"
        leftSidebarTitle="Tracks"
        leftSidebarCollapsible
        rightSidebar={
          <TabbedPanel
            tabs={[
              {
                id: "clip",
                label: INSPECTOR_TAB_LABELS.clip,
                content: (
                  <ClipInspector
            song={song}
            track={clipTrack}
            clipId={selectedClipId}
            readOnly={isReadOnly}
            onRenamePattern={(name) => selectedPattern && edit((current) => updatePattern(current, selectedPattern.id, { name }, "Renamed pattern"))}
            onDuplicatePattern={() => onSelectedClip((current, trackId, clipId) => duplicateClipPattern(current, trackId, clipId))}
            onLoopModeChange={(mode: ClipLoopMode) =>
              onSelectedClip((current, trackId, clipId) => setClipLoopMode(current, trackId, clipId, mode))
            }
            onRepeatsChange={(repeats) =>
              onSelectedClip((current, trackId, clipId) => setClipRepeats(current, trackId, clipId, repeats))
            }
            onTransposeChange={(semitones) =>
              onSelectedClip((current, trackId, clipId) =>
                updateClip(current, trackId, clipId, { transposeSemitones: semitones }, "Transposed clip"),
              )
            }
            onPatternChange={(patternId) =>
              onSelectedClip((current, trackId, clipId) =>
                updateClip(current, trackId, clipId, { patternId }, "Changed clip pattern"),
              )
            }
            onRemove={() => onSelectedClip((current, trackId, clipId) => removeClip(current, trackId, clipId))}
                    onOpenPattern={() => {
                      setRollTool("draw");
                      // To the roll's notes, where the keyboard edits them: it picked the tool and left focus in the inspector.
                      document.querySelector<HTMLElement>("[data-roll-notes]")?.focus();
                    }}
                  />
                ),
              },
              {
                id: "instrument",
                label: INSPECTOR_TAB_LABELS.instrument,
                content: (
                  <InstrumentInspector
                    track={clipTrack}
                    instrument={selectedInstrument}
                    readOnly={isReadOnly}
                    onChange={handleInstrumentChange}
                    onSelectPreset={handleSelectPreset}
                    onAudition={(instrument) =>
                      clipTrack && playback.audition(PREVIEW_PITCH, instrument, clipTrack.chipConfig)
                    }
                  />
                ),
              },
              {
                id: "scope",
                label: INSPECTOR_TAB_LABELS.scope,
                content: <Scope analyser={playback.analyser} isPlaying={playback.isPlaying} className="h-64" />,
              },
            ] satisfies { id: InspectorTab; label: string; content: React.ReactNode }[]}
            activeTab={inspectorTab}
            onTabChange={(id) => setInspectorTab(id as InspectorTab)}
          />
        }
        rightSidebarWidth="260px"
        rightSidebarTitle="Inspector"
        rightSidebarCollapsible
        headerControlsSlot={
          <TransportControls
            isPlaying={playback.isPlaying}
            loop={playback.loop}
            tempo={(heardSong ?? song).tempo}
            getPositionRow={getPositionRow}
            onPlay={play}
            onPause={playback.pause}
            onStop={playback.stop}
            onSkipBack={() => playback.seekRow(0)}
            onLoopToggle={() => playback.setLoop(!playback.loop)}
            onTempoChange={(bpm) =>
              isReadOnly ? setListening({ songId: song.metadata.id, bpm }) : edit((current) => setTempo(current, bpm))
            }
            onSwingChange={isReadOnly ? undefined : (swing) => edit((current) => setSwing(current, swing))}
            disabled={song.tracks.length === 0}
            error={playback.lastError}
          />
        }
        historySliderProps={{
          history: editor.history,
          currentIndex: editor.historyIndex,
          onJump: editor.jumpToHistory,
          canRedo: editor.canRedo,
          onClear: editor.clearHistory,
        }}
        statusBarProps={{
          layout: "spread",
          leftSlot: (
            <span className="flex items-center gap-2 font-mono text-[10px] text-gray-400">
              <span>
                {song.tracks.length} track{song.tracks.length === 1 ? "" : "s"}
              </span>
              <span className="h-4 w-px bg-retro-grid/30" />
              {/* A span, not a label — see the note in the export page. */}
              <span className="flex items-center gap-1">
                Snap
                <SingleSelectDropdown
                  ariaLabel="Snap division"
                  options={SNAP_DIVISIONS.map((division) => ({
                    value: division,
                    label: snapLabel(division, rowsPerBarOf(song.tempo)),
                  }))}
                  value={snapDivision}
                  onChange={setSnapDivision}
                  numericSort
                  className="min-w-[6rem]"
                />
              </span>
            </span>
          ),
          centerSlot: (
            <span className="font-mono text-[10px] text-gray-400">
              <PositionReadout tempo={song.tempo} getPositionRow={getPositionRow} isPlaying={playback.isPlaying} label="Song position" className="tabular-nums" />
              {" · "}
              {(heardSong ?? song).tempo.bpm} BPM
            </span>
          ),
          rightSlot: (
            <span className="flex items-center gap-2 text-[10px] text-gray-400">
              {editor.autoSave.saveFailed && <AutoSaveFailedBadge {...RECOVERY_COPY_NOT_SAVED} />}
              <IssuesButton song={song} onClick={() => setIssuesOpen(true)} />
              <button
                type="button"
                onClick={() => setMixerOpen(true)}
                className="px-1.5 py-0.5 rounded hover:bg-retro-purple/30 hover:text-gray-300 transition-colors touch-target"
              >
                Mixer
              </button>
              <span className="h-4 w-px bg-retro-grid/30" />
              <ZoomControls
                zoom={ZOOM_LEVELS[zoomIndex]}
                minZoom={ZOOM_LEVELS[0]}
                maxZoom={ZOOM_LEVELS[ZOOM_LEVELS.length - 1]}
                zoomStep={1}
                formatZoom={() => zoomLabel(zoomIndex)}
                onZoomChange={(requested) => setZoomIndex((index) => stepZoomIndex(index, requested))}
                onZoomToFit={() => setZoomIndex(zoomIndexToFit())}
              />
              {/* A span, not a label — see the note in the export page. */}
              <span className="flex items-center gap-1" title={QUALITY_DESCRIPTIONS[quality]}>
                Quality
                <SingleSelectDropdown
                  ariaLabel="Playback quality"
                  options={QUALITY_TIERS.map((tier) => ({ value: tier, label: QUALITY_LABELS[tier], hint: QUALITY_DESCRIPTIONS[tier] }))}
                  value={quality}
                  onChange={handleQualityChange}
                  preserveOrder
                  className="min-w-[7rem]"
                />
              </span>
            </span>
          ),
        }}
        responsiveConfig={responsiveConfig}
        // `ToolContent` centres its children in a row, which is right for a tool
        // whose content is one canvas and wrong for this one: the chord lane,
        // the arrangement and the pattern editor are a stack, and centred in a
        // row they end up side by side and vertically floating.
        // Tailwind v4 puts the important modifier *after* the utility.
        contentClassName="flex-col! items-stretch! justify-start!"
      >
        {song.tracks.length === 0 ? (
          <EmptyArrangement onAddAy={() => handleAddTrack("ay")} onAddSid={() => handleAddTrack("sid")} />
        ) : (
          <ArrangementGrid
            scrollRef={arrangementRef}
            onZoom={handleWheelZoom}
            song={song}
            scale={scale}
            snapDivision={snapDivision}
            selectedClipId={selectedClipId}
            isPlaying={playback.isPlaying}
            readOnly={isReadOnly}
            getPositionRow={getPositionRow}
            onSelectClip={handleSelectClip}
            onCreateClip={handleCreateClip}
            onMoveClip={handleMoveClip}
            onRemoveClip={(trackId, clipId) => edit((current) => removeClip(current, trackId, clipId))}
            onDragStart={editor.startBatch}
            onDragEnd={() => editor.endBatch("Moved clip")}
            onScrub={playback.seekRow}
            onRenameSection={(sectionId, name) => edit((current) => updateSection(current, sectionId, { name }))}
            onRemoveSection={(sectionId) => edit((current) => removeSection(current, sectionId))}
            chordLane={
              <ChordLane
                song={song}
                scale={scale}
                width={arrangementWidth(resolveSongEndRow(song), scale)}
                readOnly={isReadOnly}
                isAdding={isAddingChord}
                onAddingChange={setIsAddingChord}
                onAddChord={(startRow, lengthRows, root, quality) =>
                  edit((current) => addChord(current, { startRow, lengthRows, root, quality }))
                }
                onChangeChord={(chordId, root, quality) =>
                  edit((current) => updateChord(current, chordId, { root, quality }))
                }
                onRemoveChord={(chordId) => edit((current) => removeChord(current, chordId))}
                onAuditionChord={auditionChord}
              />
            }
          />
        )}

        {/* Split pane: arrangement above, the selected clip's notes below. On a
            small screen the layout stacks these, which is the same result. */}
        {selectedPattern && song.tracks.length > 0 && (
          <div className="flex flex-col border-t border-retro-grid/30 h-1/2 min-h-0">
            <PatternToolbar
              onClose={handleClosePattern}
              pattern={selectedPattern}
              tool={rollTool}
              onToolChange={setRollTool}
              onEditorModeChange={(mode) =>
                edit((current) =>
                  updatePattern(
                    current,
                    selectedPattern.id,
                    { editorMode: mode },
                    mode === "drums" ? "Switched to drums" : "Switched to notes",
                  ),
                )
              }
              noteLength={defaultNoteLength}
              onNoteLengthChange={setDefaultNoteLength}
              rowsPerBeat={song.tempo.rowsPerBeat}
              onLengthRowsChange={(rows) =>
                edit((current) => setPatternLength(current, selectedPattern.id, rows))
              }
              keyHeightIndex={keyHeightIndex}
              onKeyHeightIndexChange={setKeyHeightIndex}
              snapToKey={snapToKey}
              onSnapToKeyChange={setSnapToKey}
              harmonyLabel={harmonyLabel}
              selectionVelocity={selectionVelocity(selectedPattern.notes, selectedNoteIds)}
              onVelocityChange={(velocity) => edit((current) => setNotesVelocity(current, selectedPattern.id, [...selectedNoteIds], velocity))}
              selectionSlide={selectionSlide(selectedPattern.notes, selectedNoteIds)}
              onSlideChange={(on) => edit((current) => setSlideToNext(current, selectedPattern.id, [...selectedNoteIds], on))}
              readOnly={isReadOnly}
            />
            {selectedPattern.editorMode === "drums" ? (
              <DrumGrid
                pattern={selectedPattern}
                tempo={song.tempo}
                chip={clipTrack?.chip ?? "ay"}
                readOnly={isReadOnly}
                onAddNote={handleAddDrumHit}
                onEraseNote={handleEraseNote}
                onAudition={auditionDrum}
              />
            ) : (
            <PianoRoll
              onZoom={handleWheelZoom}
              song={song}
              clipStartRow={selectedClipStartRow}
              pattern={selectedPattern}
              scale={rollScale}
              tempo={song.tempo}
              rowsPerBeat={song.tempo.rowsPerBeat}
              rowsPerBar={rowsPerBarOf(song.tempo)}
              tool={rollTool}
              snapDivision={snapDivision}
              snapRows={snapRows}
              defaultLengthRows={defaultNoteLength}
              readOnly={isReadOnly}
              selectedNoteIds={selectedNoteIds}
              activePitches={sounding.activePitches}
              onSelectNotes={handleSelectNotes}
              onAddNote={handleAddNote}
              onMoveNote={handleMoveNote}
              onResizeNote={handleResizeNote}
              onEraseNote={handleEraseNote}
              onAudition={auditionNote}
              onScrollPitch={(semitones) =>
                setTopPitch((current) =>
                  Math.max(
                    LOWEST_PITCH + DEFAULT_VISIBLE_PITCHES - 1,
                    Math.min(HIGHEST_PITCH, current + semitones),
                  ),
                )
              }
              onDragStart={editor.startBatch}
              onDragEnd={editor.endBatch}
            />
            )}
          </div>
        )}
      </EditorPageLayout>

      <IssuesPanel
        song={song}
        isOpen={issuesOpen}
        onClose={() => setIssuesOpen(false)}
        selectedTrackId={selectedTrackId}
        selectedClipId={selectedClipId}
        onGoTo={handleGoToIssue}
        onDeletePattern={isReadOnly ? undefined : (patternId) => edit((current) => removePattern(current, patternId))}
      />

      <Mixer
        song={song}
        isOpen={mixerOpen}
        onClose={() => setMixerOpen(false)}
        readOnly={isReadOnly}
        isPlaying={playback.isPlaying}
        getTrackPeaks={playback.getTrackPeaks}
        onTrackVolume={(trackId, volume) =>
          edit((current) => updateTrack(current, trackId, { volume }, "Changed track level"))
        }
        onTrackPan={(trackId, pan) => edit((current) => updateTrack(current, trackId, { pan }, "Changed track pan"))}
        onToggleMute={handleToggleMute}
        onToggleSolo={handleToggleSolo}
        onMasterVolume={(volume) => edit((current) => setMasterVolume(current, volume))}
      />

      <ShareModal song={song} isOpen={shareOpen} onClose={() => setShareOpen(false)} onSaveFile={handleSaveFile} />

      <SongSettingsModal
        isOpen={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        song={song}
        onRename={editor.rename}
        onKeyChange={(key) => edit((current) => setKey(current, key))}
        onLengthBarsChange={(bars) => edit((current) => setLengthBars(current, bars))}
        onLimiterChange={(on) => edit((current) => setLimiter(current, on))}
      />

      <ChipSettingsModal
        isOpen={chipSettingsFor !== null}
        onClose={() => setChipSettingsFor(null)}
        track={song.tracks.find((track) => track.id === chipSettingsFor) ?? null}
        onChange={(changes) => chipSettingsFor && edit((current) => setChipConfig(current, chipSettingsFor, changes))}
      />

      <SongSnapshotsModal
        isOpen={snapshotsOpen}
        onClose={() => setSnapshotsOpen(false)}
        snapshots={snapshots.snapshots}
        loading={snapshots.loading}
        loadError={snapshots.loadError}
        maxSnapshots={snapshots.maxSnapshots}
        isAtCapacity={snapshots.isAtCapacity}
        onCreate={snapshotActions.create}
        onRestore={snapshotActions.restore}
        onDelete={snapshotActions.remove}
        onRename={snapshotActions.rename}
      />

      <ConfirmDialog
        isOpen={deleting !== null}
        title="Delete Track?"
        message={deleting ? deleteTrackMessage(deleting) : ""}
        confirmLabel="Delete"
        variant="danger"
        onConfirm={handleDeleteTrack}
        onCancel={() => setTrackToDelete(null)}
      />

      <HelpPanel isOpen={helpOpen} onClose={() => setHelpOpen(false)} />

      <AudioDebugHud stats={playback.stats} quality={quality} lastError={playback.lastError} />

      {/*
        Recovery for a session that ended without saving.

        `useSongEditor` has always written this copy and always exposed
        `autoSave` and `recoverSong` — nothing ever consumed them, so the crash
        copy was written to localStorage and then silently ignored. Reopening a
        song showed the last saved version while
        `retrostack-chiptune-autosave` still held the newer one.

        Modelled on character-editor/views/edit/Page.tsx, which does this
        correctly, so both editors offer recovery the same way.
      */}
      <RecoverChangesDialog
        isOpen={editor.autoSave.hasRecoveryData}
        message="We found unsaved changes to this song from a previous session. Would you like to recover them?"
        lastEdited={editor.autoSave.recoveryData?.timestamp}
        onRecover={handleRecover}
        onDiscard={editor.autoSave.discard}
      />
    </EditGestureProvider>
  );
}

/**
 * The first thing a new song shows.
 *
 * The chip choice is offered inline rather than behind a dialog: picking one is
 * the entire decision, and a beginner has no idea yet what either name means,
 * so each option says what it sounds like.
 */
function EmptyArrangement({ onAddAy, onAddSid }: { onAddAy: () => void; onAddSid: () => void }) {
  return (
    <div className="flex flex-col items-center justify-center py-12 text-center flex-1">
      <div className="w-16 h-16 rounded-full bg-retro-cyan/10 flex items-center justify-center mb-4">
        <MusicNoteIcon className="w-8 h-8 text-retro-cyan" />
      </div>

      <h3 className="text-lg font-medium text-gray-300 mb-2">Add your first track</h3>
      <p className="text-sm text-gray-400 mb-4 max-w-sm">
        Each track owns one sound chip and can play three notes at once. You can add more later.
      </p>

      <div className="flex flex-col sm:flex-row gap-2">
        <ChipChoice
          onClick={onAddAy}
          name="AY-3-8910"
          detail="Square-wave leads, noise drums. The ZX Spectrum and Amstrad CPC sound."
        />
        <ChipChoice
          onClick={onAddSid}
          name="MOS 6581 (SID)"
          detail="Filters, pulse-width sweeps, ring modulation. The Commodore 64 sound."
        />
      </div>
    </div>
  );
}

function ChipChoice({ onClick, name, detail }: { onClick: () => void; name: string; detail: string }) {
  return (
    <button
      onClick={onClick}
      className="card-retro p-4 hover-glow-cyan text-left max-w-[15rem] transition-all"
    >
      <span className="flex items-center gap-1.5 text-sm font-semibold text-retro-cyan">
        <PlusIcon className="w-3.5 h-3.5" />
        {name}
      </span>
      <span className="block text-xs text-gray-400 mt-1">{detail}</span>
    </button>
  );
}

function CentredMessage({
  message,
  spinner = false,
  action,
}: {
  message: string;
  spinner?: boolean;
  action?: { label: string; onClick: () => void };
}) {
  return (
    <div className="min-h-screen flex items-center justify-center bg-retro-dark">
      <div className="flex flex-col items-center gap-4">
        {spinner && <div className="w-12 h-12 border-2 border-retro-cyan border-t-transparent rounded-full animate-spin" />}
        <span className="text-sm text-gray-400">{message}</span>
        {action && (
          <button
            onClick={action.onClick}
            className="px-4 py-2 text-sm bg-retro-cyan/20 text-retro-cyan rounded hover:bg-retro-cyan/30 transition-colors"
          >
            {action.label}
          </button>
        )}
      </div>
    </div>
  );
}
