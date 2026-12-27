import { segmentDistance } from "@/tools/schematics/lib/kicad/common/geometry";
import type { Stroke, Vec2 } from "@/tools/schematics/lib/kicad/common/kicadTypes";
import { schItemKey } from "@/tools/schematics/lib/kicad/schematic/itemKeys";
import type { SchematicFile } from "@/tools/schematics/lib/kicad/schematic/schematicTypes";
import { addHit, lineStyleOf, strokePath, type SchPaintContext } from "@/tools/schematics/lib/render/schematic/schPaintContext";
import { colorRole, SCH_IU } from "@/tools/schematics/lib/render/schematic/schematicStyle";

/** `DEFAULT_NOCONNECT_SIZE` (48 mil). */
const NO_CONNECT_SIZE = 48 * 0.0254;

/**
 * A wire, a bus or a bus entry. What it says of itself comes first, then its net's class, then
 * the project's defaults (`SCH_LINE::GetPenWidth`, `GetLineColor` and `GetEffectiveLineStyle`).
 */
function paintConductor(ctx: SchPaintContext, kind: "wire" | "bus" | "busEntry", key: string, points: Vec2[], stroke: Stroke): void {
  const layer = kind === "bus" ? "bus" : "wire";
  const net = ctx.netOf(key);
  const netClass = ctx.netClassOf(net);
  const classWidth = kind === "bus" ? (netClass?.busWidth ?? ctx.style.busWidth) : (netClass?.wireWidth ?? ctx.style.wireWidth);
  const width = Math.max(stroke.width > 0 ? stroke.width : classWidth, ctx.style.minPenWidth);
  const lineStyle = stroke.type === "default" ? (netClass?.lineStyle ?? "solid") : lineStyleOf(stroke.type);
  strokePath(ctx, { layer, role: colorRole(stroke.color ?? netClass?.color, layer), net }, width, points, lineStyle);
  addHit(ctx, kind, key, net, { kind: "polyline", points, width });
}

/** `SCH_SCREEN::GetBus`: a bus segment passes through the point (within half its pen and 1 IU). */
function onBus(sheet: SchematicFile, point: Vec2, busWidth: number): boolean {
  return sheet.buses.some((bus) => {
    const width = bus.stroke.width > 0 ? bus.stroke.width : busWidth;
    return segmentDistance(point, bus.start, bus.end) <= width / 2 + SCH_IU;
  });
}

/** Wires, buses, bus entries, junctions and no-connect flags (`SCH_PAINTER::draw` for each). */
export function paintWiring(ctx: SchPaintContext, sheet: SchematicFile): void {
  sheet.wires.forEach((wire, i) => paintConductor(ctx, "wire", schItemKey("w", wire.uuid, i), [wire.start, wire.end], wire.stroke));
  sheet.buses.forEach((bus, i) => paintConductor(ctx, "bus", schItemKey("b", bus.uuid, i), [bus.start, bus.end], bus.stroke));
  sheet.busEntries.forEach((entry, i) => {
    const end: Vec2 = [entry.at[0] + entry.size[0], entry.at[1] + entry.size[1]];
    paintConductor(ctx, "busEntry", schItemKey("be", entry.uuid, i), [entry.at, end], entry.stroke);
  });

  sheet.junctions.forEach((junction, i) => {
    const key = schItemKey("j", junction.uuid, i);
    const net = ctx.netOf(key);
    const netClass = ctx.netClassOf(net);
    let diameter = junction.diameter > 0 ? junction.diameter : ctx.style.junctionDiameter;
    // A 1 IU diameter means "draw no junctions"; otherwise at least 170 % of the width of its net's wires.
    if (Math.abs(diameter - SCH_IU) > SCH_IU / 2) diameter = Math.max(diameter, (netClass?.wireWidth ?? ctx.style.wireWidth) * 1.7);
    const radius = Math.max(diameter / 2, SCH_IU);
    if (radius <= SCH_IU * 1.5) return;
    const layer = onBus(sheet, junction.at, ctx.style.busWidth) ? "bus_junction" : "junction";
    ctx.builder.fill({ layer, role: colorRole(junction.color ?? netClass?.color, layer), net }, { kind: "circle", center: junction.at, radius });
    addHit(ctx, "junction", key, net, { kind: "circle", center: junction.at, radius });
  });

  sheet.noConnects.forEach((noConnect, i) => {
    const key = schItemKey("nc", noConnect.uuid, i);
    const net = ctx.netOf(key);
    const width = Math.max(ctx.style.defaultLineWidth, ctx.style.minPenWidth);
    const delta = Math.max(NO_CONNECT_SIZE, ctx.style.defaultLineWidth * 3) / 2;
    const [x, y] = noConnect.at;
    const style = { layer: "no_connect", role: "no_connect", net };
    ctx.builder.stroke(style, width, { kind: "polyline", points: [[x - delta, y - delta], [x + delta, y + delta]] });
    ctx.builder.stroke(style, width, { kind: "polyline", points: [[x - delta, y + delta], [x + delta, y - delta]] });
    addHit(ctx, "noConnect", key, net, { kind: "box", bounds: { minX: x - delta, minY: y - delta, maxX: x + delta, maxY: y + delta } });
  });
}
