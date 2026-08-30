/**
 * A title-bar caption button.
 *
 * The glyphs are SVG rather than Unicode characters. `_`, `□` and `✕` are at
 * the mercy of whatever font resolves from the MS Sans Serif stack: they sit
 * on the text baseline instead of centred in the button, and their weight and
 * size vary by platform. Windows 95 drew these as 16x14 bitmaps, so drawing
 * them as shapes on a pixel grid is both more faithful and more predictable.
 *
 * @module core/screensaver/components/Win95TitleButton
 */
"use client";

import type { ButtonHTMLAttributes } from "react";
import { WIN95 } from "@/core/screensaver/lib/palette";

export type Win95TitleGlyph = "minimise" | "maximise" | "close";

/** Drawn on a 10x10 grid with crisp edges, so nothing lands off-pixel. */
function Glyph({ glyph }: { glyph: Win95TitleGlyph }) {
  return (
    <svg
      width="10"
      height="10"
      viewBox="0 0 10 10"
      shapeRendering="crispEdges"
      fill="currentColor"
      aria-hidden="true"
      focusable="false"
    >
      {glyph === "minimise" && <rect x="1" y="7" width="6" height="2" />}
      {glyph === "maximise" && (
        <>
          {/* An outlined window with the thick title bar Win95 drew on it. */}
          <rect x="1" y="1" width="8" height="8" />
          <rect x="2" y="3" width="6" height="5" fill={WIN95.face} />
        </>
      )}
      {glyph === "close" && (
        // Two diagonals, stepped a pixel at a time rather than stroked, so the
        // X stays sharp at every scale.
        <>
          {[0, 1, 2, 3, 4, 5, 6].map((i) => (
            <rect key={`a${i}`} x={1 + i} y={1 + i} width="1" height="1" />
          ))}
          {[0, 1, 2, 3, 4, 5, 6].map((i) => (
            <rect key={`b${i}`} x={7 - i} y={1 + i} width="1" height="1" />
          ))}
          {[0, 1, 2, 3, 4, 5, 6].map((i) => (
            <rect key={`c${i}`} x={2 + i} y={1 + i} width="1" height="1" />
          ))}
          {[0, 1, 2, 3, 4, 5, 6].map((i) => (
            <rect key={`d${i}`} x={6 - i} y={1 + i} width="1" height="1" />
          ))}
        </>
      )}
    </svg>
  );
}

export interface Win95TitleButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  glyph: Win95TitleGlyph;
}

export function Win95TitleButton({ glyph, className = "", ...props }: Win95TitleButtonProps) {
  const disabled = props.disabled === true;

  return (
    <button
      type="button"
      className={`win95 win95-raised flex h-[16px] w-[18px] items-center justify-center p-0 ${
        disabled ? "cursor-default" : "active:win95-pressed"
      } ${className}`}
      style={{
        backgroundColor: WIN95.face,
        // A disabled caption glyph is drawn in the shadow grey, not black.
        // Without this the minimise and maximise buttons looked live even
        // though they were inert, which is worse than not having them.
        color: disabled ? WIN95.disabledText : WIN95.text,
      }}
      {...props}
    >
      <Glyph glyph={glyph} />
    </button>
  );
}
