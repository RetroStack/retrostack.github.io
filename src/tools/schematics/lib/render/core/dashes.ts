import type { StrokeType, Vec2 } from "@/tools/schematics/lib/kicad/common/KicadTypes";

export type LineStyle = Exclude<StrokeType, "default">;

export interface DashRatios {
  /** Project `dashed_lines_dash_length_ratio` (KiCad default 12). */
  dash: number;
  /** Project `dashed_lines_gap_length_ratio` (KiCad default 3). */
  gap: number;
}

export const DEFAULT_DASH_RATIOS: DashRatios = { dash: 12, gap: 3 };

/**
 * Drawn/skipped lengths for a stroke (`STROKE_PARAMS::Stroke` with
 * `RENDER_SETTINGS::GetDashLength/GetDotLength/GetGapLength`); round caps make each
 * drawn piece one width longer, so KiCad shortens dashes and lengthens gaps by one width.
 */
export function dashPattern(style: LineStyle, width: number, ratios: DashRatios = DEFAULT_DASH_RATIOS): number[] {
  const dash = Math.max(ratios.dash - 1, 1) * width;
  const dot = 0.2 * width;
  const gap = Math.max(ratios.gap + 1, 1) * width;
  switch (style) {
    case "dash":
      return [dash, gap];
    case "dot":
      return [dot, gap];
    case "dash_dot":
      return [dash, gap, dot, gap];
    case "dash_dot_dot":
      return [dash, gap, dot, gap, dot, gap];
    case "solid":
      return [];
  }
}

/**
 * Splits a path into its drawn pieces, walking the pattern from the path start.
 * Pieces at even pattern positions are drawn; the last one is clipped at the end.
 */
export function dashPath(points: Vec2[], pattern: number[]): Vec2[][] {
  if (pattern.length === 0 || points.length < 2) return [points];
  const pieces: Vec2[][] = [];
  let index = 0;
  let remaining = pattern[0]!;
  let current: Vec2[] | undefined = [points[0]!];
  for (let i = 1; i < points.length; i++) {
    let [x, y] = points[i - 1]!;
    const [ex, ey] = points[i]!;
    let length = Math.hypot(ex - x, ey - y);
    while (length > 0) {
      const step = Math.min(remaining, length);
      const t = step / length;
      x += (ex - x) * t;
      y += (ey - y) * t;
      length -= step;
      remaining -= step;
      current?.push([x, y]);
      if (remaining <= 1e-12) {
        if (current) pieces.push(current);
        index = (index + 1) % pattern.length;
        remaining = pattern[index]!;
        current = index % 2 === 0 ? [[x, y]] : undefined;
      }
    }
  }
  if (current && current.length > 1) pieces.push(current);
  return pieces;
}
