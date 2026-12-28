"use client";

import { useCallback, useRef, useState, type KeyboardEvent } from "react";

import type { Macro } from "@/tools/chiptune/lib/types";
import { useEditGesture } from "@/tools/chiptune/views/edit/components/editGesture";

export interface MacroEditorProps {
  macro: Macro;
  onChange: (macro: Macro) => void;
  min: number;
  max: number;
  label: string;
  /** Turns a step value into words for the tooltip and the screen reader. */
  formatValue?: (value: number) => string;
  accentColor?: string;
  readOnly?: boolean;
  /** Longest table the control will grow to. 64 ticks is over a second at 50 Hz. */
  maxSteps?: number;
}

const STEP_WIDTH = 10;
const HEIGHT = 64;
const DEFAULT_MAX_STEPS = 64;

/**
 * A tracker macro table, drawn as bars.
 *
 * This is how chip music has always shaped a note — a short list of values
 * stepped through at the video frame rate, not a smooth curve. Drawing it as
 * bars you can paint over is both truer to the model and far quicker to edit
 * than a row of numeric fields.
 *
 * The loop and release points are shown as markers, because a macro without them
 * is only half the behaviour: a looping arpeggio and a one-shot decay are the
 * same table with different markers.
 *
 * Without a pointer the table is a slider that is on one step at a time: Left
 * and Right pick the step, Up and Down change it, Right on the last step adds
 * one, and Delete takes the last one off.
 */
export function MacroEditor({
  macro,
  onChange,
  min,
  max,
  label,
  formatValue,
  accentColor = "#00f5ff",
  readOnly = false,
  maxSteps = DEFAULT_MAX_STEPS,
}: MacroEditorProps) {
  const surfaceRef = useRef<HTMLDivElement>(null);
  const gesture = useEditGesture();
  const paintingRef = useRef(false);

  const valueAt = useCallback(
    (clientY: number) => {
      const bounds = surfaceRef.current?.getBoundingClientRect();
      if (!bounds) return min;
      const fraction = 1 - (clientY - bounds.top) / bounds.height;
      return Math.max(min, Math.min(max, Math.round(min + fraction * (max - min))));
    },
    [min, max],
  );

  const indexAt = useCallback((clientX: number) => {
    const bounds = surfaceRef.current?.getBoundingClientRect();
    if (!bounds) return 0;
    return Math.max(0, Math.floor((clientX - bounds.left) / STEP_WIDTH));
  }, []);

  const paint = useCallback(
    (clientX: number, clientY: number) => {
      if (readOnly) return;
      const index = indexAt(clientX);
      if (index >= maxSteps) return;

      const value = valueAt(clientY);
      const steps = [...macro.steps];
      // Painting past the end grows the table, filling the gap with the value
      // that was already holding — a macro is a sequence, not a sparse map.
      while (steps.length <= index) steps.push(steps.length > 0 ? steps[steps.length - 1] : value);
      if (steps[index] === value) return;
      steps[index] = value;
      onChange({ ...macro, steps });
    },
    [readOnly, indexAt, maxSteps, valueAt, macro, onChange],
  );

  const setMarker = useCallback(
    (kind: "loopStart" | "releaseStart", index: number) => {
      if (readOnly) return;
      // Clicking the marker that is already there clears it, which is the only
      // way to say "no loop" without a second control.
      onChange({ ...macro, [kind]: macro[kind] === index ? null : index });
    },
    [readOnly, macro, onChange],
  );

  /** The last step off, and a marker with the step it was on. */
  const trim = useCallback(() => {
    const steps = macro.steps.slice(0, -1);
    const kept = (marker: number | null) => (marker !== null && marker < steps.length ? marker : null);
    onChange({ steps, loopStart: kept(macro.loopStart), releaseStart: kept(macro.releaseStart) });
  }, [macro, onChange]);

  /** The step the keys are on. */
  const [picked, setPicked] = useState(0);
  const at = Math.max(0, Math.min(picked, macro.steps.length - 1));
  const stepValue: number | undefined = macro.steps[at];
  const stepText =
    stepValue === undefined
      ? "No steps"
      : `Step ${at}: ${formatValue ? formatValue(stepValue) : stepValue}${macro.loopStart === at ? ", the loop starts here" : ""}${macro.releaseStart === at ? ", the release starts here" : ""}`;

  const handleKeyDown = (event: KeyboardEvent) => {
    const { key } = event;
    if (key === "ArrowLeft") {
      event.preventDefault();
      setPicked(Math.max(0, at - 1));
    } else if (key === "ArrowRight") {
      event.preventDefault();
      if (at < macro.steps.length - 1) {
        setPicked(at + 1);
      } else if (!readOnly && macro.steps.length < maxSteps) {
        // Past the last step, as a stroke past the end is: the table grows by a step that holds the value.
        gesture.start();
        onChange({ ...macro, steps: [...macro.steps, stepValue ?? Math.max(min, Math.min(max, 0))] });
        setPicked(macro.steps.length);
      }
    } else if (readOnly || stepValue === undefined) {
      return;
    } else if (key === "ArrowUp" || key === "ArrowDown") {
      event.preventDefault();
      const value = Math.max(min, Math.min(max, stepValue + (key === "ArrowUp" ? 1 : -1)));
      if (value === stepValue) return;
      // A key held down is one edit to undo, as a stroke is.
      gesture.start();
      onChange({ ...macro, steps: macro.steps.map((step, index) => (index === at ? value : step)) });
    } else if (key === "Delete" || key === "Backspace") {
      event.preventDefault();
      gesture.start();
      trim();
    }
  };

  const width = Math.max(1, Math.min(maxSteps, Math.max(macro.steps.length + 4, 8))) * STEP_WIDTH;
  const range = Math.max(1, max - min);

  return (
    <div className="flex flex-col gap-1">
      <div className="flex items-center justify-between">
        <span className="text-[10px] text-gray-400 uppercase tracking-wider">{label}</span>
        <span className="text-[10px] font-mono text-gray-500">
          {macro.steps.length} step{macro.steps.length === 1 ? "" : "s"}
        </span>
      </div>

      <div
        ref={surfaceRef}
        role="group"
        aria-label={`${label} macro`}
        style={{ width, height: HEIGHT, touchAction: "none" }}
        className="relative bg-retro-dark border border-retro-grid/40 rounded overflow-hidden cursor-crosshair"
        onPointerDown={(event) => {
          if (readOnly) return;
          // With Alt or Shift a press is for a marker, on the step under it: the loop's start, or the release's.
          if (event.altKey || event.shiftKey) {
            const index = indexAt(event.clientX);
            if (index < macro.steps.length) setMarker(event.altKey ? "loopStart" : "releaseStart", index);
            return;
          }
          event.currentTarget.setPointerCapture(event.pointerId);
          paintingRef.current = true;
          // A stroke across the steps is one edit to undo, not one a step.
          gesture.start();
          paint(event.clientX, event.clientY);
        }}
        onPointerMove={(event) => {
          if (paintingRef.current) paint(event.clientX, event.clientY);
        }}
        onPointerUp={() => {
          paintingRef.current = false;
        }}
        onPointerCancel={() => {
          paintingRef.current = false;
        }}
      >
        {/* The table for the keyboard. Laid over the bars and out of a pointer's way, so a press still paints. */}
        <div
          role="slider"
          tabIndex={0}
          aria-label={`${label} steps`}
          aria-orientation="vertical"
          aria-valuemin={min}
          aria-valuemax={max}
          aria-valuenow={stepValue ?? min}
          aria-valuetext={stepText}
          aria-readonly={readOnly || undefined}
          onKeyDown={handleKeyDown}
          onKeyUp={gesture.end}
          onBlur={gesture.end}
          className="peer absolute inset-0 z-10 pointer-events-none rounded focus-visible:outline focus-visible:outline-1 focus-visible:-outline-offset-1 focus-visible:outline-retro-cyan"
        />
        {/* Which step the keys are on, while they are on the table. */}
        {stepValue !== undefined && (
          <div
            className="hidden peer-focus-visible:block absolute top-0 bottom-0 z-10 border border-text-primary pointer-events-none"
            style={{ left: at * STEP_WIDTH, width: STEP_WIDTH - 1 }}
          />
        )}

        {macro.steps.map((value, index) => {
          const height = ((value - min) / range) * HEIGHT;
          return (
            <div
              key={index}
              title={`${index}: ${formatValue ? formatValue(value) : value}`}
              className="absolute bottom-0"
              style={{
                left: index * STEP_WIDTH,
                width: STEP_WIDTH - 1,
                height: Math.max(1, height),
                backgroundColor: accentColor,
                opacity: 0.85,
              }}
            />
          );
        })}

        {macro.loopStart !== null && (
          <Marker index={macro.loopStart} color="var(--retro-amber)" label="Loop" />
        )}
        {macro.releaseStart !== null && (
          <Marker index={macro.releaseStart} color="var(--retro-pink)" label="Release" />
        )}
      </div>

      <div className="flex gap-1">
        <MarkerButton
          label="Loop"
          active={macro.loopStart !== null}
          color="text-retro-amber"
          title="Loop from the first step. Alt-click a step to loop from there."
          disabled={readOnly || macro.steps.length === 0}
          onClick={() => setMarker("loopStart", macro.loopStart === null ? 0 : macro.loopStart)}
        />
        <MarkerButton
          label="Release"
          active={macro.releaseStart !== null}
          color="text-retro-pink"
          title="Release at the last step. Shift-click a step to release from there."
          disabled={readOnly || macro.steps.length === 0}
          onClick={() =>
            setMarker("releaseStart", macro.releaseStart === null ? Math.max(0, macro.steps.length - 1) : macro.releaseStart)
          }
        />
        {/* A table grows by painting past its end; this is the way back, a step at a time. */}
        <button
          type="button"
          aria-label="Remove Last Step"
          title="Remove the last step"
          disabled={readOnly || macro.steps.length === 0}
          onClick={trim}
          className="ml-auto px-1.5 py-0.5 text-[10px] font-mono rounded text-gray-400 hover:text-gray-300 hover:bg-retro-purple/30 transition-colors disabled:opacity-40"
        >
          − Step
        </button>
        <button
          type="button"
          disabled={readOnly || macro.steps.length === 0}
          onClick={() => onChange({ steps: [], loopStart: null, releaseStart: null })}
          className="px-1.5 py-0.5 text-[10px] rounded text-gray-400 hover:text-red-400 hover:bg-red-500/10 transition-colors disabled:opacity-40"
        >
          Clear
        </button>
      </div>
    </div>
  );
}

function Marker({ index, color, label }: { index: number; color: string; label: string }) {
  return (
    <div
      className="absolute top-0 bottom-0 w-px pointer-events-none"
      style={{ left: index * STEP_WIDTH, backgroundColor: color }}
      title={`${label} at step ${index}`}
    />
  );
}

function MarkerButton({
  label,
  title,
  active,
  color,
  disabled,
  onClick,
}: {
  label: string;
  title: string;
  active: boolean;
  color: string;
  disabled: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      title={title}
      onClick={onClick}
      disabled={disabled}
      aria-pressed={active}
      className={`px-1.5 py-0.5 text-[10px] rounded transition-colors disabled:opacity-40 ${
        active ? `bg-retro-purple/30 ${color}` : "text-gray-500 hover:text-gray-300 hover:bg-retro-purple/30"
      }`}
    >
      {label}
    </button>
  );
}
