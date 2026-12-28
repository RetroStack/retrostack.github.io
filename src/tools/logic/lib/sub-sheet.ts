/**
 * A sub-sheet's text, read: the circuit a Schematic device runs inside it,
 * and the ports that circuit gives the device.
 *
 * Apart from the device's own file, so that the Properties panel can read a
 * sheet as the device will without importing the device: that file and the
 * device registry import each other, and whichever of the two a page reaches
 * first, the registry has to be whole before a device is looked up in it.
 * Nothing here is called while the modules load, so either order is safe.
 *
 * @module tools/logic/lib/sub-sheet
 */

import { errorMessage } from "@/core/lib/errors";
import { isRecord } from "@/core/lib/guards";
import { getDeviceDefinition, oversizedConfig } from "@/tools/logic/lib/devices/index";
import { LogicRuntime } from "@/tools/logic/lib/LogicRuntime";
import { NOT_A_SCHEMATIC_MESSAGE, unwrapRuntime } from "@/tools/logic/lib/saved-schematic";
import type { DeviceId, SerializedDeviceState, SerializedRuntime } from "@/tools/logic/lib/types";

/**
 * Parsed sheet device info
 */
interface SheetDeviceInfo {
  deviceId: DeviceId;
  label: string;
}

/**
 * Result of parsing schematic config
 */
export interface ParsedSchematicConfig {
  sheetInputs: SheetDeviceInfo[];
  sheetOutputs: SheetDeviceInfo[];
  parseError: string | null;
  serializedRuntime: SerializedRuntime | null;
}

/** The longest a sheet's problem runs. */
const MAX_PROBLEM_LENGTH = 200;

/**
 * A sheet's problem as it is kept and shown: on one line, and no longer than
 * that. It names what a file wrote (a device's type, its id, a port's label),
 * it is kept in the device's state and so in every snapshot, and it is drawn
 * on the sheet.
 */
export function problemLine(message: string): string {
  // Cut first: what is gone through next is then short, whatever the file wrote.
  const line = [...message.slice(0, 4 * MAX_PROBLEM_LENGTH).replace(/[\p{Cc}\p{Zl}\p{Zp}]+/gu, " ").trim()];
  return line.length <= MAX_PROBLEM_LENGTH ? line.join("") : `${line.slice(0, MAX_PROBLEM_LENGTH - 1).join("")}…`;
}

/** A text no sheet could be read from, and why. */
const unread = (reason: string): ParsedSchematicConfig => ({ sheetInputs: [], sheetOutputs: [], parseError: problemLine(reason), serializedRuntime: null });

const EMPTY_SCHEMATIC: ParsedSchematicConfig = {
  sheetInputs: [],
  sheetOutputs: [],
  parseError: null,
  serializedRuntime: null,
};

/** Parse results keyed on the JSON text; bounded, oldest entry evicted first. */
const PARSE_CACHE_LIMIT = 64;
const parseCache = new Map<string, ParsedSchematicConfig>();

/**
 * Parse the schematicJson config to extract sheet I/O devices.
 *
 * Memoised on the JSON string: this is reached from getLayout, the
 * component and compute, i.e. several times per rendered frame per sheet
 * device, and the text only changes when the user edits the config.
 */
export function parseSchematicConfig(schematicJson: string | undefined): ParsedSchematicConfig {
  if (!schematicJson || schematicJson.trim() === "") {
    return EMPTY_SCHEMATIC;
  }
  const cached = parseCache.get(schematicJson);
  if (cached) return cached;
  const parsed = parseSchematicText(schematicJson);
  if (parseCache.size >= PARSE_CACHE_LIMIT) {
    const oldest = parseCache.keys().next().value;
    if (oldest !== undefined) parseCache.delete(oldest);
  }
  parseCache.set(schematicJson, parsed);
  return parsed;
}

function parseSchematicText(schematicJson: string): ParsedSchematicConfig {
  try {
    // A saved document (pasted from a file), a bare runtime or a showcase
    // schematic all carry a circuit; anything else does not.
    const serializedRuntime = unwrapRuntime(JSON.parse(schematicJson));
    if (!serializedRuntime) return unread(NOT_A_SCHEMATIC_MESSAGE);

    // Scan the serialized devices directly rather than constructing a runtime.
    // This function is reached from getLayout, which the engine calls for every
    // device on every validation pass and every render, so building a whole
    // sub-runtime here meant a nested schematic rebuilt itself many times a
    // second. The layout only needs the sheet pins' labels.
    const sheetInputs: Array<{ deviceId: DeviceId; label: string }> = [];
    const sheetOutputs: Array<{ deviceId: DeviceId; label: string }> = [];

    for (const device of serializedRuntime.devices) {
      // Still validate the type, so a schematic naming a device this build does
      // not have reports a parse error rather than silently losing pins.
      const definition = getDeviceDefinition(device.type);
      if (!definition) return unread(`Unknown device type: ${device.type}`);
      // The circuit in here did not come through the file reader, so its
      // sizes are looked at here, before a runtime is built from it.
      const oversized = oversizedConfig(definition, device.config ?? {});
      if (oversized) return unread(`Device '${device.id}': ${oversized}`);
      if (definition.role?.kind === "sheet-input") {
        sheetInputs.push({ deviceId: device.id, label: (device.config?.label as string) ?? "IN" });
      } else if (definition.role?.kind === "sheet-output") {
        sheetOutputs.push({ deviceId: device.id, label: (device.config?.label as string) ?? "OUT" });
      }
    }

    sheetInputs.sort((a, b) => a.label.localeCompare(b.label));
    sheetOutputs.sort((a, b) => a.label.localeCompare(b.label));

    // A port is a pin of this device, and its pins are keyed by label: two
    // ports with one label, on one side or across the two, were one pin, the
    // second in place of the first without a word.
    const labels = [...sheetInputs, ...sheetOutputs].map((port) => port.label);
    const shared = labels.find((label, i) => labels.indexOf(label) !== i);
    if (shared !== undefined) return unread(`Two sheet ports are labelled ${JSON.stringify(shared)}; each needs a label of its own.`);

    return {
      sheetInputs,
      sheetOutputs,
      parseError: null,
      serializedRuntime,
    };
  } catch (e) {
    return unread(errorMessage(e, "Unknown parse error"));
  }
}

/** Why the circuit of a sheet that was read cannot be built, or null: asked once for each. */
const buildProblems = new WeakMap<SerializedRuntime, string | null>();

/**
 * Why a Schematic device has no circuit to run: what its sheet's text could
 * not be read as, else why the circuit in it cannot be built (two devices
 * under one id, say). Null for a sheet that runs, and for none.
 *
 * The device, the Properties panel and an agent's call all ask here, so they
 * agree. A sheet that read and could not be built looked like one that runs:
 * the reason went into the device's state, which nothing showed.
 *
 * The build is tried once for a text, as the text is read once: the answer
 * is kept with what was read, for as long as that is.
 */
export function sheetProblem(schematicJson: string | undefined): string | null {
  const { parseError, serializedRuntime } = parseSchematicConfig(schematicJson);
  if (parseError || !serializedRuntime) return parseError;
  let problem = buildProblems.get(serializedRuntime);
  if (problem === undefined) {
    try {
      LogicRuntime.fromSerialized(serializedRuntime);
      problem = null;
    } catch (e) {
      problem = problemLine(errorMessage(e, "The circuit could not be built."));
    }
    buildProblems.set(serializedRuntime, problem);
  }
  return problem;
}

/**
 * The key of a Schematic device's state under which a snapshot keeps the
 * state of the circuit inside it. It has no "$": it is for the file. The
 * live circuit itself stays under a "$" key and still reaches no file.
 */
export const SHEET_STATE_KEY = "sheetState";

/** A short mark of a sheet's text, to tell the sheet some state was taken from. */
function markOf(schematicJson: string): string {
  let hash = 0x811c9dc5;
  for (let i = 0; i < schematicJson.length; i++) hash = Math.imul(hash ^ schematicJson.charCodeAt(i), 0x01000193);
  return `${schematicJson.length}:${(hash >>> 0).toString(16)}`;
}

/**
 * What a snapshot keeps of the circuit inside a sheet: each device's state
 * under its id and type, and the tick the circuit was at. `inside` is that
 * circuit serialized with its state. The circuit itself is not kept twice:
 * it is the sheet's text, which the device already carries.
 */
export function sheetStateOf(schematicJson: string, inside: SerializedRuntime): unknown {
  return {
    of: markOf(schematicJson),
    tickCount: inside.tickCount ?? 0,
    devices: inside.devices.flatMap((device) => (device.state ? [{ id: device.id, type: device.type, state: device.state }] : [])),
  };
}

/**
 * A sheet's circuit with the state a snapshot kept for it, to build the
 * circuit from where it was and not from power-on.
 *
 * `kept` comes from a file and is believed in nothing. Only state is taken
 * from it, never a device or a wire, and only for a device the sheet's own
 * text has under that id and of that type. State kept for another sheet
 * (the user chose a different one after opening the snapshot) is passed
 * over whole, and so is anything that has not the shape. What is passed
 * over starts at power-on, as all of it did.
 */
export function withSheetState(schematicJson: string, circuit: SerializedRuntime, kept: unknown): SerializedRuntime {
  if (!isRecord(kept) || kept.of !== markOf(schematicJson) || !Array.isArray(kept.devices)) return circuit;

  const states = new Map<string, { type: string; state: SerializedDeviceState }>();
  for (const entry of kept.devices as unknown[]) {
    if (!isRecord(entry) || typeof entry.id !== "string" || typeof entry.type !== "string" || !isRecord(entry.state)) continue;
    const { input, output, state } = entry.state;
    if (!isRecord(input) || !isRecord(output) || !isRecord(state)) continue;
    // Pin values are taken as written, as the file reader takes a device's.
    states.set(entry.id, { type: entry.type, state: { input: input as SerializedDeviceState["input"], output: output as SerializedDeviceState["output"], state } });
  }

  const restored: SerializedRuntime = {
    ...circuit,
    devices: circuit.devices.map((device) => {
      const found = states.get(device.id);
      return found && found.type === device.type ? { ...device, state: found.state } : device;
    }),
  };
  if (typeof kept.tickCount === "number" && Number.isFinite(kept.tickCount)) restored.tickCount = kept.tickCount;
  return restored;
}
