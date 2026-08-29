"use client";

import React from "react";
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
  onKeyDown?: (key: number) => void;
  onKeyUp?: (key: number) => void;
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
                onMouseDown={() => onKeyDown?.(keypadValues[ri][ci])}
                onMouseUp={() => onKeyUp?.(keypadValues[ri][ci])}
                onMouseLeave={() => onKeyUp?.(keypadValues[ri][ci])}
                onTouchStart={(e) => { e.preventDefault(); onKeyDown?.(keypadValues[ri][ci]); }}
                onTouchEnd={() => onKeyUp?.(keypadValues[ri][ci])}
                style={{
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
