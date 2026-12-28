"use client";

import { useEffect, useRef } from "react";

import { Modal, ModalContent, ModalHeader } from "@/core/components/Modal";
import { BatchedSlider } from "@/tools/chiptune/views/edit/components/editGesture";
import { amplitudeToDb } from "@/core/lib/audio/mix";
import { isTrackAudible } from "@/tools/chiptune/lib/model/diagnostics";
import type { Song, Track, TrackId } from "@/tools/chiptune/lib/types";

export interface MixerProps {
  song: Song;
  isOpen: boolean;
  onClose: () => void;
  readOnly: boolean;
  /**
   * Peak level per track for the chunk currently sounding, in track order.
   *
   * A getter rather than a prop: the meters are written straight into the DOM
   * from a `rAF` loop, and re-rendering the mixer while someone drags a fader is
   * exactly what that avoids.
   */
  getTrackPeaks: () => number[];
  isPlaying: boolean;
  onTrackVolume: (trackId: TrackId, volume: number) => void;
  onTrackPan: (trackId: TrackId, pan: number) => void;
  onToggleMute: (trackId: TrackId) => void;
  onToggleSolo: (trackId: TrackId) => void;
  onMasterVolume: (volume: number) => void;
}

/**
 * Levels, panning and the master volume.
 *
 * The Issues panel tells people to "raise the track volume in the mixer", so
 * this is where that lives. Each strip says whether the track can actually be
 * heard, because a track can be silent for four different reasons and only one
 * of them is its own fader.
 */
export function Mixer({
  song,
  isOpen,
  onClose,
  readOnly,
  getTrackPeaks,
  isPlaying,
  onTrackVolume,
  onTrackPan,
  onToggleMute,
  onToggleSolo,
  onMasterVolume,
}: MixerProps) {
  return (
    <Modal isOpen={isOpen} onClose={onClose} size="lg">
      <ModalHeader onClose={onClose} showCloseButton>
        Mixer
      </ModalHeader>
      <ModalContent className="flex flex-col gap-3">
        {song.tracks.length === 0 ? (
          <p className="text-sm text-gray-400 py-6 text-center">This song has no tracks yet.</p>
        ) : (
          <div className="flex flex-col gap-2 max-h-[24rem] overflow-y-auto">
            {song.tracks.map((track, index) => (
              <TrackStrip
                key={track.id}
                song={song}
                track={track}
                index={index}
                readOnly={readOnly}
                isPlaying={isPlaying}
                getTrackPeaks={getTrackPeaks}
                onVolume={(volume) => onTrackVolume(track.id, volume)}
                onPan={(pan) => onTrackPan(track.id, pan)}
                onToggleMute={() => onToggleMute(track.id)}
                onToggleSolo={() => onToggleSolo(track.id)}
              />
            ))}
          </div>
        )}

        <div className="pt-3 border-t border-retro-grid/30">
          <BatchedSlider
            label="Master"
            value={Math.round(song.master.volume * 100)}
            onChange={(value) => onMasterVolume(value / 100)}
            min={0}
            max={100}
            accent="pink"
            disabled={readOnly}
            formatValue={(value) => `${value}%`}
          />
        </div>
      </ModalContent>
    </Modal>
  );
}

function TrackStrip({
  song,
  track,
  index,
  readOnly,
  isPlaying,
  getTrackPeaks,
  onVolume,
  onPan,
  onToggleMute,
  onToggleSolo,
}: {
  song: Song;
  track: Track;
  index: number;
  readOnly: boolean;
  isPlaying: boolean;
  getTrackPeaks: () => number[];
  onVolume: (volume: number) => void;
  onPan: (pan: number) => void;
  onToggleMute: () => void;
  onToggleSolo: () => void;
}) {
  const audible = isTrackAudible(song, track);

  return (
    <div className={`rounded border border-retro-grid/30 bg-retro-navy/30 p-3 ${audible ? "" : "opacity-60"}`}>
      <div className="flex items-center gap-2 mb-2">
        <span className="w-2 h-2 rounded-sm flex-shrink-0" style={{ backgroundColor: track.color }} />
        <span className="text-xs text-gray-200 truncate flex-1">{track.name}</span>

        <button
          type="button"
          onClick={onToggleMute}
          disabled={readOnly}
          aria-pressed={track.muted}
          className={`w-6 h-6 rounded text-[10px] font-mono transition-colors disabled:opacity-40 ${
            track.muted ? "bg-retro-pink/20 text-retro-pink" : "text-gray-500 hover:text-gray-300 hover:bg-retro-purple/30"
          }`}
          title={track.muted ? "Unmute" : "Mute"}
          // The letter on the button is not its name.
          aria-label={`${track.muted ? "Unmute" : "Mute"} ${track.name}`}
        >
          M
        </button>
        <button
          type="button"
          onClick={onToggleSolo}
          disabled={readOnly}
          aria-pressed={track.soloed}
          className={`w-6 h-6 rounded text-[10px] font-mono transition-colors disabled:opacity-40 ${
            track.soloed
              ? "bg-retro-amber/20 text-retro-amber-text"
              : "text-gray-500 hover:text-gray-300 hover:bg-retro-purple/30"
          }`}
          title={track.soloed ? "Unsolo" : "Solo"}
          aria-label={`${track.soloed ? "Unsolo" : "Solo"} ${track.name}`}
        >
          S
        </button>
      </div>

      <LevelMeter index={index} color={track.color} isPlaying={isPlaying} getTrackPeaks={getTrackPeaks} />

      <div className="grid grid-cols-2 gap-3 mt-2">
        <BatchedSlider
          label="Level"
          value={Math.round(track.volume * 100)}
          onChange={(value) => onVolume(value / 100)}
          min={0}
          max={100}
          accent="cyan"
          disabled={readOnly}
          formatValue={(value) => (value === 0 ? "−∞" : `${amplitudeToDb(value / 100).toFixed(1)} dB`)}
        />
        <BatchedSlider
          label="Pan"
          value={Math.round(track.pan * 100)}
          onChange={(value) => onPan(value / 100)}
          min={-100}
          max={100}
          accent="violet"
          disabled={readOnly}
          formatValue={(value) => (value === 0 ? "centre" : value < 0 ? `${-value}% L` : `${value}% R`)}
        />
      </div>

      {!audible && (
        <p className="mt-2 text-[10px] text-retro-amber">
          {track.muted
            ? "Muted."
            : track.volume <= 0
              ? "Level is at zero."
              : "Silenced by another track's solo."}
        </p>
      )}
    </div>
  );
}

/** How much of the remaining level a meter sheds per frame when the signal drops. */
const METER_DECAY = 0.08;

/**
 * A moving level bar.
 *
 * Written into the DOM from a `requestAnimationFrame` loop rather than held in
 * React state: a meter per track updating sixty times a second would re-render
 * the whole mixer, and the mixer is exactly where someone is dragging a fader.
 *
 * Peaks arrive once per rendered chunk — five times a second — so the bar rises
 * instantly to a new peak and falls gradually towards it. Without the fall it
 * reads as a row of blocks stepping in unison rather than as a level.
 */
function LevelMeter({
  index,
  color,
  isPlaying,
  getTrackPeaks,
}: {
  index: number;
  color: string;
  isPlaying: boolean;
  getTrackPeaks: () => number[];
}) {
  const barRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const element = barRef.current;
    if (!element) return;

    if (!isPlaying) {
      element.style.transform = "scaleX(0)";
      return;
    }

    let level = 0;
    let handle = requestAnimationFrame(function step() {
      const peak = Math.max(0, Math.min(1, getTrackPeaks()[index] ?? 0));
      level = peak > level ? peak : level + (peak - level) * METER_DECAY;
      element.style.transform = `scaleX(${level.toFixed(4)})`;
      handle = requestAnimationFrame(step);
    });
    return () => cancelAnimationFrame(handle);
  }, [index, isPlaying, getTrackPeaks]);

  return (
    <div className="h-1.5 rounded-full bg-retro-grid/40 overflow-hidden" aria-hidden="true">
      <div
        ref={barRef}
        className="h-full origin-left"
        style={{ backgroundColor: color, transform: "scaleX(0)", willChange: "transform" }}
      />
    </div>
  );
}
