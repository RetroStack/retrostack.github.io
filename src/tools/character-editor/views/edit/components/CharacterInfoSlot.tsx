/**
 * Character Info Slot Component
 *
 * Displays character-specific information in the editor header.
 * Shows character index, ASCII representation, and control character info.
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

  return (
    <div className={`flex items-center gap-2 text-sm text-gray-400 ${className}`}>
      <span className="whitespace-nowrap">
        Char <span className="text-retro-cyan">{characterIndex}</span>
        <span className="text-gray-400">/{totalCharacters}</span>
      </span>
      {isPrintable && (
        <span
          className="px-1.5 py-0.5 bg-retro-purple/30 text-retro-cyan rounded text-xs font-mono"
          title="Printable ASCII Character"
        >
          &apos;{String.fromCharCode(characterIndex)}&apos;
        </span>
      )}
      {controlCharInfo && (
        <span className="px-1.5 py-0.5 text-xs bg-retro-pink/20 text-retro-pink rounded">
          {controlCharInfo.abbr} ({controlCharInfo.name})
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
