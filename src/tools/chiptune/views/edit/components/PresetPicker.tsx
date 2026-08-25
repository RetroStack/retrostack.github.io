"use client";

import { useMemo } from "react";

import { Tooltip } from "@/core/components/Tooltip";
import { presetsForChip } from "@/tools/chiptune/lib/audio/instruments/presets";
import type { ChipConfig, ChipKind, Instrument, InstrumentCategory } from "@/tools/chiptune/lib/types";
import { InstrumentPreviewGraph } from "@/tools/chiptune/views/edit/components/InstrumentPreviewGraph";

export interface PresetPickerProps {
  chip: ChipKind;
  chipConfig?: ChipConfig;
  selectedId: string | null;
  onSelect: (preset: Instrument) => void;
  onAudition?: (preset: Instrument) => void;
  disabled?: boolean;
}

/** Order the roles a song is built from, rather than alphabetically. */
const CATEGORY_ORDER: InstrumentCategory[] = ["lead", "bass", "pad", "drum", "fx"];

const CATEGORY_LABELS: Record<InstrumentCategory, string> = {
  lead: "Leads",
  bass: "Bass",
  pad: "Pads",
  drum: "Drums",
  fx: "Effects",
};

/**
 * The instrument presets for a chip, grouped by musical role.
 *
 * Hovering one shows the waveform it actually produces — the same live-preview
 * tooltip the character editor uses for its transforms, and the fastest way to
 * choose a sound without knowing what any of the register names mean.
 */
export function PresetPicker({ chip, chipConfig, selectedId, onSelect, onAudition, disabled }: PresetPickerProps) {
  const grouped = useMemo(() => {
    const presets = presetsForChip(chip);
    return CATEGORY_ORDER.map((category) => ({
      category,
      presets: presets.filter((preset) => preset.category === category),
    })).filter((group) => group.presets.length > 0);
  }, [chip]);

  return (
    <div className="flex flex-col gap-3">
      {grouped.map((group) => (
        <div key={group.category}>
          <div className="text-[10px] text-gray-400 uppercase tracking-wider mb-1">
            {CATEGORY_LABELS[group.category]}
          </div>
          <div className="grid grid-cols-2 gap-1">
            {group.presets.map((preset) => (
              <Tooltip
                key={preset.id}
                position="left"
                content={
                  <div className="flex flex-col gap-1">
                    <span className="text-xs text-retro-cyan">{preset.name}</span>
                    <InstrumentPreviewGraph instrument={preset} chipConfig={chipConfig} />
                  </div>
                }
              >
                <button
                  type="button"
                  disabled={disabled}
                  aria-pressed={preset.id === selectedId}
                  onClick={() => {
                    onSelect(preset);
                    onAudition?.(preset);
                  }}
                  className={`w-full px-2 py-1.5 text-[11px] rounded border transition-colors text-left truncate touch-target disabled:opacity-40 ${
                    preset.id === selectedId
                      ? "border-retro-cyan bg-retro-cyan/10 text-retro-cyan"
                      : "border-retro-grid/30 bg-retro-navy/30 text-gray-300 hover:border-retro-grid/60 hover:bg-retro-purple/30"
                  }`}
                >
                  {preset.name}
                </button>
              </Tooltip>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
