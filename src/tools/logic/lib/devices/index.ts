/**
 * Centralized device index/registry
 *
 * Provides a unified way to access all device definitions including:
 * - Device factory functions
 * - Logic factory functions
 * - React components
 * - Metadata (display name, category)
 */

import type { DeviceCategory } from "@/tools/logic/lib/types";
import type { DeviceDefinition, DeviceLayout, ShowcaseSchematic } from "@/tools/logic/lib/devices/device-definition";

// Device category imports
import { BUFFER_DEVICES } from "@/tools/logic/lib/devices/buffers";
import { GATE_DEVICES } from "@/tools/logic/lib/devices/gates";
import { SOURCE_DEVICES } from "@/tools/logic/lib/devices/sources";
import { GENERATOR_DEVICES } from "@/tools/logic/lib/devices/generators";
import { INDICATOR_DEVICES } from "@/tools/logic/lib/devices/indicators";
import { FLIP_FLOP_DEVICES } from "@/tools/logic/lib/devices/flip-flops";
import { MUX_DEVICES } from "@/tools/logic/lib/devices/mux";
import { PASSIVE_DEVICES } from "@/tools/logic/lib/devices/passive";
import { SWITCH_DEVICES } from "@/tools/logic/lib/devices/switches";
import { SHEET_DEVICES } from "@/tools/logic/lib/devices/sheet";
import { BUS_DEVICES } from "@/tools/logic/lib/devices/bus";
import { ENCODER_DEVICES } from "@/tools/logic/lib/devices/encoders";
import { ARITHMETIC_DEVICES } from "@/tools/logic/lib/devices/arithmetic";
import { COUNTER_DEVICES } from "@/tools/logic/lib/devices/counters";
import { REGISTER_DEVICES } from "@/tools/logic/lib/devices/registers";
import { TIMING_DEVICES } from "@/tools/logic/lib/devices/timing";
import { MEMORY_DEVICES } from "@/tools/logic/lib/devices/memory";
import { DEBUG_DEVICES } from "@/tools/logic/lib/devices/debug";

// 74xx Series - imported as aggregated object
import { IC_74XX_DEVICES } from "@/tools/logic/lib/devices/74xx";

/**
 * Central device registry
 * Maps device type identifiers to their definitions
 */
export const DEVICE_INDEX: Record<string, DeviceDefinition> = {
  // Basic devices by category
  ...BUFFER_DEVICES,
  ...GATE_DEVICES,
  ...SOURCE_DEVICES,
  ...GENERATOR_DEVICES,
  ...INDICATOR_DEVICES,
  ...FLIP_FLOP_DEVICES,
  ...MUX_DEVICES,
  ...PASSIVE_DEVICES,
  ...SWITCH_DEVICES,
  ...SHEET_DEVICES,
  ...BUS_DEVICES,
  ...ENCODER_DEVICES,
  ...ARITHMETIC_DEVICES,
  ...COUNTER_DEVICES,
  ...REGISTER_DEVICES,
  ...TIMING_DEVICES,
  ...MEMORY_DEVICES,
  ...DEBUG_DEVICES,

  // 74xx Series
  ...IC_74XX_DEVICES,
};

/**
 * Get a device definition by type.
 *
 * Only what is registered: the registry is an object, and every object also
 * answers to "constructor", "toString" and the rest of what it inherits.
 * Those counted as device types, so a file naming one was read as a device
 * with a function for a definition.
 */
export function getDeviceDefinition(deviceType: string): DeviceDefinition | undefined {
  return Object.hasOwn(DEVICE_INDEX, deviceType) ? DEVICE_INDEX[deviceType] : undefined;
}

/**
 * Layout of a device as it would be freshly placed, from getInitialConfig().
 * For catalog previews, placement previews and drag geometry. A registered
 * device's layout comes from LogicRuntime.getDeviceLayout, which follows the
 * device's actual config and is cached.
 */
export function getInitialLayout(definition: DeviceDefinition): DeviceLayout {
  return getLayoutForConfigRecord(definition, {});
}

/**
 * Layout for a config in its JSON shape (a saved or showcase document),
 * before any device is registered.
 *
 * The record is laid over the type's initial config, as the runtime lays it
 * when it builds the device. It was used bare, so the two layouts differed
 * wherever a getLayout's own fallback was not the initial value: a ROM
 * written without dataBits had eight data pins here and four once built,
 * and a file's wire to Q5 passed the readers' check.
 */
export function getLayoutForConfigRecord(
  definition: DeviceDefinition,
  config: Record<string, unknown>
): DeviceLayout {
  return definition.getLayout(new Map(Object.entries({ ...definition.getInitialConfig?.(), ...config })));
}

/**
 * A saved device's config as the device is to read it: a key the file does
 * not have takes the device's saved default, where it declares one. The
 * config is returned as it is for a device that declares none.
 */
export function savedConfig(definition: DeviceDefinition, config: Record<string, unknown> | undefined): Record<string, unknown> | undefined {
  const defaults = definition.getSavedConfigDefaults?.();
  return defaults ? { ...defaults, ...config } : config;
}

/** The layout of a device in a saved circuit: `getLayoutForConfigRecord` of its config as `savedConfig` reads it. */
export function getLayoutForSavedConfig(definition: DeviceDefinition, config: Record<string, unknown> | undefined): DeviceLayout {
  return getLayoutForConfigRecord(definition, savedConfig(definition, config) ?? {});
}

/**
 * How far past what the properties panel offers a size in a file may go.
 * Past it, because a file is not only written by the panel: an agent's call
 * may have set more than the panel goes to, and that file has to open.
 */
const FILE_SIZE_HEADROOM = 2;

/**
 * Why a device's config asks for more than a file may, or null.
 *
 * A device builds its pins from these numbers: a decoder two to the power of
 * `inputBits`, a gate one for each of `inputCount`. A file with 32 input
 * bits, or a hundred million inputs, is a few bytes that hang the tab on
 * Open, so every whole-number field the device declares an upper end for is
 * held to twice that end before anything is built from it: by the file
 * readers, and by the sub-circuit device for the circuit it carries.
 */
export function oversizedConfig(definition: DeviceDefinition, config: Record<string, unknown>): string | null {
  for (const [key, field] of Object.entries(definition.getConfigMetadata?.() ?? {})) {
    const value = config[key];
    if (field.type !== "integer" || field.max === undefined || value === undefined) continue;
    const limit = field.max * FILE_SIZE_HEADROOM;
    if (typeof value !== "number" || !Number.isFinite(value)) return `'${key}' must be a number`;
    if (value > limit) return `'${key}' is ${value}; a file may ask for ${limit} at most`;
  }
  return null;
}

/**
 * Get all showcase schematics grouped by device category
 */
export function getShowcaseSchematicsByCategory(): Map<
  DeviceCategory,
  Array<{ deviceType: string; definition: DeviceDefinition; showcase: ShowcaseSchematic }>
> {
  const result = new Map<
    DeviceCategory,
    Array<{ deviceType: string; definition: DeviceDefinition; showcase: ShowcaseSchematic }>
  >();

  for (const [deviceType, definition] of Object.entries(DEVICE_INDEX)) {
    if (definition.showcaseSchematic) {
      const category = definition.category;
      if (!result.has(category)) {
        result.set(category, []);
      }
      result.get(category)!.push({
        deviceType,
        definition,
        showcase: definition.showcaseSchematic,
      });
    }
  }

  return result;
}
