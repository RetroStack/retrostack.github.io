/**
 * Character Info Slot Component
 *
 * Displays character-specific information in the editor header: where the
 * character is in the set, in decimal and in hex, and what that place is in
 * ASCII. The second is a reading of the place and not a fact about the
 * character: a set need not be in ASCII order, and index 0 of an Apple I ROM
 * is not NUL.
 *
 * @module tools/character-editor/views/edit/components/CharacterInfoSlot
 */
"use client";

import { getControlCharInfo, isPrintableAscii } from "@/tools/character-editor/lib/data/ascii";

export interface CharacterInfoSlotProps {
  /** Current character index (0-based) */
  characterIndex: number;
  /** Total number of characters */
  totalCharacters: number;
  /** Whether batch mode is active */
  batchMode?: boolean;
  /** Additional CSS classes */
  className?: string;
}

/**
 * Character information display for the editor header
 * Shows character position, ASCII value, and special character info
 */
export function CharacterInfoSlot({
  characterIndex,
  totalCharacters,
  batchMode = false,
  className = "",
}: CharacterInfoSlotProps) {
  // Check if character is printable ASCII (32-126) or control character
  const isPrintable = isPrintableAscii(characterIndex);
  const controlCharInfo = getControlCharInfo(characterIndex);
  const hex = characterIndex.toString(16).toUpperCase().padStart(2, "0");
  /** What this place is in ASCII, short and in full. */
  const ascii = isPrintable
    ? { short: `'${String.fromCharCode(characterIndex)}'`, full: `'${String.fromCharCode(characterIndex)}'` }
    : controlCharInfo
      ? { short: controlCharInfo.abbr, full: `${controlCharInfo.abbr} (${controlCharInfo.name})` }
      : null;

  return (
    <div className={`flex items-center gap-2 text-sm text-gray-400 ${className}`}>
      <span className="whitespace-nowrap">{`#${characterIndex} · 0x${hex} of ${totalCharacters}`}</span>
      {ascii && (
        <span
          className={`px-1.5 py-0.5 rounded text-xs ${isPrintable ? "bg-retro-purple/30 text-retro-cyan font-mono" : "bg-retro-pink/20 text-retro-pink"}`}
          title={`In ASCII this place is ${ascii.full}. The set may put another character here.`}
        >
          {`ASCII ${ascii.short}`}
        </span>
      )}
      {batchMode && (
        <span className="px-1.5 py-0.5 text-xs bg-retro-pink/20 text-retro-pink rounded">
          Batch
        </span>
      )}
    </div>
  );
}
