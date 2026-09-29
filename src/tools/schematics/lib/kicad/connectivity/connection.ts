import { escapeNetName, unescapeKicadString } from "@/tools/schematics/lib/kicad/common/kicadText";
import { parseBusGroup, parseBusVector } from "@/tools/schematics/lib/kicad/connectivity/busSyntax";
import type { ConnItem } from "@/tools/schematics/lib/kicad/connectivity/schItems";
import type { SheetInstance } from "@/tools/schematics/lib/kicad/schematic/sheetHierarchy";

export type ConnectionType = "none" | "net" | "bus" | "busGroup";

/** Bus aliases of all sheets by name (`m_bus_alias_cache`). */
export type BusAliases = ReadonlyMap<string, readonly string[]>;

/**
 * `SCH_CONNECTION`: the name and bus structure of an item on one sheet instance, ported
 * field by field because KiCad's naming depends on what `Clone` copies and keeps.
 */
export class Connection {
  type: ConnectionType = "none";
  /** `m_name`: the name without prefix, suffix or sheet path. */
  baseName = "";
  localName = "";
  localPrefix = "";
  prefix = "";
  suffix = "";
  busPrefix = "";
  vectorIndex = 0;
  members: Connection[] = [];
  driver: ConnItem | undefined;
  parent: ConnItem | undefined;
  sheet: SheetInstance;
  aliases: BusAliases;

  constructor(parent: ConnItem | undefined, sheet: SheetInstance, aliases: BusAliases) {
    this.parent = parent;
    this.sheet = sheet;
    this.aliases = aliases;
  }

  /** The copy constructor: no parent, everything else as `Clone` copies it. */
  static copyOf(other: Connection): Connection {
    const copy = new Connection(undefined, other.sheet, other.aliases);
    copy.clone(other);
    return copy;
  }

  isBus(): boolean {
    return this.type === "bus" || this.type === "busGroup";
  }

  isNet(): boolean {
    return this.type === "net";
  }

  /**
   * The net name. Nets driven by global labels and pins, and connections without a
   * parent item or type, carry no sheet path.
   */
  name(ignoreSheet = false): string {
    const name = this.baseName === "" ? "<NO NET>" : this.prefix + this.baseName + this.suffix;
    if (ignoreSheet || !this.parent || this.type === "none") return name;
    const driver = this.driver;
    if (driver && (driver.kind === "pin" || (driver.kind === "label" && driver.label.kind === "global"))) return name;
    return this.sheet.humanPath + name;
  }

  fullLocalName(): string {
    return this.localPrefix + this.localName + this.suffix;
  }

  setPrefix(prefix: string): void {
    this.prefix = prefix;
    for (const member of this.members) member.setPrefix(prefix);
  }

  setSuffix(suffix: string): void {
    this.suffix = suffix;
    for (const member of this.members) member.setSuffix(suffix);
  }

  setDriver(driver: ConnItem | undefined): void {
    this.driver = driver;
    for (const member of this.members) member.setDriver(driver);
  }

  /** Parses a driver name into a net, a vector bus or a bus group (aliases expanded). */
  configureFromLabel(label: string): void {
    this.members = [];
    this.baseName = label;
    this.localName = label;
    this.localPrefix = this.prefix;
    const unescaped = unescapeKicadString(label);
    const vector = parseBusVector(unescaped);
    if (vector) {
      this.type = "bus";
      vector.members.forEach((name, index) => {
        const member = new Connection(this.parent, this.sheet, this.aliases);
        member.type = "net";
        member.prefix = this.prefix;
        member.localName = name;
        member.localPrefix = this.prefix;
        member.vectorIndex = index;
        member.baseName = name;
        this.members.push(member);
      });
      return;
    }
    const group = parseBusGroup(unescaped);
    if (!group) {
      this.type = "net";
      return;
    }
    this.type = "busGroup";
    this.busPrefix = group.name;
    const prefix = group.name ? `${group.name}.` : "";
    for (const name of group.members) {
      const alias = this.aliases.get(name);
      for (const label of alias ? alias.map(escapeNetName) : [name]) {
        const member = new Connection(this.parent, this.sheet, this.aliases);
        member.setPrefix(prefix);
        member.configureFromLabel(label);
        this.members.push(member);
      }
    }
  }

  /**
   * `SCH_CONNECTION::Clone`. Keeps its own local name once set, shares the other's
   * members when it has none, and never copies the vector index or bus prefix.
   */
  clone(other: Connection): void {
    this.aliases = other.aliases;
    this.driver = other.driver;
    this.sheet = other.sheet;
    this.baseName = other.baseName;
    this.type = other.type;
    if (this.localName === "") {
      this.localName = other.localName;
      this.localPrefix = other.prefix;
    }
    this.prefix = other.prefix;
    this.suffix = other.suffix;
    if (other.type === "bus") {
      if (this.members.length === 0) this.members = [...other.members];
      else for (let i = 0; i < Math.min(this.members.length, other.members.length); i++) this.members[i]!.clone(other.members[i]!);
    } else if (other.type === "busGroup") {
      if (this.members.length === 0) this.members = [...other.members];
      else {
        for (const member of this.members) {
          const match = other.members.find((m) => m.localName === member.localName);
          if (match) member.clone(match);
        }
      }
    }
  }

  isSubsetOf(other: Connection): boolean {
    return other.isBus() && other.members.some((member) => member.fullLocalName() === this.fullLocalName());
  }
}
