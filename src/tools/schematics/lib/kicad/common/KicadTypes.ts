/** Coordinates are millimetres with +x right and +y down (KiCad page space). */
export type Vec2 = [number, number];

/** Red, green, blue in 0–255 and alpha in 0–1, as KiCad writes `(color r g b a)`. */
export type Rgba = [number, number, number, number];

export type HJustify = "left" | "center" | "right";
export type VJustify = "top" | "center" | "bottom";

export interface TextEffects {
  height: number;
  width: number;
  thickness?: number;
  bold?: boolean;
  italic?: boolean;
  face?: string;
  color?: Rgba;
  lineSpacing?: number;
  hJustify: HJustify;
  vJustify: VJustify;
  mirror?: boolean;
  hidden?: boolean;
  href?: string;
}

export type StrokeType = "default" | "solid" | "dash" | "dot" | "dash_dot" | "dash_dot_dot";

export interface Stroke {
  width: number;
  type: StrokeType;
  color?: Rgba;
}

export type FillType = "none" | "outline" | "background" | "color";

export interface Fill {
  type: FillType;
  color?: Rgba;
}

export interface Paper {
  name: string;
  width: number;
  height: number;
  portrait: boolean;
}

export interface TitleBlock {
  title?: string;
  date?: string;
  rev?: string;
  company?: string;
  /** Index 1–9 as in `(comment N "…")`. */
  comments: Record<number, string>;
}
