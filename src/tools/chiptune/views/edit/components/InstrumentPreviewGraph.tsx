"use client";

import { useEffect, useMemo, useRef } from "react";

import { previewInstrument } from "@/tools/chiptune/lib/instrumentPreview";
import type { ChipConfig, Instrument } from "@/tools/chiptune/lib/types";

export interface InstrumentPreviewGraphProps {
  instrument: Instrument;
  chipConfig?: ChipConfig;
  width?: number;
  height?: number;
  /** Envelope shows how the note evolves; waveform shows what it is made of. */
  mode?: "envelope" | "waveform" | "both";
  color?: string;
}

/**
 * What an instrument sounds like, drawn.
 *
 * Used inside preset tooltips, which is the musical counterpart of the character
 * editor showing the actual pixel result before you apply a transform.
 */
export function InstrumentPreviewGraph({
  instrument,
  chipConfig,
  width = 160,
  height = 48,
  mode = "both",
  color = "#00f5ff",
}: InstrumentPreviewGraphProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const preview = useMemo(
    () => previewInstrument(instrument, chipConfig, { envelopeColumns: width, waveformSamples: width }),
    [instrument, chipConfig, width],
  );

  useEffect(() => {
    const ctx = canvasRef.current?.getContext("2d");
    if (!ctx) return;

    ctx.clearRect(0, 0, width, height);
    ctx.fillStyle = "#0a0a1a";
    ctx.fillRect(0, 0, width, height);

    if (preview.peak === 0) {
      ctx.fillStyle = "rgba(248,113,113,0.8)";
      ctx.font = "10px ui-monospace, monospace";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("silent", width / 2, height / 2);
      return;
    }

    const midline = height / 2;

    if (mode !== "waveform") {
      // The envelope as a mirrored band, the shape a DAW draws for a clip.
      ctx.fillStyle = `${color}44`;
      for (let column = 0; column < preview.envelope.length && column < width; column++) {
        const amplitude = preview.envelope[column] * (height / 2 - 1);
        ctx.fillRect(column, midline - amplitude, 1, amplitude * 2);
      }
    }

    if (mode !== "envelope") {
      ctx.strokeStyle = color;
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let index = 0; index < preview.waveform.length && index < width; index++) {
        const y = midline - preview.waveform[index] * (height / 2 - 1);
        if (index === 0) ctx.moveTo(index + 0.5, y);
        else ctx.lineTo(index + 0.5, y);
      }
      ctx.stroke();
    }

    ctx.strokeStyle = "rgba(42,42,94,0.6)";
    ctx.beginPath();
    ctx.moveTo(0, midline + 0.5);
    ctx.lineTo(width, midline + 0.5);
    ctx.stroke();
  }, [preview, width, height, mode, color]);

  return (
    <canvas
      ref={canvasRef}
      width={width}
      height={height}
      className="rounded border border-retro-grid/40"
      role="img"
      aria-label={
        preview.peak === 0
          ? `${instrument.name} makes no sound`
          : `Waveform preview of ${instrument.name}`
      }
    />
  );
}
