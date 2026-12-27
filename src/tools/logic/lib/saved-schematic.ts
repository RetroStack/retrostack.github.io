/**
 * The saved-schematic file format: what Save writes and Open reads.
 *
 * Format 2, the one this build writes:
 *
 *   {
 *     "format": "webgal-schematic",
 *     "version": 2,
 *     "kind": "circuit" | "snapshot",
 *     "runtime":     { nextDeviceId, devices: [...], connections: [...], tickCount? },
 *     "positions":   { "D0": { x, y, transform? }, ... },
 *     "wires":       [ { id: "W0", points: [...], fromPin? | fromJunction?, toPin? | toJunction? }, ... ],
 *     "junctions":   [ { id: "J0", position: { x, y }, wireIds: ["W0", ...] }, ... ],
 *     "decorations": [ ...serialized decorations (see serializeDecoration)... ],
 *     "groups":      [ { id: "G0", deviceIds: [...], decorationIds: [...] }, ... ],
 *     "sniffers"?:   [ { target: { deviceId, pinName }, name, color }, ... ],
 *     "nextWireId"?, "nextJunctionId"?, "nextDecorationId"?, "nextGroupId"?
 *   }
 *
 * sniffers - the debug probes, in order, without their ids and without what
 * they recorded. The section is written only for a sheet that has some, so a
 * sheet without any is saved as it always was, and a file without it has
 * none. A sniffer whose pin the circuit no longer has is not written.
 *
 * kind - a "circuit" carries no runtime state: every device starts from its
 * power-on values when the file is opened. A "snapshot" also carries each
 * device's pin values, internal state and the tick count, and opening one
 * goes on from what was saved. State keys starting with "$" are
 * runtime-only and never reach a file (LogicRuntime.isTransientStateKey).
 *
 * In a snapshot's state, Invalid is the word "<invalid>" on a pin, on a bus
 * line and anywhere in a state value (snapshot-values): JSON has no
 * undefined, and a key that held it was dropped. A snapshot written before
 * has no such word and opens as it did, those values at a new device's.
 *
 * A Schematic device's state has "sheetState" in a snapshot: the state of
 * the circuit inside the sheet, each device's under its id and type, with
 * the tick that circuit was at and a mark of the sheet's text (sub-sheet).
 * The circuit itself is the device's "schematicJson" and is not kept twice.
 * A sheet inside the sheet keeps its own in the same way.
 *
 * History:
 *   1 - { version: 1, runtime, positions?, wires?, junctions?, decorations?,
 *         groups?, next*Id? }. No format marker, no kind. Everything this
 *         app wrote before format 2. Read through migration (a missing
 *         section is an empty one; kind is inferred from device state),
 *         never written.
 *   2 - Adds the "format" marker and "kind"; every section is present.
 *
 * The reader is strict: a file either loads whole or not at all, matching
 * the promise LogicRuntime.loadSerialized makes for the runtime half. A
 * file from a newer format is refused rather than half-read.
 *
 * The flat showcase shape read by parseSchematicJson (a top-level device list
 * in which devices carry their own x/y) is an internal format for the device
 * catalog's demos, not a document, and is refused here with a hint.
 */

import type {
  DeviceId,
  DevicePosition,
  SavedSchematic,
  SavedSchematicKind,
  SerializedDecoration,
  SerializedJunction,
  SerializedRuntime,
  SerializedWireSegment,
  SelectionGroup,
  WireId,
  WireSegment,
  JunctionId,
  Junction,
  DecorationId,
  Decoration,
  GroupId,
  PinConfiguration,
  Point,
  CompositePin,
  SavedSniffer,
} from "@/tools/logic/lib/types";
import { SNIFFER_COLORS } from "@/tools/logic/lib/types";
import {
  deserializeDecoration,
  isFiniteNumber,
  isKnownDecorationType,
  parseDeviceTransform,
  serializeDecorations,
  validateSerializedRuntime,
  type ParseError,
  type ParseOutcome,
} from "@/tools/logic/lib/schematic-parser";
import { isStoredPicture } from "@/tools/logic/lib/decoration-geometry";
import { getDeviceDefinition, getLayoutForSavedConfig } from "@/tools/logic/lib/devices/index";
import { MAX_ID_NUMBER, formatId, isIdNumber, nextIdFrom } from "@/tools/logic/lib/id-generators";
import { errorMessage } from "@/core/lib/errors";
import { isRecord } from "@/core/lib/guards";

export const SAVED_SCHEMATIC_FORMAT = "webgal-schematic";
export const SAVED_SCHEMATIC_VERSION = 2;

/**
 * What unwrapRuntime's callers report when handed JSON with no runtime in it.
 */
export const NOT_A_SCHEMATIC_MESSAGE =
  "Not a Logic Simulator schematic: expected a saved schematic document or a serialized runtime (devices, connections, nextDeviceId)";

export interface ParsedSavedSchematic {
  document: SavedSchematic;
  /** The file's format version when it was older than this build's and was migrated. */
  migratedFrom?: number;
}

/** The editor state a document is built from. */
export interface SavedSchematicParts {
  kind: SavedSchematicKind;
  runtime: SerializedRuntime;
  positions: Map<DeviceId, DevicePosition>;
  wires: Map<WireId, WireSegment>;
  junctions: Map<JunctionId, Junction>;
  decorations: Map<DecorationId, Decoration>;
  groups: Map<GroupId, SelectionGroup>;
  nextWireId: number;
  nextJunctionId: number;
  nextDecorationId: number;
  nextGroupId: number;
  /** The debug sniffers to write, each on a pin the circuit has. */
  sniffers?: Iterable<SavedSniffer>;
}

/** The longest name a saved sniffer has: a longer one is written as its start. */
export const SNIFFER_NAME_MAX_LENGTH = 100;

function fail(error: string): ParseError {
  return { success: false, error };
}

/**
 * Read a saved document from its JSON text, migrating older formats.
 */
export function parseSavedSchematic(json: string): ParseOutcome<ParsedSavedSchematic> {
  let parsed: unknown;
  try {
    parsed = JSON.parse(json);
  } catch (e) {
    return fail(`Invalid JSON: ${errorMessage(e, "Parse error")}`);
  }

  if (!isRecord(parsed)) {
    return fail("Not a Logic Simulator schematic file: expected a JSON object");
  }

  if (parsed.format !== undefined && parsed.format !== SAVED_SCHEMATIC_FORMAT) {
    return fail("Not a Logic Simulator schematic file");
  }

  if (parsed.format === undefined && Array.isArray(parsed.devices) && parsed.runtime === undefined) {
    return fail(
      "Not a Logic Simulator schematic file: this looks like a showcase schematic (a bare device list), which cannot be opened as a document",
    );
  }

  const version = parsed.version;
  if (!isFiniteNumber(version) || !Number.isInteger(version) || version < 1) {
    return fail("Not a Logic Simulator schematic file: missing format version");
  }
  if (version > SAVED_SCHEMATIC_VERSION) {
    return fail(
      `This file was saved by a newer version of the Logic Simulator (format ${SAVED_SCHEMATIC_VERSION} is the newest this build reads)`,
    );
  }
  if (version === SAVED_SCHEMATIC_VERSION && parsed.format === undefined) {
    return fail("Not a Logic Simulator schematic file: missing format marker");
  }
  if (!isRecord(parsed.runtime)) {
    return fail("Not a Logic Simulator schematic file: missing 'runtime' section");
  }

  const migratedFrom = version < SAVED_SCHEMATIC_VERSION ? version : undefined;
  const raw = version === 1 ? migrateFromV1(parsed) : parsed;

  const document = readDocument(version, raw);
  if (!document.success) {
    return document;
  }
  return { success: true, data: { document: document.data, migratedFrom } };
}

/**
 * Format 1 to 2: add the marker, infer the kind from whether any device
 * carries state, and treat a missing section as an empty one.
 */
function migrateFromV1(raw: Record<string, unknown>): Record<string, unknown> {
  const runtime = raw.runtime as Record<string, unknown>;
  const devices = Array.isArray(runtime.devices) ? runtime.devices : [];
  const hasState = devices.some((device) => isRecord(device) && device.state != null);
  return {
    ...raw,
    format: SAVED_SCHEMATIC_FORMAT,
    version: SAVED_SCHEMATIC_VERSION,
    kind: hasState ? "snapshot" : "circuit",
    positions: raw.positions ?? {},
    wires: raw.wires ?? [],
    junctions: raw.junctions ?? [],
    decorations: raw.decorations ?? [],
    groups: raw.groups ?? [],
  };
}

const COUNTERS = ["nextWireId", "nextJunctionId", "nextDecorationId", "nextGroupId"] as const;

function readDocument(version: number, raw: Record<string, unknown>): ParseOutcome<SavedSchematic> {
  const kind = raw.kind;
  if (kind !== "circuit" && kind !== "snapshot") {
    return fail(`'kind' must be "circuit" or "snapshot"`);
  }

  const runtime = validateSerializedRuntime(version, raw.runtime);
  if (!runtime.success) {
    return runtime;
  }
  if (kind === "circuit" && runtime.data.devices.some((device) => device.state !== undefined)) {
    return fail(`'kind' is "circuit" but the devices carry state; a circuit starts from power-on values`);
  }

  const { decorations, groups } = raw;
  if (!Array.isArray(raw.wires)) return fail("'wires' must be an array");
  if (!Array.isArray(raw.junctions)) return fail("'junctions' must be an array");
  if (!Array.isArray(decorations)) return fail("'decorations' must be an array");
  if (!Array.isArray(groups)) return fail("'groups' must be an array");
  const { wires, junctions } = renameSeededWires(raw.wires, raw.junctions);

  // Every section may refer to the others, so ids are collected first and
  // the bodies checked against the complete sets afterwards.
  const deviceIds = new Set<string>(runtime.data.devices.map((device) => device.id));
  const wireIds = readIds(wires, "Wire", "W");
  if (!wireIds.success) return wireIds;
  const junctionIds = readIds(junctions, "Junction", "J");
  if (!junctionIds.success) return junctionIds;
  const decorationIds = readIds(decorations, "Decoration", "R");
  if (!decorationIds.success) return decorationIds;
  const groupIds = readIds(groups, "Group", "G");
  if (!groupIds.success) return groupIds;

  const positions = readPositions(raw.positions, deviceIds);
  if (!positions.success) return positions;
  const checkedWires = readWires(wires, runtime.data, junctionIds.data);
  if (!checkedWires.success) return checkedWires;
  const checkedJunctions = readJunctions(junctions, wireIds.data);
  if (!checkedJunctions.success) return checkedJunctions;
  const checkedDecorations = readDecorations(decorations);
  if (!checkedDecorations.success) return checkedDecorations;
  const checkedGroups = readGroups(groups, deviceIds, decorationIds.data);
  if (!checkedGroups.success) return checkedGroups;
  const checkedSniffers = readSniffers(raw.sniffers, runtime.data);
  if (!checkedSniffers.success) return checkedSniffers;

  const document: SavedSchematic = {
    format: SAVED_SCHEMATIC_FORMAT,
    version: SAVED_SCHEMATIC_VERSION,
    kind,
    runtime: runtime.data,
    positions: positions.data,
    wires: checkedWires.data,
    junctions: checkedJunctions.data,
    decorations: checkedDecorations.data,
    groups: checkedGroups.data,
    ...(checkedSniffers.data && { sniffers: checkedSniffers.data }),
  };

  for (const counter of COUNTERS) {
    const value = raw[counter];
    if (value === undefined) continue;
    if (!isIdNumber(value)) {
      return fail(`'${counter}' must be a whole number from 0 to ${MAX_ID_NUMBER}`);
    }
    document[counter] = value;
  }

  return { success: true, data: document };
}

/**
 * Wires seeded from a circuit's connections used to have ids of the form
 * `wire-connection-<n>`, and were saved under them, in files the reader then
 * refused for the id. Each is given a free id of the proper form here, past
 * every `W<number>` the file has, and the junctions that list it are told.
 */
function renameSeededWires(wires: unknown[], junctions: unknown[]): { wires: unknown[]; junctions: unknown[] } {
  const seeded = /^wire-connection-\d+$/;
  const idOf = (wire: unknown) => (isRecord(wire) && typeof wire.id === "string" ? wire.id : "");
  if (!wires.some((wire) => seeded.test(idOf(wire)))) return { wires, junctions };

  let next = nextIdFrom(wires.map(idOf), "W");
  const renamed = new Map<string, string>();
  const renamedWires = wires.map((wire) => {
    const id = idOf(wire);
    if (!seeded.test(id) || renamed.has(id)) return wire;
    renamed.set(id, formatId("W", next++));
    return { ...(wire as Record<string, unknown>), id: renamed.get(id) };
  });
  const renamedJunctions = junctions.map((junction) =>
    isRecord(junction) && Array.isArray(junction.wireIds)
      ? { ...junction, wireIds: junction.wireIds.map((wireId) => (typeof wireId === "string" ? (renamed.get(wireId) ?? wireId) : wireId)) }
      : junction,
  );
  return { wires: renamedWires, junctions: renamedJunctions };
}

function isPoint(value: unknown): value is Point {
  return isRecord(value) && isFiniteNumber(value.x) && isFiniteNumber(value.y);
}

/**
 * The ids of one section's entries. Each entry must be an object with an id
 * of the form `<prefix><number>` - the form the editor's id counters
 * understand - and no id may repeat, since the editor keys the section on it.
 */
function readIds(section: unknown[], label: string, prefix: string): ParseOutcome<Set<string>> {
  const pattern = new RegExp(`^${prefix}\\d+$`);
  const ids = new Set<string>();
  for (let i = 0; i < section.length; i++) {
    const entry = section[i];
    if (!isRecord(entry) || typeof entry.id !== "string" || !pattern.test(entry.id)) {
      return fail(`${label} at index ${i} must have an id of the form '${prefix}<number>'`);
    }
    if (!isIdNumber(Number(entry.id.slice(prefix.length)))) {
      return fail(`${label} id '${entry.id}' has a number too large for an id: the next one could not be counted from it`);
    }
    if (ids.has(entry.id)) {
      return fail(`Duplicate ${label.toLowerCase()} id '${entry.id}'`);
    }
    ids.add(entry.id);
  }
  return { success: true, data: ids };
}

function readPositions(raw: unknown, deviceIds: Set<string>): ParseOutcome<Record<DeviceId, DevicePosition>> {
  if (!isRecord(raw)) {
    return fail("'positions' must be an object keyed by device id");
  }

  const positions: Record<string, DevicePosition> = {};
  for (const [id, value] of Object.entries(raw)) {
    if (!deviceIds.has(id)) {
      return fail(`Position of '${id}' names a device the circuit does not have`);
    }
    if (!isRecord(value) || !isFiniteNumber(value.x) || !isFiniteNumber(value.y)) {
      return fail(`Position of '${id}' must have numeric x and y`);
    }
    const transform = parseDeviceTransform(value.transform, `Position of '${id}'`);
    if (!transform.success) {
      return transform;
    }
    const position: DevicePosition = { x: value.x, y: value.y };
    if (transform.data) {
      position.transform = transform.data;
    }
    positions[id] = position;
  }

  return { success: true, data: positions as Record<DeviceId, DevicePosition> };
}

/**
 * Why a wire end cannot sit on `pin`, or null when it can: the device must
 * be in the circuit and the pin in that device's layout for its saved config.
 */
function pinProblem(runtime: SerializedRuntime): (pin: unknown) => string | null {
  const devices = new Map(runtime.devices.map((device) => [device.id, device]));
  const layouts = new Map<DeviceId, PinConfiguration>();

  return (pin) => {
    if (!isRecord(pin) || typeof pin.deviceId !== "string" || typeof pin.pinName !== "string") {
      return "must name a device and a pin";
    }
    const device = devices.get(pin.deviceId as DeviceId);
    if (!device) {
      return `names device '${pin.deviceId}', which the circuit does not have`;
    }
    let pins = layouts.get(device.id);
    if (!pins) {
      const definition = getDeviceDefinition(device.type);
      if (!definition) {
        return `names device '${device.id}' of unknown type '${device.type}'`;
      }
      pins = getLayoutForSavedConfig(definition, device.config).pins;
      layouts.set(device.id, pins);
    }
    // Its own pins only: `in` finds what every object inherits
    if (!Object.hasOwn(pins, pin.pinName)) {
      return `names pin '${pin.pinName}', which device '${device.id}' does not have`;
    }
    return null;
  };
}

/**
 * Wires: at least two points, and each end either floating, on a pin the
 * circuit has, or on a junction the file has - never both at once.
 */
function readWires(
  section: unknown[],
  runtime: SerializedRuntime,
  junctionIds: Set<string>,
): ParseOutcome<SerializedWireSegment[]> {
  const problemWith = pinProblem(runtime);

  for (const entry of section) {
    const wire = entry as Record<string, unknown>; // shape established by readIds
    const name = `Wire '${wire.id}'`;

    if (!Array.isArray(wire.points) || wire.points.length < 2 || !wire.points.every(isPoint)) {
      return fail(`${name} must have at least two points with numeric x and y`);
    }

    for (const side of ["from", "to"] as const) {
      const pin = wire[`${side}Pin`] ?? undefined;
      const junction = wire[`${side}Junction`] ?? undefined;
      if (pin !== undefined && junction !== undefined) {
        return fail(`${name} has both ${side}Pin and ${side}Junction; an end is one or the other`);
      }
      if (pin !== undefined) {
        const problem = problemWith(pin);
        if (problem) {
          return fail(`${name}: ${side}Pin ${problem}`);
        }
      }
      if (junction !== undefined && (typeof junction !== "string" || !junctionIds.has(junction))) {
        return fail(`${name}: ${side}Junction names junction '${junction}', which the file does not have`);
      }
    }
  }

  return { success: true, data: section as SerializedWireSegment[] };
}

/** Junctions: a position, and a wire list naming only wires the file has. */
function readJunctions(section: unknown[], wireIds: Set<string>): ParseOutcome<SerializedJunction[]> {
  for (const entry of section) {
    const junction = entry as Record<string, unknown>;
    const name = `Junction '${junction.id}'`;

    if (!isPoint(junction.position)) {
      return fail(`${name} must have a position with numeric x and y`);
    }
    if (!Array.isArray(junction.wireIds)) {
      return fail(`${name} must have a 'wireIds' array`);
    }
    for (const wireId of junction.wireIds) {
      if (typeof wireId !== "string" || !wireIds.has(wireId)) {
        return fail(`${name} lists wire '${wireId}', which the file does not have`);
      }
    }
  }

  return { success: true, data: section as SerializedJunction[] };
}

/**
 * Decorations: whatever deserializeDecoration accepts. It returns null for
 * an unknown type or missing geometry, which the old loader dropped
 * silently; here it is a refusal that names the decoration.
 */
function readDecorations(section: unknown[]): ParseOutcome<SerializedDecoration[]> {
  for (const entry of section) {
    const decoration = entry as SerializedDecoration; // id established by readIds; the rest is probed here
    if (deserializeDecoration(decoration) !== null) continue;
    // Why it cannot be read: the three reasons shared one message, which
    // called an image of a known type "unknown".
    const name = `Decoration '${decoration.id}'`;
    if (!isKnownDecorationType(decoration.type)) {
      return fail(`${name} is of type '${decoration.type}', which this version does not know`);
    }
    if (decoration.type === "image" && typeof decoration.imageData === "string" && !isStoredPicture(decoration.imageData)) {
      return fail(`${name} is an image that is not stored in the file: only a picture embedded in the file is opened`);
    }
    return fail(`${name} (${decoration.type}) is missing part of its geometry, or holds something else where a number, a point or a text belongs`);
  }
  return { success: true, data: section as SerializedDecoration[] };
}

/** Groups: members must be devices the circuit has and decorations the file has. */
function readGroups(
  section: unknown[],
  deviceIds: Set<string>,
  decorationIds: Set<string>,
): ParseOutcome<SelectionGroup[]> {
  for (const entry of section) {
    const group = entry as Record<string, unknown>;
    const name = `Group '${group.id}'`;

    if (!Array.isArray(group.deviceIds) || !Array.isArray(group.decorationIds)) {
      return fail(`${name} must have 'deviceIds' and 'decorationIds' arrays`);
    }
    for (const deviceId of group.deviceIds) {
      if (typeof deviceId !== "string" || !deviceIds.has(deviceId)) {
        return fail(`${name} lists device '${deviceId}', which the circuit does not have`);
      }
    }
    for (const decorationId of group.decorationIds) {
      if (typeof decorationId !== "string" || !decorationIds.has(decorationId)) {
        return fail(`${name} lists decoration '${decorationId}', which the file does not have`);
      }
    }
  }

  return { success: true, data: section as SelectionGroup[] };
}

/**
 * Sniffers: each on a pin the circuit has, with a name. A missing section is
 * no sniffers. The colour is one of the sniffers' own: it is drawn as it is
 * given, so any other is replaced by the one a sniffer in that place gets.
 */
function readSniffers(section: unknown, runtime: SerializedRuntime): ParseOutcome<SavedSniffer[] | undefined> {
  if (section === undefined) return { success: true, data: undefined };
  if (!Array.isArray(section)) return fail("'sniffers' must be an array");
  const problemWith = pinProblem(runtime);
  const sniffers: SavedSniffer[] = [];
  for (const [index, entry] of section.entries()) {
    const name = `Sniffer at index ${index}`;
    const sniffer = isRecord(entry) ? entry : {};
    const problem = problemWith(sniffer.target);
    if (problem) return fail(`${name}: its target ${problem}`);
    if (typeof sniffer.name !== "string" || sniffer.name.length > SNIFFER_NAME_MAX_LENGTH) {
      return fail(`${name} must have a name of up to ${SNIFFER_NAME_MAX_LENGTH} characters`);
    }
    const { deviceId, pinName } = sniffer.target as CompositePin;
    const color = SNIFFER_COLORS.find((known) => known === sniffer.color) ?? SNIFFER_COLORS[index % SNIFFER_COLORS.length];
    sniffers.push({ target: { deviceId, pinName }, name: sniffer.name, color });
  }
  return { success: true, data: sniffers };
}

/**
 * Assemble the document Save writes from the editor's state.
 */
export function buildSavedSchematic(parts: SavedSchematicParts): SavedSchematic {
  const sniffers = Array.from(parts.sniffers ?? [], ({ target, name, color }): SavedSniffer => ({
    target: { deviceId: target.deviceId, pinName: target.pinName },
    name: name.slice(0, SNIFFER_NAME_MAX_LENGTH),
    color,
  }));
  return {
    format: SAVED_SCHEMATIC_FORMAT,
    version: SAVED_SCHEMATIC_VERSION,
    kind: parts.kind,
    runtime: parts.runtime,
    positions: Object.fromEntries(parts.positions) as Record<DeviceId, DevicePosition>,
    wires: Array.from(parts.wires.values()),
    junctions: Array.from(parts.junctions.values()),
    decorations: serializeDecorations(parts.decorations),
    groups: Array.from(parts.groups.values()),
    // Only for a sheet that has some: a sheet without is saved as it always was
    ...(sniffers.length > 0 && { sniffers }),
    nextWireId: parts.nextWireId,
    nextJunctionId: parts.nextJunctionId,
    nextDecorationId: parts.nextDecorationId,
    nextGroupId: parts.nextGroupId,
  };
}

function hasRuntimeShape(value: Record<string, unknown>): boolean {
  return (
    Array.isArray(value.devices) &&
    Array.isArray(value.connections) &&
    typeof value.nextDeviceId === "number"
  );
}

/**
 * The runtime inside whatever JSON value a caller was handed: a saved
 * document of any version, a bare SerializedRuntime, or the flat showcase
 * shape (a SerializedRuntime whose devices also carry x/y). This checks the
 * shape only; LogicRuntime.fromSerialized still refuses unknown device types
 * and duplicate ids. Returns null when there is no runtime to be found.
 */
export function unwrapRuntime(value: unknown): SerializedRuntime | null {
  if (!isRecord(value)) {
    return null;
  }
  if (hasRuntimeShape(value)) {
    return value as unknown as SerializedRuntime;
  }
  if (isRecord(value.runtime) && hasRuntimeShape(value.runtime)) {
    return value.runtime as unknown as SerializedRuntime;
  }
  return null;
}
