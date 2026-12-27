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
import { getDeviceDefinition, oversizedConfig } from "@/tools/logic/lib/devices/index";
import { NOT_A_SCHEMATIC_MESSAGE, unwrapRuntime } from "@/tools/logic/lib/saved-schematic";
import type { DeviceId, SerializedRuntime } from "@/tools/logic/lib/types";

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
    if (!serializedRuntime) {
      return {
        sheetInputs: [],
        sheetOutputs: [],
        parseError: NOT_A_SCHEMATIC_MESSAGE,
        serializedRuntime: null,
      };
    }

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
      if (!definition) {
        return {
          sheetInputs: [],
          sheetOutputs: [],
          parseError: `Unknown device type: ${device.type}`,
          serializedRuntime: null,
        };
      }
      // The circuit in here did not come through the file reader, so its
      // sizes are looked at here, before a runtime is built from it.
      const oversized = oversizedConfig(definition, device.config ?? {});
      if (oversized) {
        return {
          sheetInputs: [],
          sheetOutputs: [],
          parseError: `Device '${device.id}': ${oversized}`,
          serializedRuntime: null,
        };
      }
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
    if (shared !== undefined) {
      return {
        sheetInputs: [],
        sheetOutputs: [],
        parseError: `Two sheet ports are labelled ${JSON.stringify(shared)}; each needs a label of its own.`,
        serializedRuntime: null,
      };
    }

    return {
      sheetInputs,
      sheetOutputs,
      parseError: null,
      serializedRuntime,
    };
  } catch (e) {
    return {
      sheetInputs: [],
      sheetOutputs: [],
      parseError: errorMessage(e, "Unknown parse error"),
      serializedRuntime: null,
    };
  }
}
