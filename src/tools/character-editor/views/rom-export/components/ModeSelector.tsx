"use client";

import { useMemo, useCallback, useId } from "react";
import { useDropdown } from "@/core/hooks/useDropdown";
import { Tooltip } from "@/core/components/Tooltip";
import type { RomEntry } from "@/tools/character-editor/lib/export/multi";
import type { LayoutMode } from "@/tools/character-editor/lib/export/multiTypes";
import { LAYOUT_MODE_INFO } from "@/tools/character-editor/lib/export/multiTypes";
import { isModeAvailable } from "@/tools/character-editor/lib/export/multiValidation";
import { ChevronDownIcon } from "@/core/components/icons/NavigationIcons";
import { CheckmarkIcon } from "@/core/components/icons/StatusIcons";
import { LargeDiagrams, ModeIcons } from "@/tools/character-editor/views/rom-export/components/modeDiagrams";

interface ModeSelectorProps {
  mode: LayoutMode;
  onModeChange: (mode: LayoutMode) => void;
  roms: RomEntry[];
}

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
  // The heading names the list's button: it was a label of nothing.
  const labelId = useId();

  return (
    <div role="group" aria-labelledby={labelId}>
      <span id={labelId} className="flex items-center gap-1 text-xs text-gray-400 mb-1.5">Layout Mode</span>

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
