/**
 * Centralized device index/registry
 *
 * Provides a unified way to access all device definitions including:
 * - Device factory functions
 * - Logic factory functions
 * - React components
 * - Metadata (display name, category)
 */

import type { ComponentType } from "react";
import type {
  PinName,
  DeviceId,
  ComponentMode,
  DeviceCategory,
  DeviceContext,
  PinConfiguration,
  PinConfigOptions,
  ParsedJSONDevice,
  ComputeResults,
  CompositePin,
  DeviceTransform,
  DeviceTestDefinition,
} from "@/tools/logic/lib/types";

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

export interface DeviceComponentProps {
  x: number;
  y: number;
  mode: ComponentMode;
  deviceId: DeviceId;
  context: DeviceContext;
  onConfigChange: (key: string, value: unknown) => void;
  /**
   * Click handler for run-mode device interactions.
   * @param clickId - Optional identifier for devices with multiple clickable areas.
   *                  The device compute function receives this as `<CLICK:clickId>` input.
   */
  onClick?: (clickId?: string) => void;
  /**
   * Device transform (rotation/flip) applied to this device.
   * Components should use this to counter-rotate text to keep it upright.
   */
  transform?: DeviceTransform;
}

/**
 * Showcase schematic type for demonstrating device functionality
 */
export type ShowcaseSchematic = {
  title: string;
  description: string;
  width: number;
  height: number;
  schematic: {
    version: 1;
    nextDeviceId: number;
    devices: Array<{
      id: string;
      type: string;
      x: number;
      y: number;
      config?: Record<string, unknown>;
      pinConfig?: Record<string, PinConfigOptions | boolean>;
    }>;
    connections: Array<{
      from: CompositePin;
      to: CompositePin;
    }>;
  };
};

/**
 * Config field data types for explicit type definitions
 * - 'string': Text input
 * - 'number': Number input with optional min/max
 * - 'integer': Integer input with optional min/max
 * - 'boolean': Toggle switch
 * - 'percentage': Slider 0-100% (stored as 0-1)
 * - 'ref': Reference designator (e.g., U1, IC0)
 * - 'string-array': Editable list of strings (e.g., pin names)
 * - 'readonly': Display only, not editable
 */
export type ConfigFieldType =
  | "string"
  | "number"
  | "integer"
  | "boolean"
  | "percentage"
  | "ref"
  | "string-array"
  | "readonly";

/**
 * Metadata for a single config field
 */
export type ConfigFieldMetadata = {
  type: ConfigFieldType;
  /** Minimum value (for number/integer) */
  min?: number;
  /** Maximum value (for number/integer) */
  max?: number;
  /** Step increment (for number/integer) */
  step?: number;
  /** Display label override (defaults to formatted key name) */
  label?: string;
  /** Description/tooltip text */
  description?: string;
  /**
   * Names no entry of a string-array may take: the device's pins that the
   * list does not name, such as a Bus Maker's BUS. The entries are pins, and
   * one named as another pin would take its place.
   */
  reserved?: readonly string[];
};

/**
 * Config metadata map for a device
 */
export type ConfigMetadata = Record<string, ConfigFieldMetadata>;

/**
 * Device layout combining dimensions and pin configuration
 * Returned by getLayout() to bundle related layout concerns
 */
export type DeviceLayout = {
  width: number;
  height: number;
  pins: PinConfiguration;
};

/**
 * Validation result for device config verification
 */
export type ValidationResult = { success: boolean; error?: string };

/**
 * Runtime role of a device. The runtime dispatches on the role, never on the
 * registry key, so a second net-label or sheet-port device (or a renamed one)
 * needs no runtime change. See "Device Roles" in README.md for the contract
 * each role imposes on the device's config and state.
 */
export type DeviceRole =
  /** A named label: devices sharing the same `name` config form one net through `pin`. */
  | { kind: "net-label"; pin: PinName }
  /** Boundary input of a sub-schematic, driven through state key `value`. */
  | { kind: "sheet-input" }
  /** Boundary output of a sub-schematic, captured into state key `capturedValue`. */
  | { kind: "sheet-output" }
  /** A weak driver (pull-up/pull-down) that yields to any strong driver on the same net. */
  | { kind: "weak-driver" };

/** Definition of a device type in the registry */
export type DeviceDefinition = {
  // Required identity
  displayName: string;
  category: DeviceCategory;

  // Optional metadata
  /** Short description of the device for the catalog */
  description?: string;
  /** Whether this is a basic device (shown in simple mode) or advanced (shown only in advanced mode) */
  isBasic?: boolean;

  // Layout - ALWAYS a function, bundles dimensions and pins.
  // Receives the device's live config Map (read with config.get("key")) so
  // variable pin counts follow the config without a per-call copy; the
  // runtime caches the result per device until the config changes.
  getLayout: (config: ReadonlyMap<string, unknown>) => DeviceLayout;

  // Config - OPTIONAL (defaults to empty object)
  getInitialConfig?: () => Record<string, unknown>;
  /** Optional config field metadata for explicit type definitions and validation */
  getConfigMetadata?: () => ConfigMetadata;
  /**
   * Optional callback when a config value changes.
   * Returns updated config values if other config fields need to be adjusted.
   * @param key - The config key that changed
   * @param value - The new value
   * @param currentConfig - The device's config Map, already including this change
   * @returns Object with additional config updates, or undefined if no updates needed
   */
  onConfigChange?: (
    key: string,
    value: unknown,
    currentConfig: ReadonlyMap<string, unknown>
  ) => Record<string, unknown> | undefined;

  // State - OPTIONAL (defaults to empty object)
  getInitialState?: () => Record<string, unknown>;

  // Validation - OPTIONAL (defaults to success)
  verifyJSONConfig?: (version: number, device: ParsedJSONDevice) => ValidationResult;

  // Logic - required
  compute: (context: DeviceContext) => ComputeResults;

  /**
   * What is wrong inside the device, a line to a problem, for the warnings of
   * the sheet it stands on. For a device that holds a circuit of its own: a
   * device that faulted in there, or a tick that did not settle, is otherwise
   * reported to nobody. Read after each of the device's computes.
   */
  getDiagnostics?: (context: DeviceContext) => string[];

  // Rendering - required
  Component: ComponentType<DeviceComponentProps>;

  /** Optional showcase schematic demonstrating how this device works */
  showcaseSchematic?: ShowcaseSchematic;

  /** Optional test cases for automated device testing */
  testCases?: DeviceTestDefinition;

  /** TTL mode - all input pins treat floating (null) as HIGH */
  ttl?: boolean;
  /** Default fanout limit for all output pins (0 = unlimited) */
  fanout?: number;

  /** Runtime role (net label, sheet port, weak driver). Omit for ordinary devices. */
  role?: DeviceRole;
};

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
