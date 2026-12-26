"use client";

import { useId } from "react";
import { HelpHint } from "@/tools/character-editor/views/rom-export/components/HelpHint";

interface BaseAddressFieldProps {
  /** The address the image starts at; undefined for none, which is zero. */
  value: number | undefined;
  onChange: (value: number | undefined) => void;
}

/**
 * Where a layout's image starts in the machine's memory, in hex.
 *
 * It is for display: the last step's address map counts from it, and the
 * file is the same bytes whatever it is.
 */
export function BaseAddressField({ value, onChange }: BaseAddressFieldProps) {
  const id = useId();

  return (
    <div>
      <label htmlFor={id} className="flex items-center gap-1 text-xs text-gray-400 mb-1.5">
        Base Address
        <HelpHint label="About Base Address" content="Where the image starts in the machine's memory. It moves the addresses the last step's map shows, and no byte of the file." />
      </label>
      <div className="flex items-center">
        <span className="text-xs text-gray-400 mr-1">$</span>
        <input
          id={id}
          type="text"
          aria-label="Base address"
          inputMode="text"
          autoComplete="off"
          spellCheck={false}
          value={value ? value.toString(16).toUpperCase() : ""}
          onChange={(event) => {
            // Hex digits, as many as a 32-bit address has.
            const digits = event.target.value.replace(/[^0-9a-fA-F]/g, "").slice(0, 8);
            onChange(digits === "" ? undefined : parseInt(digits, 16) || undefined);
          }}
          placeholder="0000"
          className="w-28 px-2 py-1.5 bg-retro-dark border border-retro-grid/50 rounded text-sm text-white font-mono focus:outline-none focus:border-retro-cyan"
        />
      </div>
    </div>
  );
}
