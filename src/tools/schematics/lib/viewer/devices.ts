import type { SchNetlist } from "@/tools/schematics/lib/kicad/connectivity/netlist";
import { legacyInstanceMap, resolveSymbolInstance } from "@/tools/schematics/lib/kicad/schematic/sheetHierarchy";
import type { LoadedProject } from "@/tools/schematics/lib/viewer/loadProject";

/** One placed unit of a device: its sheet instance, symbol uuid and unit number. */
export interface DeviceUnit {
  sheet: string;
  symbol: string;
  unit: number;
}

export interface Device {
  ref: string;
  value?: string;
  /** The footprint the schematic assigns ("Library:Name"). */
  footprint?: string;
  /** Units in page order. */
  units: DeviceUnit[];
  /** Marked "do not populate" on any of its units. */
  dnp: boolean;
  /** In the bill of materials: false when any unit is excluded from it. */
  inBom: boolean;
  /** On the board: false when any unit is marked as not on it. */
  onBoard: boolean;
}

export interface DeviceIndex {
  /** Devices by reference; power symbols and other "#" references are not devices. */
  byRef: Map<string, Device>;
  /** Reference of a placed symbol on a sheet instance. */
  refAt(sheetPath: string, symbolUuid: string): string | undefined;
}

/**
 * Where the schematic draws pin `ref`:`pin`: its sheet instance and placed symbol, looked up among
 * the nodes of `nets` when given, else of every net. Pins that are unknown or ambiguous (such as an
 * unannotated "R?") have none.
 */
export function pinPlacement(netlist: SchNetlist, ref: string, pin: string, nets?: readonly number[]): { sheet: string; symbol: string } | undefined {
  const matches = (nets ?? netlist.nets.map((_, id) => id)).flatMap((id) => netlist.nets[id]?.nodes.filter((node) => node.ref === ref && node.pin === pin) ?? []);
  return matches.length === 1 ? { sheet: matches[0]!.sheet, symbol: matches[0]!.symbol } : undefined;
}

/** Every placed symbol of the schematic with its per-instance reference. */
export function buildDeviceIndex({ project, sheets }: LoadedProject): DeviceIndex {
  const root = sheets.get(project.instances[0]!.file);
  const legacy = root && legacyInstanceMap(root);
  const byRef = new Map<string, Device>();
  const refs = new Map<string, string>();
  for (const instance of project.instances) {
    for (const symbol of sheets.get(instance.file)?.symbols ?? []) {
      const { reference, unit } = resolveSymbolInstance(symbol, instance.path, legacy);
      refs.set(`${instance.path}\n${symbol.uuid}`, reference);
      if (reference.startsWith("#")) continue;
      let device = byRef.get(reference);
      if (!device) {
        const field = (name: string) => symbol.fields.find((f) => f.name === name)?.value || undefined;
        device = { ref: reference, value: field("Value"), footprint: field("Footprint"), units: [], dnp: false, inBom: true, onBoard: true };
        byRef.set(reference, device);
      }
      device.units.push({ sheet: instance.path, symbol: symbol.uuid, unit });
      // Any unit's mark is the part's. A bundle that leaves a flag out says what KiCad's default says.
      if (symbol.dnp === true) device.dnp = true;
      if (symbol.inBom === false) device.inBom = false;
      if (symbol.onBoard === false) device.onBoard = false;
    }
  }
  return { byRef, refAt: (sheetPath, symbolUuid) => refs.get(`${sheetPath}\n${symbolUuid}`) };
}

/** The net of a symbol's pin on a sheet instance, -1 without one: what a power symbol stands for. */
export function symbolNet(netlist: SchNetlist, sheetPath: string, symbolUuid: string): number {
  for (const [key, item] of netlist.items.get(sheetPath) ?? []) if (key.startsWith(`p:${symbolUuid}/`)) return item.net;
  return -1;
}
