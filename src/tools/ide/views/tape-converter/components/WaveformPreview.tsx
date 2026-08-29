"use client";

import { useEffect, useRef } from "react";
import { useTapeConverterStore } from "@/tools/ide/store/tape-converter-store";
import { useResolvedTheme } from "@/core/hooks/useResolvedTheme";

const CANVAS_HEIGHT = 160;

/**
 * Bar colours by transition density: low, mid, high.
 *
 * Read from the design tokens rather than hard-coded, because a canvas cannot
 * inherit CSS. `getComputedStyle` resolves whichever palette `<html>` currently
 * carries, so the waveform follows the theme like everything around it.
 */
function barColors(): [string, string, string] {
  const styles = getComputedStyle(document.documentElement);
  const token = (name: string, fallback: string) =>
    styles.getPropertyValue(name).trim() || fallback;
  return [
    token("--border-default", "#2a2a4a"),
    token("--retro-violet", "#3a6a8a"),
    token("--retro-cyan", "#5ac8fa"),
  ];
}

export default function WaveformPreview() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const transitions = useTapeConverterStore((s) => s._transitions);
  const transitionCount = useTapeConverterStore((s) => s.transitionCount);
  // A canvas keeps whatever was painted into it, so a theme change has to
  // re-run the draw rather than being picked up by the cascade.
  const resolvedTheme = useResolvedTheme();

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !transitions || transitions.length === 0) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const width = canvas.clientWidth;
    const dpr = window.devicePixelRatio || 1;
    canvas.width = width * dpr;
    canvas.height = CANVAS_HEIGHT * dpr;
    ctx.scale(dpr, dpr);

    const [BAR_COLOR_LOW, BAR_COLOR_MID, BAR_COLOR_HIGH] = barColors();

    // Clear
    ctx.fillStyle = getComputedStyle(document.documentElement)
      .getPropertyValue("--retro-dark")
      .trim() || "#0a0a1a";
    ctx.fillRect(0, 0, width, CANVAS_HEIGHT);

    const totalTStates = transitions[transitions.length - 1].tState;
    if (totalTStates === 0) return;

    // Bucket transitions by x-position
    const buckets = new Float64Array(width);
    for (let i = 0; i < transitions.length; i++) {
      const x = Math.floor((transitions[i].tState / totalTStates) * (width - 1));
      buckets[x]++;
    }

    // Find max for normalization
    let max = 0;
    for (let i = 0; i < width; i++) {
      if (buckets[i] > max) max = buckets[i];
    }
    if (max === 0) return;

    // Draw bars
    for (let x = 0; x < width; x++) {
      const normalized = buckets[x] / max;
      const barHeight = Math.max(1, normalized * (CANVAS_HEIGHT - 20));

      // Color gradient: low → mid → high density
      let color: string;
      if (normalized < 0.15) color = BAR_COLOR_LOW;
      else if (normalized < 0.5) color = BAR_COLOR_MID;
      else color = BAR_COLOR_HIGH;

      ctx.fillStyle = color;
      ctx.fillRect(x, CANVAS_HEIGHT - 10 - barHeight, 1, barHeight);
    }

    // Timeline markers
    ctx.fillStyle = "#444";
    ctx.font = "10px monospace";
    ctx.textAlign = "center";
    for (let i = 0; i <= 4; i++) {
      const x = (i / 4) * (width - 1);
      const sec = (i / 4) * (totalTStates / (useTapeConverterStore.getState().parsedClockHz || 3500000));
      const label = sec < 60 ? `${sec.toFixed(1)}s` : `${Math.floor(sec / 60)}:${Math.floor(sec % 60).toString().padStart(2, "0")}`;
      ctx.fillText(label, x, CANVAS_HEIGHT - 1);
    }
  }, [transitions, transitionCount, resolvedTheme]);

  return (
    <canvas
      ref={canvasRef}
      className="w-full rounded"
      style={{ height: CANVAS_HEIGHT, background: "var(--retro-dark)" }}
    />
  );
}
