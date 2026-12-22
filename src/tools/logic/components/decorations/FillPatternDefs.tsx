"use client";

/**
 * FillPatternDefs Component
 *
 * SVG pattern definitions for decoration fill patterns.
 * Include this component inside the SVG element to make patterns available.
 */

import { memo } from "react";
import type { FillPattern, StrokeStyle } from "@/tools/logic/lib/types";

/**
 * Get SVG stroke-dasharray for a given stroke style
 */
export function getStrokeDasharray(strokeStyle: StrokeStyle | undefined): string | undefined {
  switch (strokeStyle) {
    case "solid":
      return undefined;
    case "dashed":
      return "8,4";
    case "dotted":
      return "2,4";
    case "dash-dot":
      return "8,4,2,4";
    case "dash-dot-dot":
      return "8,4,2,4,2,4";
    default:
      return undefined;
  }
}

/**
 * The id of a pattern in a colour: letters, digits, `_` and `-` only, with
 * every other character of the colour as `_` and its code in hex.
 *
 * The colour went in through `encodeURIComponent`, which made `#ff0000` into
 * `%23ff0000` in the id and in the `url()` that names it. A browser decodes
 * the fragment of a `url()` before it looks the id up, so Chromium and
 * Firefox looked for an id with `#` in it and painted no fill.
 */
function getPatternId(pattern: FillPattern, color: string): string {
  const token = color.replace(/[^A-Za-z0-9]/g, (char) => `_${char.charCodeAt(0).toString(16).padStart(2, "0")}`);
  return `pattern-${pattern}-${token}`;
}

/**
 * Get SVG fill value for a given fill pattern
 * @param pattern - The fill pattern type
 * @param fillColor - The fill color to use
 * @returns The fill attribute value (solid color or pattern URL)
 */
export function getFillValue(
  pattern: FillPattern | undefined,
  fillColor: string | undefined
): string | undefined {
  if (!fillColor) return undefined;
  if (!pattern || pattern === "solid") return fillColor;

  return `url(#${getPatternId(pattern, fillColor)})`;
}

export interface FillPatternDefsProps {
  /** Colors used by decorations that need patterns */
  colors: string[];
}

function FillPatternDefsImpl({ colors }: FillPatternDefsProps) {
  // Only render patterns for provided colors
  const uniqueColors = [...new Set(colors)];

  return (
    <defs>
      {uniqueColors.map((color) => (
        <PatternGroup key={color} color={color} />
      ))}
    </defs>
  );
}

/**
 * All patterns for a single color
 */
function PatternGroup({ color }: { color: string }) {
  return (
    <>
      {/* Diagonal Lines Pattern */}
      <pattern
        id={getPatternId("diagonal-lines", color)}
        patternUnits="userSpaceOnUse"
        width="8"
        height="8"
      >
        <rect width="8" height="8" fill="transparent" />
        <line x1="0" y1="8" x2="8" y2="0" stroke={color} strokeWidth="1.5" />
      </pattern>

      {/* Cross Hatch Pattern */}
      <pattern
        id={getPatternId("cross-hatch", color)}
        patternUnits="userSpaceOnUse"
        width="8"
        height="8"
      >
        <rect width="8" height="8" fill="transparent" />
        <line x1="0" y1="8" x2="8" y2="0" stroke={color} strokeWidth="1" />
        <line x1="0" y1="0" x2="8" y2="8" stroke={color} strokeWidth="1" />
      </pattern>

      {/* Horizontal Lines Pattern */}
      <pattern
        id={getPatternId("horizontal-lines", color)}
        patternUnits="userSpaceOnUse"
        width="8"
        height="8"
      >
        <rect width="8" height="8" fill="transparent" />
        <line x1="0" y1="4" x2="8" y2="4" stroke={color} strokeWidth="1.5" />
      </pattern>

      {/* Vertical Lines Pattern */}
      <pattern
        id={getPatternId("vertical-lines", color)}
        patternUnits="userSpaceOnUse"
        width="8"
        height="8"
      >
        <rect width="8" height="8" fill="transparent" />
        <line x1="4" y1="0" x2="4" y2="8" stroke={color} strokeWidth="1.5" />
      </pattern>

      {/* Dots Pattern */}
      <pattern
        id={getPatternId("dots", color)}
        patternUnits="userSpaceOnUse"
        width="8"
        height="8"
      >
        <rect width="8" height="8" fill="transparent" />
        <circle cx="4" cy="4" r="1.5" fill={color} />
      </pattern>
    </>
  );
}

export const FillPatternDefs = memo(FillPatternDefsImpl);
FillPatternDefs.displayName = "FillPatternDefs";
