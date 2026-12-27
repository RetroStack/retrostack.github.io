"use client";

import { useRef, useState } from "react";

import { SingleSelectDropdown } from "@/core/components/SingleSelectDropdown";
import { presetOf } from "@/tools/chiptune/lib/audio/instruments/presets";
import { TRACK_NAME_MAX_LENGTH, trackNameFrom } from "@/tools/chiptune/lib/model/trackName";
import { INSTRUMENT_CATEGORIES } from "@/tools/chiptune/lib/model/validate";
import { isAyInstrument, type ChipConfig, type Instrument, type InstrumentCategory, type Track } from "@/tools/chiptune/lib/types";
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

/** One instrument's category, as its own list names it; the preset picker's headings are the plurals. */
const CATEGORY_OPTIONS: { value: InstrumentCategory; label: string }[] = INSTRUMENT_CATEGORIES.map((category) => ({
  value: category,
  label: { lead: "Lead", bass: "Bass", pad: "Pad", drum: "Drum", fx: "Effect" }[category],
}));

/**
 * The instrument's name, typed where it stands. Enter and leaving the box take
 * it, once; Escape, a name with nothing in it and the name it has leave it.
 * Keyed by the name, so a name changed elsewhere (Undo, an agent) is the one shown.
 */
function InstrumentNameBox({ name, onRename }: { name: string; onRename: (name: string) => void }) {
  const [draft, setDraft] = useState(name);
  const taken = useRef(name);

  const take = () => {
    const typed = trackNameFrom(draft);
    if (typed === null || typed === taken.current) return setDraft(taken.current);
    taken.current = typed;
    setDraft(typed);
    onRename(typed);
  };

  return (
    <input
      type="text"
      aria-label="Instrument name"
      value={draft}
      maxLength={TRACK_NAME_MAX_LENGTH}
      onChange={(event) => setDraft(event.target.value)}
      onBlur={take}
      onKeyDown={(event) => {
        if (event.key === "Enter") take();
        else if (event.key === "Escape") setDraft(taken.current);
      }}
      className="w-full px-1 -mx-1 rounded bg-transparent border border-transparent text-sm font-medium text-retro-cyan truncate hover:border-retro-grid/50 focus:border-retro-cyan/60 focus:bg-retro-dark focus:outline-none"
    />
  );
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
          <div className="min-w-0 flex-1">
            {readOnly ? (
              <div className="text-sm font-medium text-retro-cyan truncate">{instrument.name}</div>
            ) : (
              <InstrumentNameBox key={`${instrument.id}\n${instrument.name}`} name={instrument.name} onRename={(name) => onChange({ ...instrument, name })} />
            )}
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

        {/* What it is filed under: where a preset picker lists it, and the sound a MIDI export gives it. */}
        <SingleSelectDropdown
          ariaLabel="Instrument category"
          options={CATEGORY_OPTIONS}
          value={instrument.category}
          onChange={(category) => onChange({ ...instrument, category })}
          disabled={readOnly}
        />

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
                // The preset it was made from: the instrument is a copy, under an id of its own.
                selectedId={presetOf(instrument)?.id ?? null}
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
