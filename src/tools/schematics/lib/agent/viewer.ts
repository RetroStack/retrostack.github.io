/**
 * What the KiCad Viewer's agent tools read and how they name things, kept
 * apart from React: a project, a sheet, a selection, a note, as data an
 * agent can read; and the sheets and items an agent names, found or refused.
 *
 * Names come out as people read them, with KiCad's escapes resolved. The
 * `select` tokens an agent passes back carry KiCad's own names, as links do.
 *
 * @module tools/schematics/lib/agent/viewer
 */

import { AgentToolError } from "@/core/agent/lib/registry";
import { annotationAnchors, formatAnchor, type Anchor, type Annotation } from "@/tools/schematics/lib/annotations/annotationTypes";
import type { AnchorResolution } from "@/tools/schematics/lib/annotations/resolveAnchors";
import { uiLayerOrder } from "@/tools/schematics/lib/kicad/board/boardLayers";
import { strNumCompare, unescapeKicadString } from "@/tools/schematics/lib/kicad/common/kicadText";
import type { SheetInstance } from "@/tools/schematics/lib/kicad/schematic/sheetHierarchy";
import type { CaptureFile } from "@/tools/schematics/lib/scope/captureTypes";
import type { DeviceIndex } from "@/tools/schematics/lib/viewer/devices";
import type { LoadedProject } from "@/tools/schematics/lib/viewer/loadProject";
import { marksByState, type MarkState } from "@/tools/schematics/lib/viewer/partMarks";
import { netDisplayName, padNote, type NetReport } from "@/tools/schematics/lib/viewer/netReport";
import { searchExact, type SearchEntry, type SearchResult } from "@/tools/schematics/lib/viewer/netSearch";
import type { SelectedItem } from "@/tools/schematics/lib/viewer/selection";
import { deviceSummary, netIssueText, netSummary, netTableLayout, sheetLabel } from "@/tools/schematics/lib/viewer/summaries";
import type { LinkableState, ViewerState } from "@/tools/schematics/lib/viewer/viewerStore";

const plain = unescapeKicadString;

/** A sheet by its path ("/ChanA/") or name, "root", or "up" for the parent of the sheet `current`. */
export function findSheet(instances: readonly SheetInstance[], ref: string, current: string): SheetInstance {
  const wanted = ref.trim();
  const lower = wanted.toLowerCase();
  if (lower === "up") {
    const parent = instances.find((instance) => instance.path === current)?.parentPath;
    const found = parent === undefined ? undefined : instances.find((instance) => instance.path === parent);
    if (!found) throw new AgentToolError("conflict", "The sheet on screen is the root, which has no parent.");
    return found;
  }
  if (lower === "root" || wanted === "/") return instances[0]!;
  const asPath = `/${wanted.replace(/^\/+|\/+$/g, "")}/`.toLowerCase();
  const byPath = instances.find((instance) => instance.humanPath.toLowerCase() === asPath);
  if (byPath) return byPath;
  const named = instances.filter((instance) => instance.name.toLowerCase() === lower);
  if (named.length === 1) return named[0]!;
  const paths = (among: readonly SheetInstance[]) => among.map(sheetLabel).join(", ");
  if (named.length > 1) throw new AgentToolError("invalid-input", `${named.length} sheets are named ${wanted}; give one of their paths: ${paths(named)}.`);
  throw new AgentToolError("not-found", `No sheet ${wanted}. The sheets are ${paths(instances)}.`);
}

/** Something an agent can select, found from its token. */
export type ViewerItem =
  | { kind: "net"; net: number }
  | { kind: "board-net"; net: number }
  | { kind: "device"; ref: string }
  /** A pin, with the net to select: the schematic's, or the board's for a pad the schematic lacks. */
  | { kind: "pin"; ref: string; pin: string; side: "schematic" | "board"; net: number; sheet?: string; symbol?: string };

/** The token that selects a search result: KiCad's own names, as links carry them. */
export function resultToken(loaded: LoadedProject, result: SearchResult): string {
  if (result.kind === "net") return result.side === "board" ? `pcb:${loaded.board?.nets[result.net]?.name ?? ""}` : `net:${loaded.netlist.nets[result.net]!.name}`;
  if (result.kind === "device") return `ref:${result.ref}`;
  return `pin:${result.ref}:${result.pin}`;
}

/** A search result as `kicad_find_items` lists it. */
export function describeResult(loaded: LoadedProject, result: SearchResult) {
  const select = resultToken(loaded, result);
  if (result.kind === "net") return { kind: result.side === "board" ? "board net" : "net", name: plain(result.name), select };
  if (result.kind === "device") return { kind: "part", ref: result.ref, ...(result.value && { value: result.value }), ...(result.side === "board" && { boardOnly: true }), select };
  return { kind: "pin", pin: `${result.ref}:${result.pin}`, ...(result.pinName && { name: plain(result.pinName) }), net: plain(netDisplayName(loaded, result.net)), select };
}

function findPin(loaded: LoadedProject, ref: string, pin: string): ViewerItem | undefined {
  for (const [id, net] of loaded.netlist.nets.entries()) {
    const node = net.nodes.find((candidate) => candidate.ref === ref && candidate.pin === pin);
    if (node) return { kind: "pin", ref, pin, side: "schematic", net: id, sheet: node.sheet, symbol: node.symbol };
  }
  const pad = loaded.board?.footprints.find((footprint) => footprint.reference === ref)?.pads.find((candidate) => candidate.number === pin);
  return pad ? { kind: "pin", ref, pin, side: "board", net: pad.net } : undefined;
}

const hasDevice = (loaded: LoadedProject, devices: DeviceIndex, ref: string) =>
  devices.byRef.has(ref) || (loaded.board?.footprints.some((footprint) => footprint.reference === ref) ?? false);

/**
 * What a token names: `net:NAME`, `pcb:NAME`, `ref:REF` or `pin:REF:PIN`, as links and
 * `kicad_find_items` write them; or, bare, what the search box would match exactly. A bare name
 * that could mean several nets is refused with the tokens that tell them apart.
 */
export function resolveItem(loaded: LoadedProject, devices: DeviceIndex, index: readonly SearchEntry[], token: string): ViewerItem {
  const wanted = token.trim();
  const [prefix = "", ...rest] = wanted.split(":");
  const value = rest.join(":");
  const missing = () => new AgentToolError("not-found", `Nothing in the design is ${wanted} (see kicad_find_items).`);
  const ambiguous = (matches: readonly SearchResult[]) =>
    new AgentToolError("invalid-input", `${wanted} could be ${matches.length} things; select one of ${matches.map((result) => resultToken(loaded, result)).join(", ")}.`);
  switch (prefix.toLowerCase()) {
    case "net": {
      const net = loaded.netlist.nets.findIndex((candidate) => candidate.name === value || plain(candidate.name) === value);
      if (net >= 0) return { kind: "net", net };
      // A net by its name on its sheet, as the search box matches it.
      const nets = searchExact(index, value).filter((result): result is Extract<SearchResult, { kind: "net" }> => result.kind === "net" && result.side === "schematic");
      if (nets.length > 1) throw ambiguous(nets);
      if (nets[0]) return { kind: "net", net: nets[0].net };
      throw missing();
    }
    case "pcb": {
      const net = loaded.board?.nets.findIndex((candidate, id) => id > 0 && (candidate.name === value || plain(candidate.name) === value)) ?? -1;
      if (net > 0) return { kind: "board-net", net };
      throw missing();
    }
    case "ref":
      if (hasDevice(loaded, devices, value)) return { kind: "device", ref: value };
      throw missing();
    case "pin": {
      const match = /^([^:]+):(.+)$/.exec(value);
      const pin = match && findPin(loaded, match[1]!, match[2]!);
      if (pin) return pin;
      throw missing();
    }
  }
  const exact = searchExact(index, wanted);
  // A bare name is the schematic's where the schematic has it, and the board's only where it does not.
  const ofSchematic = exact.filter((result) => result.kind === "pin" || result.side === "schematic");
  const matches = ofSchematic.length > 0 ? ofSchematic : exact;
  if (matches.length > 1) throw ambiguous(matches);
  const [only] = matches;
  if (only?.kind === "net") return only.side === "board" ? { kind: "board-net", net: only.net } : { kind: "net", net: only.net };
  if (only?.kind === "device") return { kind: "device", ref: only.ref };
  if (only?.kind === "pin") return { kind: "pin", ref: only.ref, pin: only.pin, side: "schematic", net: only.net, sheet: only.sheet, symbol: only.symbol };
  throw missing();
}

/** A selected item's token, as `kicad_select_items` takes it back. */
export function selectedToken(loaded: LoadedProject, item: SelectedItem): string {
  if (item.kind === "device") return `ref:${item.ref}`;
  return item.side === "board" ? `pcb:${loaded.board?.nets[item.net]?.name ?? ""}` : `net:${loaded.netlist.nets[item.net]?.name ?? ""}`;
}

/** One selected net or part as the inspector shows it: its summary, then up to `rowLimit` of its pins (none at 0). */
export function describeSelected(loaded: LoadedProject, devices: DeviceIndex, item: SelectedItem, report: NetReport, rowLimit: number) {
  const layout = netTableLayout(loaded, report);
  const rows = report.rows.slice(0, rowLimit).map((row) => ({
    ...(layout.showNet && { net: row.net === undefined ? "board only" : plain(netDisplayName(loaded, row.net)) }),
    pin: `${row.ref}${row.unit}:${row.pin}`,
    ...(row.pinName && { name: plain(row.pinName) }),
    type: row.pinType,
    ...(row.sheet !== undefined && { sheet: layout.sheetName(row) }),
    ...(layout.showBoard && { pcbNet: padNote(row.pcbNet) ?? plain(loaded.board?.nets[row.pcbNet!]?.name ?? "") }),
    ...(layout.differs.has(row) && { differs: true }),
  }));
  const pins = rowLimit === 0 ? { pins: report.rows.length } : { pins: report.rows.length, rows, ...(report.rows.length > rowLimit && { morePins: report.rows.length - rowLimit }) };
  if (item.kind === "device") {
    const summary = deviceSummary(loaded, item.ref, devices.byRef.get(item.ref), report);
    return { kind: "part", select: selectedToken(loaded, item), ...summary, sheets: summary.sheets.map(sheetLabel), ...pins };
  }
  const summary = netSummary(loaded, item, report);
  return {
    kind: summary.kind === "Bus" ? "bus" : summary.kind === "Board net" ? "board net" : "net",
    name: plain(summary.title),
    select: selectedToken(loaded, item),
    sheets: summary.sheets.map(sheetLabel),
    ...(summary.otherNames.some((name) => name !== summary.title) && { [summary.otherSide === "Board" ? "boardNames" : "schematicNames"]: summary.otherNames.map(plain) }),
    ...(report.bus !== undefined && { members: summary.members.map(plain) }),
    ...(summary.issues.length > 0 && { issues: summary.issues.map(netIssueText) }),
    ...pins,
  };
}

/** What a sheet holds: where it sits, its title block, its sub-sheets, the parts placed on it and the nets drawn on it. */
export function describeSheet(loaded: LoadedProject, devices: DeviceIndex, instance: SheetInstance) {
  const { instances } = loaded.project;
  const parent = instances.find((candidate) => candidate.path === instance.parentPath);
  const block = loaded.sheets.get(instance.file)?.titleBlock;
  const comments = Object.entries(block?.comments ?? {}).sort(([a], [b]) => Number(a) - Number(b)).map(([, text]) => text).filter(Boolean);
  const parts = [...devices.byRef.values()]
    .filter((device) => device.units.some((unit) => unit.sheet === instance.path))
    .sort((a, b) => strNumCompare(a.ref, b.ref))
    .map((device) => ({ ref: device.ref, ...(device.value && { value: device.value }) }));
  const nets = loaded.netlist.nets
    .filter((net) => net.name && !net.members && net.sheets.includes(instance.path))
    .map((net) => plain(net.name))
    .sort(strNumCompare);
  return {
    sheet: sheetLabel(instance),
    name: instance.depth === 0 ? "Root" : instance.name,
    page: instance.page,
    file: instance.file,
    ...(parent && { parent: sheetLabel(parent) }),
    titleBlock: {
      ...(block?.title && { title: block.title }),
      ...(block?.rev && { revision: block.rev }),
      ...(block?.date && { date: block.date }),
      ...(block?.company && { company: block.company }),
      ...(comments.length > 0 && { comments }),
    },
    sheets: instances.filter((candidate) => candidate.parentPath === instance.path).map(sheetLabel),
    parts,
    nets,
  };
}

/**
 * The marks `kicad_set_view` was given, checked before anything changes: a part the design does not
 * have is not found, a part named twice is invalid.
 */
export function checkMarks(marks: readonly { ref: string; state: MarkState }[], hasPart: (ref: string) => boolean): Map<string, MarkState> {
  const checked = new Map<string, MarkState>();
  for (const { ref, state } of marks) {
    if (checked.has(ref)) throw new AgentToolError("invalid-input", `${ref} is marked twice.`);
    checked.set(ref, state);
  }
  const unknown = [...checked.keys()].filter((ref) => !hasPart(ref));
  if (unknown.length > 0) throw new AgentToolError("not-found", `No part ${unknown.join(", ")} in this design; kicad_get_sheet lists the parts.`);
  return checked;
}

/** The viewer's switches and what is on screen, as `kicad_get_project` and `kicad_set_view` report them. */
export function describeView(loaded: LoadedProject, state: Pick<ViewerState, keyof LinkableState | "hasBoard">, link: string) {
  const sheet = loaded.project.instances.find((instance) => instance.path === state.sheetPath);
  return {
    sheet: sheet ? sheetLabel(sheet) : "Root",
    panes: state.hasBoard ? state.panes : { schematic: state.panes.schematic },
    panels: state.hasBoard ? state.panels : { inspector: state.panels.inspector, sheets: state.panels.sheets },
    follow: state.followSelection,
    zoomToFit: state.zoomToFit,
    ...(state.hasBoard && { boardSide: state.boardSide, hiddenLayers: [...state.hiddenLayers].sort() }),
    selected: state.selection.items.map((item) => selectedToken(loaded, item)),
    ...(state.marks.size > 0 && { marks: marksByState(state.marks) }),
    link,
  };
}

/** The board's layers in pcbnew's order, each with whether it is shown. */
export function describeLayers(loaded: LoadedProject, hidden: ReadonlySet<string>) {
  return uiLayerOrder(loaded.board?.layers ?? []).map((layer) => ({ name: layer.name, ...(layer.userName && { label: layer.userName }), visible: !hidden.has(layer.name) }));
}

const KINDS: Record<Annotation["kind"], string> = { note: "note", image: "picture", waveform: "capture" };

/** A note, picture or capture, with where each anchor lands and the token that selects it. */
export function describeAnnotation(loaded: LoadedProject, resolve: (anchor: Anchor) => AnchorResolution, annotation: Annotation, anchors = annotationAnchors(annotation)) {
  const pictureUrl = annotation.kind === "image" ? loaded.reader.annotations?.url(annotation.image) : undefined;
  return {
    id: annotation.id,
    kind: KINDS[annotation.kind],
    title: annotation.title,
    ...(annotation.date && { date: annotation.date }),
    ...(annotation.text && { text: annotation.text }),
    ...(annotation.kind !== "note" && { provenance: annotation.provenance }),
    anchors: anchors.map(({ anchor, channel }) => {
      const resolution = resolve(anchor);
      const base = { anchor: formatAnchor(anchor), ...(channel && { channel }) };
      if (!resolution.ok) return { ...base, missing: resolution.reason };
      const { sch, pcb } = resolution.target;
      const select = "ref" in anchor ? `pin:${anchor.ref}:${anchor.pin}` : sch !== undefined ? `net:${loaded.netlist.nets[sch]!.name}` : `pcb:${loaded.board!.nets[pcb!]!.name}`;
      return { ...base, ...(sch !== undefined ? { net: plain(netDisplayName(loaded, sch)) } : pcb !== undefined && { net: plain(loaded.board!.nets[pcb]!.name) }), select };
    }),
    ...(pictureUrl && { picture: pictureUrl }),
    ...(annotation.kind === "waveform" && { capture: annotation.capture }),
  };
}

/** A capture's timing and each channel's settings and range, without its samples. */
export function describeCapture(capture: CaptureFile) {
  return {
    ...(capture.instrument && { instrument: [capture.instrument.vendor, capture.instrument.model].filter(Boolean).join(" ") }),
    start: capture.start,
    sampleInterval: capture.sampleInterval,
    recordLength: capture.recordLength,
    ...(capture.secondsPerDiv !== undefined && { secondsPerDiv: capture.secondsPerDiv }),
    channels: capture.channels.map((channel) => {
      const values = channel.samples.kind === "raw" ? channel.samples.values : [...channel.samples.min, ...channel.samples.max];
      // A capture holds far more samples than a spread may pass as arguments.
      const range = values.reduce((acc, value) => ({ min: Math.min(acc.min, value), max: Math.max(acc.max, value) }), { min: Infinity, max: -Infinity });
      return {
        name: channel.name,
        unit: channel.unit,
        ...(channel.voltsPerDiv !== undefined && { voltsPerDiv: channel.voltsPerDiv }),
        ...(channel.offset !== undefined && { offset: channel.offset }),
        samples: channel.samples.kind === "raw" ? channel.samples.values.length : channel.samples.min.length * channel.samples.bucket,
        ...(channel.samples.kind === "envelope" && { envelopeOf: channel.samples.bucket }),
        ...(values.length > 0 && range),
      };
    }),
  };
}
