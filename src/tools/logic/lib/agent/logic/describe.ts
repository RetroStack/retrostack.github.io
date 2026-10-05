/**
 * What the Logic Simulator's agent tools say and take: ids sorted by kind,
 * config values read from text, devices, signals and the schematic as data,
 * and decorations built from a call as the drawing tools build them.
 *
 * @module tools/logic/lib/agent/logic/describe
 */

import { AgentToolError } from "@/core/agent/lib/registry";
import type { LogicRuntime } from "@/tools/logic/lib/LogicRuntime";
import { createDecorationFromDraw } from "@/tools/logic/lib/decoration-geometry";
import { DEVICE_INDEX, getDeviceDefinition, type DeviceDefinition } from "@/tools/logic/lib/devices";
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
  SignalValue,
  WireId,
  WireSegment,
} from "@/tools/logic/lib/types";
import { formatSignalValue } from "@/tools/logic/lib/utils";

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
 * A config value from the text a call gives, as the key's field reads it:
 * the metadata's type where the device declares one, else the type of the
 * value it holds now.
 */
export function configValue(definition: DeviceDefinition, current: unknown, key: string, text: string): unknown {
  const type = definition.getConfigMetadata?.()[key]?.type ?? typeof current;
  if (type === "boolean") {
    if (text !== "true" && text !== "false") throw new AgentToolError("invalid-input", `${key} is true or false, not ${JSON.stringify(text)}.`);
    return text === "true";
  }
  if (type === "number" || type === "integer") {
    const value = Number(text);
    if (text.trim() === "" || !Number.isFinite(value) || (type === "integer" && !Number.isInteger(value))) {
      throw new AgentToolError("invalid-input", `${key} is a${type === "integer" ? "n integer" : " number"}, not ${JSON.stringify(text)}.`);
    }
    return value;
  }
  return text;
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

const signal = (value: SignalValue | undefined) => formatSignalValue(value ?? null);

/** A device's pins and state as values, the way its panel shows them. */
export function deviceSignals(runtime: LogicRuntime, deviceId: DeviceId) {
  const device = runtime.getDevice(deviceId);
  if (!device) throw new AgentToolError("not-found", `There is no device ${deviceId}.`);
  const layout = runtime.getDeviceLayout(deviceId);
  const pins: Record<string, string> = {};
  for (const [name, pin] of Object.entries(layout?.pins ?? {})) {
    pins[name] = signal(pin.direction === "input" ? device.context.input.get(name) : device.context.output.get(name));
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
    if (value === undefined) throw new AgentToolError("invalid-input", `A ${input.kind} needs ${field}.`);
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
