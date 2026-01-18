"use client";

import { useMemo, useCallback } from "react";
import { useDropdown } from "@/hooks/useDropdown";
import { Tooltip } from "@/components/ui/Tooltip";
import type { LayoutMode, RomEntry } from "@/lib/character-editor/exports/multi";
import { LAYOUT_MODE_INFO, isModeAvailable } from "@/lib/character-editor/exports/multi";

interface ModeSelectorProps {
  mode: LayoutMode;
  onModeChange: (mode: LayoutMode) => void;
  roms: RomEntry[];
}

/**
 * Mode icon components - small SVG diagrams representing each layout mode
 */
const ModeIcons: Record<LayoutMode, React.ReactNode> = {
  pack: (
    <svg viewBox="0 0 32 20" className="w-8 h-5">
      {/* Three blocks packed together */}
      <rect x="1" y="2" width="8" height="16" rx="1" className="fill-retro-cyan/60" />
      <rect x="10" y="2" width="10" height="16" rx="1" className="fill-retro-pink/60" />
      <rect x="21" y="2" width="10" height="16" rx="1" className="fill-retro-amber/60" />
    </svg>
  ),
  slot: (
    <svg viewBox="0 0 32 20" className="w-8 h-5">
      {/* Fixed-size slots with gaps */}
      <rect x="1" y="2" width="9" height="16" rx="1" className="fill-retro-cyan/60" />
      <rect x="11" y="2" width="9" height="10" rx="1" className="fill-retro-pink/60" />
      <rect x="11" y="13" width="9" height="5" rx="1" className="fill-gray-600/50" strokeDasharray="2" stroke="gray" strokeWidth="0.5" />
      <rect x="21" y="2" width="9" height="16" rx="1" className="fill-retro-amber/60" />
    </svg>
  ),
  "page-aligned": (
    <svg viewBox="0 0 32 20" className="w-8 h-5">
      {/* Blocks with alignment padding */}
      <rect x="1" y="2" width="7" height="16" rx="1" className="fill-retro-cyan/60" />
      <rect x="8" y="2" width="2" height="16" rx="0.5" className="fill-gray-600/30" strokeDasharray="1" stroke="gray" strokeWidth="0.5" />
      <rect x="11" y="2" width="9" height="16" rx="1" className="fill-retro-pink/60" />
      <rect x="21" y="2" width="6" height="16" rx="1" className="fill-retro-amber/60" />
      <rect x="27" y="2" width="4" height="16" rx="0.5" className="fill-gray-600/30" strokeDasharray="1" stroke="gray" strokeWidth="0.5" />
    </svg>
  ),
  banked: (
    <svg viewBox="0 0 32 20" className="w-8 h-5">
      {/* Header + banks */}
      <rect x="1" y="2" width="4" height="16" rx="1" className="fill-retro-violet/60" />
      <text x="3" y="12" fontSize="6" className="fill-white" textAnchor="middle">H</text>
      <rect x="6" y="2" width="8" height="16" rx="1" className="fill-retro-cyan/60" />
      <rect x="15" y="2" width="8" height="16" rx="1" className="fill-retro-pink/60" />
      <rect x="24" y="2" width="7" height="16" rx="1" className="fill-retro-amber/60" />
    </svg>
  ),
  interleaved: (
    <svg viewBox="0 0 32 20" className="w-8 h-5">
      {/* Interleaved pattern */}
      {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => (
        <rect
          key={i}
          x={1 + i * 3.8}
          y="2"
          width="3.5"
          height="16"
          rx="0.5"
          className={i % 2 === 0 ? "fill-retro-cyan/60" : "fill-retro-pink/60"}
        />
      ))}
    </svg>
  ),
  mirrored: (
    <svg viewBox="0 0 32 20" className="w-8 h-5">
      {/* Repeated/mirrored blocks */}
      <rect x="1" y="2" width="7" height="16" rx="1" className="fill-retro-cyan/60" />
      <rect x="9" y="2" width="7" height="16" rx="1" className="fill-retro-cyan/40" />
      <rect x="17" y="2" width="7" height="16" rx="1" className="fill-retro-cyan/25" />
      <rect x="25" y="2" width="6" height="16" rx="1" className="fill-retro-cyan/15" />
      {/* Mirror indicators */}
      <text x="4.5" y="12" fontSize="5" className="fill-white" textAnchor="middle">1</text>
      <text x="12.5" y="12" fontSize="5" className="fill-white/70" textAnchor="middle">2</text>
      <text x="20.5" y="12" fontSize="5" className="fill-white/50" textAnchor="middle">3</text>
    </svg>
  ),
  split: (
    <svg viewBox="0 0 32 20" className="w-8 h-5">
      {/* Input word splitting into high/low */}
      <rect x="1" y="6" width="8" height="8" rx="1" className="fill-gray-500/50" />
      <rect x="1" y="6" width="4" height="8" rx="1" className="fill-retro-pink/60" />
      <rect x="5" y="6" width="4" height="8" rx="1" className="fill-retro-cyan/60" />
      {/* Arrow */}
      <path d="M11 10 L14 10" stroke="gray" strokeWidth="1" />
      <path d="M13 8 L15 10 L13 12" stroke="gray" strokeWidth="1" fill="none" />
      {/* Split sections */}
      <rect x="17" y="2" width="6" height="16" rx="1" className="fill-retro-pink/60" />
      <rect x="25" y="2" width="6" height="16" rx="1" className="fill-retro-cyan/60" />
      <text x="20" y="12" fontSize="5" className="fill-white" textAnchor="middle">H</text>
      <text x="28" y="12" fontSize="5" className="fill-white" textAnchor="middle">L</text>
    </svg>
  ),
};

/**
 * Detailed descriptions for tooltips
 */
const ModeDescriptions: Record<LayoutMode, { short: string; long: string; useCase: string }> = {
  pack: {
    short: "Sequential concatenation",
    long: "ROMs are placed one after another with no padding or gaps. The total size equals the sum of all ROM sizes.",
    useCase: "Use when you need a simple combined ROM without specific addressing requirements.",
  },
  slot: {
    short: "Fixed-size slots with addressing",
    long: "Each ROM occupies a fixed-size slot. Smaller ROMs are padded with filler bytes. Supports address-based ROM selection via LSB/MSB bit ordering.",
    useCase: "Use for hardware that selects ROMs via address lines (e.g., multi-game cartridges).",
  },
  "page-aligned": {
    short: "Align to page boundaries",
    long: "Each ROM is padded to align to the next page boundary. Unlike Slot mode, ROMs can span multiple pages.",
    useCase: "Use when hardware requires page-aligned data but ROMs may be larger than a single page.",
  },
  banked: {
    short: "Bank-switched ROMs",
    long: "Creates a banked ROM image with optional header containing bank information. Each ROM occupies one bank of fixed size.",
    useCase: "Use for bank-switched systems that need metadata about the bank structure.",
  },
  interleaved: {
    short: "Alternate bytes between ROMs",
    long: "Bytes (or words/dwords) from each ROM are interleaved in sequence. Useful for systems with parallel ROM chips.",
    useCase: "Use when replacing a single wide ROM with multiple narrow ROMs (e.g., 16-bit data split across two 8-bit ROMs).",
  },
  mirrored: {
    short: "Repeat ROM to fill size",
    long: "A single ROM is repeated multiple times to fill a target size. The target size is typically a power of 2.",
    useCase: "Use to fill unused address space with copies of a smaller ROM for address decoding compatibility.",
  },
  split: {
    short: "Separate high/low bytes",
    long: "Splits word-sized data into separate sections. For 16-bit: creates high-byte and low-byte sections. For 32-bit: creates four byte sections.",
    useCase: "Use when programming separate ROM chips for high and low bytes of a word-addressed system.",
  },
};

/**
 * Mode selector dropdown with graphical representations and tooltips
 */
export function ModeSelector({ mode, onModeChange, roms }: ModeSelectorProps) {
  const { ref: dropdownRef, isOpen, toggle, close } = useDropdown<HTMLDivElement>();

  // Calculate mode availability based on ROM count
  const modeAvailability = useMemo(() => {
    const allModes: LayoutMode[] = [
      "pack",
      "slot",
      "page-aligned",
      "banked",
      "interleaved",
      "mirrored",
      "split",
    ];
    return allModes.reduce(
      (acc, m) => {
        acc[m] = isModeAvailable(roms, m);
        return acc;
      },
      {} as Record<LayoutMode, { available: boolean; reason?: string }>
    );
  }, [roms]);

  // Group modes by category
  const arrangementModes: LayoutMode[] = ["pack", "slot", "page-aligned", "banked"];
  const transformModes: LayoutMode[] = ["interleaved", "mirrored", "split"];

  const handleSelect = useCallback(
    (selectedMode: LayoutMode) => {
      if (modeAvailability[selectedMode].available) {
        onModeChange(selectedMode);
        close();
      }
    },
    [modeAvailability, onModeChange, close]
  );

  const selectedInfo = LAYOUT_MODE_INFO[mode];
  const selectedDesc = ModeDescriptions[mode];

  return (
    <div>
      <label className="flex items-center gap-1 text-xs text-gray-400 mb-1.5">
        Layout Mode
      </label>

      {/* Custom dropdown with graphical options */}
      <div className="relative" ref={dropdownRef}>
        {/* Trigger button showing selected mode with icon */}
        <button
          type="button"
          onClick={toggle}
          className={`
            flex items-center gap-3 w-full px-3 py-2
            bg-retro-navy/50 border rounded text-sm text-left
            transition-colors
            ${isOpen ? "border-retro-cyan" : "border-retro-grid/50 hover:border-retro-grid"}
          `}
          aria-expanded={isOpen}
          aria-haspopup="listbox"
          aria-label="Layout mode"
        >
          {/* Selected mode icon */}
          <div className="flex-shrink-0">{ModeIcons[mode]}</div>

          {/* Selected mode info */}
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2">
              <span className="text-gray-200 font-medium">{selectedInfo.name}</span>
              {selectedInfo.category === "transform" && (
                <span className="text-[9px] px-1 py-0.5 bg-retro-pink/20 text-retro-pink rounded">
                  Transform
                </span>
              )}
            </div>
            <div className="text-[10px] text-gray-500 truncate">{selectedDesc.short}</div>
          </div>

          {/* Dropdown arrow */}
          <svg
            className={`w-4 h-4 flex-shrink-0 text-gray-400 transition-transform ${isOpen ? "rotate-180" : ""}`}
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
          </svg>
        </button>

        {/* Dropdown panel */}
        {isOpen && (
          <div className="absolute z-50 w-full mt-1 bg-retro-navy border border-retro-grid/50 rounded-lg shadow-xl overflow-hidden">
            <div className="max-h-[400px] overflow-y-auto">
              {/* Arrangement Modes */}
              <div className="px-2 py-1.5 text-[10px] font-medium text-retro-cyan bg-retro-dark/50 border-b border-retro-grid/30">
                Arrangement Modes
              </div>
              {arrangementModes.map((m) => (
                <ModeOption
                  key={m}
                  mode={m}
                  isSelected={m === mode}
                  isAvailable={modeAvailability[m].available}
                  unavailableReason={modeAvailability[m].reason}
                  onSelect={handleSelect}
                />
              ))}

              {/* Transform Modes */}
              <div className="px-2 py-1.5 text-[10px] font-medium text-retro-pink bg-retro-dark/50 border-b border-retro-grid/30 border-t border-retro-grid/30">
                Transform Modes
              </div>
              {transformModes.map((m) => (
                <ModeOption
                  key={m}
                  mode={m}
                  isSelected={m === mode}
                  isAvailable={modeAvailability[m].available}
                  unavailableReason={modeAvailability[m].reason}
                  onSelect={handleSelect}
                />
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Selected mode description */}
      <p className="text-[10px] text-gray-500 mt-1.5">{selectedDesc.short}</p>
    </div>
  );
}

/**
 * Individual mode option with icon and tooltip
 */
interface ModeOptionProps {
  mode: LayoutMode;
  isSelected: boolean;
  isAvailable: boolean;
  unavailableReason?: string;
  onSelect: (mode: LayoutMode) => void;
}

function ModeOption({ mode, isSelected, isAvailable, unavailableReason, onSelect }: ModeOptionProps) {
  const info = LAYOUT_MODE_INFO[mode];
  const desc = ModeDescriptions[mode];

  const content = (
    <button
      type="button"
      onClick={() => isAvailable && onSelect(mode)}
      disabled={!isAvailable}
      className={`
        w-full flex items-center gap-3 px-3 py-2.5 text-left
        transition-colors
        ${!isAvailable ? "opacity-40 cursor-not-allowed" : "cursor-pointer"}
        ${isSelected
          ? "bg-retro-cyan/10"
          : isAvailable
            ? "hover:bg-retro-purple/20"
            : ""
        }
      `}
      role="option"
      aria-selected={isSelected}
      aria-disabled={!isAvailable}
    >
      {/* Checkmark column */}
      <span className="w-4 h-4 flex items-center justify-center flex-shrink-0">
        {isSelected && (
          <svg className="w-4 h-4 text-retro-cyan" fill="currentColor" viewBox="0 0 24 24">
            <path d="M9 16.17L4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41L9 16.17z" />
          </svg>
        )}
      </span>

      {/* Mode icon */}
      <div className="flex-shrink-0">{ModeIcons[mode]}</div>

      {/* Mode info */}
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2">
          <span className={`font-medium ${isSelected ? "text-retro-cyan" : isAvailable ? "text-gray-200" : "text-gray-500"}`}>
            {info.name}
          </span>
        </div>
        <div className="text-[10px] text-gray-500">
          {isAvailable ? desc.short : unavailableReason}
        </div>
      </div>
    </button>
  );

  // Wrap with tooltip if available
  if (isAvailable) {
    return (
      <Tooltip
        content={
          <div className="space-y-2 text-xs max-w-[280px]">
            <div className="font-medium text-white">{info.name}</div>
            <div className="text-gray-300">{desc.long}</div>
            <div className="pt-1 border-t border-gray-700">
              <span className="text-retro-cyan">Use case:</span>{" "}
              <span className="text-gray-400">{desc.useCase}</span>
            </div>
          </div>
        }
        position="right"
        delay={300}
      >
        {content}
      </Tooltip>
    );
  }

  return content;
}
