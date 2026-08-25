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

import type { InputHTMLAttributes, ReactNode, Ref } from "react";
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
  cyan: "accent-[var(--retro-cyan)]",
  pink: "accent-[var(--retro-pink)]",
  amber: "accent-[var(--retro-amber)]",
  violet: "accent-[var(--retro-violet)]",
};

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
        className={`w-full h-1.5 rounded-full bg-retro-grid/50 appearance-none cursor-pointer touch-target ${ACCENTS[accent]} disabled:opacity-40 disabled:cursor-not-allowed`}
        aria-valuetext={readout}
      />
    </div>
  );
}
