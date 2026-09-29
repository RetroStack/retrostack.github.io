import type { Rgba } from "@/tools/schematics/lib/kicad/common/KicadTypes";

// Ports of KiCad's COLOR4D helpers on 0–255 channels; alpha is left unchanged unless stated.

/** `Brightened`: moves each channel towards white by `factor`. */
export function brightened([r, g, b, a]: Rgba, factor: number): Rgba {
  return [r * (1 - factor) + 255 * factor, g * (1 - factor) + 255 * factor, b * (1 - factor) + 255 * factor, a];
}

/** `Darkened`: scales each channel towards black by `factor`. */
export function darkened([r, g, b, a]: Rgba, factor: number): Rgba {
  return [r * (1 - factor), g * (1 - factor), b * (1 - factor), a];
}

/** `Mix`: `other·(1 − factor) + color·factor`, keeping the colour's alpha. */
export function mix(color: Rgba, other: Rgba, factor: number): Rgba {
  const channel = (i: number) => other[i]! * (1 - factor) + color[i]! * factor;
  return [channel(0), channel(1), channel(2), color[3]];
}

export function withAlpha([r, g, b]: Rgba, alpha: number): Rgba {
  return [r, g, b, alpha];
}

/** `Desaturate`: HSL with the saturation removed, i.e. the grey of the colour's lightness. */
export function desaturate([r, g, b, a]: Rgba): Rgba {
  const lightness = (Math.max(r, g, b) + Math.min(r, g, b)) / 2;
  return [lightness, lightness, lightness, a];
}

export function toCss([r, g, b, a]: Rgba): string {
  return `rgba(${Math.round(r)}, ${Math.round(g)}, ${Math.round(b)}, ${Math.round(a * 1000) / 1000})`;
}
