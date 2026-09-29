import type { Board, UnusedLayerRemoval, Via } from "@/tools/schematics/lib/kicad/board/BoardTypes";
import { rotatePoint } from "@/tools/schematics/lib/kicad/common/geometry";
import type { Vec2 } from "@/tools/schematics/lib/kicad/common/KicadTypes";
import { tessellateArc } from "@/tools/schematics/lib/kicad/common/parseCommon";
import type { BoardSide } from "@/tools/schematics/lib/render/board/boardStyle";
import { dashPath, dashPattern, type LineStyle } from "@/tools/schematics/lib/render/core/dashes";
import { DisplayListBuilder, type BatchStyle } from "@/tools/schematics/lib/render/core/displayList";
import type { HitItem, HitShape } from "@/tools/schematics/lib/render/core/hitIndex";
import { layoutStrokeText, type StrokeTextAttributes } from "@/tools/schematics/lib/render/text/strokeText";

export type BoardHitKind = "pad" | "via" | "track" | "footprint" | "zone";

export interface BoardHit {
  kind: BoardHitKind;
  /** `pad:<footprint uuid>/<pad index>`, `fp:`, `t:`, `v:` or `z:` plus the uuid (or `#index`). */
  key: string;
  /** Index into `Board.nets`; 0 is unconnected. */
  net: number;
  /** Board layer the item was picked on (pads and vias: their first copper layer). */
  layer: string;
  ref?: string;
  pin?: string;
}

// Pads win over vias over tracks; footprint bodies and zones only when nothing else is near.
const HIT_PRIORITY: Record<BoardHitKind, number> = { pad: 0, via: 1, track: 2, footprint: 3, zone: 4 };

/** Copper a pad or via can connect to: a track segment, or a via as a zero-length segment. */
export interface CopperLink {
  a: Vec2;
  b: Vec2;
  halfWidth: number;
  layers: readonly string[];
  via: boolean;
}

export interface BoardPaintContext {
  readonly builder: DisplayListBuilder;
  readonly hits: HitItem<BoardHit>[];
  readonly board: Board;
  /** Copper layers in stack order. */
  readonly copper: readonly string[];
  readonly side: BoardSide;
  /** Tracks and vias per net, for padstacks that drop unconnected layers. */
  readonly links: Map<number, CopperLink[]>;
}

/** Copper layers a via spans, top to bottom. */
export function viaSpan(copper: readonly string[], via: Via): string[] {
  const a = copper.indexOf(via.layers[0]);
  const b = copper.indexOf(via.layers[1]);
  if (a < 0 || b < 0) return [...copper];
  return copper.slice(Math.min(a, b), Math.max(a, b) + 1);
}

/** Tile size (mm) of board drawing: zoomed in, batches that span the board are drawn only by their tiles in view. */
const BOARD_TILE_MM = 32;

export function createBoardPaintContext(board: Board, copper: readonly string[], side: BoardSide): BoardPaintContext {
  const links = new Map<number, CopperLink[]>();
  const add = (net: number, link: CopperLink) => {
    const list = links.get(net);
    if (list) list.push(link);
    else links.set(net, [link]);
  };
  for (const track of board.tracks) {
    const points = track.kind === "arc" && track.mid ? tessellateArc(track.start, track.mid, track.end, 0.005) : [track.start, track.end];
    for (let i = 1; i < points.length; i++) add(track.net, { a: points[i - 1]!, b: points[i]!, halfWidth: track.width / 2, layers: [track.layer], via: false });
  }
  for (const via of board.vias) add(via.net, { a: via.at, b: via.at, halfWidth: via.size / 2, layers: viaSpan(copper, via), via: true });
  return { builder: new DisplayListBuilder(BOARD_TILE_MM), hits: [], board, copper, side, links };
}

/**
 * `PAD::FlashLayer` / `PCB_VIA::FlashLayer`: with unused layers removed, copper stays
 * on the outer layers if asked, on zone-connected layers, and where a track (or, for
 * pads, a via) of the same net touches the item on that layer.
 */
export function flashesOn(ctx: BoardPaintContext, item: { net: number; unusedLayers?: UnusedLayerRemoval }, layer: string, touches: (link: CopperLink) => boolean, ends: readonly string[], viasConnect: boolean): boolean {
  const removal = item.unusedLayers;
  if (!removal || (removal.keepEndLayers && ends.includes(layer)) || removal.zoneLayers.includes(layer)) return true;
  return (ctx.links.get(item.net) ?? []).some((link) => (viasConnect || !link.via) && link.layers.includes(layer) && touches(link));
}

/** Batch net of a board net index: the unconnected net never highlights. */
export const batchNet = (net: number) => (net > 0 ? net : -1);

export function boardItemKey(prefix: "t" | "v" | "z", uuid: string | undefined, index: number): string {
  return `${prefix}:${uuid ?? `#${index}`}`;
}

/** Registers a pickable item; copper off the active side ranks behind the same kind on it. */
export function addBoardHit(ctx: BoardPaintContext, hit: BoardHit, shape: HitShape): void {
  const activeCopper = ctx.side === "front" ? "F.Cu" : "B.Cu";
  const behind = hit.kind !== "pad" && hit.kind !== "via" && hit.layer !== activeCopper ? 1 : 0;
  ctx.hits.push({ shape, priority: HIT_PRIORITY[hit.kind] * 2 + behind, area: hit.kind === "zone" || hit.kind === "footprint", data: hit });
}

/** Strokes a path, dashed per KiCad when the style is not solid. */
export function strokeBoardPath(ctx: BoardPaintContext, style: BatchStyle, width: number, points: Vec2[], lineStyle: LineStyle = "solid", closed = false): void {
  if (lineStyle === "solid") {
    ctx.builder.stroke(style, width, { kind: "polyline", points, closed });
    return;
  }
  for (const piece of dashPath(closed ? [...points, points[0]!] : points, dashPattern(lineStyle, width))) {
    ctx.builder.stroke(style, width, { kind: "polyline", points: piece });
  }
}

/** Board text shorter than this on screen, in CSS pixels, is left out: it can't be read, and a whole board holds a lot of it. */
export const READABLE_TEXT_PX = 3;

/** `style` for text `height` mm tall: drawn from the zoom where it is readable, and never before `style` itself allows. */
export function textStyle(style: BatchStyle, height: number): BatchStyle {
  return { ...style, minScale: Math.max(style.minScale ?? 0, READABLE_TEXT_PX / height) };
}

function addTextStrokes(ctx: BoardPaintContext, style: BatchStyle, text: string, position: Vec2, attrs: StrokeTextAttributes): void {
  const readable = textStyle(style, attrs.height);
  for (const stroke of layoutStrokeText(text, position, attrs).strokes) ctx.builder.stroke(readable, attrs.strokeWidth, { kind: "polyline", points: stroke });
}

/** `PCB_PAINTER::strokeText`: left/right-justified text moves 0.16 pen widths along its direction. */
export function strokeBoardText(ctx: BoardPaintContext, style: BatchStyle, text: string, position: Vec2, attrs: StrokeTextAttributes): void {
  const [fx, fy] = rotatePoint([0.16 * attrs.strokeWidth, 0], [0, 0], attrs.angle);
  const mirrored = attrs.mirror === true;
  let sign = 0;
  if ((attrs.hJustify === "left" && !mirrored) || (attrs.hJustify === "right" && mirrored)) sign = -1;
  else if ((attrs.hJustify === "right" && !mirrored) || (attrs.hJustify === "left" && mirrored)) sign = 1;
  addTextStrokes(ctx, style, text, [position[0] + sign * fx, position[1] + sign * fy], attrs);
}

/**
 * `GAL::BitmapText` as drawn by the stroke font: centred, 95 % high, 74 % of the
 * pen, and mirrored on the back view so labels stay readable.
 */
export function bitmapText(ctx: BoardPaintContext, style: BatchStyle, text: string, position: Vec2, size: Vec2, pen: number, angle: number): void {
  addTextStrokes(ctx, style, text, position, {
    width: size[0],
    height: size[1] * 0.95,
    strokeWidth: pen * 0.74,
    angle,
    hJustify: "center",
    vJustify: "center",
    mirror: ctx.side === "back",
  });
}
