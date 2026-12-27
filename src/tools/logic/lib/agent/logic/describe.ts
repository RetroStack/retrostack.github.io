/**
 * What the Logic Simulator's agent tools say and take: ids sorted by kind,
 * config values read from text, devices, signals and the schematic as data,
 * and decorations built from a call as the drawing tools build them.
 *
 * @module tools/logic/lib/agent/logic/describe
 */

import { AgentToolError } from "@/core/agent/lib/registry";
import type { LogicRuntime } from "@/tools/logic/lib/LogicRuntime";
import { constrainNumber, isPinName, isValidRef, nameProblemAt, normalizeRef, REF_SHAPE } from "@/tools/logic/lib/config-values";
import { createDecorationFromDraw } from "@/tools/logic/lib/decoration-geometry";
import { DEVICE_INDEX, getDeviceDefinition } from "@/tools/logic/lib/devices/index";
import type { ConfigFieldMetadata, DeviceDefinition } from "@/tools/logic/lib/devices/device-definition";
import type {
  Decoration,
  DecorationId,
  DecorationStyle,
  DecorationType,
  DeviceId,
  DevicePosition,
  Junction,
  JunctionId,
  SelectionGroup,
  GroupId,
  SelectionTarget,
  WireId,
  WireSegment,
} from "@/tools/logic/lib/types";
import { formatSignalValue, readPinValue } from "@/tools/logic/lib/utils";

export interface SortedIds {
  devices: DeviceId[];
  wires: WireId[];
  junctions: JunctionId[];
  decorations: DecorationId[];
}

/** Ids sorted by the kind their prefix names, each checked against what the sheet holds. */
export function sortIds(
  ids: readonly string[],
  sheet: { positions: ReadonlyMap<DeviceId, unknown>; wires: ReadonlyMap<WireId, unknown>; junctions: ReadonlyMap<JunctionId, unknown>; decorations: ReadonlyMap<DecorationId, unknown> },
): SortedIds {
  const sorted: SortedIds = { devices: [], wires: [], junctions: [], decorations: [] };
  const missing: string[] = [];
  for (const id of new Set(ids)) {
    if (sheet.positions.has(id as DeviceId)) sorted.devices.push(id as DeviceId);
    else if (sheet.wires.has(id as WireId)) sorted.wires.push(id as WireId);
    else if (sheet.junctions.has(id as JunctionId)) sorted.junctions.push(id as JunctionId);
    else if (sheet.decorations.has(id as DecorationId)) sorted.decorations.push(id as DecorationId);
    else missing.push(id);
  }
  if (missing.length) throw new AgentToolError("not-found", `Nothing on the sheet is called ${missing.join(", ")}; logic_get_schematic lists the ids.`);
  return sorted;
}

/** The selection the editor holds for these ids: one item on its own, several as a multi-selection. */
export function selectionFor(sorted: SortedIds): SelectionTarget {
  const count = sorted.devices.length + sorted.wires.length + sorted.junctions.length + sorted.decorations.length;
  if (count === 0) return null;
  if (count === 1) {
    if (sorted.devices[0]) return { type: "device", deviceId: sorted.devices[0] };
    if (sorted.wires[0]) return { type: "wire", wireId: sorted.wires[0] };
    if (sorted.junctions[0]) return { type: "junction", junctionId: sorted.junctions[0] };
    return { type: "decoration", decorationId: sorted.decorations[0]! };
  }
  return { type: "multi", deviceIds: sorted.devices, wireIds: sorted.wires, junctionIds: sorted.junctions, decorationIds: sorted.decorations };
}

/** The ids a selection holds. */
export function selectedIds(selection: SelectionTarget): string[] {
  if (!selection) return [];
  switch (selection.type) {
    case "device":
      return [selection.deviceId];
    case "wire":
      return [selection.wireId];
    case "junction":
      return [selection.junctionId];
    case "decoration":
      return [selection.decorationId];
    case "multi":
      return [...selection.deviceIds, ...selection.wireIds, ...(selection.junctionIds ?? []), ...(selection.decorationIds ?? [])];
  }
}

/** A device type, or why it is none. */
export function deviceType(type: string): DeviceDefinition {
  const definition = getDeviceDefinition(type);
  if (!definition) throw new AgentToolError("not-found", `There is no device type ${JSON.stringify(type)}; logic_list_devices lists them.`);
  return definition;
}

/**
 * A config value from the text a call gives, as the key's field reads it and
 * within what the field's control lets through: the metadata's type where the
 * device declares one, else the type of the value it holds now. A value the
 * Properties panel could not have stored is refused, not stored as text: a
 * duty cycle of "0.25" made a file the reader would not take back, and a list
 * of signal names kept as one string was a bus of one signal a character.
 */
export function configValue(definition: DeviceDefinition, current: unknown, key: string, text: string): unknown {
  const field = definition.getConfigMetadata?.()[key];
  const type = field?.type ?? (Array.isArray(current) ? "string-array" : typeof current);
  const refuse = (what: string) => new AgentToolError("invalid-input", `${key} is ${what}, not ${JSON.stringify(text)}.`);
  if (type === "readonly") throw new AgentToolError("invalid-input", `${key} is read-only: the device sets it.`);
  if (type === "boolean") {
    if (text !== "true" && text !== "false") throw refuse("true or false");
    return text === "true";
  }
  if (type === "percentage") {
    // Stored as the fraction the panel's slider stores.
    const value = Number(text);
    if (text.trim() === "" || !Number.isFinite(value) || value < 0 || value > 1) throw refuse("a fraction from 0 to 1 (0.25 for 25%)");
    return value;
  }
  if (type === "number" || type === "integer") {
    const value = Number(text);
    if (text.trim() === "" || !Number.isFinite(value) || (type === "integer" && !Number.isInteger(value))) {
      throw refuse(type === "integer" ? "an integer" : "a number");
    }
    // The panel's field brings a number into its range; a call is told the range.
    if (constrainNumber(value, field, type === "integer") !== value) throw refuse(rangeOf(field));
    return value;
  }
  if (type === "string-array") return nameList(key, current, text, field);
  if (type === "select") {
    // The panel's list offers these and nothing else. A call may write one
    // in other capitals; it is set as the list spells it.
    const options = field?.options ?? [];
    const chosen = options.find((option) => option === text) ?? options.find((option) => option.toLowerCase() === text.trim().toLowerCase());
    if (chosen === undefined) throw refuse(options.length > 1 ? `${options.slice(0, -1).join(", ")} or ${options[options.length - 1]}` : String(options[0]));
    return chosen;
  }
  // The panel's Ref field: its rule, and its capitals. An empty value clears it, as there.
  if ((key === "ref" || type === "ref") && text.trim() !== "") {
    if (!isValidRef(text.trim())) throw refuse(REF_SHAPE);
    return normalizeRef(text);
  }
  return text;
}

function rangeOf(field: { min?: number; max?: number } | undefined): string {
  if (field?.min !== undefined && field.max !== undefined) return `from ${field.min} to ${field.max}`;
  return field?.min !== undefined ? `${field.min} or more` : `${field?.max} or less`;
}

/**
 * A list of names from a JSON array or from names separated by commas: each a
 * name the panel's field takes, and as many as the list holds now, since the
 * panel edits the names in place and another key decides how many there are.
 */
function nameList(key: string, current: unknown, text: string, field: Pick<ConfigFieldMetadata, "reserved"> | undefined): string[] {
  const trimmed = text.trim();
  let names: unknown[];
  if (trimmed.startsWith("[")) {
    let parsed: unknown;
    try {
      parsed = JSON.parse(trimmed);
    } catch {
      parsed = undefined;
    }
    if (!Array.isArray(parsed)) throw new AgentToolError("invalid-input", `${key} is a list: a JSON array of names, or names separated by commas.`);
    names = parsed;
  } else {
    names = trimmed === "" ? [] : trimmed.split(",").map((name) => name.trim());
  }
  const bad = names.findIndex((name) => typeof name !== "string" || !isPinName(name));
  if (bad !== -1) {
    throw new AgentToolError("invalid-input", `${JSON.stringify(names[bad])} in ${key} is not a name: a letter or an underscore, then letters, digits and underscores.`);
  }
  // As the panel's fields: the names are the device's pins, so none twice and none that is another pin's.
  for (let index = 0; index < names.length; index += 1) {
    const problem = nameProblemAt(names as string[], index, field);
    if (problem === "duplicate") throw new AgentToolError("invalid-input", `${JSON.stringify(names[index])} is in ${key} twice: each name is a pin of its own.`);
    if (problem === "reserved") throw new AgentToolError("invalid-input", `${JSON.stringify(names[index])} in ${key} is the name of a pin the device has already.`);
  }
  if (Array.isArray(current) && names.length !== current.length) {
    throw new AgentToolError("invalid-input", `${key} holds ${current.length} names and ${names.length} were given; how many there are follows the device's other config.`);
  }
  return names as string[];
}

/** A device type as the catalogue shows it, with its pins and config when asked for. */
export function describeType(type: string, definition: DeviceDefinition, detail: boolean) {
  const summary = { type, name: definition.displayName, category: definition.category, description: definition.description ?? "", basic: definition.isBasic === true };
  if (!detail) return summary;
  const config = new Map(Object.entries(definition.getInitialConfig?.() ?? {}));
  const layout = definition.getLayout(config);
  return {
    ...summary,
    pins: Object.entries(layout.pins).map(([name, pin]) => ({ name, direction: pin.direction, ...(pin.width && pin.width !== 1 ? { width: pin.width } : {}) })),
    config: Object.fromEntries(config) as Record<string, unknown>,
    configFields: definition.getConfigMetadata?.() ?? {},
    clickable: definition.category === "switches" || definition.category === "sources",
  };
}

/** The catalogue, filtered as the Add Device dialog filters it. */
export function catalogue(filter: { category?: string; search?: string; advanced?: boolean }) {
  const q = filter.search?.toLowerCase();
  return Object.entries(DEVICE_INDEX)
    .filter(([, definition]) => filter.advanced || definition.isBasic)
    .filter(([, definition]) => !filter.category || definition.category === filter.category)
    .filter(
      ([type, definition]) =>
        !q || type.toLowerCase().includes(q) || definition.displayName.toLowerCase().includes(q) || (definition.description ?? "").toLowerCase().includes(q),
    )
    .map(([type, definition]) => describeType(type, definition, false));
}

/** The refusal for a device id the sheet does not have: one sentence, whichever tool was asked. */
export const noDevice = (id: string) => new AgentToolError("not-found", `There is no device ${id} on the sheet.`);

/** "A rectangle", "An ellipse". */
const withArticle = (noun: string) => `${/^[aeiou]/i.test(noun) ? "An" : "A"} ${noun}`;

/** A device's pins and state as values, the way its panel shows them. */
export function deviceSignals(runtime: LogicRuntime, deviceId: DeviceId) {
  const device = runtime.getDevice(deviceId);
  if (!device) throw noDevice(deviceId);
  const layout = runtime.getDeviceLayout(deviceId);
  const pins: Record<string, string> = {};
  for (const [name, pin] of Object.entries(layout?.pins ?? {})) {
    pins[name] = formatSignalValue(readPinValue(device.context, pin.direction, name));
  }
  const state: Record<string, unknown> = {};
  for (const [key, value] of device.context.state) {
    if (value === null || ["boolean", "number", "string"].includes(typeof value)) state[key] = value;
    else if (Array.isArray(value) && value.length <= 64) state[key] = value;
  }
  return { device: deviceId, type: device.type, pins, state };
}

/** The whole sheet as data. */
export function describeSchematic(
  runtime: LogicRuntime,
  sheet: {
    positions: ReadonlyMap<DeviceId, DevicePosition>;
    wires: ReadonlyMap<WireId, WireSegment>;
    junctions: ReadonlyMap<JunctionId, Junction>;
    decorations: ReadonlyMap<DecorationId, Decoration>;
    groups: ReadonlyMap<GroupId, SelectionGroup>;
  },
) {
  const end = (wire: WireSegment, side: "from" | "to") => {
    const pin = side === "from" ? wire.fromPin : wire.toPin;
    const junction = side === "from" ? wire.fromJunction : wire.toJunction;
    return pin ? `${pin.deviceId}.${pin.pinName}` : (junction ?? null);
  };
  return {
    devices: [...sheet.positions].map(([deviceId, position]) => {
      const device = runtime.getDevice(deviceId);
      return {
        id: deviceId,
        type: device?.type ?? null,
        x: position.x,
        y: position.y,
        ...(position.transform ? { transform: position.transform } : {}),
        config: Object.fromEntries(device?.context.config ?? []) as Record<string, unknown>,
      };
    }),
    wires: [...sheet.wires.values()].map((wire) => ({ id: wire.id, from: end(wire, "from"), to: end(wire, "to"), points: wire.points })),
    junctions: [...sheet.junctions.values()].map((junction) => ({ id: junction.id, x: junction.position.x, y: junction.position.y, wires: junction.wireIds })),
    decorations: [...sheet.decorations.values()].map((decoration) =>
      decoration.type === "image" ? { ...decoration, imageData: `(${decoration.imageData.length} characters)` } : decoration,
    ),
    groups: [...sheet.groups.values()],
  };
}

export interface DecorationInput {
  kind: DecorationType;
  x: number;
  y: number;
  x2?: number;
  y2?: number;
  width?: number;
  height?: number;
  radius?: number;
  text?: string;
  fontSize?: number;
}

/** A decoration as the drawing tool makes one from a drag, from where the call says the drag went. */
export function decorationFromInput(input: DecorationInput, style: DecorationStyle, imageData?: string): Omit<Decoration, "id"> {
  const start = { x: input.x, y: input.y };
  const need = (value: number | undefined, field: string) => {
    if (value === undefined) throw new AgentToolError("invalid-input", `${withArticle(input.kind)} needs ${field}.`);
    return value;
  };
  let end = start;
  switch (input.kind) {
    case "line":
    case "bezier":
      end = { x: need(input.x2, "x2"), y: need(input.y2, "y2") };
      break;
    case "rectangle":
    case "image":
    case "ellipse":
      end = { x: input.x + need(input.width, "width"), y: input.y + need(input.height, "height") };
      break;
    case "circle":
      end = { x: input.x + need(input.radius, "radius"), y: input.y };
      break;
    case "text":
      break;
  }
  const decoration = createDecorationFromDraw(input.kind, start, end, style) as Omit<Decoration, "id">;
  if (input.kind === "image" && !imageData) throw new AgentToolError("invalid-input", "An image needs image.");
  return {
    ...decoration,
    ...(input.kind === "text" && input.text !== undefined ? { text: input.text } : {}),
    ...(input.kind === "text" && input.fontSize !== undefined ? { fontSize: input.fontSize } : {}),
    ...(input.kind === "image" ? { imageData } : {}),
  } as Omit<Decoration, "id">;
}
