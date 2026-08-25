"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";

import { EditorPageLayout } from "@/core/editor/layout/EditorPageLayout";
import { useEditorDocumentActions } from "@/core/editor/hooks/useEditorDocumentActions";
import type { EditorResponsiveConfig } from "@/core/editor/lib/types";
import { useToast } from "@/core/components/toast/useToast";
import { MusicNoteIcon } from "@/core/components/icons/MusicIcons";
import { PlusIcon } from "@/core/components/icons/UIIcons";
import { ZoomControls } from "@/core/components/ZoomControls";
import { AudioDebugHud } from "@/tools/chiptune/components/AudioDebugHud";
import { usePlayback } from "@/tools/chiptune/hooks/usePlayback";
import { useSongEditor } from "@/tools/chiptune/hooks/useSongEditor";
import { readQualityPreference, QUALITY_LABELS } from "@/tools/chiptune/lib/playback/quality";
import { addTrack, setTempo, updateTrack } from "@/tools/chiptune/lib/model/reducers";
import { formatBarBeat } from "@/tools/chiptune/lib/model/position";
import { CHIPTUNE_BASE_PATH } from "@/tools/chiptune/lib/toolConfig";
import { TransportControls } from "@/tools/chiptune/views/edit/components/TransportControls";
import { ArrangementGrid } from "@/tools/chiptune/views/edit/components/ArrangementGrid";
import { TrackRail } from "@/tools/chiptune/views/edit/components/TrackRail";
import {
  DEFAULT_LANE_HEIGHT,
  DEFAULT_ZOOM_INDEX,
  stepZoomIndex,
  ZOOM_LEVELS,
  type ArrangementScale,
} from "@/tools/chiptune/lib/arrangementGeometry";
import { rowsPerBarOf } from "@/tools/chiptune/lib/model/position";
import type { ChipKind, TrackId } from "@/tools/chiptune/lib/types";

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

  const songId = searchParams.get("id");
  const editor = useSongEditor({ songId });
  const quality = useMemo(() => readQualityPreference(), []);
  const playback = usePlayback(editor.song, { quality });

  const { song, isDirty, isReadOnly, save, edit } = editor;

  const [selectedTrackId, setSelectedTrackId] = useState<TrackId | null>(null);
  const [selectedClipId, setSelectedClipId] = useState<string | null>(null);
  const [zoomIndex, setZoomIndex] = useState(DEFAULT_ZOOM_INDEX);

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

  const handleSave = useCallback(async () => {
    if (isReadOnly) {
      toast.error("Built-in songs are read-only. Duplicate it to make changes.");
      return;
    }
    try {
      await save();
      toast.success("Song saved");
    } catch (caught) {
      console.error("Failed to save song:", caught);
      toast.error("Failed to save song");
    }
  }, [isReadOnly, save, toast]);

  // Space is the transport key everywhere else in music software, and a beginner
  // will reach for it before they find the toolbar.
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.code !== "Space" || event.metaKey || event.ctrlKey || event.altKey) return;
      const target = event.target as HTMLElement | null;
      if (target && (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName))) return;
      event.preventDefault();
      if (playback.isPlaying) playback.pause();
      else void playback.play();
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [playback]);

  const getPositionRow = useCallback(
    () => playback.frameToRow(playback.getPositionFrame()),
    [playback],
  );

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
    },
  });

  const responsiveConfig: EditorResponsiveConfig = useMemo(() => ({ showHistorySlider: true, showStatusBar: true }), []);

  if (editor.loading) {
    return <CentredMessage message="Loading song…" spinner />;
  }

  if (editor.error || !song) {
    return (
      <CentredMessage
        message={editor.error ?? "That song could not be opened."}
        action={{ label: "Back to library", onClick: () => router.push(`${CHIPTUNE_BASE_PATH}/`) }}
      />
    );
  }

  return (
    <>
      <EditorPageLayout
        toolName="Chiptune Studio"
        pageTitle={`${song.metadata.name} - Chiptune Studio`}
        documentName={song.metadata.name}
        isDirty={isDirty}
        isReadOnly={isReadOnly}
        readOnlyLabel="Built-in"
        readOnlyTooltip="Built-in songs are read-only. Duplicate to edit."
        backPath={`${CHIPTUNE_BASE_PATH}/`}
        backLabel="Back to Songs"
        showUnsavedWarning={isDirty}
        unsavedWarningTitle="Leave without saving?"
        unsavedWarningMessage="This song has changes that have not been saved."
        toolbarItems={toolbarItems}
        leftSidebar={
          <TrackRail
            tracks={song.tracks}
            selectedTrackId={selectedTrackId}
            laneHeight={DEFAULT_LANE_HEIGHT}
            onSelect={setSelectedTrackId}
            onToggleMute={(trackId) =>
              edit((current) => {
                const track = current.tracks.find((entry) => entry.id === trackId);
                return updateTrack(current, trackId, { muted: !track?.muted }, track?.muted ? "Unmuted track" : "Muted track");
              })
            }
            onToggleSolo={(trackId) =>
              edit((current) => {
                const track = current.tracks.find((entry) => entry.id === trackId);
                return updateTrack(current, trackId, { soloed: !track?.soloed }, track?.soloed ? "Unsoloed track" : "Soloed track");
              })
            }
            onAddTrack={handleAddTrack}
            disabled={isReadOnly}
          />
        }
        leftSidebarWidth="240px"
        leftSidebarTitle="Tracks"
        leftSidebarCollapsible
        headerControlsSlot={
          <TransportControls
            isPlaying={playback.isPlaying}
            loop={playback.loop}
            tempo={song.tempo}
            getPositionRow={getPositionRow}
            onPlay={() => void playback.play()}
            onPause={playback.pause}
            onStop={playback.stop}
            onLoopToggle={() => playback.setLoop(!playback.loop)}
            onTempoChange={(bpm) => edit((current) => setTempo(current, bpm))}
            disabled={song.tracks.length === 0}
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
            <span className="font-mono text-[10px] text-gray-400">
              {song.tracks.length} track{song.tracks.length === 1 ? "" : "s"}
            </span>
          ),
          centerSlot: (
            <span className="font-mono text-[10px] text-gray-400">
              {formatBarBeat(0, song.tempo)} · {song.tempo.bpm} BPM
            </span>
          ),
          rightSlot: (
            <span className="flex items-center gap-2 text-[10px] text-gray-400">
              <ZoomControls
                zoom={ZOOM_LEVELS[zoomIndex]}
                minZoom={ZOOM_LEVELS[0]}
                maxZoom={ZOOM_LEVELS[ZOOM_LEVELS.length - 1]}
                zoomStep={1}
                zoomUnit=""
                onZoomChange={(requested) => setZoomIndex((index) => stepZoomIndex(index, requested))}
                onZoomToFit={() => setZoomIndex(DEFAULT_ZOOM_INDEX)}
              />
              {QUALITY_LABELS[quality]}
            </span>
          ),
        }}
        responsiveConfig={responsiveConfig}
      >
        {song.tracks.length === 0 ? (
          <EmptyArrangement onAddAy={() => handleAddTrack("ay")} onAddSid={() => handleAddTrack("sid")} />
        ) : (
          <ArrangementGrid
            song={song}
            scale={scale}
            selectedClipId={selectedClipId}
            isPlaying={playback.isPlaying}
            getPositionRow={getPositionRow}
            onSelectClip={handleSelectClip}
            onScrub={playback.seekRow}
          />
        )}
      </EditorPageLayout>

      <AudioDebugHud stats={playback.stats} quality={quality} />
    </>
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
