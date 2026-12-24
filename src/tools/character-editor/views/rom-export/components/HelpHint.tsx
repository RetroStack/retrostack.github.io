/**
 * Help Hint
 *
 * The "i" beside an export option, which says what the option does. A button,
 * so that the keyboard reaches it and a screen reader hears its text; the
 * text shows while the pointer or the focus is on it, and for a tap on a
 * touch screen.
 *
 * @module tools/character-editor/views/rom-export/components/HelpHint
 */
"use client";

import { useId, type ReactNode } from "react";
import { InfoIcon } from "@/core/components/icons/StatusIcons";
import { Tooltip, type TooltipPosition } from "@/core/components/Tooltip";

export interface HelpHintProps {
  /** What the button is called: "About Filler Byte" */
  label: string;
  /** What it says */
  content: string | ReactNode;
  position?: TooltipPosition;
}

export function HelpHint({ label, content, position = "top" }: HelpHintProps) {
  const textId = useId();

  return (
    <Tooltip content={content} position={position} showOnTap>
      {/* The padding gives a finger 24px to hit; the margin gives the 10px back to the row. */}
      <button
        type="button"
        aria-label={label}
        aria-describedby={textId}
        className="-m-[5px] p-[5px] cursor-help text-gray-400 hover:text-gray-300"
      >
        <InfoIcon className="w-3.5 h-3.5" />
      </button>
      <span id={textId} className="sr-only">
        {content}
      </span>
    </Tooltip>
  );
}
