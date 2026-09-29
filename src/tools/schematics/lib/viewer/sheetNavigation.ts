import type { SchNetlist } from "@/tools/schematics/lib/kicad/connectivity/netlist";
import type { SheetInstance } from "@/tools/schematics/lib/kicad/schematic/sheetHierarchy";
import type { DeviceIndex } from "@/tools/schematics/lib/viewer/devices";
import { selectedDevices, selectedNets, type Selection } from "@/tools/schematics/lib/viewer/selection";

/** Sheet instances depth first, each parent before its children, siblings in page order. */
export function sheetTree(instances: SheetInstance[]): SheetInstance[] {
  const children = new Map<string, SheetInstance[]>();
  for (const instance of instances) {
    if (instance.parentPath === undefined) continue;
    children.set(instance.parentPath, [...(children.get(instance.parentPath) ?? []), instance]);
  }
  const out: SheetInstance[] = [];
  const visit = (instance: SheetInstance) => {
    out.push(instance);
    for (const child of children.get(instance.path) ?? []) visit(child);
  };
  if (instances[0]) visit(instances[0]);
  return out;
}

/** The instances from the root down to `path`. */
export function sheetTrail(instances: SheetInstance[], path: string): SheetInstance[] {
  const byPath = new Map(instances.map((instance) => [instance.path, instance]));
  const trail: SheetInstance[] = [];
  for (let instance = byPath.get(path); instance; instance = instance.parentPath === undefined ? undefined : byPath.get(instance.parentPath)) trail.unshift(instance);
  return trail;
}

/** Sheets the selection's schematic nets are drawn on and its devices placed on. */
export function selectedSheets(netlist: SchNetlist, devices: DeviceIndex, selection: Selection): Set<string> {
  const netSheets = [...selectedNets(selection).sch].flatMap((id) => netlist.nets[id]?.sheets ?? []);
  const deviceSheets = [...selectedDevices(selection)].flatMap((ref) => devices.byRef.get(ref)?.units.map((unit) => unit.sheet) ?? []);
  return new Set([...netSheets, ...deviceSheets]);
}

/**
 * The sheet to show for the item just picked: the current one when it shows the item.
 * Else, for a net, the sheet with most of its pins (the earlier page on a tie), or the
 * first sheet it is drawn on; for a device, the sheet of its first unit.
 */
export function sheetForSelection(netlist: SchNetlist, instances: SheetInstance[], devices: DeviceIndex, selection: Selection, current: string): string {
  const { focus } = selection;
  if (!focus) return current;
  if (focus.kind === "device") {
    const sheets = devices.byRef.get(focus.ref)?.units.map((unit) => unit.sheet) ?? [];
    return sheets.includes(current) ? current : (sheets[0] ?? current);
  }
  const nets = focus.sch.flatMap((id) => netlist.nets[id] ?? []);
  if (nets.some((net) => net.sheets.includes(current))) return current;
  const pins = new Map<string, number>();
  for (const net of nets) for (const node of net.nodes) pins.set(node.sheet, (pins.get(node.sheet) ?? 0) + 1);
  let best: string | undefined;
  for (const { path } of instances) if ((pins.get(path) ?? 0) > (pins.get(best ?? "") ?? 0)) best = path;
  return best ?? nets.find((net) => net.sheets.length > 0)?.sheets[0] ?? current;
}
