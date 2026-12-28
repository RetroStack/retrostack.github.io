"use client";

import { useRef, useState, type KeyboardEvent } from "react";

import { midiToName } from "@/tools/chiptune/lib/theory/pitch";
import { bottomPitch, isBlackKey, pitchToY, rollHeight, type PianoRollScale } from "@/tools/chiptune/lib/pianoRollGeometry";

export interface PianoKeysProps {
  scale: PianoRollScale;
  width?: number;
  /** Pitches currently sounding, lit while they play. */
  activePitches?: ReadonlySet<number>;
  onAudition?: (pitch: number) => void;
}

export const PIANO_KEYS_WIDTH = 56;

/**
 * The keyboard down the left of the roll.
 *
 * Clicking a key plays it. That is the one thing that makes a piano roll usable
 * by someone who cannot read music: you can find the note you want by ear
 * instead of by name.
 *
 * The keys are one stop for Tab, not sixty: the arrows move between them, up
 * to the higher note, and Enter or Space plays the one that has the focus.
 */
export function PianoKeys({ scale, width = PIANO_KEYS_WIDTH, activePitches, onAudition }: PianoKeysProps) {
  const lowest = bottomPitch(scale);
  const pitches: number[] = [];
  for (let pitch = scale.topPitch; pitch >= lowest; pitch--) pitches.push(pitch);

  const keys = useRef<HTMLDivElement>(null);
  /** The key the focus was last on, which is where Tab comes back to. */
  const [focusedPitch, setFocusedPitch] = useState<number | null>(null);
  const shown = (pitch: number) => pitch >= lowest && pitch <= scale.topPitch;
  // Until a key has had the focus, and once it has scrolled out of sight: a C in the middle of what is shown.
  const middleC = Math.round((scale.topPitch + lowest) / 24) * 12;
  const stop = focusedPitch !== null && shown(focusedPitch) ? focusedPitch : shown(middleC) ? middleC : scale.topPitch;

  const handleKeyDown = (event: KeyboardEvent, pitch: number) => {
    if (event.key === "Enter" || event.key === " ") {
      // From the key going down, and not from the click a button makes of it:
      // a click follows a pointer's press too, which has played the note already.
      event.preventDefault();
      onAudition?.(pitch);
      return;
    }
    const steps: Record<string, number> = { ArrowUp: pitch + 1, ArrowDown: pitch - 1, PageUp: pitch + 12, PageDown: pitch - 12, Home: scale.topPitch, End: lowest };
    if (!(event.key in steps)) return;
    event.preventDefault();
    const next = Math.max(lowest, Math.min(scale.topPitch, steps[event.key]!));
    setFocusedPitch(next);
    keys.current?.querySelector<HTMLElement>(`[data-pitch="${next}"]`)?.focus();
  };

  return (
    <div
      ref={keys}
      style={{ width, height: rollHeight(scale) }}
      className="relative flex-shrink-0 bg-retro-navy/50 border-r border-retro-grid/30 select-none"
    >
      {pitches.map((pitch) => {
        const black = isBlackKey(pitch);
        const active = activePitches?.has(pitch) ?? false;
        const isC = ((pitch % 12) + 12) % 12 === 0;

        return (
          <button
            key={pitch}
            type="button"
            // A read-only song passes no `onAudition`, and the keys then do
            // nothing. Sixty buttons announcing "Play C-7" and producing no sound
            // is worse than sixty that say they are unavailable — so when there
            // is nothing to play they are disabled and drop out of the tab order
            // and the accessibility tree's action list entirely.
            disabled={!onAudition}
            aria-label={onAudition ? `Play ${midiToName(pitch)}` : undefined}
            aria-hidden={onAudition ? undefined : true}
            tabIndex={onAudition && pitch === stop ? 0 : -1}
            data-pitch={pitch}
            onPointerDown={onAudition ? () => onAudition(pitch) : undefined}
            onKeyDown={onAudition ? (event) => handleKeyDown(event, pitch) : undefined}
            onFocus={() => setFocusedPitch(pitch)}
            data-sounding={active ? "true" : undefined}
            style={{ top: pitchToY(pitch, scale), height: scale.keyHeight, width }}
            className={`absolute left-0 flex items-center justify-end pr-1.5 text-[9px] font-mono transition-colors ${
              active
                ? "bg-retro-cyan/40 text-white"
                : black
                  ? "bg-retro-dark text-gray-600"
                  : "bg-retro-navy/30 text-gray-400"
            } ${onAudition ? "hover:bg-retro-purple/40" : "cursor-default"} ${
              isC ? "border-b border-retro-grid/60" : ""
            }`}
          >
            {/* Only C gets a label; every semitone labelled is unreadable. */}
            {isC && scale.keyHeight >= 8 ? midiToName(pitch) : ""}
          </button>
        );
      })}
    </div>
  );
}
