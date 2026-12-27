import { expandTextVariables } from "@/tools/schematics/lib/kicad/common/kicadText";
import type { SchematicFile } from "@/tools/schematics/lib/kicad/schematic/schematicTypes";
import { resolveSymbolInstance } from "@/tools/schematics/lib/kicad/schematic/sheetHierarchy";
import type { SubpartNaming } from "@/tools/schematics/lib/kicad/schematic/symbolNaming";
import type { DrawingSheet } from "@/tools/schematics/lib/kicad/wks/parseWks";
import { pngHeader } from "@/tools/schematics/lib/kicad/common/pngHeader";
import type { DisplayList, DisplayListBuilder } from "@/tools/schematics/lib/render/core/displayList";
import { HitIndex } from "@/tools/schematics/lib/render/core/hitIndex";
import { paintLabels } from "@/tools/schematics/lib/render/schematic/paintLabels";
import { paintNotes } from "@/tools/schematics/lib/render/schematic/paintNotes";
import { paintSheet } from "@/tools/schematics/lib/render/schematic/paintSheets";
import { paintSymbol } from "@/tools/schematics/lib/render/schematic/paintSymbols";
import { paintWiring } from "@/tools/schematics/lib/render/schematic/paintWiring";
import { createSchPaintContext, type SchHit, type SchPaintOptions } from "@/tools/schematics/lib/render/schematic/schPaintContext";
import type { SchematicStyle } from "@/tools/schematics/lib/render/schematic/schematicStyle";
import { layoutDrawingSheet, paintDrawingSheet, sheetVariableResolver, type SheetVariables } from "@/tools/schematics/lib/render/wks/drawingSheet";

export interface SchematicPageOptions extends SchPaintOptions {
  style: SchematicStyle;
  /** KIID path of the sheet instance; picks references and units in reused sheets. */
  sheetPath: string;
  /** KiCad 6 `symbol_instances` of the root sheet, keyed like `resolveSymbolInstance` expects. */
  legacyInstances?: Map<string, { reference: string; unit: number }>;
  naming?: SubpartNaming;
  drawingSheet?: { sheet: DrawingSheet; variables: SheetVariables; firstPage: boolean };
}

export interface SchematicPage {
  list: DisplayList;
  hits: HitIndex<SchHit>;
}

const MM_PER_INCH = 25.4;

/** The sheet's pictures: each its pixels over its resolution, times its scale, about its place. */
function paintImages(builder: DisplayListBuilder, file: SchematicFile): void {
  for (const image of file.images) {
    const header = pngHeader(image.data);
    if (!header) continue;
    const halfWidth = ((header.width / header.ppi) * MM_PER_INCH * image.scale) / 2;
    const halfHeight = ((header.height / header.ppi) * MM_PER_INCH * image.scale) / 2;
    builder.image(image.data, { minX: image.at[0] - halfWidth, minY: image.at[1] - halfHeight, maxX: image.at[0] + halfWidth, maxY: image.at[1] + halfHeight });
  }
}

/** Everything on one schematic sheet instance, in KiCad's look. */
export function paintSchematicPage(file: SchematicFile, options: SchematicPageOptions): SchematicPage {
  const resolve = options.drawingSheet && sheetVariableResolver(options.drawingSheet.variables);
  const ctx = createSchPaintContext(options.style, {
    ...options,
    expandText: options.expandText ?? (resolve ? (text) => expandTextVariables(text, resolve) : undefined),
  });
  const { width, height } = file.paper;
  ctx.builder.stroke({ layer: "page_limits", role: "page_limits" }, options.style.defaultLineWidth, {
    kind: "polyline",
    points: [
      [0, 0],
      [width, 0],
      [width, height],
      [0, height],
    ],
    closed: true,
  });
  if (options.drawingSheet && resolve) {
    const { sheet, firstPage } = options.drawingSheet;
    const layout = layoutDrawingSheet(sheet, { width, height, firstPage, defaultPen: options.style.defaultLineWidth, resolve });
    paintDrawingSheet(ctx.builder, layout, { layer: "drawingsheet", role: "worksheet" });
  }
  paintImages(ctx.builder, file);
  paintNotes(ctx, file);
  paintWiring(ctx, file);
  paintLabels(ctx, file);
  for (const symbol of file.symbols) {
    paintSymbol(ctx, symbol, file.libSymbols[symbol.libKey], resolveSymbolInstance(symbol, options.sheetPath, options.legacyInstances), options.naming);
  }
  for (const sheet of file.sheets) paintSheet(ctx, sheet);
  return { list: ctx.builder.build(), hits: new HitIndex(ctx.hits) };
}
