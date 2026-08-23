"use client";

import React from "react";

interface SevenSegmentSVGProps {
  digits: number[];
  digitCount?: number;
  color?: string;
  darkColor?: string;
}

// Segment bit mapping: bit 0=a(top), 1=b(top-right), 2=c(bottom-right),
// 3=d(bottom), 4=e(bottom-left), 5=f(top-left), 6=g(middle)

const DIGIT_WIDTH = 40;
const DIGIT_HEIGHT = 60;
const DIGIT_SPACING = 8;
const SEGMENT_THICKNESS = 4;

// Segment polygon points relative to a single digit origin.
// Each segment is defined as an array of [x, y] pairs.
const SEGMENTS: Record<string, [number, number][]> = {
  a: [ // top horizontal
    [6, 2], [10, 0], [30, 0], [34, 2], [30, 6], [10, 6],
  ],
  b: [ // top-right vertical
    [35, 4], [37, 8], [37, 26], [35, 28], [33, 26], [33, 8],
  ],
  c: [ // bottom-right vertical
    [35, 32], [37, 34], [37, 52], [35, 56], [33, 52], [33, 34],
  ],
  d: [ // bottom horizontal
    [6, 58], [10, 54], [30, 54], [34, 58], [30, 60], [10, 60],
  ],
  e: [ // bottom-left vertical
    [5, 32], [7, 34], [7, 52], [5, 56], [3, 52], [3, 34],
  ],
  f: [ // top-left vertical
    [5, 4], [7, 8], [7, 26], [5, 28], [3, 26], [3, 8],
  ],
  g: [ // middle horizontal
    [6, 30], [10, 27], [30, 27], [34, 30], [30, 33], [10, 33],
  ],
};

const SEGMENT_KEYS = ["a", "b", "c", "d", "e", "f", "g"];

export default function SevenSegmentSVG({
  digits,
  digitCount,
  color = "#ff0000",
  darkColor = "#330000",
}: SevenSegmentSVGProps) {
  const count = digitCount ?? digits.length;
  const totalWidth = count * (DIGIT_WIDTH + DIGIT_SPACING) - DIGIT_SPACING + 10;

  return (
    <svg
      width={totalWidth}
      height={DIGIT_HEIGHT + 10}
      viewBox={`0 0 ${totalWidth} ${DIGIT_HEIGHT + 10}`}
      xmlns="http://www.w3.org/2000/svg"
    >
      {Array.from({ length: count }, (_, i) => {
        const value = i < digits.length ? digits[i] : 0;
        const offsetX = i * (DIGIT_WIDTH + DIGIT_SPACING) + 5;
        const offsetY = 5;

        return (
          <g key={i} transform={`translate(${offsetX}, ${offsetY})`}>
            {SEGMENT_KEYS.map((seg, bit) => {
              const lit = (value >> bit) & 1;
              const points = SEGMENTS[seg]
                .map(([x, y]) => `${x},${y}`)
                .join(" ");
              return (
                <polygon
                  key={seg}
                  points={points}
                  fill={lit ? color : darkColor}
                />
              );
            })}
          </g>
        );
      })}
    </svg>
  );
}
