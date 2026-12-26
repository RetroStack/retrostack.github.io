"use client";

import { Modal, ModalContent, ModalHeader } from "@/core/components/Modal";
import { NumberField } from "@/core/components/NumberField";
import { SingleSelectDropdown } from "@/core/components/SingleSelectDropdown";
import { ToggleSwitch } from "@/core/components/ToggleSwitch";
import { CHIP_CLOCKS, formatMegahertz, type ChipConfigChanges } from "@/tools/chiptune/lib/model/chipConfig";
import { isAyConfig, type AyConfig, type ChipConfig, type SidConfig, type SidFilterConfig, type Track } from "@/tools/chiptune/lib/types";
import { BatchedSlider } from "@/tools/chiptune/views/edit/components/editGesture";

export interface ChipSettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  /** The track whose chip it is, or null once that track is gone. */
  track: Track | null;
  /** The settings to change; the page holds each to what the chip can take. */
  onChange: (changes: ChipConfigChanges) => void;
}

const LABEL = "block text-xs text-gray-400 mb-1";
const HINT = "text-xs text-gray-400";
const FIELD = "w-full px-2 py-1.5 bg-retro-dark border border-retro-grid/50 rounded text-sm text-white focus:outline-none focus:border-retro-cyan transition-colors";

const AY_VARIANTS: { value: AyConfig["variant"]; label: string }[] = [
  { value: "ay-3-8910", label: "AY-3-8910" },
  { value: "ym2149", label: "YM2149" },
];
const AY_STEREO: { value: AyConfig["stereoMode"]; label: string }[] = [
  { value: "mono", label: "Mono" },
  { value: "abc", label: "ABC" },
  { value: "acb", label: "ACB" },
];
const SID_MODELS: { value: SidConfig["model"]; label: string }[] = [
  { value: "6581", label: "6581" },
  { value: "8580", label: "8580" },
];
const SID_CURVES: { value: SidConfig["filterCharacter"]; label: string }[] = [
  { value: "6581-average", label: "6581, average" },
  { value: "6581-bright", label: "6581, bright" },
  { value: "8580-linear", label: "8580, linear" },
];
const SID_BANDS: { band: keyof Pick<SidFilterConfig, "lowpass" | "bandpass" | "highpass">; label: string }[] = [
  { band: "lowpass", label: "Low-pass" },
  { band: "bandpass", label: "Band-pass" },
  { band: "highpass", label: "High-pass" },
];

/**
 * What a track's chip is and how it is set: the settings that are the chip's,
 * whichever instrument plays on it.
 *
 * Each setting is an edit as it is made, and a slider's whole drag is one
 * step for Undo.
 */
export function ChipSettingsModal({ isOpen, onClose, track, onChange }: ChipSettingsModalProps) {
  if (!track) return null;
  const config = track.chipConfig;

  return (
    <Modal ariaLabel="Chip Settings" isOpen={isOpen} onClose={onClose} size="md">
      <ModalHeader onClose={onClose} showCloseButton>
        <div>
          <h2 className="text-lg font-medium text-white">Chip Settings</h2>
          <p className="text-xs text-gray-400 font-mono">{track.name}</p>
        </div>
      </ModalHeader>
      <ModalContent className="p-4 space-y-4">
        {isAyConfig(config) ? <AySettings config={config} onChange={onChange} /> : <SidSettings config={config} onChange={onChange} />}
      </ModalContent>
    </Modal>
  );
}

function Choice<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: { value: T; label: string }[]; onChange: (value: T) => void }) {
  return (
    <div>
      <span className={LABEL}>{label}</span>
      <SingleSelectDropdown value={value} onChange={onChange} options={options} preserveOrder ariaLabel={label} />
    </div>
  );
}

/** The chip's clock: a machine's, or any number of hertz the chip can run at. */
function Clock({ config, onChange }: { config: ChipConfig; onChange: (changes: ChipConfigChanges) => void }) {
  const machines = CHIP_CLOCKS[config.kind].map((clock) => ({ value: String(clock.hz), label: `${clock.label} (${formatMegahertz(clock.hz)} MHz)` }));
  const isMachine = machines.some((machine) => machine.value === String(config.clockHz));
  // A clock of no machine is its own choice, so the box shows what the chip runs at.
  const options = isMachine ? machines : [...machines, { value: String(config.clockHz), label: `Custom (${formatMegahertz(config.clockHz)} MHz)` }];

  return (
    <div className="grid grid-cols-2 gap-3">
      <Choice label="Clock" value={String(config.clockHz)} options={options} onChange={(hz) => onChange({ clockHz: Number(hz) })} />
      <div>
        <label className={LABEL} htmlFor="chip-clock-hz">
          Hertz
        </label>
        <NumberField
          id="chip-clock-hz"
          min={100_000}
          max={8_000_000}
          value={config.clockHz}
          onCommit={(clockHz) => onChange({ clockHz })}
          className={FIELD}
          aria-label="Clock in hertz"
        />
      </div>
    </div>
  );
}

function AySettings({ config, onChange }: { config: AyConfig; onChange: (changes: ChipConfigChanges) => void }) {
  return (
    <>
      <div className="grid grid-cols-2 gap-3">
        <Choice label="Chip" value={config.variant} options={AY_VARIANTS} onChange={(variant) => onChange({ variant })} />
        <Choice label="Stereo" value={config.stereoMode} options={AY_STEREO} onChange={(stereoMode) => onChange({ stereoMode })} />
      </div>
      <p className={`${HINT} -mt-2`}>ABC puts channel A left, B in the middle and C right, as the ZX Spectrum 128 does. ACB puts C in the middle, as the Amstrad does.</p>
      <Clock config={config} onChange={onChange} />
      <p className={`${HINT} -mt-2`}>The clock sets how the chip&apos;s registers become pitches, and goes into an exported VGM.</p>
    </>
  );
}

function SidSettings({ config, onChange }: { config: SidConfig; onChange: (changes: ChipConfigChanges) => void }) {
  const { filter } = config;
  return (
    <>
      <div className="grid grid-cols-2 gap-3">
        <Choice label="Model" value={config.model} options={SID_MODELS} onChange={(model) => onChange({ model })} />
        <Choice label="Filter curve" value={config.filterCharacter} options={SID_CURVES} onChange={(filterCharacter) => onChange({ filterCharacter })} />
      </div>
      <Clock config={config} onChange={onChange} />

      <div className="pt-3 border-t border-retro-grid/30 space-y-3">
        <p className={HINT}>The SID has one filter. Every instrument on this track that is routed through it shares these.</p>
        <BatchedSlider label="Cutoff" value={filter.cutoff} min={0} max={2047} onChange={(cutoff) => onChange({ filter: { cutoff } })} />
        <BatchedSlider label="Resonance" value={filter.resonance} min={0} max={15} onChange={(resonance) => onChange({ filter: { resonance } })} />
        <div className="grid grid-cols-3 gap-3">
          {SID_BANDS.map(({ band, label }) => (
            <label key={band} className="flex items-center justify-between gap-2 text-xs text-gray-300">
              {label}
              <ToggleSwitch checked={filter[band]} onChange={(on) => onChange({ filter: { [band]: on } })} aria-label={label} />
            </label>
          ))}
        </div>
      </div>

      <div className="pt-3 border-t border-retro-grid/30">
        <BatchedSlider label="Volume" value={config.volume} min={0} max={15} onChange={(volume) => onChange({ volume })} />
      </div>
    </>
  );
}
