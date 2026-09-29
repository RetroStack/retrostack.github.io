import { escapeNetName, unescapeKicadString } from "@/tools/schematics/lib/kicad/common/kicadText";
import { Connection, type BusAliases } from "@/tools/schematics/lib/kicad/connectivity/connection";
import type { ConnItem, SymbolPin } from "@/tools/schematics/lib/kicad/connectivity/schItems";
import type { SheetInstance } from "@/tools/schematics/lib/kicad/schematic/sheetHierarchy";
import { unitSuffix, type SubpartNaming } from "@/tools/schematics/lib/kicad/schematic/symbolNaming";

/** `CONNECTION_SUBGRAPH::PRIORITY`: weak below HIER_LABEL, global from POWER_PIN. */
export const Priority = { INVALID: -1, NONE: 0, PIN: 1, SHEET_PIN: 2, HIER_LABEL: 3, LOCAL_LABEL: 4, POWER_PIN: 5, GLOBAL: 6 } as const;

export interface NamingOptions {
  /** The project's unit naming, for pin-derived names like `Net-(U1A-A)`. */
  naming?: SubpartNaming;
  /** Expands text variables in labels and power values on a sheet instance. */
  expandText?: (text: string, sheet: SheetInstance) => string;
}

export interface SubgraphContext extends NamingOptions {
  aliases: BusAliases;
  /** The item's own connection on its sheet instance. */
  connectionOf(item: ConnItem): Connection;
}

/** `SCH_PIN::IsGlobalPower`: a power input that is hidden or sits on a power symbol. */
export const isGlobalPower = (pin: SymbolPin) => pin.type === "power_in" && (pin.libPin.hidden === true || pin.lib.power);

const isAnnotated = (pin: SymbolPin) => pin.reference !== "" && !pin.reference.endsWith("?");

/** Shown text of a label or value: unescaped, with text variables expanded. */
export function shownText(text: string, sheet: SheetInstance, options: NamingOptions): string {
  const shown = unescapeKicadString(text);
  return shown.includes("${") && options.expandText ? options.expandText(shown, sheet) : shown;
}

/** `SCH_PIN::GetDefaultNetName`: power names, then `Net-(…)` or `unconnected-(…)`. */
export function defaultNetName(pin: SymbolPin, sheet: SheetInstance, forceNoConnect: boolean, options: NamingOptions): string {
  if (isGlobalPower(pin)) {
    const name = pin.lib.power ? shownText(pin.symbol.fields.find((f) => f.name === "Value")?.value ?? "", sheet, options) : pin.libPin.name;
    return escapeNetName(name);
  }
  const unconnected = forceNoConnect || pin.type === "no_connect";
  const prefix = unconnected ? "unconnected-(" : "Net-(";
  const number = pin.libPin.number;
  if (!isAnnotated(pin)) return `${prefix}${pin.symbol.uuid}-Pad${number})`;
  const libName = pin.libPin.name;
  if (libName !== "" && libName !== number) {
    // Pin names repeat across units, so the unit goes into the reference.
    const unit = pin.lib.unitCount > 1 ? unitSuffix(pin.unit, options.naming) : "";
    const hasMultiple = pin.siblings.some((p) => p.name === pin.name && p.libPin.number !== number && unconnected === (p.type === "no_connect"));
    const pad = unconnected || hasMultiple ? `-Pad${escapeNetName(number)}` : "";
    return `${prefix}${pin.reference}${unit}-${escapeNetName(libName)}${pad})`;
  }
  return `${prefix}${pin.reference}-Pad${escapeNetName(number)})`;
}

/** `CONNECTION_SUBGRAPH::GetDriverPriority`. */
export function driverPriority(item: ConnItem | undefined): number {
  if (item?.kind === "sheetPin") return Priority.SHEET_PIN;
  if (item?.kind === "label") return { hierarchical: Priority.HIER_LABEL, local: Priority.LOCAL_LABEL, global: Priority.GLOBAL, directive: Priority.NONE }[item.label.kind];
  if (item?.kind !== "pin") return Priority.NONE;
  if (isGlobalPower(item.pin)) return Priority.POWER_PIN;
  const libReference = item.pin.lib.properties.Reference ?? "";
  return !item.pin.symbol.onBoard || libReference.startsWith("#") ? Priority.NONE : Priority.PIN;
}

/** `SCH_CONNECTION::IsDriver`: labels, sheet pins, power pins and pins of annotated symbols. */
function isDriverItem(item: ConnItem): boolean {
  if (item.kind === "label") return item.label.kind !== "directive";
  if (item.kind === "pin") return isGlobalPower(item.pin) || isAnnotated(item.pin);
  return item.kind === "sheetPin";
}

/** `std::set::insert` with KiCad's candidate ordering: equivalent items are not added. */
function insertOrdered<T>(list: T[], item: T, less: (a: T, b: T) => boolean): void {
  let at = 0;
  while (at < list.length && less(list[at]!, item)) at++;
  if (at < list.length && !less(item, list[at]!)) return;
  list.splice(at, 0, item);
}

type SheetPinItem = Extract<ConnItem, { kind: "sheetPin" }>;
type LabelItem = Extract<ConnItem, { kind: "label" }>;

/** `CONNECTION_SUBGRAPH`: connected items of one sheet instance and how they are driven. */
export class Subgraph {
  readonly sheet: SheetInstance;
  items: ConnItem[] = [];
  drivers: ConnItem[] = [];
  hierPins: SheetPinItem[] = [];
  hierPorts: LabelItem[] = [];
  driver: ConnItem | undefined;
  driverConnection: Connection | undefined;
  /** A no-connect flag or no-connect pin among the items. */
  noConnect: ConnItem | undefined;
  strong = false;
  local = false;
  multipleDrivers = false;
  absorbed = false;
  absorbedBy: Subgraph | undefined;
  absorbedSubgraphs = new Set<Subgraph>();
  busNeighbors = new Map<Connection, Set<Subgraph>>();
  busParents = new Map<Connection, Set<Subgraph>>();
  /** Stands in for a bus label's member; has no items (`generateBusAliasMembers`). */
  isBusMember = false;
  dirty = false;
  private readonly ctx: SubgraphContext;
  private readonly names = new Map<ConnItem, string>();

  constructor(ctx: SubgraphContext, sheet: SheetInstance) {
    this.ctx = ctx;
    this.sheet = sheet;
  }

  addItem(item: ConnItem): void {
    this.items.push(item);
    if (isDriverItem(item)) this.drivers.push(item);
    if (item.kind === "sheetPin") this.hierPins.push(item);
    else if (item.kind === "label" && item.label.kind === "hierarchical") this.hierPorts.push(item);
  }

  /** `GetNameForDriver`, cached per subgraph as KiCad does. */
  nameForDriver(item: ConnItem): string {
    let name = this.names.get(item);
    if (name === undefined) {
      if (item.kind === "pin") name = defaultNetName(item.pin, this.sheet, this.noConnect !== undefined, this.ctx);
      else if (item.kind === "label") name = escapeNetName(shownText(item.label.text, this.sheet, this.ctx));
      else if (item.kind === "sheetPin") name = escapeNetName(shownText(item.pin.name, this.sheet, this.ctx));
      else name = "";
      this.names.set(item, name);
    }
    return name;
  }

  /** `getDefaultConnection`: the connection a label or global power pin would drive. */
  defaultConnection(item: ConnItem): Connection | undefined {
    const drives = (item.kind === "label" && item.label.kind !== "directive") || (item.kind === "pin" && isGlobalPower(item.pin));
    if (!drives) return undefined;
    const connection = new Connection(item, this.sheet, this.ctx.aliases);
    connection.configureFromLabel(this.nameForDriver(item));
    return connection;
  }

  /**
   * `ResolveDrivers`: picks the highest-priority driver, preferring bus supersets, power
   * symbols, names without "-Pad", then the lowest name; output sheet pins win ties.
   */
  resolveDrivers(): boolean {
    const less = (a: ConnItem, b: ConnItem): boolean => {
      if (a === b) return false;
      const [ac, bc] = [this.ctx.connectionOf(a), this.ctx.connectionOf(b)];
      if (ac.isBus() && bc.isBus()) return bc.isSubsetOf(ac);
      if (a.kind === "pin" && b.kind === "pin" && a.pin.lib.power !== b.pin.lib.power) return a.pin.lib.power;
      const [aName, bName] = [this.nameForDriver(a), this.nameForDriver(b)];
      const [aPad, bPad] = [aName.includes("-Pad"), bName.includes("-Pad")];
      if (aPad !== bPad) return bPad;
      return aName < bName;
    };
    let highest: number = Priority.INVALID;
    let candidates: ConnItem[] = [];
    const strongDrivers: ConnItem[] = [];
    for (const item of this.drivers) {
      const priority = driverPriority(item);
      // Symbols outside the netlist (`#` references) never name a net by their pins.
      if (priority === Priority.PIN && item.kind === "pin" && item.pin.reference.startsWith("#")) continue;
      if (priority >= Priority.HIER_LABEL) strongDrivers.push(item);
      if (priority > highest) {
        candidates = [item];
        highest = priority;
      } else if (priority === highest) insertOrdered(candidates, item, less);
    }
    if (highest >= Priority.HIER_LABEL) this.strong = true;
    this.local = highest < Priority.POWER_PIN;
    this.driver = undefined;
    if (candidates.length > 1 && highest === Priority.SHEET_PIN) this.driver = candidates.find((c) => c.kind === "sheetPin" && c.pin.shape === "output");
    this.driver ??= candidates[0];
    if (strongDrivers.length > 1) this.multipleDrivers = true;
    if (this.strong) this.drivers = strongDrivers;
    if (this.driver) {
      const connection = this.ctx.connectionOf(this.driver);
      connection.configureFromLabel(this.nameForDriver(this.driver));
      connection.setDriver(this.driver);
      this.driverConnection = connection;
    } else if (!this.isBusMember) this.driverConnection = undefined;
    return this.driver !== undefined;
  }

  /** `Absorb`: takes over another subgraph on the same sheet with all it absorbed. */
  absorb(other: Subgraph): void {
    for (const item of other.items) this.addItem(item);
    for (const sg of [other, ...other.absorbedSubgraphs]) this.absorbedSubgraphs.add(sg);
    for (const [member, set] of other.busNeighbors) if (!this.busNeighbors.has(member)) this.busNeighbors.set(member, new Set(set));
    for (const [member, set] of other.busParents) if (!this.busParents.has(member)) this.busParents.set(member, new Set(set));
    this.multipleDrivers ||= other.multipleDrivers;
    other.absorbed = true;
    other.dirty = false;
    other.driver = undefined;
    other.driverConnection = undefined;
    const setAbsorbedBy = (child: Subgraph) => {
      child.absorbedBy = this;
      for (const sub of child.absorbedSubgraphs) setAbsorbedBy(sub);
    };
    setAbsorbedBy(other);
  }

  /** `UpdateItemConnections`: every item takes the driver's connection, nets and buses apart. */
  updateItemConnections(): void {
    const driving = this.driverConnection;
    if (!driving) return;
    for (const item of this.items) {
      const connection = this.ctx.connectionOf(item);
      if ((driving.isBus() && connection.isNet()) || (driving.isNet() && connection.isBus())) continue;
      if (item !== this.driver) connection.clone(driving);
    }
  }
}
