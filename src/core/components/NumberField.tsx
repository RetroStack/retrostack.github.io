/**
 * NumberField
 *
 * A number input that is typed first and committed after.
 *
 * A field that clamps and commits on every keystroke cannot take some values
 * at all: with a minimum of 40, the 9 of "90" is clamped to 40 before the 0
 * arrives, and the "-" of "-5" is read as zero. It also makes one undo step
 * per keystroke. This one holds what is being typed as text and commits a
 * number once: on blur or Enter, clamped to its range. Escape puts the old
 * value back.
 *
 * The arrow keys step and commit at once, since each press is a whole value.
 * Ctrl+S, Cmd+S and Enter commit what is typed before the page sees the key:
 * an editor's Save shortcut works from inside a field, and a dialog confirms
 * on Enter, and each must act on the number the field shows.
 *
 * It renders the input and nothing else, so it can stand wherever an input
 * stood, inside a label included. Its range is its description (the `title`),
 * after a `hint` of what the field is for where it is given one; while the
 * text is outside the range the field is marked invalid, its description
 * says so and its border takes the error colour. A field may have
 * one limit, or none: a coordinate has no range.
 *
 * @module core/components/NumberField
 */
"use client";

import { useState } from "react";
import { flushSync } from "react-dom";

export interface NumberFieldProps
  extends Omit<
    React.InputHTMLAttributes<HTMLInputElement>,
    "type" | "value" | "defaultValue" | "onChange" | "min" | "max" | "step" | "title"
  > {
  /** The committed value. */
  value: number;
  /** The least it takes. Without one there is no lower limit. */
  min?: number;
  /** The most it takes. Without one there is no upper limit. */
  max?: number;
  /** Called once per edit, with a value inside the range, and only when it differs from `value`. */
  onCommit: (value: number) => void;
  /** Whole numbers only (default true). */
  integer?: boolean;
  /** What an arrow key adds or takes away (default 1). */
  step?: number;
  /** What the field is for, where its label does not say all of it. It stands in the title before the range. */
  hint?: string;
  /** Told whether what is typed is outside the range, as it changes and when the edit ends: for a page that says so in words of its own. */
  onOutOfRange?: (outOfRange: boolean) => void;
  ref?: React.Ref<HTMLInputElement>;
}

export function NumberField({
  value,
  min,
  max,
  onCommit,
  integer = true,
  step = 1,
  hint,
  onOutOfRange,
  onKeyDown,
  onBlur,
  style,
  ref,
  ...rest
}: NumberFieldProps) {
  /** What is being typed, or null while the field shows the committed value. */
  const [draft, setDraft] = useState<string | null>(null);

  const read = (text: string | null) => (text === null || text.trim() === "" ? Number.NaN : Number(text));
  const outside = (candidate: number) => Number.isFinite(candidate) && ((min !== undefined && candidate < min) || (max !== undefined && candidate > max));
  const typed = read(draft);
  const readable = Number.isFinite(typed);
  const outOfRange = outside(typed);

  /** Hold what is typed, or nothing once the edit ends. */
  const hold = (text: string | null) => {
    setDraft(text);
    onOutOfRange?.(outside(read(text)));
  };
  const range =
    min !== undefined && max !== undefined
      ? `${min} to ${max}`
      : min !== undefined
        ? `${min} or more`
        : max !== undefined
          ? `${max} or less`
          : undefined;

  const settle = (candidate: number) => {
    // Ten places is past anything a step adds, and takes the 0.30000000000000004 out of 0.1 + 0.2.
    const rounded = integer ? Math.round(candidate) : Number(candidate.toFixed(10));
    return Math.min(max ?? Infinity, Math.max(min ?? -Infinity, rounded));
  };

  const commit = (candidate: number) => {
    hold(null);
    const next = settle(candidate);
    if (next !== value) onCommit(next);
  };

  const handleKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    onKeyDown?.(event);
    if (event.defaultPrevented) return;

    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "s") {
      // Rendered before the key reaches the page's shortcut, which would otherwise save the value from before the edit.
      if (draft !== null && readable) flushSync(() => commit(typed));
    } else if (event.key === "Enter") {
      // Rendered before the key goes on: a dialog above confirms on Enter, and must confirm the number that was typed.
      if (draft !== null && readable) flushSync(() => commit(typed));
      else hold(null);
    } else if (event.key === "Escape") {
      // With nothing typed, Escape is the page's: it closes a dialog or stops playback.
      if (draft === null) return;
      hold(null);
      event.stopPropagation();
    } else if (event.key === "ArrowUp" || event.key === "ArrowDown") {
      event.preventDefault();
      commit((readable ? typed : value) + (event.key === "ArrowUp" ? step : -step));
    }
  };

  const handleBlur = (event: React.FocusEvent<HTMLInputElement>) => {
    onBlur?.(event);
    if (draft === null) return;
    // An emptied or unreadable field is no edit: the committed value comes back.
    if (readable) commit(typed);
    else hold(null);
  };

  return (
    <input
      {...rest}
      ref={ref}
      type="number"
      // A phone's number pad has no minus key, so the hint is given only where no value is negative
      inputMode={min !== undefined && min >= 0 ? (integer ? "numeric" : "decimal") : undefined}
      min={min}
      max={max}
      step={step}
      value={draft ?? String(value)}
      title={outOfRange ? `Out of range: ${range}` : hint && range ? `${hint}: ${range}` : (hint ?? range)}
      aria-invalid={outOfRange ? true : undefined}
      style={outOfRange ? { ...style, borderColor: "var(--status-error)" } : style}
      onChange={(event) => hold(event.target.value)}
      onKeyDown={handleKeyDown}
      onBlur={handleBlur}
    />
  );
}
