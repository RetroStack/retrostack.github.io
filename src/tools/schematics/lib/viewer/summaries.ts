import { licenseText, type BundleSource } from "@/tools/schematics/lib/kicad/bundle/bundleFormat";
import { unescapeKicadString } from "@/tools/schematics/lib/kicad/common/kicadText";
import type { SheetInstance } from "@/tools/schematics/lib/kicad/schematic/sheetHierarchy";
import type { Device } from "@/tools/schematics/lib/viewer/devices";
import type { LoadedProject } from "@/tools/schematics/lib/viewer/loadProject";
import { differingRows, netDisplayName, padNote, type NetReport, type ReportRow } from "@/tools/schematics/lib/viewer/netReport";
import type { NetItem, SelectedItem } from "@/tools/schematics/lib/viewer/selection";
import { formatCount } from "@/core/lib/utils/formatting";

/** A board difference on a selected net, as the inspector words it. */
export type NetIssue =
  /** One schematic net over several board nets; a part without a name is pads without a net. */
  | { kind: "split"; net: string; parts: { name?: string; pins: number }[] }
  /** One board net joining several schematic nets. */
  | { kind: "merge"; net: string; nets: string[] };

/**
 * What the inspector says about a selected net, as data: the inspector draws it, the printout and
 * agents read it as text. Names are KiCad's own, markup and escapes included.
 */
export interface NetSummaryInfo {
  kind: "Net" | "Bus" | "Board net";
  title: string;
  pins: number;
  /** The sheets the net is drawn on, in page order. */
  sheets: SheetInstance[];
  /** The other view's names for the net; worth showing only when one differs from the title. */
  otherSide: "Schematic" | "Board";
  otherNames: string[];
  /** A bus's member nets. */
  members: string[];
  issues: NetIssue[];
}

export function netSummary(loaded: LoadedProject, item: NetItem, report: NetReport): NetSummaryInfo {
  const { netlist, board, project } = loaded;
  const boardName = (net: number) => board?.nets[net]?.name ?? "";
  const title = item.side === "board" ? boardName(item.net) : report.bus !== undefined ? netlist.nets[report.bus]!.name : netDisplayName(loaded, report.nets[0]!);
  const onSheets = new Set(item.sch.flatMap((id) => netlist.nets[id]?.sheets ?? []));
  const pinsOn = (net: number, pcb: number) => report.rows.filter((row) => row.net === net && row.pcbNet === pcb).length;
  return {
    kind: item.side === "board" ? "Board net" : report.bus !== undefined ? "Bus" : "Net",
    title,
    pins: report.rows.length,
    sheets: project.instances.filter((instance) => onSheets.has(instance.path)),
    otherSide: item.side === "board" ? "Schematic" : "Board",
    otherNames: item.side === "board" ? report.nets.map((id) => netlist.nets[id]!.name) : report.bus === undefined ? item.pcb.map(boardName) : [],
    members: report.bus === undefined ? [] : report.nets.map((id) => netlist.nets[id]!.name),
    issues: report.issues.flatMap((issue): NetIssue[] => {
      if (issue.kind === "split") {
        return [{ kind: "split", net: netlist.nets[issue.sch]!.name, parts: issue.pcb.map((pcb) => ({ ...(pcb !== 0 && { name: boardName(pcb) }), pins: pinsOn(issue.sch, pcb) })) }];
      }
      if (issue.kind === "merge") return [{ kind: "merge", net: boardName(issue.pcb), nets: issue.sch.map((id) => netlist.nets[id]!.name) }];
      return [];
    }),
  };
}

/** What a part's symbols mark it as, in the inspector's words. */
export type DeviceFlag = "Do not populate" | "Excluded from BOM" | "Not on the board";

/** What the inspector says about a selected device, as data. */
export interface DeviceSummaryInfo {
  ref: string;
  value?: string;
  /** The board's footprint, else the one the schematic assigns. */
  footprint?: string;
  /** The side of the board the footprint sits on, when the board has it. */
  side?: "front" | "back";
  pins: number;
  /** The sheets the device's units are placed on. */
  sheets: SheetInstance[];
  /** What the schematic marks the part as; absent when it marks nothing. */
  flags?: DeviceFlag[];
  /** What the board lacks, or has that the schematic does not. */
  warning?: string;
}

export function deviceSummary(loaded: LoadedProject, ref: string, device: Device | undefined, report: NetReport): DeviceSummaryInfo {
  const footprint = loaded.board?.footprints.find((fp) => fp.reference === ref);
  const instances = new Map(loaded.project.instances.map((instance) => [instance.path, instance]));
  const missingPads = report.issues.flatMap((issue) => (issue.kind === "missing-pad" ? [issue.pin] : []));
  const value = device?.value ?? footprint?.value;
  const footprintName = footprint?.libId ?? device?.footprint;
  const flags: DeviceFlag[] = [...(device?.dnp ? (["Do not populate"] as const) : []), ...(device?.inBom === false ? (["Excluded from BOM"] as const) : []), ...(device?.onBoard === false ? (["Not on the board"] as const) : [])];
  const warning = !loaded.board
    ? undefined
    : !device
      ? "Only the board has this part; the schematic does not."
      : !footprint
        ? // A part the schematic keeps off the board is not missing from it.
          device.onBoard
          ? "The board has no footprint for this part."
          : undefined
        : missingPads.length > 0
          ? `The footprint has no pad for pin ${missingPads.join(", ")}.`
          : undefined;
  return {
    ref,
    ...(value && { value }),
    ...(footprintName && { footprint: footprintName }),
    ...(footprint && { side: footprint.layer === "B.Cu" ? ("back" as const) : ("front" as const) }),
    pins: report.rows.length,
    sheets: [...new Set(device?.units.map((unit) => unit.sheet))].flatMap((path) => instances.get(path) ?? []),
    ...(flags.length > 0 && { flags }),
    ...(warning && { warning }),
  };
}

/** The name a project goes by: its root sheet's title, else the KiCad project name. */
export function projectTitle(loaded: LoadedProject): { title: string; revision?: string } {
  const root = loaded.sheets.get(loaded.project.instances[0]!.file);
  return { title: root?.titleBlock.title || loaded.project.name, revision: root?.titleBlock.rev || undefined };
}

/** A sheet as the inspector names it: "Root", or its path. */
export const sheetLabel = (instance: SheetInstance) => (instance.depth === 0 ? "Root" : instance.humanPath);

/** The licence a repository gives the design under, where the bundle records one that is one. */
export function sourceLicense(source: BundleSource): string | undefined {
  return source.kind === "git" ? licenseText(source.license) : undefined;
}

/** Where a project came from, and under what licence, as the printout's second line says. */
export function sourceLine(source: BundleSource): string {
  if (source.kind !== "git") return source.name;
  const license = sourceLicense(source);
  return `${source.repository} @ ${source.commit.slice(0, 12)} · ${source.path}${license ? ` · ${license} license` : ""}`;
}

/** How a report's pin table is laid out: which columns it has, each pin's sheet, and the pins that differ. */
export function netTableLayout(loaded: LoadedProject, report: NetReport) {
  const sheetNames = new Map(loaded.project.instances.map((instance) => [instance.path, sheetLabel(instance)]));
  return {
    /** Several nets, or pads only the board has, need a Net column. */
    showNet: report.nets.length > 1 || report.rows.some((row) => row.net === undefined),
    showBoard: loaded.board !== undefined,
    sheetName: (row: ReportRow) => (row.sheet === undefined ? "" : (sheetNames.get(row.sheet) ?? row.sheet)),
    differs: differingRows(loaded, report),
  };
}

/** A net issue in the inspector's words, names unescaped. */
export function netIssueText(issue: NetIssue): string {
  const name = unescapeKicadString;
  if (issue.kind === "merge") return `The board joins ${issue.nets.length} schematic nets on ${name(issue.net)}: ${issue.nets.map(name).join(", ")}.`;
  const parts = issue.parts.map((part) => `${part.name === undefined ? "pads without a net" : name(part.name)} (${part.pins})`);
  return `The board splits schematic net ${name(issue.net)} over ${issue.parts.length} board nets: ${parts.join(", ")}. Pins marked “differs” are not on the first.`;
}

/** One selected item as the printout shows it: its summary, then its pins as tab-separated rows. */
function sectionText(loaded: LoadedProject, devices: ReadonlyMap<string, Device>, item: SelectedItem, report: NetReport): string[] {
  const name = unescapeKicadString;
  const lines: string[] = [];
  if (item.kind === "net") {
    const summary = netSummary(loaded, item, report);
    lines.push(`${summary.kind} ${name(summary.title)} · ${formatCount(summary.pins, "pin")} · ${formatCount(summary.sheets.length, "sheet")}`);
    if (summary.otherNames.some((other) => other !== summary.title)) lines.push(`${summary.otherSide}: ${summary.otherNames.map(name).join(", ")}`);
    if (report.bus !== undefined) lines.push(`Members: ${summary.members.map(name).join(", ")}`);
    if (summary.sheets.length > 0) lines.push(`Sheets: ${summary.sheets.map(sheetLabel).join(", ")}`);
    lines.push(...summary.issues.map(netIssueText));
  } else {
    const summary = deviceSummary(loaded, item.ref, devices.get(item.ref), report);
    lines.push([`Device ${summary.ref}`, summary.value, formatCount(summary.pins, "pin"), ...(summary.flags ?? [])].filter(Boolean).join(" · "));
    if (summary.footprint) lines.push(`Footprint: ${summary.footprint}${summary.side ? ` · ${summary.side}` : ""}`);
    if (summary.sheets.length > 0) lines.push(`Sheets: ${summary.sheets.map(sheetLabel).join(", ")}`);
    if (summary.warning) lines.push(summary.warning);
  }
  const layout = netTableLayout(loaded, report);
  const header = [...(layout.showNet ? ["Net"] : []), "Ref", "Pin", "Pin name", "Type", "Sheet", ...(layout.showBoard ? ["PCB net"] : [])];
  const rows = report.rows.map((row) => {
    const pcb = padNote(row.pcbNet) ?? `${name(loaded.board?.nets[row.pcbNet!]?.name ?? "")}${layout.differs.has(row) ? " (differs)" : ""}`;
    return [
      ...(layout.showNet ? [row.net === undefined ? "board only" : name(netDisplayName(loaded, row.net))] : []),
      `${row.ref}${row.unit}`,
      row.pin,
      name(row.pinName),
      row.pinType,
      layout.sheetName(row),
      ...(layout.showBoard ? [pcb] : []),
    ];
  });
  return [...lines, ...[header, ...rows].map((cells) => cells.map((cell) => cell.replace(/[\t\r\n]+/g, " ")).join("\t"))];
}

/** The printout of a selection as plain text: the project and its source, then each selected item. */
export function selectionReportText(loaded: LoadedProject, title: string, devices: ReadonlyMap<string, Device>, reports: readonly { item: SelectedItem; report: NetReport }[]): string {
  const sections = reports.map(({ item, report }) => sectionText(loaded, devices, item, report).join("\n"));
  return [`${title}\n${sourceLine(loaded.project.source)}`, ...sections].join("\n\n") + "\n";
}
