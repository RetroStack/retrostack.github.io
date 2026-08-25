"use client";

import { useState } from "react";

import { isAyInstrument, type ChipConfig, type Instrument, type Track } from "@/tools/chiptune/lib/types";
import { AyInstrumentPanel } from "@/tools/chiptune/views/edit/components/AyInstrumentPanel";
import { InstrumentPreviewGraph } from "@/tools/chiptune/views/edit/components/InstrumentPreviewGraph";
import { PresetPicker } from "@/tools/chiptune/views/edit/components/PresetPicker";
import { SidInstrumentPanel } from "@/tools/chiptune/views/edit/components/SidInstrumentPanel";

export interface InstrumentInspectorProps {
  track: Track | null;
  instrument: Instrument | null;
  readOnly: boolean;
  onChange: (instrument: Instrument) => void;
  onSelectPreset: (preset: Instrument) => void;
  onAudition: (instrument: Instrument) => void;
}

/**
 * The sound a clip's notes make.
 *
 * Presets first, then the parameters: someone who does not know what a pulse
 * width is should be able to pick "Pulse Bass" and move on, and someone who does
 * should not have to hunt for the register behind it.
 */
export function InstrumentInspector({
  track,
  instrument,
  readOnly,
  onChange,
  onSelectPreset,
  onAudition,
}: InstrumentInspectorProps) {
  const [showPresets, setShowPresets] = useState(true);

  if (!track || !instrument) {
    return <div className="p-3 text-xs text-gray-400">Select a clip to design the sound its notes make.</div>;
  }

  const chipConfig: ChipConfig = track.chipConfig;

  return (
    <div className="flex flex-col h-full">
      <div className="p-3 border-b border-retro-grid/30 flex flex-col gap-2">
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="text-sm font-medium text-retro-cyan truncate">{instrument.name}</div>
            <div className="text-[10px] text-gray-400 font-mono">{track.name}</div>
          </div>
          <button
            type="button"
            onClick={() => onAudition(instrument)}
            className="px-2 py-1 text-[10px] rounded bg-retro-cyan/10 text-retro-cyan hover:bg-retro-cyan/20 transition-colors touch-target"
          >
            Play
          </button>
        </div>

        <InstrumentPreviewGraph instrument={instrument} chipConfig={chipConfig} width={200} height={44} />
      </div>

      <div className="flex-1 overflow-y-auto">
        <div className="p-3 border-b border-retro-grid/30">
          <button
            type="button"
            onClick={() => setShowPresets((open) => !open)}
            aria-expanded={showPresets}
            className="w-full flex items-center justify-between text-[10px] text-gray-400 uppercase tracking-wider hover:text-gray-300 transition-colors"
          >
            Presets
            <span className="font-mono">{showPresets ? "−" : "+"}</span>
          </button>

          {showPresets && (
            <div className="mt-2">
              <PresetPicker
                chip={track.chip}
                chipConfig={chipConfig}
                selectedId={instrument.id}
                onSelect={onSelectPreset}
                onAudition={onAudition}
                disabled={readOnly}
              />
            </div>
          )}
        </div>

        {isAyInstrument(instrument) ? (
          <AyInstrumentPanel instrument={instrument} onChange={onChange} readOnly={readOnly} />
        ) : (
          <SidInstrumentPanel instrument={instrument} onChange={onChange} readOnly={readOnly} />
        )}
      </div>
    </div>
  );
}
