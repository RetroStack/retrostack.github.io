import { copperLayers } from "@/tools/schematics/lib/kicad/board/boardLayers";
import { mergeBounds, type Bounds } from "@/tools/schematics/lib/kicad/common/geometry";
import { expandTextVariables, unescapeKicadString } from "@/tools/schematics/lib/kicad/common/kicadText";
import { buildPageRefs, intersheetRefsText, type PageRefs } from "@/tools/schematics/lib/kicad/schematic/intersheetRefs";
import type { SchematicFile } from "@/tools/schematics/lib/kicad/schematic/schematicTypes";
import { legacyInstanceMap, type SheetInstance } from "@/tools/schematics/lib/kicad/schematic/sheetHierarchy";
import type { BoardHit } from "@/tools/schematics/lib/render/board/boardPaintContext";
import { boardLayerOf, boardPolicy, type BoardSide } from "@/tools/schematics/lib/render/board/boardStyle";
import { paintBoard } from "@/tools/schematics/lib/render/board/paintBoard";
import { paintSchematicPage } from "@/tools/schematics/lib/render/schematic/paintSchematicPage";
import type { SchHit } from "@/tools/schematics/lib/render/schematic/schPaintContext";
import { schematicPolicy, schematicStyle } from "@/tools/schematics/lib/render/schematic/schematicStyle";
import { sheetVariableResolver, type SheetVariables } from "@/tools/schematics/lib/render/wks/drawingSheet";
import type { LoadedProject } from "@/tools/schematics/lib/viewer/loadProject";
import type { Scene } from "@/tools/schematics/lib/viewer/viewController";

/** `${KICAD_VERSION}`: KiCad prints the version that wrote the file. */
const kicadVersion = (generatorVersion?: string) => (generatorVersion ? `KiCad E.D.A. ${generatorVersion}` : "KiCad E.D.A.");

/** KiCad picks schematic items up to half the diagonal of its grid (50 mil by default) away. */
const SCHEMATIC_HIT_FLOOR = Math.hypot(1.27, 1.27) / 2;

/** What a sheet instance's text variables stand for. */
const sheetVariables = (loaded: LoadedProject, instance: SheetInstance, file: SchematicFile): SheetVariables => ({
  titleBlock: file.titleBlock,
  paper: file.paper.name,
  pageNumber: instance.page,
  sheetCount: loaded.project.instances.length,
  sheetName: instance.name,
  sheetPath: instance.humanPath,
  fileName: instance.file,
  kicadVersion: kicadVersion(file.generatorVersion),
  project: loaded.project.settings.textVariables,
});

const pageRefs = new WeakMap<LoadedProject, PageRefs>();

/** The pages each global label is on, by the text it shows on each: read once for a project, and only when a sheet asks. */
function pageRefsOf(loaded: LoadedProject): PageRefs {
  let refs = pageRefs.get(loaded);
  if (!refs) {
    refs = buildPageRefs(
      loaded.project.instances.map((instance) => {
        const file = loaded.sheets.get(instance.file);
        if (!file) return [];
        const resolve = sheetVariableResolver(sheetVariables(loaded, instance, file));
        return file.labels.filter((label) => label.kind === "global").map((label) => expandTextVariables(unescapeKicadString(label.text), resolve));
      }),
    );
    pageRefs.set(loaded, refs);
  }
  return refs;
}

/** One schematic sheet instance with its drawing sheet, nets from the netlist. */
export function schematicScene(loaded: LoadedProject, instance: SheetInstance): Scene<SchHit> {
  const { project, netlist } = loaded;
  const file = loaded.sheets.get(instance.file);
  const root = loaded.sheets.get(project.instances[0]!.file);
  if (!file || !root) throw new Error(`Sheet ${instance.humanPath} (${instance.file}) is missing from the bundle`);
  const items = netlist.items.get(instance.path);
  const { settings } = project;
  const pageNumbers = project.instances.map((each) => each.page);
  const virtualPage = project.instances.indexOf(instance) + 1;
  const page = paintSchematicPage(file, {
    style: schematicStyle(settings),
    sheetPath: instance.path,
    legacyInstances: legacyInstanceMap(root),
    naming: { separator: settings.subpartIdSeparator, firstId: settings.subpartFirstId },
    netOf: (key) => items?.get(key)?.net ?? -1,
    isBus: (key) => items?.get(key)?.bus ?? false,
    intersheetRefs: {
      show: settings.drawing.intersheetRefsShow,
      text: (label) => intersheetRefsText(label, virtualPage, pageRefsOf(loaded), pageNumbers, settings.drawing),
    },
    drawingSheet: {
      sheet: project.drawingSheet,
      firstPage: instance.depth === 0,
      variables: sheetVariables(loaded, instance, file),
    },
  });
  return {
    key: `schematic:${instance.path}`,
    list: page.list,
    policy: schematicPolicy(),
    hits: page.hits,
    hitFloor: SCHEMATIC_HIT_FLOOR,
    fit: { minX: 0, minY: 0, maxX: file.paper.width, maxY: file.paper.height },
  };
}

/** The board painted for one side, without the parts of a scene that depend on layer visibility. */
export type BoardPicture = Omit<Scene<BoardHit>, "policy" | "pickable">;

/** Paints the board seen from one side (the back mirrored), fitted to its outline. Costly: keep it while only visibility changes. */
export function paintBoardPicture(loaded: LoadedProject, side: BoardSide): BoardPicture | undefined {
  const { board, project } = loaded;
  if (!board) return undefined;
  const { settings } = project;
  const variables: SheetVariables = {
    titleBlock: board.titleBlock,
    paper: board.paper.name,
    pageNumber: "1",
    sheetCount: 1,
    sheetName: "",
    sheetPath: "",
    fileName: project.board ?? "",
    kicadVersion: kicadVersion(board.generatorVersion),
    project: settings.textVariables,
  };
  const picture = paintBoard(board, { side, variables: sheetVariableResolver(variables) });
  const { width, height } = board.paper;
  return {
    key: "board",
    list: picture.list,
    hits: picture.hits,
    fit: picture.boardBounds ?? { minX: 0, minY: 0, maxX: width, maxY: height },
    flipX: side === "back",
  };
}

/**
 * The board view: pcbnew's layer order for the side, without hidden layers. Tracks and
 * zones on hidden layers cannot be picked; pads, vias and footprints always can.
 */
export function boardScene(loaded: LoadedProject, picture: BoardPicture, side: BoardSide, hidden: ReadonlySet<string>): Scene<BoardHit> {
  const layers = loaded.board?.layers ?? [];
  const policy = boardPolicy(copperLayers(layers), layers.map((layer) => layer.name), side);
  return {
    ...picture,
    policy: { ...policy, layerOrder: policy.layerOrder.filter((layer) => !hidden.has(boardLayerOf(layer) ?? "")) },
    pickable: (hit) => hit.kind === "pad" || hit.kind === "via" || hit.kind === "footprint" || !hidden.has(hit.layer),
  };
}

/** What a scene draws of the given nets, on the layers it shows. */
export function netBounds(scene: Pick<Scene<unknown>, "list" | "policy">, nets: ReadonlySet<number>): Bounds | undefined {
  let bounds: Bounds | undefined;
  for (const layer of scene.policy.layerOrder) {
    for (const batch of scene.list.layers.get(layer) ?? []) if (nets.has(batch.net)) bounds = mergeBounds(bounds, batch.bounds);
  }
  return bounds;
}
