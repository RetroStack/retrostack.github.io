"use client";

import { useEffect, useRef } from "react";

import { ToolbarButton } from "@/core/editor/components/ToolbarButton";
import { LoopIcon, PauseIcon, PlayIcon, SkipBackIcon, StopIcon } from "@/core/components/icons/MusicIcons";
import { NumberField } from "@/core/components/NumberField";
import { usePrefersReducedMotion } from "@/core/hooks/useMediaQuery";
import { MAX_BPM, MIN_BPM } from "@/tools/chiptune/lib/model/defaults";
import { formatBarBeat } from "@/tools/chiptune/lib/model/position";
import type { SongTempo } from "@/tools/chiptune/lib/types";

export interface TransportControlsProps {
  isPlaying: boolean;
  loop: boolean;
  tempo: SongTempo;
  /** Read on demand rather than passed as a prop — see the readout below. */
  getPositionRow: () => number;
  onPlay: () => void;
  onPause: () => void;
  onStop: () => void;
  onLoopToggle: () => void;
  onTempoChange: (bpm: number) => void;
  /** Takes a swing from 0 to 1. Left out where the song is not edited: its swing is shown, and no other taken. */
  onSwingChange?: (swing: number) => void;
  disabled?: boolean;
  /** Why playback stopped by itself, shown until it is played again. */
  error?: string | null;
}

/**
 * Play, stop, loop, tempo and the bar:beat readout.
 *
 * Lives in the editor header's controls slot, which is where the character
 * editor puts its viewport controls — same position, same treatment.
 */
export function TransportControls({
  isPlaying,
  loop,
  tempo,
  getPositionRow,
  onPlay,
  onPause,
  onStop,
  onLoopToggle,
  onTempoChange,
  onSwingChange,
  disabled = false,
  error = null,
}: TransportControlsProps) {
  return (
    // Wraps because this whole row is about 380px and a phone's header has less
    // than that: unwrapped, the buttons printed over the song's name and the BPM
    // box sat off the right edge of the screen where it could not be reached at
    // all. On a wide header nothing wraps and this is inert.
    <div className="flex flex-wrap items-center justify-end gap-2">
      {/* Stays after the toast has gone: without it a stopped transport looks like one that was never started. */}
      {error && (
        <div role="alert" className="flex items-center gap-2 text-xs text-status-error">
          <span>{error}</span>
          <button
            type="button"
            onClick={onPlay}
            className="px-2 py-0.5 rounded border border-status-error/60 hover:bg-status-error/15 transition-colors"
          >
            Try Again
          </button>
        </div>
      )}
      <div className="flex items-center gap-0.5">
        <ToolbarButton
          onClick={onStop}
          disabled={disabled}
          tooltip="Stop and return to the start"
          ariaLabel="Stop"
          tooltipPosition="bottom"
        >
          <SkipBackIcon className="w-5 h-5" />
        </ToolbarButton>

        <ToolbarButton
          onClick={isPlaying ? onPause : onPlay}
          disabled={disabled}
          tooltip={isPlaying ? "Pause" : "Play"}
          shortcut="Space"
          ariaLabel={isPlaying ? "Pause" : "Play"}
          tooltipPosition="bottom"
          active={isPlaying}
          activeColor="cyan"
        >
          {isPlaying ? <PauseIcon className="w-5 h-5" /> : <PlayIcon className="w-5 h-5" />}
        </ToolbarButton>

        <ToolbarButton
          onClick={onStop}
          disabled={disabled || !isPlaying}
          tooltip="Stop"
          ariaLabel="Stop playback"
          tooltipPosition="bottom"
        >
          <StopIcon className="w-5 h-5" />
        </ToolbarButton>

        <ToolbarButton
          onClick={onLoopToggle}
          disabled={disabled}
          tooltip={loop ? "Looping — click to play once" : "Loop the song"}
          ariaLabel="Loop"
          tooltipPosition="bottom"
          active={loop}
          activeColor="amber"
        >
          <LoopIcon className="w-5 h-5" />
        </ToolbarButton>
      </div>

      <div className="h-8 w-px bg-retro-grid/30 mx-1" />

      <PositionReadout tempo={tempo} getPositionRow={getPositionRow} isPlaying={isPlaying} />

      <div className="h-8 w-px bg-retro-grid/30 mx-1" />

      <label className="flex items-center gap-1.5 text-[10px] uppercase tracking-wider text-gray-400">
        BPM
        <NumberField
          min={MIN_BPM}
          max={MAX_BPM}
          value={tempo.bpm}
          disabled={disabled}
          onCommit={onTempoChange}
          className="w-16 px-2 py-1 bg-retro-dark border border-retro-grid/50 rounded font-mono text-xs text-white focus:outline-none focus:border-retro-cyan transition-colors"
          aria-label="Tempo in beats per minute"
        />
      </label>

      <label
        className="flex items-center gap-1.5 text-[10px] uppercase tracking-wider text-gray-400"
        title="How late every second row plays: 0 is straight, 100 is half a row late"
      >
        Swing
        <NumberField
          min={0}
          max={100}
          value={Math.round(tempo.swing * 100)}
          disabled={disabled || !onSwingChange}
          onCommit={(percent) => onSwingChange?.(percent / 100)}
          className="w-14 px-2 py-1 bg-retro-dark border border-retro-grid/50 rounded font-mono text-xs text-white focus:outline-none focus:border-retro-cyan transition-colors disabled:opacity-50"
          aria-label="Swing in percent"
        />
      </label>
    </div>
  );
}

/**
 * The bar:beat:row readout.
 *
 * Written straight into the DOM from a `rAF` loop rather than held in React
 * state. At 50 ticks a second a stateful readout would re-render the whole
 * editor header — including the toolbar — for every frame of playback.
 */
function PositionReadout({
  tempo,
  getPositionRow,
  isPlaying,
}: {
  tempo: SongTempo;
  getPositionRow: () => number;
  isPlaying: boolean;
}) {
  const ref = useRef<HTMLSpanElement>(null);
  const reducedMotion = usePrefersReducedMotion();

  useEffect(() => {
    const element = ref.current;
    if (!element) return;

    const write = () => {
      element.textContent = formatBarBeat(getPositionRow(), tempo);
    };

    write();
    // Reduced motion still needs a truthful readout, just not an animated one:
    // it updates on start and stop rather than every frame.
    if (!isPlaying || reducedMotion) return;

    let handle = requestAnimationFrame(function step() {
      write();
      handle = requestAnimationFrame(step);
    });
    return () => cancelAnimationFrame(handle);
  }, [getPositionRow, tempo, isPlaying, reducedMotion]);

  return (
    <span
      ref={ref}
      className="font-mono text-xs text-retro-cyan tabular-nums min-w-[5.5rem] text-center"
      aria-live="off"
      aria-label="Playback position"
    />
  );
}
