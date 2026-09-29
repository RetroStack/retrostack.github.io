import { copperLayers } from "@/tools/schematics/lib/kicad/board/boardLayers";
import type { Board } from "@/tools/schematics/lib/kicad/board/BoardTypes";
import { mergeBounds, type Bounds } from "@/tools/schematics/lib/kicad/common/geometry";
import type { VariableResolver } from "@/tools/schematics/lib/kicad/common/kicadText";
import { createBoardPaintContext, type BoardHit } from "@/tools/schematics/lib/render/board/boardPaintContext";
import type { BoardSide } from "@/tools/schematics/lib/render/board/boardStyle";
import { paintTracks, paintVias, paintZones } from "@/tools/schematics/lib/render/board/paintCopper";
import { paintFootprint } from "@/tools/schematics/lib/render/board/paintFootprints";
import { paintBoardShape, paintBoardText, paintDimension } from "@/tools/schematics/lib/render/board/paintGraphics";
import type { DisplayList } from "@/tools/schematics/lib/render/core/displayList";
import { HitIndex } from "@/tools/schematics/lib/render/core/hitIndex";

export interface BoardPaintOptions {
  /** Front view, or the mirrored back view with texts kept readable. */
  side?: BoardSide;
  /** Resolves `${…}` in board texts after footprint and layer variables. */
  variables?: VariableResolver;
}

export interface BoardPicture {
  list: DisplayList;
  hits: HitIndex<BoardHit>;
  /** Board outline (Edge.Cuts) bounds, else the bounds of everything drawn. */
  boardBounds?: Bounds;
}

function boardBounds(list: DisplayList): Bounds | undefined {
  const merge = (layers: string[]) => {
    let bounds: Bounds | undefined;
    for (const layer of layers) for (const batch of list.layers.get(layer) ?? []) bounds = mergeBounds(bounds, batch.bounds);
    return bounds;
  };
  return merge(["Edge.Cuts"]) ?? list.bounds;
}

/** Everything on a board in pcbnew's look, for one viewing side; the page and its drawing sheet are left out. */
export function paintBoard(board: Board, options: BoardPaintOptions = {}): BoardPicture {
  const copper = copperLayers(board.layers);
  const ctx = createBoardPaintContext(board, copper, options.side ?? "front");
  const names = new Map(board.layers.map((l) => [l.name, l.userName ?? l.name]));
  const layerName = (layer: string) => names.get(layer) ?? layer;
  const resolve: VariableResolver = options.variables ?? (() => undefined);
  paintZones(ctx, board.zones);
  paintTracks(ctx);
  paintVias(ctx);
  for (const shape of board.graphics) paintBoardShape(ctx, shape);
  for (const text of board.texts) paintBoardText(ctx, text, text.at, (v) => (v === "LAYER" ? layerName(text.layer) : resolve(v)));
  for (const dimension of board.dimensions) paintDimension(ctx, dimension, resolve);
  for (const footprint of board.footprints) paintFootprint(ctx, footprint, layerName, resolve);
  const list = ctx.builder.build();
  return { list, hits: new HitIndex(ctx.hits), boardBounds: boardBounds(list) };
}
