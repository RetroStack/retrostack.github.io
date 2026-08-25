/**
 * Slider
 *
 * A labelled range control with a value readout, styled to match the rest of
 * the app. The repo hand-rolls `<input type="range">` in seven files today;
 * this is the primitive they should have shared.
 *
 * @module core/components/Slider
 */
"use client";

import type { CSSProperties, InputHTMLAttributes, ReactNode, Ref } from "react";
import { useId } from "react";

export interface SliderProps extends Omit<InputHTMLAttributes<HTMLInputElement>, "type" | "value" | "onChange"> {
  /** Current value. */
  value: number;
  /** Called with the new numeric value. */
  onChange: (value: number) => void;
  min?: number;
  max?: number;
  step?: number;
  /** Shown above the track. */
  label?: ReactNode;
  /**
   * How the value reads out.
   *
   * A raw register number means nothing on its own — a SID cutoff is far more
   * useful as "1.4 kHz" than as "1400", and an AY envelope period as a duration
   * than as a divider.
   */
  formatValue?: (value: number) => string;
  /** Hide the readout entirely, for a control whose value is obvious. */
  hideValue?: boolean;
  /** Accent colour of the filled part of the track. */
  accent?: "cyan" | "pink" | "amber" | "violet";
  ref?: Ref<HTMLInputElement>;
}

const ACCENTS: Record<NonNullable<SliderProps["accent"]>, string> = {
  cyan: "var(--retro-cyan)",
  pink: "var(--retro-pink)",
  amber: "var(--retro-amber)",
  violet: "var(--retro-violet)",
};

/**
 * Track and thumb, styled through the pseudo-elements each engine exposes.
 *
 * The input's own box is the 44px touch target and is transparent; the visible
 * 6px bar is the *track* pseudo-element. Styling the input's own background
 * instead — the obvious first attempt — cannot have both, because `touch-target`
 * makes the box 44px tall and the bar would be 44px tall with it.
 */
const RANGE_CLASSES = [
  "appearance-none bg-transparent cursor-pointer",
  "[&::-webkit-slider-runnable-track]:h-1.5 [&::-webkit-slider-runnable-track]:rounded-full",
  "[&::-webkit-slider-runnable-track]:bg-[image:var(--slider-fill)]",
  "[&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:h-3.5 [&::-webkit-slider-thumb]:w-3.5",
  "[&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-[var(--slider-accent)]",
  "[&::-webkit-slider-thumb]:-mt-1 [&::-webkit-slider-thumb]:shadow-[0_0_6px_var(--slider-accent)]",
  "[&::-moz-range-track]:h-1.5 [&::-moz-range-track]:rounded-full",
  "[&::-moz-range-track]:bg-[image:var(--slider-fill)]",
  "[&::-moz-range-thumb]:h-3.5 [&::-moz-range-thumb]:w-3.5 [&::-moz-range-thumb]:border-0",
  "[&::-moz-range-thumb]:rounded-full [&::-moz-range-thumb]:bg-[var(--slider-accent)]",
  "focus-visible:outline-none focus-visible:[&::-webkit-slider-thumb]:ring-2",
  "focus-visible:[&::-webkit-slider-thumb]:ring-white",
  "disabled:opacity-40 disabled:cursor-not-allowed",
].join(" ");

/** Unfilled track colour, matching the app's hairline grid. */
const TRACK = "rgba(42,42,94,0.5)";

export function Slider({
  value,
  onChange,
  min = 0,
  max = 100,
  step = 1,
  label,
  formatValue,
  hideValue = false,
  accent = "cyan",
  className = "",
  disabled,
  ref,
  ...rest
}: SliderProps) {
  const id = useId();
  const readout = formatValue ? formatValue(value) : String(value);

  // The filled portion is a hard-stop gradient rather than a second element:
  // a range input has no child to size, and the track pseudo-element is the
  // only thing that spans it.
  const accentColor = ACCENTS[accent];
  const filled = max > min ? ((value - min) / (max - min)) * 100 : 0;
  const fill = `linear-gradient(to right, ${accentColor} ${filled}%, ${TRACK} ${filled}%)`;

  return (
    <div className={`flex flex-col gap-1 ${className}`}>
      {(label || !hideValue) && (
        <div className="flex items-center justify-between gap-2">
          {label && (
            <label htmlFor={id} className="text-[10px] text-gray-400 uppercase tracking-wider">
              {label}
            </label>
          )}
          {!hideValue && <span className="text-[10px] font-mono text-gray-300 tabular-nums">{readout}</span>}
        </div>
      )}

      <input
        {...rest}
        id={id}
        ref={ref}
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        disabled={disabled}
        onChange={(event) => onChange(Number(event.target.value))}
        className={`w-full h-11 ${RANGE_CLASSES}`}
        style={{ "--slider-accent": accentColor, "--slider-fill": fill } as CSSProperties}
        aria-valuetext={readout}
      />
    </div>
  );
}
