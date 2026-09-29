import type { CrossRefIssue } from "@/tools/schematics/lib/kicad/crossref/crossref";
import { strNumCompare, unescapeKicadString } from "@/tools/schematics/lib/kicad/common/kicadText";
import { unitSuffix } from "@/tools/schematics/lib/kicad/schematic/symbolNaming";
import type { LoadedProject } from "@/tools/schematics/lib/viewer/loadProject";

/** One pin of the selection: a schematic pin, or a pad the schematic does not have. */
export interface ReportRow {
  /** Schematic net id; undefined for a board-only pad. */
  net?: number;
  ref: string;
  /** Unit id of a multi-unit part ("C" for Z40C); empty otherwise. */
  unit: string;
  pin: string;
  pinName: string;
  pinType: string;
  /** Sheet instance path of the pin. */
  sheet?: string;
  /** Placed symbol uuid, to find the pin on its sheet. */
  symbol?: string;
  /** Board net of the pin's pad: -1 when the footprint lacks the pad, undefined without a footprint. */
  pcbNet?: number;
}

export interface NetReport {
  /** The selected bus, when a bus was picked. */
  bus?: number;
  /** Selected schematic nets that are not buses. */
  nets: number[];
  rows: ReportRow[];
  /** Board differences touching the selection: split and merged nets. */
  issues: CrossRefIssue[];
}

/** Unit count per placed symbol uuid. */
export function unitCounts(loaded: LoadedProject): Map<string, number> {
  const counts = new Map<string, number>();
  for (const file of loaded.sheets.values()) {
    for (const symbol of file.symbols) counts.set(symbol.uuid, file.libSymbols[symbol.libKey]?.unitCount ?? 1);
  }
  return counts;
}

/**
 * The board's name for a schematic net that maps one to one onto a board net, as
 * KiCad's own naming of such nets can depend on internal order; else the schematic's.
 */
export function netDisplayName({ netlist, crossRef, board }: LoadedProject, net: number): string {
  const name = netlist.nets[net]?.name ?? "";
  const pcb = crossRef?.schToPcb[net];
  if (!board || pcb?.length !== 1 || pcb[0]! <= 0 || crossRef?.pcbToSch[pcb[0]!]?.length !== 1) return name;
  return board.nets[pcb[0]!]?.name ?? name;
}

/** Every pin on the given nets, in KiCad's netlist order per net, then pads on the board nets that only the board has. */
export function buildNetReport(loaded: LoadedProject, selection: { sch: number[]; pcb: number[] }, units = unitCounts(loaded)): NetReport {
  const { netlist, crossRef, board } = loaded;
  const naming = { separator: loaded.project.settings.subpartIdSeparator, firstId: loaded.project.settings.subpartFirstId };
  const bus = selection.sch.find((id) => netlist.nets[id]?.members);
  const nets = selection.sch.filter((id) => !netlist.nets[id]?.members);
  const rows: ReportRow[] = [];
  const seen = new Set<string>();
  for (const net of nets) {
    for (const node of netlist.nets[net]?.nodes ?? []) {
      seen.add(`${node.ref}:${node.pin}`);
      rows.push({
        net,
        ref: node.ref,
        unit: (units.get(node.symbol) ?? 1) > 1 ? unitSuffix(node.unit, naming) : "",
        pin: node.pin,
        pinName: node.pinFunction ?? "",
        pinType: node.pinType,
        sheet: node.sheet,
        symbol: node.symbol,
        pcbNet: crossRef?.pads.get(`${node.ref}:${node.pin}`),
      });
    }
  }
  const boardOnly: ReportRow[] = [];
  for (const footprint of board?.footprints ?? []) {
    for (const pad of footprint.pads) {
      if (!selection.pcb.includes(pad.net) || seen.has(`${footprint.reference}:${pad.number}`)) continue;
      seen.add(`${footprint.reference}:${pad.number}`);
      boardOnly.push({ ref: footprint.reference, unit: "", pin: pad.number, pinName: pad.pinFunction ?? "", pinType: pad.pinType ?? "", pcbNet: pad.net });
    }
  }
  boardOnly.sort((a, b) => strNumCompare(a.ref, b.ref) || strNumCompare(a.pin, b.pin));
  const issues = (crossRef?.issues ?? []).filter((issue) => (issue.kind === "split" && nets.includes(issue.sch)) || (issue.kind === "merge" && selection.pcb.includes(issue.pcb)));
  return { ...(bus !== undefined && { bus }), nets, rows: rows.concat(boardOnly), issues };
}

/**
 * Every pin of a device in pin order, with its schematic net and the board net of its
 * pad, then the footprint's pads that only the board has.
 */
export function buildDeviceReport(loaded: LoadedProject, ref: string, units = unitCounts(loaded)): NetReport {
  const { netlist, crossRef, board } = loaded;
  const naming = { separator: loaded.project.settings.subpartIdSeparator, firstId: loaded.project.settings.subpartFirstId };
  const rows: ReportRow[] = [];
  netlist.nets.forEach((net, id) => {
    for (const node of net.nodes) {
      if (node.ref !== ref) continue;
      rows.push({
        net: id,
        ref,
        unit: (units.get(node.symbol) ?? 1) > 1 ? unitSuffix(node.unit, naming) : "",
        pin: node.pin,
        pinName: node.pinFunction ?? "",
        pinType: node.pinType,
        sheet: node.sheet,
        symbol: node.symbol,
        pcbNet: crossRef?.pads.get(`${ref}:${node.pin}`),
      });
    }
  });
  rows.sort((a, b) => strNumCompare(a.pin, b.pin));
  const pins = new Set(rows.map((row) => row.pin));
  const boardOnly = (board?.footprints.find((fp) => fp.reference === ref)?.pads ?? [])
    .filter((pad) => pad.number && !pins.has(pad.number))
    .map((pad): ReportRow => ({ ref, unit: "", pin: pad.number, pinName: pad.pinFunction ?? "", pinType: pad.pinType ?? "", pcbNet: pad.net }))
    .sort((a, b) => strNumCompare(a.pin, b.pin));
  const nets = [...new Set(rows.map((row) => row.net!))];
  const issues = (crossRef?.issues ?? []).filter((issue) => (issue.kind === "split" && nets.includes(issue.sch)) || ("ref" in issue && issue.ref === ref));
  return { nets, rows: rows.concat(boardOnly), issues };
}

/** Pins of a net the board splits whose pad is not on the board net most of the net's pads share. */
export function differingRows(loaded: LoadedProject, report: NetReport): Set<ReportRow> {
  const out = new Set<ReportRow>();
  for (const issue of report.issues) {
    if (issue.kind !== "split") continue;
    const main = loaded.crossRef?.schToPcb[issue.sch]?.[0];
    for (const row of report.rows) if (row.net === issue.sch && row.pcbNet !== undefined && row.pcbNet >= 0 && row.pcbNet !== main) out.add(row);
  }
  return out;
}

/** Tab-separated rows of one or more reports under one header, for pasting into a spreadsheet. */
export function netReportTsv(loaded: LoadedProject, reports: NetReport[]): string {
  const sheetNames = new Map(loaded.project.instances.map((instance) => [instance.path, instance.humanPath]));
  const lines = [["Net", "Ref", "Unit", "Pin", "Pin name", "Type", "Sheet", "PCB net"]];
  for (const row of reports.flatMap((report) => report.rows)) {
    lines.push([
      row.net === undefined ? "" : unescapeKicadString(netDisplayName(loaded, row.net)),
      row.ref,
      row.unit,
      row.pin,
      row.pinName,
      row.pinType,
      row.sheet === undefined ? "" : (sheetNames.get(row.sheet) ?? row.sheet),
      loaded.board ? (padNote(row.pcbNet) ?? unescapeKicadString(loaded.board.nets[row.pcbNet!]?.name ?? "")) : "",
    ]);
  }
  return lines.map((cells) => cells.map((cell) => cell.replace(/[\t\r\n]+/g, " ")).join("\t")).join("\n") + "\n";
}

/** Why a pin has no board net: no footprint, no such pad, or a pad without a net. */
export function padNote(pcbNet: number | undefined): string | undefined {
  if (pcbNet === undefined) return "no footprint";
  if (pcbNet < 0) return "no pad";
  if (pcbNet === 0) return "no net";
  return undefined;
}
