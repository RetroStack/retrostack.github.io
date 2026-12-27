"use client";

import { useMemo } from "react";

import { BatchedSlider } from "@/tools/chiptune/views/edit/components/editGesture";
import { ToggleSwitch } from "@/core/components/ToggleSwitch";
import { ATTACK_TIMES_MS } from "@/tools/chiptune/lib/audio/chips/sidEnvelope";
import { EMPTY_MACRO } from "@/tools/chiptune/lib/audio/instruments/macro";
import type { SidInstrument, SidWaveformFlags } from "@/tools/chiptune/lib/types";
import { MacroEditor } from "@/tools/chiptune/views/edit/components/MacroEditor";
import { Row, Section, SharedWarning } from "@/tools/chiptune/views/edit/components/AyInstrumentPanel";

export interface SidInstrumentPanelProps {
  instrument: SidInstrument;
  onChange: (instrument: SidInstrument) => void;
  readOnly?: boolean;
}

const WAVEFORMS: { key: keyof SidWaveformFlags; label: string; hint: string }[] = [
  { key: "triangle", label: "Triangle", hint: "Soft and hollow. Flutes and mellow basses." },
  { key: "sawtooth", label: "Saw", hint: "Bright and buzzy. Strings and leads." },
  { key: "pulse", label: "Pulse", hint: "The classic chip square. Width changes the colour." },
  { key: "noise", label: "Noise", hint: "Percussion and effects." },
];

/**
 * What a SID voice can do.
 *
 * Two hardware facts get stated rather than hidden: combining noise with any
 * other waveform silences the voice on real hardware, and the filter is
 * chip-wide, so routing a voice into it shares one cutoff with everything else
 * routed there.
 */
export function SidInstrumentPanel({ instrument, onChange, readOnly = false }: SidInstrumentPanelProps) {
  const update = (changes: Partial<SidInstrument>) => onChange({ ...instrument, ...changes });

  const noiseWithOthers =
    instrument.waveform.noise &&
    (instrument.waveform.triangle || instrument.waveform.sawtooth || instrument.waveform.pulse);

  const adsrTiming = useMemo(
    () => ({
      attack: formatMilliseconds(ATTACK_TIMES_MS[instrument.adsr.attack] ?? 0),
      // Decay and release run three times slower than attack at the same index —
      // the datasheet's own relationship, not an approximation.
      decay: formatMilliseconds((ATTACK_TIMES_MS[instrument.adsr.decay] ?? 0) * 3),
      release: formatMilliseconds((ATTACK_TIMES_MS[instrument.adsr.release] ?? 0) * 3),
    }),
    [instrument.adsr],
  );

  return (
    <div className="flex flex-col">
      <Section title="Waveform">
        <div className="grid grid-cols-2 gap-1">
          {WAVEFORMS.map((waveform) => (
            <button
              key={waveform.key}
              type="button"
              disabled={readOnly}
              title={waveform.hint}
              aria-pressed={instrument.waveform[waveform.key]}
              onClick={() =>
                update({
                  waveform: { ...instrument.waveform, [waveform.key]: !instrument.waveform[waveform.key] },
                })
              }
              className={`px-2 py-1.5 text-[11px] rounded border transition-colors touch-target disabled:opacity-40 ${
                instrument.waveform[waveform.key]
                  ? "border-retro-cyan bg-retro-cyan/10 text-retro-cyan"
                  : "border-retro-grid/30 text-gray-400 hover:border-retro-grid/60 hover:bg-retro-purple/30"
              }`}
            >
              {waveform.label}
            </button>
          ))}
        </div>

        {noiseWithOthers && (
          <SharedWarning>
            On real hardware, noise combined with another waveform silences the voice within a few cycles. This is
            emulated, so the voice will go quiet.
          </SharedWarning>
        )}

        {instrument.waveform.pulse && (
          <>
            <BatchedSlider
              label="Pulse width"
              value={instrument.pulseWidth}
              onChange={(pulseWidth) => update({ pulseWidth })}
              min={0}
              max={4095}
              accent="cyan"
              disabled={readOnly}
              formatValue={(value) => `${((value / 4095) * 100).toFixed(1)}%`}
            />
            <MacroEditor
              macro={instrument.pulseWidthMacro ?? EMPTY_MACRO}
              onChange={(pulseWidthMacro) =>
                update({ pulseWidthMacro: pulseWidthMacro.steps.length > 0 ? pulseWidthMacro : null })
              }
              min={0}
              max={4095}
              label="Pulse width per tick"
              accentColor="#00f5ff"
              readOnly={readOnly}
              formatValue={(value) => `${((value / 4095) * 100).toFixed(0)}%`}
            />
            <p className="text-[10px] text-gray-500">
              A sweeping width is the thickest sound a single SID voice can make — it is the sound most C64 pads are
              built from.
            </p>
          </>
        )}
      </Section>

      <Section title="Envelope">
        <BatchedSlider
          label="Attack"
          value={instrument.adsr.attack}
          onChange={(attack) => update({ adsr: { ...instrument.adsr, attack } })}
          min={0}
          max={15}
          accent="cyan"
          disabled={readOnly}
          formatValue={() => adsrTiming.attack}
        />
        <BatchedSlider
          label="Decay"
          value={instrument.adsr.decay}
          onChange={(decay) => update({ adsr: { ...instrument.adsr, decay } })}
          min={0}
          max={15}
          accent="cyan"
          disabled={readOnly}
          formatValue={() => adsrTiming.decay}
        />
        <BatchedSlider
          label="Sustain"
          value={instrument.adsr.sustain}
          onChange={(sustain) => update({ adsr: { ...instrument.adsr, sustain } })}
          min={0}
          max={15}
          accent="cyan"
          disabled={readOnly}
          formatValue={(value) => `${Math.round((value / 15) * 100)}%`}
        />
        <BatchedSlider
          label="Release"
          value={instrument.adsr.release}
          onChange={(release) => update({ adsr: { ...instrument.adsr, release } })}
          min={0}
          max={15}
          accent="cyan"
          disabled={readOnly}
          formatValue={() => adsrTiming.release}
        />

        <Row label="Release when the note ends">
          <ToggleSwitch
            checked={instrument.gateOffOnNoteEnd}
            onChange={(gateOffOnNoteEnd) => update({ gateOffOnNoteEnd })}
            disabled={readOnly}
            aria-label="Release when the note ends"
          />
        </Row>
      </Section>

      <Section title="Voice tricks">
        <Row label="Ring modulation">
          <ToggleSwitch
            checked={instrument.ringMod}
            onChange={(ringMod) => update({ ringMod })}
            disabled={readOnly}
            aria-label="Ring modulation"
          />
        </Row>
        <Row label="Hard sync">
          <ToggleSwitch
            checked={instrument.hardSync}
            onChange={(hardSync) => update({ hardSync })}
            disabled={readOnly}
            aria-label="Hard sync"
          />
        </Row>
        {(instrument.ringMod || instrument.hardSync) && (
          <SharedWarning>
            Both work against the neighbouring voice, so using either costs one of the chip&apos;s three voices. Metallic
            bells and gritty leads are what they are for.
          </SharedWarning>
        )}
      </Section>

      <Section title="Filter">
        <Row label="Route through the filter">
          <ToggleSwitch
            checked={instrument.routeThroughFilter}
            onChange={(routeThroughFilter) => update({ routeThroughFilter })}
            disabled={readOnly}
            aria-label="Route through the filter"
          />
        </Row>
        {instrument.routeThroughFilter && (
          <SharedWarning>
            The SID has one filter for the whole chip. Its cutoff, resonance and mode belong to the track, not to this
            instrument — every voice routed into it shares the same setting. Set them in Chip Settings, in the
            track&apos;s menu.
          </SharedWarning>
        )}
      </Section>

      <Section title="Pitch">
        <MacroEditor
          macro={instrument.arpeggio}
          onChange={(arpeggio) => update({ arpeggio })}
          min={-24}
          max={24}
          label="Arpeggio (semitones)"
          accentColor="#9d4edd"
          readOnly={readOnly}
          formatValue={(value) => `${value > 0 ? "+" : ""}${value}`}
        />
        {/* A bend the driver applies at every tick: a drum's fall, a lead's scoop. Three octaves either way. */}
        <div className="mt-2">
          <MacroEditor
            macro={instrument.pitch}
            onChange={(pitch) => update({ pitch })}
            min={-3600}
            max={3600}
            label="Pitch bend (cents)"
            accentColor="#9d4edd"
            readOnly={readOnly}
            formatValue={(value) => `${value > 0 ? "+" : ""}${value} cents`}
          />
        </div>
        <BatchedSlider
          label="Vibrato depth"
          value={instrument.vibrato.depthCents}
          onChange={(depthCents) => update({ vibrato: { ...instrument.vibrato, depthCents } })}
          min={0}
          max={100}
          accent="violet"
          disabled={readOnly}
          formatValue={(value) => `${value} cents`}
        />
        <BatchedSlider
          label="Vibrato rate"
          value={instrument.vibrato.rateHz}
          onChange={(rateHz) => update({ vibrato: { ...instrument.vibrato, rateHz } })}
          min={0}
          max={16}
          step={0.5}
          accent="violet"
          disabled={readOnly}
          formatValue={(value) => `${value} Hz`}
        />
        <BatchedSlider
          label="Vibrato delay"
          value={instrument.vibrato.delayTicks}
          onChange={(delayTicks) => update({ vibrato: { ...instrument.vibrato, delayTicks } })}
          min={0}
          max={64}
          accent="violet"
          disabled={readOnly}
          formatValue={(value) => `${value} ${value === 1 ? "tick" : "ticks"}`}
        />
      </Section>
    </div>
  );
}

/** Datasheet timings read better as "2 ms" and "1.0 s" than as raw milliseconds. */
function formatMilliseconds(milliseconds: number): string {
  if (milliseconds >= 1000) return `${(milliseconds / 1000).toFixed(1)} s`;
  return `${Math.round(milliseconds)} ms`;
}
