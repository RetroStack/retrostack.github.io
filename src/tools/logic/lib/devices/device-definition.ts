/**
 * The device contract: what a device definition is, what its component is
 * given, and how its config and layout are described. Every device file and
 * everything that handles devices imports these; the registry that lists the
 * devices is index.ts.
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
 * - 'select': One of the field's `options`, chosen from a list
 * - 'schematic-file': A saved sheet's text, loaded from a file and downloaded as one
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
  | "select"
  | "schematic-file"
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
  /** What a 'select' takes: the panel lists them, and nothing else is set. */
  options?: readonly string[];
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
 * What a device says of a saved config it was asked to verify
 */
export type JsonConfigVerification = { success: boolean; error?: string };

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
  | { kind: "weak-driver" }
  /** A breakpoint: state key `triggered` is true while its condition holds, and a free run in Debug mode stops when it becomes so. */
  | { kind: "breakpoint" };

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
  /**
   * What a config key reads as in a saved circuit that does not have it,
   * where that is not the key's initial value: a key given to a device after
   * circuits with that device were saved. A device placed now takes
   * `getInitialConfig`; these are for a file from before, which has to go on
   * being the circuit it was.
   */
  getSavedConfigDefaults?: () => Record<string, unknown>;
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
  verifyJSONConfig?: (version: number, device: ParsedJSONDevice) => JsonConfigVerification;

  // Logic - required
  compute: (context: DeviceContext) => ComputeResults;

  /**
   * What is wrong inside the device, a line to a problem, for the warnings of
   * the sheet it stands on. For a device that holds a circuit of its own: a
   * device that faulted in there, or a tick that did not settle, is otherwise
   * reported to nobody. Read after each of the device's computes.
   */
  getDiagnostics?: (context: DeviceContext) => string[];

  /**
   * State for a snapshot that the device keeps where a file cannot reach. A
   * device that runs a circuit of its own holds it live, under a "$" key,
   * and a snapshot that left it out reopened with that circuit at power-on.
   * What this returns is written with the device's state, and the device
   * finds it there, under the same keys, at its first compute after the
   * snapshot is opened.
   */
  getSnapshotState?: (context: DeviceContext) => Record<string, unknown>;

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

  /**
   * True for a device a click does something to in run mode: its compute
   * reads `<CLICK>`. What the agent's catalogue says can be clicked. It was
   * told from the category, which is wrong both ways (a DIP Switch is an
   * input; VCC and GND are sources).
   */
  clickable?: boolean;
};
