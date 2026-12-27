"use client";

import { useCallback, useRef } from "react";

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
          onClick={() => {
            const steps = macro.steps.slice(0, -1);
            // A marker goes with the step it was on.
            const kept = (marker: number | null) => (marker !== null && marker < steps.length ? marker : null);
            onChange({ steps, loopStart: kept(macro.loopStart), releaseStart: kept(macro.releaseStart) });
          }}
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
