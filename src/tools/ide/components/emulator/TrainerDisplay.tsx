"use client";

import React, { useRef } from "react";
import SevenSegmentSVG from "./SevenSegmentSVG";

interface TrainerDisplayProps {
  digits: number[] | null;
  digitCount?: number;
  keypadLabels: string[][];
  keypadValues: number[][];
  segmentColor: string;
  darkColor: string;
  gridColumns: number;
  buttonStyle?: (label: string, col: number) => React.CSSProperties | undefined;
  onKeyDown?: (code: number, label: string) => void;
  onKeyUp?: (code: number, label: string) => void;
}

export default function TrainerDisplay({
  digits,
  digitCount = 6,
  keypadLabels,
  keypadValues,
  segmentColor,
  darkColor,
  gridColumns,
  buttonStyle,
  onKeyDown,
  onKeyUp,
}: TrainerDisplayProps) {
  const displayDigits = digits ?? Array(digitCount).fill(0);

  /*
   * The key each pointer is holding. One pair of pointer events serves mouse,
   * touch and pen. The keypad used to listen to the mouse and to touch apart,
   * and a tap pressed the key twice: once for the touch, and once for the
   * mouse events a browser sends after a touch for older pages. (It asked for
   * those not to be sent, from a listener that may not ask.) A touch the
   * system took away was not heard at all, and left the key held.
   */
  const held = useRef(new Map<number, { code: number; label: string }>());

  const press = (event: React.PointerEvent<HTMLButtonElement>, code: number, label: string) => {
    if (event.button !== 0) return;
    // The key goes up where it went down, wherever the pointer has strayed to.
    event.currentTarget.setPointerCapture(event.pointerId);
    held.current.set(event.pointerId, { code, label });
    onKeyDown?.(code, label);
  };

  const release = (event: React.PointerEvent<HTMLButtonElement>) => {
    const key = held.current.get(event.pointerId);
    if (!key) return;
    held.current.delete(event.pointerId);
    onKeyUp?.(key.code, key.label);
  };

  /*
   * The key Enter or Space is holding. A key of the keypad is a button the
   * keyboard comes to, and it answered a pointer alone. It is held for as long
   * as the key is down (a trainer's monitor reads how long), once however the
   * key repeats, and let go if the focus leaves first.
   */
  const heldByKeyboard = useRef<{ code: number; label: string } | null>(null);
  const isPress = (event: React.KeyboardEvent) => event.key === "Enter" || event.key === " ";

  const pressByKeyboard = (event: React.KeyboardEvent, code: number, label: string) => {
    if (!isPress(event)) return;
    event.preventDefault();
    if (event.repeat || heldByKeyboard.current) return;
    heldByKeyboard.current = { code, label };
    onKeyDown?.(code, label);
  };

  const releaseByKeyboard = () => {
    const key = heldByKeyboard.current;
    if (!key) return;
    heldByKeyboard.current = null;
    onKeyUp?.(key.code, key.label);
  };

  return (
    <div
      style={{
        background: "#1a1a1a",
        padding: 24,
        borderRadius: 8,
        display: "inline-block",
      }}
    >
      <div style={{ marginBottom: 20, textAlign: "center" }}>
        <SevenSegmentSVG
          digits={displayDigits}
          digitCount={digitCount}
          color={segmentColor}
          darkColor={darkColor}
        />
      </div>
      <div
        style={{
          display: "grid",
          gridTemplateColumns: `repeat(${gridColumns}, 56px)`,
          gap: 6,
        }}
      >
        {keypadLabels.map((row, ri) =>
          row.map((label, ci) => {
            if (label === " ") {
              return <div key={`${ri}-${ci}`} />;
            }
            const extra = buttonStyle?.(label, ci);
            return (
              <button
                key={`${ri}-${ci}`}
                onPointerDown={(event) => press(event, keypadValues[ri][ci], label)}
                onPointerUp={release}
                onPointerCancel={release}
                onKeyDown={(event) => pressByKeyboard(event, keypadValues[ri][ci], label)}
                onKeyUp={(event) => isPress(event) && releaseByKeyboard()}
                onBlur={releaseByKeyboard}
                style={{
                  // A press is a press: no scrolling or zooming starts from a key.
                  touchAction: "none",
                  width: 56,
                  height: 36,
                  background: "#444",
                  color: "var(--text-primary)",
                  border: "1px solid #666",
                  borderRadius: 4,
                  fontSize: label.length > 2 ? 9 : 14,
                  fontFamily: "monospace",
                  cursor: "pointer",
                  ...extra,
                }}
              >
                {label}
              </button>
            );
          }),
        )}
      </div>
    </div>
  );
}
