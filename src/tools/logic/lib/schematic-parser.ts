/**
 * Schematic JSON Parser
 *
 * Parses and validates JSON schematic definitions, returning SerializedRuntime
 * data for LogicRuntime and positions for rendering.
 */

import type {
  DeviceId,
  DecorationId,
  ParsedJSONDevice,
  SchematicData,
  SerializedDevice,
  SerializedRuntime,
  CompositePin,
  Decoration,
  DecorationType,
  SerializedDecoration,
  DevicePosition,
  DeviceTransform,
  PinConfigOptions,
  SignalValue,
} from "@/tools/logic/lib/types";
import { getDeviceDefinition, getLayoutForConfigRecord, oversizedConfig } from "@/tools/logic/lib/devices/index";
import { DECORATION_GEOMETRY, getDecorationGeometry } from "@/tools/logic/lib/decoration-geometry";
import { MAX_ID_NUMBER, isIdNumber } from "@/tools/logic/lib/id-generators";
import { isIdentityTransform, parseRotation } from "@/tools/logic/lib/transform-utils";
import { errorMessage } from "@/core/lib/errors";
import { isRecord } from "@/core/lib/guards";

/**
 * Successfully parsed and validated schematic
 */
export interface ParseResult<T> {
  success: true;
  data: T;
}

export interface ParseError {
  success: false;
  error: string;
}

export type ParseOutcome<T> = ParseResult<T> | ParseError;

function fail(error: string): ParseError {
  return { success: false, error };
}

export function isFiniteNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

/**
 * Parse and validate the schematic JSON of a showcase or a seeded circuit.
 *
 * Versions 1 to 4 are accepted, and decorations are read from version 4 on.
 * Wires and junctions are not read at any version, though version 2 was said
 * here to add them: a circuit that arrives this way has its wires routed
 * from its connections. (A saved sheet, which keeps the wires as drawn, is
 * read by saved-schematic.ts.)
 */
export function parseSchematicJson(jsonString: string): ParseOutcome<SchematicData> {
  let parsed: unknown;
  try {
    parsed = JSON.parse(jsonString);
  } catch (e) {
    return {
      success: false,
      error: `Invalid JSON: ${errorMessage(e, "Parse error")}`,
    };
  }

  if (!parsed || typeof parsed !== "object") {
    return { success: false, error: "Schematic must be an object" };
  }

  const schematic = parsed as Record<string, unknown>;

  const version = schematic.version as number;
  if (version !== 1 && version !== 2 && version !== 3 && version !== 4) {
    // What the file says and what is read, so the reader knows which of the two to change.
    const found = schematic.version === undefined ? "gives no version" : `says it is version ${String(schematic.version)}`;
    return { success: false, error: `This schematic ${found}; this build reads versions 1 to 4.` };
  }

  if (!Array.isArray(schematic.devices)) {
    return { success: false, error: "Schematic must have a 'devices' array" };
  }

  if (!Array.isArray(schematic.connections)) {
    return { success: false, error: "Schematic must have a 'connections' array" };
  }

  // Parse nextDeviceId from JSON (required)
  if (typeof schematic.nextDeviceId !== "number") {
    return { success: false, error: "Schematic must have a numeric 'nextDeviceId'" };
  }
  const nextDeviceId = schematic.nextDeviceId;

  // Parse tickCount from JSON (optional, defaults to 0)
  const tickCount = typeof schematic.tickCount === "number" ? schematic.tickCount : 0;

  const devicesResult = validateDevices(version, schematic.devices);
  if (!devicesResult.success) {
    return devicesResult;
  }

  const connectionsResult = validateConnections(schematic.connections, devicesResult.data.deviceMap);
  if (!connectionsResult.success) {
    return connectionsResult;
  }

  // Build the runtime data
  const runtime: SerializedRuntime = {
    nextDeviceId,
    tickCount,
    devices: devicesResult.data.devices,
    connections: connectionsResult.data,
  };

  // Parse decorations if present (version 4+)
  let decorationsData: SerializedDecoration[] | undefined;
  let nextDecorationId: number | undefined;

  if (Array.isArray(schematic.decorations)) {
    decorationsData = schematic.decorations as SerializedDecoration[];
    nextDecorationId = typeof schematic.nextDecorationId === "number"
      ? schematic.nextDecorationId
      : decorationsData.length;
  }

  return {
    success: true,
    data: {
      version,
      runtime,
      positions: devicesResult.data.positions,
      decorations: decorationsData,
      nextDecorationId,
    },
  };
}

type DevicesResult = ParseOutcome<{
  devices: SerializedDevice[];
  positions: Map<DeviceId, DevicePosition>;
  deviceMap: Map<DeviceId, SerializedDevice>;
}>;

/**
 * The showcase format's device list: each entry is a device that also
 * carries its own position.
 */
function validateDevices(version: number, devices: unknown[]): DevicesResult {
  const deviceList: SerializedDevice[] = [];
  const positions: Map<DeviceId, DevicePosition> = new Map();
  const deviceMap: Map<DeviceId, SerializedDevice> = new Map();
  const deviceIds = new Set<string>();

  for (let i = 0; i < devices.length; i++) {
    const validated = validateDevice(version, devices[i], i, deviceIds);
    if (!validated.success) {
      return validated;
    }
    const device = validated.data;
    const raw = devices[i] as Record<string, unknown>;

    if (!isFiniteNumber(raw.x) || !isFiniteNumber(raw.y)) {
      return fail(`Device '${device.id}' must have numeric 'x' and 'y'`);
    }
    const position: DevicePosition = { x: raw.x, y: raw.y };

    const transform = parseDeviceTransform(raw.transform, `Device '${device.id}'`);
    if (!transform.success) {
      return transform;
    }
    // Only add transform if it's non-default
    if (transform.data && !isIdentityTransform(transform.data)) {
      position.transform = transform.data;
    }

    deviceList.push(device);
    positions.set(device.id, position);
    deviceMap.set(device.id, device);
  }

  return { success: true, data: { devices: deviceList, positions, deviceMap } };
}

/**
 * Validate one device entry: the half shared by the showcase format and the
 * saved-schematic document. Checks id, type, config (through the device's own
 * verifyJSONConfig), pin config and optional state. Position is the caller's
 * business - the showcase format carries it on the device, a document beside
 * the circuit. `seenIds` is shared across one list so duplicates are caught.
 */
export function validateDevice(
  version: number,
  raw: unknown,
  index: number,
  seenIds: Set<string>,
): ParseOutcome<SerializedDevice> {
  if (!isRecord(raw)) {
    return fail(`Device at index ${index} must be an object`);
  }

  if (!raw.id || typeof raw.id !== "string") {
    return fail(`Device at index ${index} must have a string 'id'`);
  }

  // The runtime keys a pin as "<device>-<pin>" and reads the device back as
  // everything before the first hyphen, so a device called U1-A is read as
  // U1: deleting U1 takes U1-A's connections with it, and U1-A's pins are
  // counted as U1's. The editor's own ids have no hyphen; other ids without
  // one (U1, IC_2) are taken as they are.
  if (raw.id.includes("-")) {
    return fail(`Device id '${raw.id}' has a hyphen in it, which a device id cannot have: the hyphen is what separates a device from its pin. Rename it, for example to '${raw.id.replaceAll("-", "_")}'.`);
  }

  // A device may be called anything without a hyphen, but an id of the
  // editor's own form is counted on from: see MAX_ID_NUMBER.
  if (/^D\d+$/.test(raw.id) && !isIdNumber(Number(raw.id.slice(1)))) {
    return fail(`Device id '${raw.id}' has a number too large for an id: the next one could not be counted from it`);
  }

  if (!raw.type || typeof raw.type !== "string") {
    return fail(`Device '${raw.id}' must have a string 'type'`);
  }

  if (seenIds.has(raw.id)) {
    return fail(`Duplicate device id: '${raw.id}'`);
  }
  seenIds.add(raw.id);

  const definition = getDeviceDefinition(raw.type);
  if (!definition) {
    return fail(`Unknown device type: '${raw.type}'`);
  }

  if (raw.config !== undefined && !isRecord(raw.config)) {
    return fail(`Device '${raw.id}': 'config' must be an object`);
  }
  if (raw.pinConfig !== undefined && !isRecord(raw.pinConfig)) {
    return fail(`Device '${raw.id}': 'pinConfig' must be an object`);
  }

  const parsedJSONDevice: ParsedJSONDevice = {
    id: raw.id,
    type: raw.type,
    config: raw.config ?? {},
    // Pin options and signal state are taken as written; the devices validate their own config.
    pinConfig: (raw.pinConfig ?? {}) as Record<string, PinConfigOptions | boolean>,
  };

  const oversized = oversizedConfig(definition, parsedJSONDevice.config);
  if (oversized) {
    return fail(`Device '${raw.id}': ${oversized}`);
  }

  const configResult = definition.verifyJSONConfig?.(version, parsedJSONDevice) ?? { success: true };
  if (!configResult.success) {
    return fail(`Device '${raw.id}': ${configResult.error}`);
  }

  const device: SerializedDevice = {
    id: raw.id as DeviceId,
    type: raw.type,
    config: parsedJSONDevice.config,
    pinConfig: parsedJSONDevice.pinConfig,
  };

  // Include state if present in JSON
  if (isRecord(raw.state)) {
    device.state = {
      input: (raw.state.input as Record<string, SignalValue>) ?? {},
      output: (raw.state.output as Record<string, SignalValue>) ?? {},
      state: (raw.state.state as Record<string, unknown>) ?? {},
    };
  }

  return { success: true, data: device };
}

/**
 * Read a device transform from file input. Absent means none. Anything
 * present must be a valid transform: a rotation that is not a quarter turn
 * is refused, not rounded, because a file saying 45 is corrupt rather than
 * approximately 90. `subject` names the owner in the error.
 */
export function parseDeviceTransform(
  raw: unknown,
  subject: string,
): ParseOutcome<DeviceTransform | undefined> {
  if (raw === undefined || raw === null) {
    return { success: true, data: undefined };
  }
  if (!isRecord(raw)) {
    return fail(`${subject}: 'transform' must be an object`);
  }

  const rotation = raw.rotation === undefined ? 0 : parseRotation(raw.rotation);
  if (rotation === null) {
    return fail(`${subject}: rotation must be 0, 90, 180 or 270 degrees`);
  }
  for (const flip of ["flipH", "flipV"] as const) {
    if (raw[flip] !== undefined && typeof raw[flip] !== "boolean") {
      return fail(`${subject}: '${flip}' must be a boolean`);
    }
  }

  return { success: true, data: { rotation, flipH: raw.flipH === true, flipV: raw.flipV === true } };
}

/**
 * Validate a serialized runtime as a saved document carries it - the shape
 * LogicRuntime.serialize writes - before LogicRuntime.fromSerialized is
 * trusted with it. `version` is the format version of the file the runtime
 * came from; it is handed to each device's verifyJSONConfig.
 */
export function validateSerializedRuntime(version: number, raw: unknown): ParseOutcome<SerializedRuntime> {
  if (!isRecord(raw)) {
    return fail("'runtime' must be an object");
  }
  if (!Array.isArray(raw.devices)) {
    return fail("'runtime' must have a 'devices' array");
  }
  if (!Array.isArray(raw.connections)) {
    return fail("'runtime' must have a 'connections' array");
  }
  if (!isFiniteNumber(raw.nextDeviceId)) {
    return fail("'runtime' must have a numeric 'nextDeviceId'");
  }
  if (!isIdNumber(raw.nextDeviceId)) {
    return fail(`'runtime.nextDeviceId' must be a whole number from 0 to ${MAX_ID_NUMBER}`);
  }
  if (raw.tickCount !== undefined && !isFiniteNumber(raw.tickCount)) {
    return fail("'runtime.tickCount' must be a number");
  }

  const devices: SerializedDevice[] = [];
  const deviceMap = new Map<DeviceId, SerializedDevice>();
  const seenIds = new Set<string>();
  for (let i = 0; i < raw.devices.length; i++) {
    const device = validateDevice(version, raw.devices[i], i, seenIds);
    if (!device.success) {
      return device;
    }
    devices.push(device.data);
    deviceMap.set(device.data.id, device.data);
  }

  const connections = validateConnections(raw.connections, deviceMap);
  if (!connections.success) {
    return connections;
  }

  const runtime: SerializedRuntime = { nextDeviceId: raw.nextDeviceId, devices, connections: connections.data };
  if (raw.tickCount !== undefined) {
    runtime.tickCount = raw.tickCount;
  }
  return { success: true, data: runtime };
}

type ConnectionsResult =
  | { success: true; data: Array<{ from: CompositePin; to: CompositePin }> }
  | ParseError;

function validateConnections(
  connections: unknown[],
  deviceMap: Map<DeviceId, SerializedDevice>,
): ConnectionsResult {
  const connectionList: Array<{ from: CompositePin; to: CompositePin }> = [];

  for (let i = 0; i < connections.length; i++) {
    const conn = connections[i] as Record<string, unknown>;

    if (!conn || typeof conn !== "object") {
      return { success: false, error: `Connection at index ${i} must be an object` };
    }

    if (!conn.from || typeof conn.from !== "object") {
      return { success: false, error: `Connection at index ${i} must have a 'from' object` };
    }

    if (!conn.to || typeof conn.to !== "object") {
      return { success: false, error: `Connection at index ${i} must have a 'to' object` };
    }

    const from = conn.from as Record<string, unknown>;
    const to = conn.to as Record<string, unknown>;

    if (!from.deviceId || typeof from.deviceId !== "string" || !from.pinName || typeof from.pinName !== "string") {
      return { success: false, error: `Connection at index ${i}: 'from' must have string 'deviceId' and 'pinName'` };
    }

    if (!to.deviceId || typeof to.deviceId !== "string" || !to.pinName || typeof to.pinName !== "string") {
      return { success: false, error: `Connection at index ${i}: 'to' must have string 'deviceId' and 'pinName'` };
    }

    const fromDevice = deviceMap.get(from.deviceId as DeviceId);
    if (!fromDevice) {
      return { success: false, error: `Connection at index ${i}: unknown device '${from.deviceId}'` };
    }

    const toDevice = deviceMap.get(to.deviceId as DeviceId);
    if (!toDevice) {
      return { success: false, error: `Connection at index ${i}: unknown device '${to.deviceId}'` };
    }

    // Validate pins exist on devices
    const fromDefinition = getDeviceDefinition(fromDevice.type);
    const toDefinition = getDeviceDefinition(toDevice.type);

    if (!fromDefinition) {
      return {
        success: false,
        error: `Connection at index ${i}: unknown device type '${fromDevice.type}'`,
      };
    }

    const fromLayout = getLayoutForConfigRecord(fromDefinition, fromDevice.config);
    // Its own pins only: `in` finds what every object inherits, and
    // 'toString' passed for a pin
    if (!Object.hasOwn(fromLayout.pins, from.pinName)) {
      return {
        success: false,
        error: `Connection at index ${i}: pin '${from.pinName}' does not exist on device '${from.deviceId}'`,
      };
    }

    if (!toDefinition) {
      return {
        success: false,
        error: `Connection at index ${i}: unknown device type '${toDevice.type}'`,
      };
    }

    const toLayout = getLayoutForConfigRecord(toDefinition, toDevice.config);
    if (!Object.hasOwn(toLayout.pins, to.pinName)) {
      return {
        success: false,
        error: `Connection at index ${i}: pin '${to.pinName}' does not exist on device '${to.deviceId}'`,
      };
    }

    connectionList.push({
      from: { deviceId: from.deviceId as DeviceId, pinName: from.pinName },
      to: { deviceId: to.deviceId as DeviceId, pinName: to.pinName },
    });
  }

  return { success: true, data: connectionList };
}

/**
 * Generate a minimal schematic containing a single device with no connections.
 * Useful for device previews in catalogs/modals.
 *
 * @param deviceType - The device type (e.g., "BUFFER", "AND_GATE")
 * @param x - X position of the device (default: 0)
 * @param y - Y position of the device (default: 0)
 * @returns SchematicData for use with SchematicPreview
 */
export function createSingleDeviceSchematic(
  deviceType: string,
  x: number = 0,
  y: number = 0
): SchematicData | null {
  const definition = getDeviceDefinition(deviceType);
  if (!definition) return null;

  const deviceId = "D0" as DeviceId;

  // Build initial config (state will be initialized by runtime)
  const initialConfig = definition.getInitialConfig?.() ?? {};

  const device: SerializedDevice = {
    id: deviceId,
    type: deviceType,
    config: initialConfig,
    pinConfig: {},
  };

  const runtime: SerializedRuntime = {
    nextDeviceId: 1,
    tickCount: 0,
    devices: [device],
    connections: [],
  };

  const positions = new Map<DeviceId, { x: number; y: number }>();
  positions.set(deviceId, { x, y });

  return {
    version: 1,
    runtime,
    positions,
  };
}

// ============================================================================
// Decoration Serialization Utilities
// ============================================================================

/**
 * Serialize a decoration to a JSON-compatible object.
 *
 * The common fields are written here; the per-type fields come from the
 * decoration's geometry registry entry.
 */
export function serializeDecoration(decoration: Decoration): SerializedDecoration {
  return {
    id: decoration.id,
    type: decoration.type,
    style: { ...decoration.style },
    locked: decoration.locked,
    zIndex: decoration.zIndex,
    // Transform state. Omitted here previously, so a rotated or flipped
    // decoration came back in its original orientation.
    rotation: decoration.rotation,
    flipH: decoration.flipH,
    flipV: decoration.flipV,
    ...getDecorationGeometry(decoration).serialize(decoration),
  };
}

/**
 * Whether this build draws decorations of a type. A file is not bound by
 * DecorationType, so the lookup can miss - and it must be an own-property
 * lookup, or a type like "constructor" resolves to an Object.prototype member
 * and throws where a refusal was promised.
 */
export function isKnownDecorationType(type: string): type is DecorationType {
  return Object.prototype.hasOwnProperty.call(DECORATION_GEOMETRY, type);
}

/**
 * Deserialize a decoration from JSON. Null when the file names a type this
 * build does not know or a required field is missing.
 */
export function deserializeDecoration(data: SerializedDecoration): Decoration | null {
  const fields = isKnownDecorationType(data.type) ? DECORATION_GEOMETRY[data.type].deserialize(data) : null;
  if (!fields) return null;
  return {
    id: data.id,
    type: data.type,
    style: { ...data.style },
    locked: data.locked,
    zIndex: data.zIndex,
    rotation: data.rotation,
    flipH: data.flipH,
    flipV: data.flipV,
    ...fields,
  } as Decoration;
}

/**
 * Serialize all decorations from a Map to an array
 */
export function serializeDecorations(decorations: Map<DecorationId, Decoration>): SerializedDecoration[] {
  return Array.from(decorations.values()).map(serializeDecoration);
}

/**
 * Deserialize decorations from an array to a Map
 */
export function deserializeDecorations(data: SerializedDecoration[]): Map<DecorationId, Decoration> {
  const map = new Map<DecorationId, Decoration>();
  for (const item of data) {
    const decoration = deserializeDecoration(item);
    if (decoration) {
      map.set(decoration.id, decoration);
    }
  }
  return map;
}
