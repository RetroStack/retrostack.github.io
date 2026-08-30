/**
 * A Windows 95 push button.
 *
 * Not `@/core/components/Button`: that one is a neon-on-navy site control
 * built from design tokens, and this has to be grey, beveled and 11px MS Sans
 * Serif. Adopting it would mean overriding every single thing it expresses.
 *
 * @module core/screensaver/components/Win95Button
 */
"use client";

import type { ButtonHTMLAttributes } from "react";
import { WIN95 } from "@/core/screensaver/lib/palette";

export interface Win95ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  /** Renders the pressed bevel, for a toggle that is currently on. */
  active?: boolean;
}

export function Win95Button({ active = false, className = "", children, ...props }: Win95ButtonProps) {
  return (
    <button
      type="button"
      // `active:` handles the press, `active` the sticky toggled state; the
      // one-pixel offset is what makes a Win95 button feel like it moves.
      className={`win95 win95-raised focus-visible:win95-focus-ring min-w-[75px] px-3 py-1 select-none ${
        active ? "win95-pressed pt-[5px] pb-[3px] pl-[13px] pr-[11px]" : ""
      } active:win95-pressed disabled:text-[#808080] ${className}`}
      style={{ backgroundColor: WIN95.face, color: props.disabled ? WIN95.disabledText : WIN95.text }}
      {...props}
    >
      {children}
    </button>
  );
}
