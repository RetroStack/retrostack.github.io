"use client";

import { useMemo, useCallback } from "react";
import { useDropdown } from "@/core/hooks/useDropdown";
import { Tooltip } from "@/core/components/Tooltip";
import type { RomEntry } from "@/tools/character-editor/lib/export/multi";
import type { LayoutMode } from "@/tools/character-editor/lib/export/multiTypes";
import { LAYOUT_MODE_INFO } from "@/tools/character-editor/lib/export/multiTypes";
import { isModeAvailable } from "@/tools/character-editor/lib/export/multiValidation";
import { ChevronDownIcon } from "@/core/components/icons/NavigationIcons";
import { CheckmarkIcon } from "@/core/components/icons/StatusIcons";
import { ModeIcons } from "@/tools/character-editor/views/rom-export/components/modeDiagrams";

interface ModeSelectorProps {
  mode: LayoutMode;
  onModeChange: (mode: LayoutMode) => void;
  roms: RomEntry[];
}

/**
 * Large diagram components for tooltips
 */
const LargeDiagrams: Record<LayoutMode, React.ReactNode> = {
  pack: (
    <svg viewBox="0 0 200 60" className="w-full h-16">
      {/* Three blocks tightly packed */}
      <rect x="5" y="10" width="70" height="40" rx="2" className="fill-retro-cyan/70" />
      <text x="40" y="35" fontSize="12" className="fill-white font-medium" textAnchor="middle">
        ROM A (2KB)
      </text>
      <rect x="75" y="10" width="45" height="40" rx="2" className="fill-retro-pink/70" />
      <text x="97.5" y="35" fontSize="12" className="fill-white font-medium" textAnchor="middle">
        ROM B
      </text>
      <rect x="120" y="10" width="75" height="40" rx="2" className="fill-retro-amber/70" />
      <text x="157.5" y="35" fontSize="12" className="fill-white font-medium" textAnchor="middle">
        ROM C (3KB)
      </text>
      {/* No gaps indicator */}
      <text x="100" y="58" fontSize="8" className="fill-gray-400" textAnchor="middle">
        No gaps between ROMs
      </text>
    </svg>
  ),
  slot: (
    <svg viewBox="0 0 200 70" className="w-full h-20">
      {/* Slot boundaries */}
      <line x1="5" y1="5" x2="5" y2="50" stroke="#4B5563" strokeWidth="1" />
      <line x1="65" y1="5" x2="65" y2="50" stroke="#4B5563" strokeWidth="1" strokeDasharray="3" />
      <line x1="125" y1="5" x2="125" y2="50" stroke="#4B5563" strokeWidth="1" strokeDasharray="3" />
      <line x1="185" y1="5" x2="185" y2="50" stroke="#4B5563" strokeWidth="1" />
      {/* Slot labels */}
      <text x="35" y="8" fontSize="8" className="fill-gray-500" textAnchor="middle">
        2KB Slot
      </text>
      <text x="95" y="8" fontSize="8" className="fill-gray-500" textAnchor="middle">
        2KB Slot
      </text>
      <text x="155" y="8" fontSize="8" className="fill-gray-500" textAnchor="middle">
        2KB Slot
      </text>
      {/* ROM A - full slot */}
      <rect x="8" y="12" width="54" height="35" rx="2" className="fill-retro-cyan/70" />
      <text x="35" y="33" fontSize="10" className="fill-white font-medium" textAnchor="middle">
        ROM A
      </text>
      {/* ROM B - partial with filler */}
      <rect x="68" y="12" width="54" height="22" rx="2" className="fill-retro-pink/70" />
      <text x="95" y="26" fontSize="10" className="fill-white font-medium" textAnchor="middle">
        ROM B
      </text>
      <rect
        x="68"
        y="34"
        width="54"
        height="13"
        rx="2"
        className="fill-gray-600/50"
        strokeDasharray="4"
        stroke="#6B7280"
        strokeWidth="1"
      />
      <text x="95" y="43" fontSize="8" className="fill-gray-400" textAnchor="middle">
        Filler
      </text>
      {/* ROM C - full slot */}
      <rect x="128" y="12" width="54" height="35" rx="2" className="fill-retro-amber/70" />
      <text x="155" y="33" fontSize="10" className="fill-white font-medium" textAnchor="middle">
        ROM C
      </text>
      {/* Description */}
      <text x="100" y="62" fontSize="8" className="fill-gray-400" textAnchor="middle">
        Fixed-size slots, smaller ROMs padded with filler
      </text>
    </svg>
  ),
  "page-aligned": (
    <svg viewBox="0 0 200 70" className="w-full h-20">
      {/* Page boundaries */}
      {[0, 50, 100, 150, 200].map((x) => (
        <line key={x} x1={x} y1="5" x2={x} y2="50" stroke="#00f5ff" strokeWidth="0.5" strokeDasharray="2,3" />
      ))}
      {/* Page labels */}
      <text x="25" y="8" fontSize="7" className="fill-retro-cyan/60" textAnchor="middle">
        Page 0
      </text>
      <text x="75" y="8" fontSize="7" className="fill-retro-cyan/60" textAnchor="middle">
        Page 1
      </text>
      <text x="125" y="8" fontSize="7" className="fill-retro-cyan/60" textAnchor="middle">
        Page 2
      </text>
      <text x="175" y="8" fontSize="7" className="fill-retro-cyan/60" textAnchor="middle">
        Page 3
      </text>
      {/* ROM A with padding to boundary */}
      <rect x="3" y="12" width="35" height="35" rx="2" className="fill-retro-cyan/70" />
      <text x="20" y="33" fontSize="9" className="fill-white font-medium" textAnchor="middle">
        A
      </text>
      <rect
        x="38"
        y="12"
        width="12"
        height="35"
        rx="1"
        className="fill-gray-600/40"
        strokeDasharray="3"
        stroke="#6B7280"
        strokeWidth="0.5"
      />
      {/* ROM B spans into next page */}
      <rect x="53" y="12" width="42" height="35" rx="2" className="fill-retro-pink/70" />
      <text x="74" y="33" fontSize="9" className="fill-white font-medium" textAnchor="middle">
        B
      </text>
      <rect x="95" y="12" width="5" height="35" rx="1" className="fill-gray-600/40" />
      {/* ROM C */}
      <rect x="103" y="12" width="38" height="35" rx="2" className="fill-retro-amber/70" />
      <text x="122" y="33" fontSize="9" className="fill-white font-medium" textAnchor="middle">
        C
      </text>
      <rect
        x="141"
        y="12"
        width="9"
        height="35"
        rx="1"
        className="fill-gray-600/40"
        strokeDasharray="3"
        stroke="#6B7280"
        strokeWidth="0.5"
      />
      {/* Description */}
      <text x="100" y="62" fontSize="8" className="fill-gray-400" textAnchor="middle">
        Each ROM padded to next page boundary
      </text>
    </svg>
  ),
  banked: (
    <svg viewBox="0 0 200 70" className="w-full h-20">
      {/* Header */}
      <rect x="5" y="12" width="25" height="40" rx="2" className="fill-retro-violet/80" />
      <text x="17.5" y="28" fontSize="8" className="fill-white/80" textAnchor="middle">
        Header
      </text>
      <text x="17.5" y="40" fontSize="7" className="fill-white/60" textAnchor="middle">
        (info)
      </text>
      {/* Bank separator */}
      <line x1="30" y1="10" x2="30" y2="55" stroke="#9d4edd" strokeWidth="1" />
      {/* Banks */}
      <rect x="33" y="12" width="50" height="40" rx="2" className="fill-retro-cyan/70" />
      <text x="58" y="28" fontSize="8" className="fill-white/60" textAnchor="middle">
        Bank 0
      </text>
      <text x="58" y="40" fontSize="10" className="fill-white font-medium" textAnchor="middle">
        ROM A
      </text>
      <rect x="86" y="12" width="50" height="40" rx="2" className="fill-retro-pink/70" />
      <text x="111" y="28" fontSize="8" className="fill-white/60" textAnchor="middle">
        Bank 1
      </text>
      <text x="111" y="40" fontSize="10" className="fill-white font-medium" textAnchor="middle">
        ROM B
      </text>
      <rect x="139" y="12" width="50" height="40" rx="2" className="fill-retro-amber/70" />
      <text x="164" y="28" fontSize="8" className="fill-white/60" textAnchor="middle">
        Bank 2
      </text>
      <text x="164" y="40" fontSize="10" className="fill-white font-medium" textAnchor="middle">
        ROM C
      </text>
      {/* Description */}
      <text x="100" y="62" fontSize="8" className="fill-gray-400" textAnchor="middle">
        Optional header + fixed-size banks
      </text>
    </svg>
  ),
  interleaved: (
    <svg viewBox="0 0 200 80" className="w-full h-24">
      {/* Input ROMs */}
      <text x="30" y="12" fontSize="8" className="fill-gray-400" textAnchor="middle">
        Input:
      </text>
      <rect x="5" y="16" width="50" height="20" rx="2" className="fill-retro-cyan/70" />
      <text x="30" y="30" fontSize="10" className="fill-white font-medium" textAnchor="middle">
        ROM A: A0 A1 A2
      </text>
      <rect x="60" y="16" width="50" height="20" rx="2" className="fill-retro-pink/70" />
      <text x="85" y="30" fontSize="10" className="fill-white font-medium" textAnchor="middle">
        ROM B: B0 B1 B2
      </text>
      {/* Arrow */}
      <path d="M60 45 L100 45" stroke="#9CA3AF" strokeWidth="1.5" />
      <path d="M95 42 L100 45 L95 48" stroke="#9CA3AF" strokeWidth="1.5" fill="none" />
      {/* Output interleaved */}
      <text x="145" y="42" fontSize="8" className="fill-gray-400" textAnchor="middle">
        Output:
      </text>
      <g transform="translate(115, 50)">
        <rect x="0" y="0" width="12" height="20" rx="1" className="fill-retro-cyan/70" />
        <text x="6" y="14" fontSize="7" className="fill-white" textAnchor="middle">
          A0
        </text>
        <rect x="13" y="0" width="12" height="20" rx="1" className="fill-retro-pink/70" />
        <text x="19" y="14" fontSize="7" className="fill-white" textAnchor="middle">
          B0
        </text>
        <rect x="26" y="0" width="12" height="20" rx="1" className="fill-retro-cyan/70" />
        <text x="32" y="14" fontSize="7" className="fill-white" textAnchor="middle">
          A1
        </text>
        <rect x="39" y="0" width="12" height="20" rx="1" className="fill-retro-pink/70" />
        <text x="45" y="14" fontSize="7" className="fill-white" textAnchor="middle">
          B1
        </text>
        <rect x="52" y="0" width="12" height="20" rx="1" className="fill-retro-cyan/70" />
        <text x="58" y="14" fontSize="7" className="fill-white" textAnchor="middle">
          A2
        </text>
        <rect x="65" y="0" width="12" height="20" rx="1" className="fill-retro-pink/70" />
        <text x="71" y="14" fontSize="7" className="fill-white" textAnchor="middle">
          B2
        </text>
      </g>
      {/* Description */}
      <text x="100" y="78" fontSize="8" className="fill-gray-400" textAnchor="middle">
        Bytes alternate: A0 B0 A1 B1 A2 B2...
      </text>
    </svg>
  ),
  mirrored: (
    <svg viewBox="0 0 200 70" className="w-full h-20">
      {/* Original ROM */}
      <rect x="5" y="15" width="35" height="35" rx="2" className="fill-retro-cyan/80" />
      <text x="22.5" y="30" fontSize="8" className="fill-white/70" textAnchor="middle">
        Original
      </text>
      <text x="22.5" y="42" fontSize="10" className="fill-white font-bold" textAnchor="middle">
        ROM
      </text>
      {/* Arrows */}
      <path d="M45 32 L55 32" stroke="#00f5ff" strokeWidth="1.5" />
      <path d="M52 29 L56 32 L52 35" stroke="#00f5ff" strokeWidth="1.5" fill="none" />
      {/* Copies */}
      <rect x="60" y="15" width="35" height="35" rx="2" className="fill-retro-cyan/50" />
      <text x="77.5" y="36" fontSize="10" className="fill-white/70 font-medium" textAnchor="middle">
        Copy 1
      </text>
      <rect x="100" y="15" width="35" height="35" rx="2" className="fill-retro-cyan/35" />
      <text x="117.5" y="36" fontSize="10" className="fill-white/50 font-medium" textAnchor="middle">
        Copy 2
      </text>
      <rect x="140" y="15" width="35" height="35" rx="2" className="fill-retro-cyan/20" />
      <text x="157.5" y="36" fontSize="10" className="fill-white/40 font-medium" textAnchor="middle">
        Copy 3
      </text>
      <text x="185" y="36" fontSize="12" className="fill-gray-500">
        ...
      </text>
      {/* Size labels */}
      <text x="22.5" y="58" fontSize="7" className="fill-gray-500" textAnchor="middle">
        1KB
      </text>
      <path d="M5 55 L190 55" stroke="#4B5563" strokeWidth="0.5" strokeDasharray="2" />
      <text x="100" y="65" fontSize="8" className="fill-gray-400" textAnchor="middle">
        Fills to target size (e.g., 4KB)
      </text>
    </svg>
  ),
  split: (
    <svg viewBox="0 0 200 80" className="w-full h-24">
      {/* Input word */}
      <text x="40" y="12" fontSize="8" className="fill-gray-400" textAnchor="middle">
        Input (16-bit words):
      </text>
      <g transform="translate(10, 16)">
        <rect x="0" y="0" width="60" height="25" rx="2" className="fill-gray-600/40" stroke="#6B7280" strokeWidth="1" />
        <rect x="0" y="0" width="30" height="25" rx="2" className="fill-retro-pink/70" />
        <text x="15" y="16" fontSize="9" className="fill-white font-medium" textAnchor="middle">
          High
        </text>
        <rect x="30" y="0" width="30" height="25" rx="2" className="fill-retro-cyan/70" />
        <text x="45" y="16" fontSize="9" className="fill-white font-medium" textAnchor="middle">
          Low
        </text>
      </g>
      {/* Arrow splitting */}
      <path d="M75 28 L95 28" stroke="#9CA3AF" strokeWidth="1.5" />
      <path d="M95 28 L115 15" stroke="#9CA3AF" strokeWidth="1.5" />
      <path d="M95 28 L115 55" stroke="#9CA3AF" strokeWidth="1.5" />
      <path d="M112 12 L118 15 L112 18" stroke="#9CA3AF" strokeWidth="1" fill="none" />
      <path d="M112 52 L118 55 L112 58" stroke="#9CA3AF" strokeWidth="1" fill="none" />
      {/* Output sections */}
      <text x="155" y="8" fontSize="8" className="fill-gray-400" textAnchor="middle">
        Output:
      </text>
      <rect x="120" y="12" width="70" height="20" rx="2" className="fill-retro-pink/70" />
      <text x="155" y="26" fontSize="10" className="fill-white font-medium" textAnchor="middle">
        All High Bytes
      </text>
      <rect x="120" y="48" width="70" height="20" rx="2" className="fill-retro-cyan/70" />
      <text x="155" y="62" fontSize="10" className="fill-white font-medium" textAnchor="middle">
        All Low Bytes
      </text>
      {/* Description */}
      <text x="100" y="78" fontSize="8" className="fill-gray-400" textAnchor="middle">
        Separates bytes for dual ROM chips
      </text>
    </svg>
  ),
};

/**
 * Mode selector dropdown with graphical representations and tooltips
 */
export function ModeSelector({ mode, onModeChange, roms }: ModeSelectorProps) {
  const { ref: dropdownRef, isOpen, toggle, close } = useDropdown<HTMLDivElement>();

  // Calculate mode availability based on ROM count
  const modeAvailability = useMemo(() => {
    const allModes: LayoutMode[] = ["pack", "slot", "page-aligned", "banked", "interleaved", "mirrored", "split"];
    return allModes.reduce(
      (acc, m) => {
        acc[m] = isModeAvailable(roms, m);
        return acc;
      },
      {} as Record<LayoutMode, { available: boolean; reason?: string }>,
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
    [modeAvailability, onModeChange, close],
  );

  const selectedInfo = LAYOUT_MODE_INFO[mode];

  return (
    <div>
      <label className="flex items-center gap-1 text-xs text-gray-400 mb-1.5">Layout Mode</label>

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
                <span className="text-[9px] px-1 py-0.5 bg-retro-pink/20 text-retro-pink rounded">Transform</span>
              )}
            </div>
            <div className="text-[10px] text-gray-400 truncate">{selectedInfo.short}</div>
          </div>

          {/* Dropdown arrow */}
          <ChevronDownIcon className={`w-4 h-4 flex-shrink-0 text-gray-400 transition-transform ${isOpen ? "rotate-180" : ""}`} />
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
      <p className="text-[10px] text-gray-400 mt-1.5">{selectedInfo.short}</p>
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

  const content = (
    <button
      type="button"
      onClick={() => isAvailable && onSelect(mode)}
      disabled={!isAvailable}
      className={`
        w-full flex items-center gap-3 px-3 py-2.5 text-left
        transition-colors
        ${!isAvailable ? "opacity-40 cursor-not-allowed" : "cursor-pointer"}
        ${isSelected ? "bg-retro-cyan/10" : isAvailable ? "hover:bg-retro-purple/20" : ""}
      `}
      role="option"
      aria-selected={isSelected}
      aria-disabled={!isAvailable}
    >
      {/* Checkmark column */}
      <span className="w-4 h-4 flex items-center justify-center flex-shrink-0">
        {isSelected && (
          <CheckmarkIcon className="w-4 h-4 text-retro-cyan" />
        )}
      </span>

      {/* Mode icon */}
      <div className="flex-shrink-0">{ModeIcons[mode]}</div>

      {/* Mode info */}
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2">
          <span
            className={`font-medium ${
              isSelected ? "text-retro-cyan" : isAvailable ? "text-gray-200" : "text-gray-400"
            }`}
          >
            {info.name}
          </span>
        </div>
        <div className="text-[10px] text-gray-400">{isAvailable ? info.short : unavailableReason}</div>
      </div>
    </button>
  );

  // Wrap with tooltip if available
  if (isAvailable) {
    return (
      <Tooltip
        content={
          <div className="space-y-3 text-xs w-[260px]">
            <div className="font-medium text-white text-sm">{info.name}</div>
            {/* Large diagram */}
            <div className="bg-black/40 rounded-lg p-2 border border-retro-grid/30">{LargeDiagrams[mode]}</div>
            <div className="text-gray-300 text-[11px] leading-relaxed">{info.long}</div>
            <div className="pt-2 border-t border-gray-700">
              <span className="text-retro-cyan text-[10px]">Use case:</span>{" "}
              <span className="text-gray-400 text-[10px]">{info.useCase}</span>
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
