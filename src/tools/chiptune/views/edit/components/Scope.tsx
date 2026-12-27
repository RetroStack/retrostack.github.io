"use client";

import { useEffect, useRef, useState } from "react";

import { usePrefersReducedMotion } from "@/core/hooks/useMediaQuery";
import { SingleSelectDropdown } from "@/core/components/SingleSelectDropdown";
import { binToX, findTrigger, phosphorById, SCOPE_PHOSPHORS, type ScopeMode } from "@/tools/chiptune/lib/scopePalette";
import { readScopePreference, writeScopePreference, type ScopePreference } from "@/tools/chiptune/lib/storage/preferences";

export interface ScopeProps {
  analyser: AnalyserNode | null;
  isPlaying: boolean;
  className?: string;
}

const MODE_OPTIONS: { value: ScopeMode; label: string }[] = [
  { value: "wave", label: "Waveform" },
  { value: "spectrum", label: "Spectrum" },
];

const PHOSPHOR_OPTIONS = SCOPE_PHOSPHORS.map((preset) => ({ value: preset.id, label: preset.name }));

/**
 * A CRT oscilloscope on the master output.
 *
 * Watching the waveform is the fastest way to understand what an instrument is
 * actually doing — a pulse width sweep, a filter closing, an envelope's attack
 * — and it makes the difference between two SID waveforms visible rather than
 * something you have to take on trust.
 */
export function Scope({ analyser, isPlaying, className = "" }: ScopeProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  // As it was left: the mode and the colour are remembered per browser.
  const [{ mode, phosphorId }, setPreference] = useState(() => readScopePreference());
  const choose = (change: Partial<ScopePreference>) => {
    const next = { mode, phosphorId, ...change };
    setPreference(next);
    writeScopePreference(next);
  };
  const reducedMotion = usePrefersReducedMotion();

  const phosphor = phosphorById(phosphorId);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const context = canvas.getContext("2d");
    if (!context) return;

    /**
     * Match the backing store to the box the canvas is actually drawn in.
     *
     * It used to be a fixed 640x200 stretched by CSS into a pane a third that
     * wide, so the trace was resampled twice — once down to the box, once up to
     * the device's pixels — and came out soft. Everything below works in CSS
     * pixels, which is what the transform makes true.
     */
    const resize = (): { width: number; height: number } => {
      const ratio = window.devicePixelRatio || 1;
      const width = Math.max(1, Math.round(canvas.clientWidth));
      const height = Math.max(1, Math.round(canvas.clientHeight));

      if (canvas.width !== width * ratio || canvas.height !== height * ratio) {
        canvas.width = width * ratio;
        canvas.height = height * ratio;
      }
      context.setTransform(ratio, 0, 0, ratio, 0, 0);
      return { width, height };
    };

    const draw = () => {
      const { width, height } = resize();
      context.fillStyle = phosphor.background;
      context.fillRect(0, 0, width, height);
      drawGraticule(context, width, height, phosphor.grid);

      if (!analyser) return;
      if (mode === "wave") drawWave(context, analyser, width, height, phosphor.foreground);
      else drawSpectrum(context, analyser, width, height, phosphor.foreground);
    };

    draw();

    // A `rAF` trace is invisible to the reduced-motion CSS allowlist, so it is
    // gated here: the scope still draws, it just holds one frame instead of
    // moving. Nothing is playing means nothing is moving either.
    if (!isPlaying || reducedMotion || !analyser) return;

    let handle = requestAnimationFrame(function step() {
      draw();
      handle = requestAnimationFrame(step);
    });
    return () => cancelAnimationFrame(handle);
  }, [analyser, isPlaying, mode, phosphor, reducedMotion]);

  return (
    <div className={`flex flex-col ${className}`}>
      {/* Wraps and shrinks. Fixed at `w-32` and `w-44` this row came to roughly
          340px inside a 260px inspector, so it forced a horizontal scrollbar
          onto the whole panel. */}
      <div className="flex flex-wrap items-center gap-2 p-2 border-b border-retro-grid/30">
        <span className="text-[10px] text-gray-400 uppercase tracking-wider">Scope</span>
        <div className="min-w-0 flex-1 basis-24">
          <SingleSelectDropdown options={MODE_OPTIONS} value={mode} onChange={(next) => choose({ mode: next })} ariaLabel="Scope mode" />
        </div>
        <div className="min-w-0 flex-1 basis-32">
          <SingleSelectDropdown
            options={PHOSPHOR_OPTIONS}
            value={phosphorId}
            onChange={(next) => choose({ phosphorId: next })}
            ariaLabel="Scope colour"
          />
        </div>
      </div>

      <div className="relative flex-1 min-h-0 crt-scanlines crt-bloom" style={{ backgroundColor: phosphor.background }}>
        {/* No `width`/`height` attributes: the draw loop sizes the backing store
            from this element's own box and the device pixel ratio. */}
        <canvas
          ref={canvasRef}
          className="w-full h-full block"
          role="img"
          aria-label={mode === "wave" ? "Output waveform" : "Output frequency spectrum"}
        />
        {!analyser && (
          <p className="absolute inset-0 flex items-center justify-center text-xs text-gray-500 pointer-events-none">
            Press play to see the output
          </p>
        )}
      </div>
    </div>
  );
}

function drawGraticule(context: CanvasRenderingContext2D, width: number, height: number, color: string) {
  context.strokeStyle = color;
  context.lineWidth = 1;
  context.beginPath();
  for (let i = 1; i < 8; i += 1) {
    const x = Math.round((i * width) / 8) + 0.5;
    context.moveTo(x, 0);
    context.lineTo(x, height);
  }
  for (let i = 1; i < 4; i += 1) {
    const y = Math.round((i * height) / 4) + 0.5;
    context.moveTo(0, y);
    context.lineTo(width, y);
  }
  context.stroke();
}

function drawWave(
  context: CanvasRenderingContext2D,
  analyser: AnalyserNode,
  width: number,
  height: number,
  color: string,
) {
  const samples = new Float32Array(analyser.fftSize);
  analyser.getFloatTimeDomainData(samples);

  const start = findTrigger(samples);
  const visible = samples.length - start;

  context.strokeStyle = color;
  context.lineWidth = 2;
  context.lineJoin = "round";
  context.beginPath();
  for (let i = 0; i < visible; i += 1) {
    const x = (i / visible) * width;
    const y = height / 2 - samples[start + i] * (height / 2 - 4);
    if (i === 0) context.moveTo(x, y);
    else context.lineTo(x, y);
  }
  context.stroke();
}

function drawSpectrum(
  context: CanvasRenderingContext2D,
  analyser: AnalyserNode,
  width: number,
  height: number,
  color: string,
) {
  const bins = new Uint8Array(analyser.frequencyBinCount);
  analyser.getByteFrequencyData(bins);

  context.fillStyle = color;
  for (let bin = 1; bin < bins.length; bin += 1) {
    const x = binToX(bin, bins.length, width);
    const next = binToX(bin + 1, bins.length, width);
    const barHeight = (bins[bin] / 255) * height;
    context.fillRect(x, height - barHeight, Math.max(1, next - x - 0.5), barHeight);
  }
}
