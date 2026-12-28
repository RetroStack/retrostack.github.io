"use client";

import { ToolbarButton } from "@/core/editor/components/ToolbarButton";
import { CloseIcon } from "@/core/components/icons/ActionIcons";
import { PencilIcon, EraserIcon, SelectionIcon } from "@/core/components/icons/DrawingIcons";
import { DrumIcon, MusicNoteIcon } from "@/core/components/icons/MusicIcons";
import { NumberField } from "@/core/components/NumberField";
import { SingleSelectDropdown } from "@/core/components/SingleSelectDropdown";
import { ZoomControls } from "@/core/components/ZoomControls";
import { KEY_HEIGHTS } from "@/tools/chiptune/lib/pianoRollGeometry";
import type { RollTool } from "@/tools/chiptune/views/edit/components/PianoRollSurface";
import type { Pattern, PatternEditorMode } from "@/tools/chiptune/lib/types";
import { NOTE_LENGTH_STEPS, PATTERN_LENGTHS } from "@/tools/chiptune/lib/patternOptions";

export interface PatternToolbarProps {
  pattern: Pattern;
  tool: RollTool;
  onToolChange: (tool: RollTool) => void;
  onEditorModeChange: (mode: PatternEditorMode) => void;
  noteLength: number;
  onNoteLengthChange: (rows: number) => void;
  rowsPerBeat: number;
  onLengthRowsChange: (rows: number) => void;
  keyHeightIndex: number;
  onKeyHeightIndexChange: (index: number) => void;
  /** Round a drawn or moved note to what the harmony under it suggests. */
  snapToKey: boolean;
  onSnapToKeyChange: (enabled: boolean) => void;
  /** What "in key" currently means — a chord name, or the song's key. */
  harmonyLabel: string | null;
  /** The velocity of the selected notes, or null where none is selected. */
  selectionVelocity: { velocity: number; mixed: boolean } | null;
  /** Set how hard the selected notes are played, from 0 to 1. */
  onVelocityChange: (velocity: number) => void;
  /** Whether the selected notes slide, and whether any has a note to slide into; null where none is selected. */
  selectionSlide: { on: boolean; possible: boolean } | null;
  /** Make the selected notes slide into the note that follows each, or take their slides away. */
  onSlideChange: (on: boolean) => void;
  /** Close the pattern pane: the clip stays where it is, and is no longer open. */
  onClose: () => void;
  readOnly: boolean;
}

/**
 * The strip above the piano roll.
 *
 * Tool state is amber, matching the character editor's drawing toolbar, where
 * amber means "this is the mode you are in" as opposed to cyan's "this is
 * selected".
 */
export function PatternToolbar({
  pattern,
  tool,
  onToolChange,
  onEditorModeChange,
  noteLength,
  onNoteLengthChange,
  rowsPerBeat,
  onLengthRowsChange,
  keyHeightIndex,
  onKeyHeightIndexChange,
  snapToKey,
  onSnapToKeyChange,
  harmonyLabel,
  selectionVelocity,
  onVelocityChange,
  selectionSlide,
  onSlideChange,
  onClose,
  readOnly,
}: PatternToolbarProps) {
  const isDrums = pattern.editorMode === "drums";

  return (
    <div className="flex items-center gap-2 px-2 py-1 bg-retro-navy/50 border-b border-retro-grid/30">
      {/* First in the strip, so it is there at any width: once a clip was open nothing closed the pane again. */}
      <button
        type="button"
        onClick={onClose}
        aria-label="Close Pattern Editor"
        title="Close the pattern editor"
        className="flex h-6 w-6 shrink-0 items-center justify-center rounded text-gray-400 transition-colors hover:bg-retro-purple/30 hover:text-retro-cyan"
      >
        <CloseIcon className="w-3.5 h-3.5" />
      </button>
      <span className="text-[10px] text-gray-400 uppercase tracking-wider">Pattern</span>
      <span className="text-xs text-retro-cyan truncate max-w-[10rem]">{pattern.name}</span>

      <div className="h-8 w-px bg-retro-grid/30 mx-1" />

      {/* Notes or drums, per pattern. Both are the same notes underneath, so
          switching is free and nothing is converted. */}
      <div className="flex items-center gap-0.5">
        <ToolbarButton
          onClick={() => onEditorModeChange("piano")}
          tooltip="Notes — a piano roll"
          ariaLabel="Edit as notes"
          tooltipPosition="bottom"
          active={!isDrums}
          activeColor="cyan"
          disabled={readOnly}
        >
          <MusicNoteIcon className="w-5 h-5" />
        </ToolbarButton>
        <ToolbarButton
          onClick={() => onEditorModeChange("drums")}
          tooltip="Drums — a step grid"
          ariaLabel="Edit as drums"
          tooltipPosition="bottom"
          active={isDrums}
          activeColor="cyan"
          disabled={readOnly}
        >
          <DrumIcon className="w-5 h-5" />
        </ToolbarButton>
      </div>

      <div className="h-8 w-px bg-retro-grid/30 mx-1" />

      {/* Drawing tools and note length belong to the roll; the grid toggles
          cells and has no tool to choose. */}
      {!isDrums && (
        <>
      <div className="flex items-center gap-0.5">
        <ToolbarButton
          onClick={() => onToolChange("draw")}
          tooltip="Draw notes"
          shortcut="D"
          ariaLabel="Draw notes"
          tooltipPosition="bottom"
          active={tool === "draw"}
          activeColor="amber"
          disabled={readOnly}
        >
          <PencilIcon className="w-5 h-5" />
        </ToolbarButton>
        <ToolbarButton
          onClick={() => onToolChange("select")}
          tooltip="Select notes"
          shortcut="S"
          ariaLabel="Select notes"
          tooltipPosition="bottom"
          active={tool === "select"}
          activeColor="amber"
          disabled={readOnly}
        >
          <SelectionIcon className="w-5 h-5" />
        </ToolbarButton>
        <ToolbarButton
          onClick={() => onToolChange("erase")}
          tooltip="Erase notes"
          shortcut="E"
          ariaLabel="Erase notes"
          tooltipPosition="bottom"
          active={tool === "erase"}
          activeColor="amber"
          disabled={readOnly}
        >
          <EraserIcon className="w-5 h-5" />
        </ToolbarButton>
      </div>

      <div className="h-8 w-px bg-retro-grid/30 mx-1" />

      {/* A span, not a label: a label wrapping the dropdown's trigger button
          forwards clicks on its own options back to the trigger, so the list
          reopens the instant it closes. */}
      <span className="flex items-center gap-1 text-[10px] text-gray-400">
        Note
        <SingleSelectDropdown
          ariaLabel="Note length"
          options={NOTE_LENGTH_STEPS.map((rows) => ({ value: rows, label: noteLengthLabel(rows, rowsPerBeat) }))}
          value={noteLength}
          onChange={onNoteLengthChange}
          numericSort
          className="min-w-[6rem]"
        />
      </span>

      {/* Off by default: it never moves a note that already fits, so it is a
          guide, but a beginner should still choose to be guided. */}
      <button
        type="button"
        onClick={() => onSnapToKeyChange(!snapToKey)}
        disabled={readOnly || harmonyLabel === null}
        aria-pressed={snapToKey}
        title={
          harmonyLabel === null
            ? "Set a key or add a chord first"
            : `Round notes to what fits ${harmonyLabel}`
        }
        className={`px-2 py-1 rounded text-[10px] transition-colors disabled:opacity-40 touch-target ${
          snapToKey ? "bg-retro-amber/20 text-retro-amber-text" : "text-gray-400 hover:bg-retro-purple/30"
        }`}
      >
        In key{harmonyLabel ? ` · ${harmonyLabel}` : ""}
      </button>

      {/* How hard the selected notes are played: their level on the chip. */}
      <label className="flex items-center gap-1 text-[10px] text-gray-400" title="How hard the selected notes are played">
        Velocity
        <NumberField
          min={0}
          max={100}
          value={Math.round((selectionVelocity?.velocity ?? 1) * 100)}
          onCommit={(percent) => onVelocityChange(percent / 100)}
          disabled={readOnly || selectionVelocity === null}
          aria-label="Velocity in percent"
          className="w-14 px-2 py-1 bg-retro-dark border border-retro-grid/50 rounded font-mono text-xs text-white focus:outline-none focus:border-retro-cyan disabled:opacity-40"
        />
        %{selectionVelocity?.mixed && <span className="text-retro-amber-text">mixed</span>}
      </label>

      {/* A slide can always be taken away; it is made only where a note follows to glide into. */}
      <button
        type="button"
        onClick={() => onSlideChange(!selectionSlide?.on)}
        disabled={readOnly || selectionSlide === null || (!selectionSlide.on && !selectionSlide.possible)}
        aria-pressed={selectionSlide?.on ?? false}
        title={
          selectionSlide === null
            ? "Select notes to glide them into the next"
            : selectionSlide.on || selectionSlide.possible
              ? "Glide the selected notes into the note that follows on their voice"
              : "No other note follows on the voice to glide into"
        }
        className={`px-2 py-1 rounded text-[10px] transition-colors disabled:opacity-40 touch-target ${
          selectionSlide?.on ? "bg-retro-amber/20 text-retro-amber-text" : "text-gray-400 hover:bg-retro-purple/30"
        }`}
      >
        Slide
      </button>
        </>
      )}

      <span className="flex items-center gap-1 text-[10px] text-gray-400">
        Length
        <SingleSelectDropdown
          ariaLabel="Pattern length in rows"
          options={PATTERN_LENGTHS.map((rows) => ({ value: rows, label: `${rows} rows` }))}
          value={pattern.lengthRows}
          onChange={onLengthRowsChange}
          numericSort
          disabled={readOnly}
          className="min-w-[6.5rem]"
        />
      </span>

      {/* The grid's rows are fixed, so there is no key height to zoom. */}
      <div className={`ml-auto ${isDrums ? "hidden" : ""}`}>
        <ZoomControls
          zoom={KEY_HEIGHTS[keyHeightIndex]}
          minZoom={KEY_HEIGHTS[0]}
          maxZoom={KEY_HEIGHTS[KEY_HEIGHTS.length - 1]}
          zoomStep={1}
          zoomUnit=""
          onZoomChange={(requested) =>
            onKeyHeightIndexChange(
              requested > KEY_HEIGHTS[keyHeightIndex]
                ? Math.min(KEY_HEIGHTS.length - 1, keyHeightIndex + 1)
                : Math.max(0, keyHeightIndex - 1),
            )
          }
        />
      </div>
    </div>
  );
}

/** "1/4 beat", "1 beat", "2 beats" — musical, not raw rows. */
function noteLengthLabel(rows: number, rowsPerBeat: number): string {
  const beats = rows / Math.max(1, rowsPerBeat);
  if (beats < 1) return `1/${Math.round(1 / beats)} beat`;
  return `${beats} beat${beats === 1 ? "" : "s"}`;
}
