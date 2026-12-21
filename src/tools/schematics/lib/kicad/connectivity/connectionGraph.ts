import { isBusLabel } from "@/tools/schematics/lib/kicad/connectivity/busSyntax";
import { Connection } from "@/tools/schematics/lib/kicad/connectivity/connection";
import { connectItems, sheetItems, type ConnItem } from "@/tools/schematics/lib/kicad/connectivity/schItems";
import { defaultNetName, driverPriority, isGlobalPower, Priority, shownText, Subgraph, type NamingOptions, type SubgraphContext } from "@/tools/schematics/lib/kicad/connectivity/subgraph";
import type { SchematicFile } from "@/tools/schematics/lib/kicad/schematic/SchematicTypes";
import type { SheetInstance } from "@/tools/schematics/lib/kicad/schematic/sheetHierarchy";

export interface GraphOptions extends NamingOptions {
  /** KiCad 6 root `symbol_instances`, keyed as `resolveSymbolInstance` expects. */
  legacyInstances?: Map<string, { reference: string; unit: number }>;
}

export interface ConnectionGraph {
  /** Driven subgraphs after merging and propagation; each carries its final connection. */
  driven: Subgraph[];
  /** Subgraphs no item drives (bare wires, unannotated pins). */
  undriven: Subgraph[];
  /** Every item's own connection on its sheet instance. */
  connectionOf(item: ConnItem): Connection;
}

function initialConnection(item: ConnItem, sheet: SheetInstance, ctx: SubgraphContext): Connection {
  const connection = new Connection(item, sheet, ctx.aliases);
  if (item.kind === "bus") connection.type = "bus";
  else if (item.kind === "wire" || item.kind === "busEntry" || item.kind === "pin") connection.type = "net";
  return connection;
}

/** `CONNECTION_GRAPH::matchBusMember`: by vector index, or by local name inside groups. */
function matchBusMember(bus: Connection, search: Connection): Connection | undefined {
  if (bus.type === "bus") return bus.members.find((m) => m.vectorIndex === search.vectorIndex);
  let match: Connection | undefined;
  for (const member of bus.members) {
    if (member.type === "bus") {
      const inner = member.members.find((m) => m.localName === search.localName);
      if (inner) match = inner;
    } else if (member.localName === search.localName) return member;
  }
  return match;
}

/**
 * KiCad's `CONNECTION_GRAPH::Recalculate` and `buildConnectionGraph` for a whole
 * hierarchy: per-sheet subgraphs, drivers, same-sheet merging by name, bus member
 * links, propagation through sheet pins and buses, and the final pin-name pass.
 */
export function buildConnectionGraph(files: Map<string, SchematicFile>, instances: SheetInstance[], options: GraphOptions = {}): ConnectionGraph {
  const aliases = new Map<string, string[]>();
  for (const file of files.values()) for (const alias of file.busAliases) aliases.set(alias.name, alias.members);
  const connections = new Map<ConnItem, Connection>();
  const ctx: SubgraphContext = { ...options, aliases, connectionOf: (item) => connections.get(item)! };
  const itemsByInstance = new Map<string, ConnItem[]>();

  // buildItemSubGraphs
  const all: Subgraph[] = [];
  for (const instance of instances) {
    const file = files.get(instance.file);
    if (!file) continue;
    const items = sheetItems(file, instance, options.legacyInstances);
    itemsByInstance.set(instance.path, items);
    for (const item of items) connections.set(item, initialConnection(item, instance, ctx));
    for (const group of connectItems(items, isBusLabel)) {
      const sg = new Subgraph(ctx, instance);
      for (const item of group) sg.addItem(item);
      all.push(sg);
    }
  }

  // resolveAllDrivers
  for (const sg of all) {
    for (const item of sg.items) if (item.kind === "noConnect" || (item.kind === "pin" && item.pin.type === "no_connect")) sg.noConnect = item;
    sg.resolveDrivers();
  }
  let driven = all.filter((sg) => sg.driver);

  // collectAllDriverValues: names, plus `PREFIX[]` for vector buses.
  const byName = new Map<string, Subgraph[]>();
  const addName = (name: string, sg: Subgraph) => {
    const list = byName.get(name);
    if (list) list.push(sg);
    else byName.set(name, [sg]);
  };
  const removeName = (name: string, sg: Subgraph) => {
    const list = byName.get(name);
    if (list) byName.set(name, list.filter((s) => s !== sg));
  };
  const recacheName = (sg: Subgraph, oldName: string) => {
    removeName(oldName, sg);
    addName(sg.driverConnection!.name(), sg);
  };
  for (const sg of driven) {
    const name = sg.driverConnection!.name();
    addName(name, sg);
    if (sg.driverConnection!.type === "bus") addName(`${name.split("[")[0]}[]`, sg);
    sg.dirty = true;
  }

  // generateBusAliasMembers: item-less stand-ins for each net member of a bus label.
  const busMembers: Subgraph[] = [];
  for (const sg of driven) {
    for (const item of sg.drivers) {
      if (item.kind !== "label" || !connections.get(item)!.isBus()) continue;
      const labelBus = new Connection(item, sg.sheet, aliases);
      labelBus.configureFromLabel(shownText(item.label.text, sg.sheet, options));
      for (const member of labelBus.members) {
        if (!member.isNet()) continue;
        const stand = new Subgraph(ctx, sg.sheet);
        const connection = new Connection(item, sg.sheet, aliases);
        connection.baseName = member.fullLocalName();
        connection.type = "net";
        stand.driverConnection = connection;
        stand.isBusMember = true;
        stand.strong = true;
        addName(connection.baseName, stand);
        busMembers.push(stand);
      }
    }
  }
  driven.push(...busMembers);

  processSubGraphs(driven, byName, addName, removeName, options);
  driven = driven.filter((sg) => !sg.absorbed && sg.driverConnection);
  const globals = driven.filter((sg) => !sg.local);
  const bySheet = new Map<string, Subgraph[]>();
  for (const sg of driven) bySheet.set(sg.sheet.path, [...(bySheet.get(sg.sheet.path) ?? []), sg]);
  for (const sg of driven) sg.updateItemConnections();

  const propagate = (start: Subgraph, force: boolean): void => {
    const searchList: Subgraph[] = [];
    const visited = new Set<Subgraph>();
    const staleMembers = new Set<Connection>();

    const visit = (parent: Subgraph) => {
      for (const pin of parent.hierPins) {
        for (const candidate of bySheet.get(`${parent.sheet.path}/${pin.sheet.uuid}`) ?? []) {
          if (!candidate.strong || candidate.hierPorts.length === 0 || visited.has(candidate)) continue;
          if (candidate.hierPorts.some((label) => candidate.nameForDriver(label) === parent.nameForDriver(pin))) searchList.push(candidate);
        }
      }
      const parentPath = parent.sheet.parentPath;
      if (parent.hierPorts.length === 0 || parentPath === undefined) return;
      for (const label of parent.hierPorts) {
        for (const candidate of bySheet.get(parentPath) ?? []) {
          if (candidate.hierPins.length === 0 || visited.has(candidate) || candidate.driverConnection!.type !== parent.driverConnection!.type) continue;
          const pins = candidate.hierPins.filter((pin) => pin.sheet.uuid === parent.sheet.sheetUuid);
          if (pins.some((pin) => parent.nameForDriver(label) === candidate.nameForDriver(pin))) searchList.push(candidate);
        }
      }
    };

    const propagateBusNeighbors = (parentGraph: Subgraph) => {
      const sorted = [...parentGraph.busNeighbors.keys()].sort((a, b) => (a.name() < b.name() ? -1 : a.name() > b.name() ? 1 : 0));
      for (const memberConnection of sorted) {
        const neighbors = parentGraph.busNeighbors.get(memberConnection)!;
        for (let neighbor of neighbors) {
          while (neighbor.absorbed) neighbor = neighbor.absorbedBy!;
          const parent = parentGraph.driverConnection!;
          // The member may have been renamed from higher up; find its current connection.
          let member = matchBusMember(parent, memberConnection);
          for (const sg of member ? [] : neighbors) {
            if (sg.multipleDrivers) {
              for (const driver of sg.drivers) {
                const secondary = sg.defaultConnection(driver);
                member = secondary && matchBusMember(parent, secondary);
                if (member) break;
              }
            }
            if (member) break;
          }
          const neighborConnection = neighbor.driverConnection;
          if (!member || !neighborConnection) continue;
          const neighborName = neighborConnection.name();
          if (neighborName === member.name()) continue;
          // Renamed from another sheet already: leave it, unless this bus renamed it.
          if (neighborConnection.sheet.path !== neighbor.sheet.path) {
            if (neighborConnection.sheet.path !== parent.sheet.path) continue;
            const current = new Connection(undefined, neighbor.sheet, aliases);
            current.configureFromLabel(neighborName);
            if (matchBusMember(parent, current)) continue;
          }
          if (!neighborConnection.isNet()) continue;
          if (driverPriority(neighbor.driver) >= Priority.POWER_PIN) {
            member.clone(neighborConnection);
            staleMembers.add(member);
          } else {
            neighborConnection.clone(member);
            recacheName(neighbor, neighborName);
            neighbor.dirty = true;
            propagate(neighbor, force);
            if (neighborConnection.name() !== member.name()) {
              member.clone(neighborConnection);
              staleMembers.add(member);
            }
          }
        }
      }
    };

    if (start.driverConnection!.isBus()) propagateBusNeighbors(start);
    const [hasPorts, hasPins] = [start.hierPorts.length > 0, start.hierPins.length > 0];
    // With both, a parent or child reaches this subgraph; with neither there is nothing to do.
    if (!force && hasPorts && hasPins) return;
    if (!hasPorts && !hasPins) {
      start.dirty = false;
      return;
    }
    visited.add(start);
    visit(start);
    for (let i = 0; i < searchList.length; i++) {
      const child = searchList[i]!;
      if (!visited.has(child)) {
        visited.add(child);
        visit(child);
      }
      child.dirty = false;
    }

    // The best driver of the chain: power and globals, then strength, priority, sheet depth and name.
    let best = start;
    let highest = driverPriority(start.driver);
    let bestStrong = highest >= Priority.HIER_LABEL;
    let bestName = start.driverConnection!.name();
    if (highest < Priority.POWER_PIN) {
      for (const sg of visited) {
        if (sg === start) continue;
        const priority = driverPriority(sg.driver);
        const strong = priority >= Priority.HIER_LABEL;
        const name = sg.driverConnection!.name();
        const [shorter, asShort] = [sg.sheet.depth < best.sheet.depth, sg.sheet.depth <= best.sheet.depth];
        if (
          priority >= Priority.POWER_PIN ||
          (!bestStrong && strong) ||
          (priority > highest && strong) ||
          (priority === highest && strong && shorter) ||
          (bestStrong === strong && asShort && priority === highest && name < bestName)
        ) {
          [best, highest, bestStrong, bestName] = [sg, priority, strong, name];
        }
      }
    }
    const winner = best.driverConnection!;
    for (const sg of visited) {
      const oldName = sg.driverConnection!.name();
      sg.driverConnection!.clone(winner);
      if (oldName !== winner.name()) recacheName(sg, oldName);
      if (winner.isBus()) propagateBusNeighbors(sg);
    }
    // A bus member may have been upgraded to a global name: update it on every visited bus.
    if (winner.isBus()) {
      for (const stale of [...staleMembers]) {
        for (const sg of visited) {
          const member = matchBusMember(sg.driverConnection!, stale);
          if (!member) continue;
          member.clone(stale);
          propagateBusNeighbors(sg);
        }
      }
    }
    start.dirty = false;
  };

  for (const sg of driven) {
    if (!sg.dirty) continue;
    // A global net with several global names takes over subgraphs named by the others.
    if (!sg.local && sg.multipleDrivers) {
      for (const driver of sg.drivers) {
        if (driver === sg.driver) continue;
        const secondary = sg.nameForDriver(driver);
        if (secondary === sg.driverConnection!.name()) continue;
        const secondaryGlobal = driverPriority(driver) >= Priority.POWER_PIN;
        for (const candidate of globals) {
          if (candidate === sg || (!secondaryGlobal && candidate.sheet.path !== sg.sheet.path)) continue;
          for (const candidateDriver of candidate.drivers) {
            if (candidate.nameForDriver(candidateDriver) !== secondary) continue;
            candidate.driverConnection!.clone(sg.driverConnection!);
            candidate.dirty = false;
            propagate(candidate, false);
          }
        }
      }
    }
    propagate(sg, false);
  }
  for (const sg of driven) if (sg.dirty) propagate(sg, true);

  // Nets linked to members of several buses tie those members together under one name.
  for (const sg of driven) {
    const connection = sg.driverConnection!;
    if (sg.busParents.size < 2 || !connection.isNet()) continue;
    for (const [linkMember, parents] of sg.busParents) {
      for (let parent of parents) {
        while (parent.absorbed) parent = parent.absorbedBy!;
        const match = matchBusMember(parent.driverConnection!, linkMember);
        if (!match || connection.name() === match.name()) continue;
        const oldName = match.name();
        match.clone(connection);
        for (let old of [...(byName.get(oldName) ?? [])]) {
          while (old.absorbed) old = old.absorbedBy!;
          const oldSgName = old.driverConnection!.name();
          old.driverConnection!.clone(connection);
          if (oldSgName !== old.driverConnection!.name()) recacheName(old, oldSgName);
        }
      }
    }
  }

  for (const sg of driven) {
    const connection = sg.driverConnection!;
    // Weakly driven single-pin nets are unconnected.
    if (!sg.strong && sg.drivers.length === 1 && sg.driver?.kind === "pin") connection.configureFromLabel(defaultNetName(sg.driver.pin, sg.sheet, true, options));
    sg.dirty = false;
    sg.updateItemConnections();
    // A sheet pin alone on a net shows as a bus when the sheet's hierarchical label is one.
    const pin = sg.driver;
    if (connection.isBus() || pin?.kind !== "sheetPin") continue;
    const pinText = shownText(pin.pin.name, sg.sheet, options);
    const childItems = itemsByInstance.get(`${sg.sheet.path}/${pin.sheet.uuid}`) ?? [];
    const port = childItems.find((i) => i.kind === "label" && i.label.kind === "hierarchical" && shownText(i.label.text, sg.sheet, options) === pinText);
    if (port && connections.get(port)!.isBus()) connection.type = "bus";
  }

  return {
    driven: driven.filter((sg) => sg.driver),
    undriven: all.filter((sg) => !sg.driver && !sg.absorbed),
    connectionOf: (item) => connections.get(item)!,
  };
}

/**
 * `processSubGraphs`: renames clashing weak nets, promotes lone sheet pins, and merges
 * strong subgraphs on one sheet that share a name, linking nets to the buses naming them.
 */
function processSubGraphs(
  driven: Subgraph[],
  byName: Map<string, Subgraph[]>,
  addName: (name: string, sg: Subgraph) => void,
  removeName: (name: string, sg: Subgraph) => void,
  options: NamingOptions,
): void {
  const bySheet = new Map<string, Subgraph[]>();
  for (const sg of driven) bySheet.set(sg.sheet.path, [...(bySheet.get(sg.sheet.path) ?? []), sg]);
  const invalidated = new Set<Subgraph>();

  for (const sg of driven) {
    if (sg.absorbed) continue;
    const connection = sg.driverConnection!;
    let name = connection.name();

    if (!sg.strong) {
      // Weak nets that share a name (or a vector prefix) get numbered apart.
      let key = name;
      if ((byName.get(key)?.length ?? 0) <= 1 && connection.type === "bus" && byName.has(`${name.split("[")[0]}[]`)) key = `${name.split("[")[0]}[]`;
      if ((byName.get(key)?.length ?? 0) > 1) {
        let suffix = 1;
        const nextName = () => {
          let next: string;
          if (connection.type === "busGroup") {
            // Named groups take the suffix on their prefix; unnamed ones become BUS_n.
            // The group is what follows the first "{" of the name (KiCad's `AfterFirst('{')`),
            // taken without the sheet path: cut from the full name by the prefix's length, a
            // piece of the path came along ("/DATA{A B}" gave "DATA_1A{A B}").
            const group = connection.name(true);
            next = `${connection.busPrefix || "BUS"}_${suffix}{${group.slice(group.indexOf("{") + 1)}`;
            connection.configureFromLabel(next);
          } else {
            next = `${connection.name()}_${suffix}`;
            connection.setSuffix(`_${suffix}`);
          }
          suffix++;
          return next;
        };
        let next = nextName();
        while (byName.has(next)) next = nextName();
        removeName(key, sg);
        addName(next, sg);
        name = next;
      } else if (sg.driver?.kind === "sheetPin") {
        // A lone sheet pin drives strongly, unless a same-named net elsewhere on this sheet would merge with it.
        const conflict = (byName.get(connection.name(true)) ?? []).some((c) => c.sheet.path === sg.sheet.path);
        if (!conflict) sg.strong = true;
      }
    }

    sg.dirty = true;
    if (!sg.strong) continue;

    const candidates = (bySheet.get(sg.sheet.path) ?? []).filter((c) => !c.absorbed && c.strong && c !== sg);
    const toCheck: Connection[] = [Connection.copyOf(connection)];
    const addSecondaryDrivers = (from: Subgraph) => {
      for (const item of from.items) {
        if (item === from.driver) continue;
        const secondary = from.defaultConnection(item);
        if (!secondary || secondary.type !== from.driverConnection!.type || secondary.name(true) === from.driverConnection!.name(true)) continue;
        toCheck.push(secondary);
      }
    };
    addSecondaryDrivers(sg);

    const checked = new Set<Connection>();
    for (let i = 0; i < toCheck.length; i++) {
      const member = toCheck[i]!;
      if (checked.has(member)) continue;
      checked.add(member);
      if (member.isBus()) toCheck.push(...member.members);
      const testName = member.name(true);
      for (const candidate of candidates) {
        if (candidate.absorbed || candidate === sg) continue;
        let match = candidate.driverConnection!.name(true) === testName;
        if (!match && candidate.multipleDrivers) {
          match = candidate.drivers.some((driver) => {
            if (driver === candidate.driver || driver.kind === "sheetPin") return false;
            if (driver.kind === "pin") return isGlobalPower(driver.pin) && defaultNetName(driver.pin, sg.sheet, false, options) === testName;
            return sg.nameForDriver(driver) === testName;
          });
        }
        if (!match) continue;
        if (connection.isBus() && candidate.driverConnection!.isNet()) {
          sg.busNeighbors.set(member, (sg.busNeighbors.get(member) ?? new Set()).add(candidate));
          candidate.busParents.set(member, (candidate.busParents.get(member) ?? new Set()).add(sg));
        } else if (!connection.isBus() || connection.type === candidate.driverConnection!.type) {
          addSecondaryDrivers(candidate);
          sg.absorb(candidate);
          invalidated.add(sg);
        }
      }
    }
  }

  for (const sg of invalidated) if (!sg.absorbed) sg.resolveDrivers();
}
