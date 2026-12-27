"use client";

import { BatchedSlider } from "@/tools/chiptune/views/edit/components/editGesture";
import { ToggleSwitch } from "@/core/components/ToggleSwitch";
import { Tooltip } from "@/core/components/Tooltip";
import { decodeEnvelopeShape } from "@/tools/chiptune/lib/audio/chips/ay";
import { EMPTY_MACRO } from "@/tools/chiptune/lib/audio/instruments/macro";
import type { AyInstrument, Macro } from "@/tools/chiptune/lib/types";
import { MacroEditor } from "@/tools/chiptune/views/edit/components/MacroEditor";

export interface AyInstrumentPanelProps {
  instrument: AyInstrument;
  onChange: (instrument: AyInstrument) => void;
  readOnly?: boolean;
}

/**
 * The sixteen AY envelope shapes, as their register value and a glyph.
 *
 * The glyphs matter more than the numbers: nobody remembers that shape 14 is a
 * rising sawtooth, but everybody recognises the picture of one.
 */
const ENVELOPE_SHAPES = [
  { value: 0x08, glyph: "\\\\\\\\", label: "Saw down, repeating" },
  { value: 0x0c, glyph: "////", label: "Saw up, repeating" },
  { value: 0x0a, glyph: "\\/\\/", label: "Triangle down-up" },
  { value: 0x0e, glyph: "/\\/\\", label: "Triangle up-down" },
  { value: 0x09, glyph: "\\___", label: "Saw down, hold at zero" },
  { value: 0x0b, glyph: "\\‾‾‾", label: "Saw down, hold at full" },
  { value: 0x0d, glyph: "/‾‾‾", label: "Saw up, hold at full" },
  { value: 0x0f, glyph: "/___", label: "Saw up, hold at zero" },
];

/**
 * What an AY voice can do.
 *
 * Chip-wide registers deliberately carry a warning where they appear: the AY has
 * one noise generator and one envelope generator shared by all three voices, and
 * that is the surprise most likely to make a song sound wrong for reasons the
 * piano roll cannot show.
 */
export function AyInstrumentPanel({ instrument, onChange, readOnly = false }: AyInstrumentPanelProps) {
  const update = (changes: Partial<AyInstrument>) => onChange({ ...instrument, ...changes });
  const envelope = instrument.hardwareEnvelope;
  const decoded = decodeEnvelopeShape(envelope.shape);

  return (
    <div className="flex flex-col">
      <Section title="Volume">
        <MacroEditor
          macro={instrument.volume}
          onChange={(volume: Macro) => update({ volume })}
          min={0}
          max={15}
          label="Volume per tick"
          accentColor="#00f5ff"
          readOnly={readOnly}
        />
      </Section>

      <Section title="Sound sources">
        <Row label="Tone">
          <ToggleSwitch
            checked={instrument.toneEnabled}
            onChange={(toneEnabled) => update({ toneEnabled })}
            disabled={readOnly}
            aria-label="Tone"
          />
        </Row>
        <Row label="Noise">
          <ToggleSwitch
            checked={instrument.noiseEnabled}
            onChange={(noiseEnabled) => update({ noiseEnabled })}
            disabled={readOnly}
            aria-label="Noise"
          />
        </Row>

        {instrument.noiseEnabled && (
          <>
            <SharedWarning>
              The AY has one noise generator for all three voices. Two voices asking for different noise periods will
              disagree, and the studio reports it.
            </SharedWarning>
            <BatchedSlider
              label="Noise period"
              value={instrument.noisePeriod}
              onChange={(noisePeriod) => update({ noisePeriod })}
              min={0}
              max={31}
              accent="pink"
              disabled={readOnly}
              formatValue={(value) => (value === 0 ? "0 (fastest)" : String(value))}
            />
            <MacroEditor
              macro={instrument.noiseMacro ?? EMPTY_MACRO}
              onChange={(noiseMacro) => update({ noiseMacro: noiseMacro.steps.length > 0 ? noiseMacro : null })}
              min={0}
              max={31}
              label="Noise period per tick"
              accentColor="#ff2a6d"
              readOnly={readOnly}
            />
          </>
        )}
      </Section>

      <Section title="Hardware envelope">
        <Row label="Use envelope">
          <ToggleSwitch
            checked={envelope.enabled}
            onChange={(enabled) => update({ hardwareEnvelope: { ...envelope, enabled } })}
            disabled={readOnly}
            aria-label="Use the hardware envelope"
          />
        </Row>

        {envelope.enabled && (
          <>
            <SharedWarning>
              There is only one envelope generator, shared by all three voices. Used fast it is the classic buzzer bass;
              used by two voices at once it will not do what either expects.
            </SharedWarning>

            <div className="grid grid-cols-4 gap-1 mt-2">
              {ENVELOPE_SHAPES.map((shape) => (
                <Tooltip key={shape.value} content={shape.label} position="left">
                  <button
                    type="button"
                    disabled={readOnly}
                    aria-pressed={envelope.shape === shape.value}
                    aria-label={shape.label}
                    onClick={() => update({ hardwareEnvelope: { ...envelope, shape: shape.value } })}
                    className={`px-1 py-1.5 rounded border font-mono text-[11px] transition-colors disabled:opacity-40 ${
                      envelope.shape === shape.value
                        ? "border-retro-amber bg-retro-amber/15 text-retro-amber-text"
                        : "border-retro-grid/30 text-gray-400 hover:border-retro-grid/60 hover:bg-retro-purple/30"
                    }`}
                  >
                    {shape.glyph}
                  </button>
                </Tooltip>
              ))}
            </div>

            <p className="mt-1 text-[10px] text-gray-500">
              {decoded.hold ? "Runs once, then holds." : "Repeats for as long as the note lasts."}
            </p>

            <Row label="Follow the note">
              <ToggleSwitch
                checked={envelope.syncToNote}
                onChange={(syncToNote) => update({ hardwareEnvelope: { ...envelope, syncToNote } })}
                disabled={readOnly}
                aria-label="Track the envelope period to the note pitch"
              />
            </Row>
            <p className="text-[10px] text-gray-500">
              On, the envelope repeats at the note&apos;s own pitch, which turns it into an oscillator — this is what
              makes a buzz bass. Off, it is a fixed-speed shape.
            </p>

            {!envelope.syncToNote && (
              <BatchedSlider
                label="Envelope period"
                value={envelope.period}
                onChange={(period) => update({ hardwareEnvelope: { ...envelope, period } })}
                min={1}
                max={4095}
                accent="amber"
                disabled={readOnly}
              />
            )}
          </>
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
        <div className="mt-2">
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
        </div>
      </Section>
    </div>
  );
}

export function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="p-3 border-b border-retro-grid/30 flex flex-col gap-2">
      <div className="text-[10px] text-gray-400 uppercase tracking-wider">{title}</div>
      {children}
    </div>
  );
}

export function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="flex items-center justify-between gap-2 text-xs text-gray-300">
      {label}
      {children}
    </label>
  );
}

/** Chip-wide registers are the surprise the piano roll cannot show. */
export function SharedWarning({ children }: { children: React.ReactNode }) {
  return (
    <p className="rounded border border-retro-amber/30 bg-retro-amber/10 px-2 py-1.5 text-[10px] text-retro-amber-text/90">
      {children}
    </p>
  );
}
