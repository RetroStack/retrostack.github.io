import type { Track, Via, Zone } from "@/tools/schematics/lib/kicad/board/BoardTypes";
import { isCopperLayer } from "@/tools/schematics/lib/kicad/board/boardLayers";
import { segmentDistance } from "@/tools/schematics/lib/kicad/common/geometry";
import { printableCharCount, unescapeKicadString } from "@/tools/schematics/lib/kicad/common/kicadText";
import type { Vec2 } from "@/tools/schematics/lib/kicad/common/KicadTypes";
import { tessellateArc } from "@/tools/schematics/lib/kicad/common/parseCommon";
import { addBoardHit, batchNet, bitmapText, boardItemKey, flashesOn, viaSpan, type BoardPaintContext, type CopperLink } from "@/tools/schematics/lib/render/board/boardPaintContext";
import { HOLE_WALL_THICKNESS, netnameLayer, netnameRole, PX_PER_MM, viaLayer, zoneLayer, zoneRole } from "@/tools/schematics/lib/render/board/boardStyle";

const ARC_ERROR = 0.005;
/** KiCad's `PCB_RENDER_SETTINGS::MAX_FONT_SIZE`. */
export const MAX_LABEL_SIZE = 10;
/** Net labels repeat about once per screen width at the zoom where they appear (~1000 px). */
const LABEL_REPEAT_PX = 1000;
/** The most times a net's name is written along one track. The distance between names follows the track's width, which is the file's. */
const MAX_NAMES_PER_TRACK = 256;
/** The most hatch lines drawn across one zone. A pitch that asks for more is drawn at the pitch that gives this many. */
export const MAX_HATCH_LINES = 10_000;
/** The most outline edges those lines are tested against, in all: every line is tested against every edge. */
const MAX_HATCH_TESTS = 500_000;
/** The most layers one zone is drawn on. A board has a few dozen. */
const MAX_ZONE_LAYERS = 128;

/** `NETINFO_ITEM::GetDisplayNetname`: the last path element, unescaped. */
export function displayNetName(name: string): string {
  return unescapeKicadString(name.slice(name.lastIndexOf("/") + 1));
}

/** `renderNetNameForSegment`: names along straight tracks long enough to hold them. */
function trackNetName(ctx: BoardPaintContext, track: Track): void {
  const name = displayNetName(ctx.board.nets[track.net]?.name ?? "");
  const [dx, dy] = [track.end[0] - track.start[0], track.end[1] - track.start[1]];
  const length = Math.hypot(dx, dy);
  if (!name || track.width <= 0 || length < track.width * name.length) return;
  let angle = dy === 0 ? 0 : dx === 0 ? 90 : (-Math.atan2(dy, dx) * 180) / Math.PI;
  if (angle < -90) angle += 180;
  else if (angle > 90) angle -= 180;
  const minScale = (4 * PX_PER_MM) / track.width;
  const count = Math.min(MAX_NAMES_PER_TRACK, Math.max(1, Math.round(length / (LABEL_REPEAT_PX / minScale))));
  const style = { layer: netnameLayer(track.layer), role: netnameRole(track.layer), net: batchNet(track.net), minScale };
  for (let i = 1; i <= count; i++) {
    const t = i / (count + 1);
    const size = track.width * 0.55;
    bitmapText(ctx, style, name, [track.start[0] + dx * t, track.start[1] + dy * t], [size, size], track.width / 12, angle);
  }
}

export function paintTracks(ctx: BoardPaintContext): void {
  ctx.board.tracks.forEach((track, i) => {
    if (!ctx.copper.includes(track.layer)) return;
    const points = track.kind === "arc" && track.mid ? tessellateArc(track.start, track.mid, track.end, ARC_ERROR) : [track.start, track.end];
    ctx.builder.stroke({ layer: track.layer, role: track.layer, net: batchNet(track.net) }, track.width, { kind: "polyline", points });
    addBoardHit(ctx, { kind: "track", key: boardItemKey("t", track.uuid, i), net: track.net, layer: track.layer }, { kind: "polyline", points, width: track.width });
    if (track.kind === "segment" && track.net > 0) trackNetName(ctx, track);
  });
}

function halfDisc(center: Vec2, radius: number, fromDegrees: number): Vec2[] {
  const points: Vec2[] = [];
  for (let i = 0; i <= 36; i++) {
    const a = ((fromDegrees + i * 5) * Math.PI) / 180;
    points.push([center[0] + radius * Math.cos(a), center[1] + radius * Math.sin(a)]);
  }
  return points;
}

/** Copper layer number as KiCad shows it on blind/buried vias (F.Cu = 1, In1.Cu = 2, B.Cu = last). */
function layerNumber(copper: readonly string[], layer: string): number {
  if (layer === "F.Cu") return 1;
  if (layer === "B.Cu") return copper.length;
  return Number(/^In(\d+)\.Cu$/.exec(layer)?.[1] ?? 0) + 1;
}

/** Net name and, for blind/buried vias, the layer pair (`PCB_PAINTER::draw(PCB_VIA)` netname layer). */
function viaLabel(ctx: BoardPaintContext, via: Via, span: string[]): void {
  const name = displayNetName(ctx.board.nets[via.net]?.name ?? "");
  const showLayers = via.viaType !== "through";
  if (!name && !showLayers) return;
  const size = Math.min(via.size, MAX_LABEL_SIZE);
  const tsize = Math.min((1.5 * size) / Math.max(printableCharCount(name), showLayers ? 6 : 3), size) * 0.75;
  const style = { layer: "via_netnames", role: "via_netnames", net: batchNet(via.net), minScale: (10 * PX_PER_MM) / via.size };
  let y = via.at[1];
  if (name && showLayers) y += (tsize * 1.3) / 2;
  if (name) bitmapText(ctx, style, name, [via.at[0], y], [tsize, tsize], tsize / 10, 0);
  if (showLayers) {
    const ids = `${layerNumber(ctx.copper, span[0]!)}-${layerNumber(ctx.copper, span[span.length - 1]!)}`;
    bitmapText(ctx, style, ids, [via.at[0], name ? y - tsize * 1.3 : y], [tsize, tsize], tsize / 10, 0);
  }
}

/** KiCad 9 vias: a ring per copper layer in its colour, a light hole wall and a golden hole. */
export function paintVias(ctx: BoardPaintContext): void {
  ctx.board.vias.forEach((via, i) => {
    const net = batchNet(via.net);
    const span = viaSpan(ctx.copper, via);
    const annular = (via.size - via.drill) / 2;
    const ends = [span[0]!, span[span.length - 1]!];
    const touches = (link: CopperLink) => segmentDistance(via.at, link.a, link.b) <= via.size / 2 + link.halfWidth;
    if (annular > 0) {
      for (const layer of span) {
        if (!flashesOn(ctx, via, layer, touches, ends, false)) continue;
        ctx.builder.stroke({ layer: viaLayer(layer), role: layer, net }, annular, { kind: "circle", center: via.at, radius: via.size / 2 - annular / 2 });
      }
    }
    ctx.builder.fill({ layer: "via_holewalls", role: "via_holewalls", net }, { kind: "circle", center: via.at, radius: via.drill / 2 + HOLE_WALL_THICKNESS });
    const [top, bottom] = [span[0]!, span[span.length - 1]!];
    if (via.viaType === "through" || (top === ctx.copper[0] && bottom === ctx.copper[ctx.copper.length - 1])) {
      ctx.builder.fill({ layer: "via_holes", role: "via_holes", net }, { kind: "circle", center: via.at, radius: via.drill / 2 });
    } else {
      ctx.builder.fill({ layer: "via_holes", role: top, net }, { kind: "polygon", rings: [halfDisc(via.at, via.drill / 2, 180)] });
      ctx.builder.fill({ layer: "via_holes", role: bottom, net }, { kind: "polygon", rings: [halfDisc(via.at, via.drill / 2, 0)] });
    }
    viaLabel(ctx, via, span);
    addBoardHit(ctx, { kind: "via", key: boardItemKey("v", via.uuid, i), net: via.net, layer: top }, { kind: "circle", center: via.at, radius: via.size / 2 });
  });
}

/** KiCad's `FindLineSegmentIntersection` with the line y = a + slope·x; the segment start is excluded. */
function lineSegmentIntersection(a: number, slope: number, [xi, yi]: Vec2, [xf, yf]: Vec2): Vec2 | undefined {
  if (xf !== xi) {
    const d = (yf - yi) / (xf - xi);
    if (Math.abs(slope - d) < 1e-12) return undefined;
    const c = yf - d * xf;
    const x = (c - a) / (slope - d);
    const y = a + slope * x;
    if ((x >= xi && x > xf) || (x <= xi && x < xf)) return undefined;
    if (yf !== yi && ((y > yi && y > yf) || (y < yi && y < yf))) return undefined;
    return [x, y];
  }
  const y = a + slope * xi;
  if ((y >= yi && y > yf) || (y <= yi && y < yf)) return undefined;
  return [xi, y];
}

/** `ZONE::HatchBorder`: ~35° hatch across the outline, full chords or stubs one pitch long. */
export function zoneHatchLines(zone: Zone): [Vec2, Vec2][] {
  const { style, pitch } = zone.hatch;
  const vertices = zone.outline.flat();
  if (style === "none" || pitch <= 0 || vertices.length === 0) return [];
  const xs = vertices.map((p) => p[0]);
  const ys = vertices.map((p) => p[1]);
  const [minX, maxX, minY, maxY] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const pitched = style === "edge" ? pitch : 2 * pitch;
  // KiCad 9 numbers copper layers even and all others odd; the slope follows the first layer.
  const flag = isCopperLayer(zone.layers[0] ?? "") ? -1 : 1;
  const slope = 0.707106 * flag;
  const maxA = flag === 1 ? maxY - slope * minX : maxY - slope * maxX;
  const fromA = flag === 1 ? minY - slope * maxX : minY - slope * minX;
  // The pitch is the file's. A thousandth of a millimetre across a 100 mm
  // zone was 170,000 lines, and one too small to move a coordinate never
  // reached the far side. So the lines are counted first - fewer of them
  // the more edges each has to be tested against - and the loop runs by
  // their number, not until a coordinate passes the far side: far enough
  // from the origin, adding a pitch to one does not change it.
  const span = maxA - fromA;
  if (!(span > 0) || !Number.isFinite(span)) return [];
  const mostLines = Math.max(1, Math.min(MAX_HATCH_LINES, Math.floor(MAX_HATCH_TESTS / vertices.length)));
  const spacing = Math.max(pitched, span / mostLines);
  const minA = Math.trunc(fromA / spacing) * spacing;
  const lines: [Vec2, Vec2][] = [];
  // One more than the count: the first line is rounded towards zero, and may lie before the zone.
  for (let n = 0; n <= mostLines + 1; n++) {
    const a = minA + n * spacing;
    if (!(a < maxA)) break;
    const hits: Vec2[] = [];
    for (const ring of zone.outline) {
      ring.forEach((p, i) => {
        const hit = lineSegmentIntersection(a, slope, p, ring[(i + 1) % ring.length]!);
        if (hit) hits.push(hit);
      });
    }
    if (hits.length > 2) hits.sort((p, q) => q[0] - p[0]);
    for (let i = 0; i + 1 < hits.length; i += 2) {
      const [p, q] = [hits[i]!, hits[i + 1]!];
      const dx = q[0] - p[0];
      if (style === "full" || Math.abs(dx) < 2 * pitch) {
        lines.push([p, q]);
        continue;
      }
      const k = (q[1] - p[1]) / dx;
      const step = dx > 0 ? pitch : -pitch;
      lines.push([p, [p[0] + step, p[1] + step * k]]);
      lines.push([q, [q[0] - step, q[1] - step * k]]);
    }
  }
  return lines;
}

/** Zone fills at the zone opacity on their own layer; outline and hatch as hairlines on the board layer. */
export function paintZones(ctx: BoardPaintContext, zones: readonly Zone[], keyPrefix = ""): void {
  zones.forEach((zone, i) => {
    const net = batchNet(zone.net);
    const key = `${keyPrefix}${boardItemKey("z", zone.uuid, i)}`;
    for (const fill of zone.fills) {
      const style = { layer: zoneLayer(fill.layer), role: zoneRole(fill.layer), net };
      ctx.builder.fill(style, { kind: "polygon", rings: [fill.points] });
      if (zone.fillOutlineWidth) ctx.builder.stroke(style, zone.fillOutlineWidth, { kind: "polyline", points: fill.points, closed: true });
      addBoardHit(ctx, { kind: "zone", key, net: zone.net, layer: fill.layer }, { kind: "polygon", rings: [fill.points] });
    }
    const hatch = zoneHatchLines(zone);
    // Each layer once, and no more of them than a board has: the list is the file's, and the hatch is drawn again for every entry.
    for (const layer of [...new Set(zone.layers)].slice(0, MAX_ZONE_LAYERS)) {
      const style = { layer, role: layer, net };
      for (const ring of zone.outline) ctx.builder.stroke(style, 0, { kind: "polyline", points: ring, closed: true });
      for (const line of hatch) ctx.builder.stroke(style, 0, { kind: "polyline", points: line });
    }
  });
}
