/**
 * Chiptune Studio — scope phosphor palette
 *
 * The scope is drawn as a CRT, so it uses phosphor colours rather than the
 * app's accent palette. The identities match the Character ROM Editor's colour
 * presets, but the values are restated here rather than imported: the
 * cross-tool import ban is an ESLint error, and lifting that list into
 * `src/core/` would be a refactor of another tool. Sharing one phosphor module
 * is on the follow-ups ledger.
 *
 * @module tools/chiptune/lib/scopePalette
 */

export interface ScopePhosphor {
  id: string;
  name: string;
  /** The trace. */
  foreground: string;
  /** The screen behind it. */
  background: string;
  /** Graticule lines. */
  grid: string;
}

export const SCOPE_PHOSPHORS: ScopePhosphor[] = [
  { id: "green", name: "Green Phosphor", foreground: "#33ff33", background: "#001100", grid: "#004400" },
  { id: "amber", name: "Amber Phosphor", foreground: "#ffb000", background: "#1a0a00", grid: "#4d2e00" },
  { id: "classic", name: "White Phosphor", foreground: "#ffffff", background: "#000000", grid: "#4a4a4a" },
  { id: "c64-blue", name: "C64 Blue", foreground: "#6c5eb5", background: "#40318d", grid: "#2e2266" },
  { id: "apple-green", name: "Apple II Green", foreground: "#14f53c", background: "#000000", grid: "#0a4d15" },
  { id: "ibm-cga", name: "IBM CGA Cyan", foreground: "#55ffff", background: "#000000", grid: "#005555" },
];

export const DEFAULT_PHOSPHOR_ID = "green";

export function phosphorById(id: string): ScopePhosphor {
  return SCOPE_PHOSPHORS.find((preset) => preset.id === id) ?? SCOPE_PHOSPHORS[0];
}

export type ScopeMode = "wave" | "spectrum";

/**
 * Where to start drawing a repeating waveform so it stops sliding across the
 * screen.
 *
 * A real oscilloscope triggers on a rising edge through a threshold; without
 * it, every frame starts at an arbitrary phase and the trace crawls. Returns
 * the first upward zero-crossing in the first half of the buffer, or 0 when
 * there is nothing to lock onto — silence, or a signal slower than the window.
 */
export function findTrigger(samples: Float32Array, threshold = 0): number {
  const limit = samples.length >> 1;
  for (let i = 1; i < limit; i += 1) {
    if (samples[i - 1] <= threshold && samples[i] > threshold) return i;
  }
  return 0;
}

/**
 * Map an FFT bin to its x position, logarithmically.
 *
 * Linear bins waste four fifths of the screen on frequencies above where chip
 * music lives; a log axis puts a bass note and a lead an equal distance apart,
 * which is what makes the display readable as music.
 */
export function binToX(bin: number, binCount: number, width: number, minBin = 1): number {
  const clamped = Math.max(minBin, bin);
  const ratio = Math.log(clamped / minBin) / Math.log(binCount / minBin);
  return ratio * width;
}
