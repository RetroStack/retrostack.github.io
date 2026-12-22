/**
 * Centralized simulation engine with tick-based queue processing
 *
 * The LogicRuntime tracks all pin states (inputs and outputs) for each device.
 * Uses queue-based propagation with tick countdown for proper timing.
 *
 * Key features:
 * - Tick-based queue processing (items wait for tick countdown before processing)
 * - O(1) connection lookup via Map<PinRef, CompositePin[]>
 * - Full serialization support for persistence
 * - No internal timing control - calling code manages loop timing externally
 */

import type {
  DeviceId,
  PinRef,
  PinName,
  CompositePin,
  ConnectResult,
  LogicValue,
  SignalValue,
  BusValue,
  DeviceContext,
  RegisteredDevice,
  SerializeOptions,
  SerializedRuntime,
  PinConfigInfo,
  PinConfigOptions,
  PinConfigOptionType,
  PinConfiguration,
  PinWidth,
  ValidationResult as CoreValidationResult,
  ValidationError,
  ValidationWarning,
  ComputeLogEntry,
  ComputeResult,
  ComputeResults,
} from "@/tools/logic/lib/types";
import {
  isBusValue,
  getPinWidth,
  createEmptyBusValue,
  isPinBus,
} from "@/tools/logic/lib/types";
import { getDeviceDefinition, type DeviceDefinition, type DeviceLayout } from "@/tools/logic/lib/devices";
import { nextIdFrom } from "@/tools/logic/lib/id-generators";
import {
  applyInversion,
  applyOpenCollector,
  applySignalInversion,
  applySignalOpenCollector,
  arePinWidthsCompatible,
  busLinesAs,
  isHighZ,
  resolveDrivers,
} from "@/tools/logic/lib/utils";
import { TICK_INPUT } from "@/tools/logic/lib/devices/shared/tick-driven";

const MAX_QUEUE_SIZE = 10000;

/**
 * How many propagation levels one tick may drain before the runtime gives
 * up and declares the circuit unsettled. A combinational path needs one
 * level per gate; only a feedback loop with no stable state keeps going.
 */
export const MAX_PASSES_PER_TICK = 1000;


/**
 * State keys starting with "$" are runtime-only: they hold live objects (a
 * sub-sheet's runtime) that must never reach a file or the compute log.
 */
export function isTransientStateKey(key: string): boolean {
  return key.startsWith("$");
}

/**
 * Queue item for tick-based processing
 */
export type QueueItem = {
  ticks: number;
  deviceId: DeviceId;
  output?: Record<PinName, SignalValue>;
  state?: Record<string, unknown>;
};

/**
 * Debug info for queue visualization
 */
export type QueueDebugInfo = {
  items: QueueItem[];
  currentTickItems: QueueItem[];
  pendingItems: QueueItem[];
};

export class LogicRuntime {
  private devices: Map<DeviceId, RegisteredDevice> = new Map();
  private connections: Map<PinRef, CompositePin[]> = new Map();
  /** Target pin -> every source pin driving it. A pin may have several drivers. */
  private reverseConnections: Map<PinRef, CompositePin[]> = new Map();
  /** Items to process this tick (ticks <= 1), in propagation order. */
  private queue: QueueItem[] = [];
  /** Items waiting for a later tick (ticks >= 2); counted down at the end of each tick. */
  private delayed: QueueItem[] = [];
  /** Delayed items enqueued during the current tick; they start counting next tick. */
  private delayedIncoming: QueueItem[] = [];
  private inLoop = false;
  /** Set when a tick ended with work left over - a circuit that will not settle. */
  private unsettled: { pending: number; tick: number } | null = null;
  private tickCount = 0;
  private nextDeviceId = 0;
  private tickDrivenDevices: Set<DeviceId> = new Set();
  private computeLogger?: (entry: ComputeLogEntry) => void;
  private queuePositionCounter = 0;
  /** Devices whose compute threw. Skipped until reset, so one bad device
   *  cannot produce an error per propagation at frame rate. */
  private faultedDevices: Map<DeviceId, { message: string; deviceType: string }> = new Map();
  /** Updates lost at the queue's limit since the last reset() or clear(). */
  private droppedUpdates = 0;
  /** What devices that hold a circuit of their own last reported from inside it (definition.getDiagnostics). */
  private deviceReports: Map<DeviceId, string[]> = new Map();
  /** Bumped whenever runtime-state diagnostics change, so the UI can poll
   *  cheaply rather than re-validating the whole graph every tick. */
  private diagnosticsVersion = 0;
  private diagnosticsCache?: { version: number; result: CoreValidationResult };

  /**
   * Reference point groups: maps reference name -> set of device IDs
   * All reference points with the same name are connected virtually
   */
  private referencePointGroups: Map<string, Set<DeviceId>> = new Map();

  // === Initialization ===

  /**
   * Create an empty LogicRuntime instance
   */
  constructor() {
    // Empty initialization - use addDevice/addConnection to populate
  }

  // === Reference Point Management ===

  /**
   * Register a reference point device with its name group
   */
  private registerReferencePoint(deviceId: DeviceId, name: string): void {
    let group = this.referencePointGroups.get(name);
    if (!group) {
      group = new Set();
      this.referencePointGroups.set(name, group);
    }
    group.add(deviceId);
  }

  /**
   * Unregister a reference point device from its name group
   */
  private unregisterReferencePoint(deviceId: DeviceId, name: string): void {
    const group = this.referencePointGroups.get(name);
    if (group) {
      group.delete(deviceId);
      if (group.size === 0) {
        this.referencePointGroups.delete(name);
      }
    }
  }

  /**
   * The pins that read as one with `target`: for a net label's pin every
   * label of that name, which are one net, and for any other pin the pin
   * alone. Each label used to hand its own value on by writing it over the
   * others' inputs: two that were driven against each other wrote over each
   * other until the tick gave up, and a pull-up on one never gave way to a
   * driver on another.
   */
  private netPinsOf(target: CompositePin): CompositePin[] {
    const device = this.devices.get(target.deviceId);
    const name = device && target.pinName === this.netLabelPin(device) ? this.netLabelName(device) : undefined;
    const group = name ? this.referencePointGroups.get(name) : undefined;
    if (!group || group.size <= 1) return [target];
    const pins: CompositePin[] = [];
    for (const deviceId of group) {
      const member = this.devices.get(deviceId);
      const pinName = member && this.netLabelPin(member);
      if (pinName !== undefined) pins.push({ deviceId, pinName });
    }
    return pins;
  }

  /**
   * The pin through which a net-label device joins its named net, or
   * undefined when the device is not a net label. Dispatching on the role
   * (not the registry key) is what lets a device be renamed or a second
   * label type be added without touching the runtime.
   */
  private netLabelPin(device: RegisteredDevice): PinName | undefined {
    const role = device.definition.role;
    return role?.kind === "net-label" ? role.pin : undefined;
  }

  /** One label's pin on the net of `name`, through which the whole net is reached; undefined when no label has the name. */
  private labelOfNet(name: string): CompositePin | undefined {
    for (const deviceId of this.referencePointGroups.get(name) ?? []) {
      const member = this.devices.get(deviceId);
      const pinName = member && this.netLabelPin(member);
      if (pinName !== undefined) return { deviceId, pinName };
    }
    return undefined;
  }

  /** The net name a net-label device is registered under, if it is one. */
  private netLabelName(device: RegisteredDevice): string | undefined {
    if (this.netLabelPin(device) === undefined) return undefined;
    const name = device.context.config.get("name") as string | undefined;
    return name || undefined;
  }

  // === Definition Helpers (handle optional fields with defaults) ===

  /**
   * Layouts of registered devices, keyed by the device record so that a
   * removed or cleared device's entry dies with it. A layout depends only on
   * the device's config, so setConfig is the one place that drops an entry.
   */
  private layoutCache = new WeakMap<RegisteredDevice, DeviceLayout>();

  private layoutOf(device: RegisteredDevice): DeviceLayout {
    let layout = this.layoutCache.get(device);
    if (!layout) {
      layout = device.definition.getLayout(device.context.config);
      this.layoutCache.set(device, layout);
    }
    return layout;
  }

  /**
   * The layout (dimensions and pins) of a registered device for its current
   * config, cached until the config changes. This is the one place to read a
   * live device's layout; for a device that is not registered see
   * getInitialLayout / getLayoutForConfigRecord in devices/index.ts.
   */
  getDeviceLayout(deviceId: DeviceId): DeviceLayout | undefined {
    const device = this.devices.get(deviceId);
    return device && this.layoutOf(device);
  }

  /**
   * Get initial config with defaults
   */
  private getDefinitionInitialConfig(definition: DeviceDefinition): Record<string, unknown> {
    return definition.getInitialConfig?.() ?? {};
  }

  /**
   * Get initial state with defaults
   */
  private getDefinitionInitialState(definition: DeviceDefinition): Record<string, unknown> {
    return definition.getInitialState?.() ?? {};
  }

  /**
   * Get pin configuration for a registered device
   * Uses the device's current config to resolve the layout
   */
  private getDevicePinConfiguration(device: RegisteredDevice): PinConfiguration {
    return this.layoutOf(device).pins;
  }

  /**
   * Create a LogicRuntime from serialized data
   * Restores nextDeviceId and tickCount
   */
  static fromSerialized(data: SerializedRuntime): LogicRuntime {
    const runtime = new LogicRuntime();

    // Restore counters. The device counter is never trusted verbatim: a stale
    // or hand-edited value would make the next addDevice overwrite a device
    // the file already contains.
    runtime.nextDeviceId = nextIdFrom(
      data.devices.map((d) => d.id),
      "D",
      data.nextDeviceId
    );
    runtime.tickCount = data.tickCount ?? 0;

    // Add all devices
    for (const device of data.devices) {
      const definition = getDeviceDefinition(device.type);
      if (!definition) {
        throw new Error(`Unknown device type: ${device.type}`);
      }

      const context = runtime.createDeviceContext(definition, device.config, device.pinConfig);

      // Restore state if present
      if (device.state) {
        for (const [pinName, value] of Object.entries(device.state.input)) {
          context.input.set(pinName, value);
        }
        for (const [pinName, value] of Object.entries(device.state.output)) {
          context.output.set(pinName, value);
        }
        for (const [key, value] of Object.entries(device.state.state)) {
          if (isTransientStateKey(key)) continue; // never in a file; belt and braces
          context.state.set(key, value);
        }
      }

      if (runtime.devices.has(device.id)) {
        throw new Error(`Duplicate device id: ${device.id}`);
      }
      runtime.devices.set(device.id, {
        type: device.type,
        definition,
        context,
      });

      // Check if this device is tick-driven
      const initialConfig = runtime.getDefinitionInitialConfig(definition);
      if (initialConfig.isTickDriven) {
        runtime.tickDrivenDevices.add(device.id);
      }

      // Register net labels
      if (definition.role?.kind === "net-label") {
        const name = context.config.get("name") as string;
        if (name) {
          runtime.registerReferencePoint(device.id, name);
        }
      }

      // Restored state is already settled. Recomputing here would run the
      // device against its restored inputs and overwrite that state.
      if (!device.state) {
        runtime.settleDevice(device.id);
      }
    }

    // Add all connections, as they were: a wire between two buses stays in
    // a circuit when one of them is given another width, and validate()
    // reports it. Offered to addConnection, which refuses two widths, such
    // a wire was dropped here with nothing said, and its error with it.
    for (const connection of data.connections) {
      runtime.connect(connection.from, connection.to, true);
    }

    return runtime;
  }

  // === Device Management ===

  /**
   * Generate a new unique device ID
   */
  private generateDeviceId(): DeviceId {
    return `D${this.nextDeviceId++}` as DeviceId;
  }

  /**
   * Add a device by type
   * Returns the generated device ID
   */
  addDevice(
    type: string,
    configOverrides?: Record<string, unknown>,
    pinConfigOverrides?: Record<PinName, PinConfigOptions | boolean>,
    stateOverrides?: Record<string, unknown>,
  ): DeviceId {
    const definition = getDeviceDefinition(type);
    if (!definition) {
      throw new Error(`Unknown device type: ${type}`);
    }

    const deviceId = this.generateDeviceId();
    // Config has to arrive before the context is built, not after: getLayout()
    // reads it to decide which pins exist, and the device is computed once
    // during creation.
    const context = this.createDeviceContext(definition, configOverrides, pinConfigOverrides, stateOverrides);

    this.devices.set(deviceId, {
      type,
      definition,
      context,
    });

    // Check if this device is tick-driven (needs compute called each tick)
    const initialConfig = this.getDefinitionInitialConfig(definition);
    if (initialConfig.isTickDriven) {
      this.tickDrivenDevices.add(deviceId);
    }

    // Register net labels
    if (definition.role?.kind === "net-label") {
      const name = context.config.get("name") as string;
      if (name) {
        this.registerReferencePoint(deviceId, name);
      }
    }

    // Trigger initiators for this device
    this.settleDevice(deviceId);

    // A label that joins a net reads what the net already carries
    if (definition.role?.kind === "net-label") {
      this.refreshTargetInput({ deviceId, pinName: definition.role.pin });
    }

    return deviceId;
  }

  /**
   * Create a fresh DeviceContext for a device definition
   * Builds config FIRST, then uses it to get layout (for variable pin counts)
   *
   * @param pinConfigOverrides - Supports both legacy boolean and new PinConfigOptions format
   */
  private createDeviceContext(
    definition: DeviceDefinition,
    configOverrides?: Record<string, unknown>,
    pinConfigOverrides?: Record<string, PinConfigOptions | boolean>,
    stateOverrides?: Record<string, unknown>,
  ): DeviceContext {
    const input = new Map<PinName, SignalValue>();
    const output = new Map<PinName, SignalValue>();
    const state = new Map<string, unknown>();
    const config = new Map<string, unknown>();
    const pinConfig = new Map<PinName, PinConfigOptions>();

    // 1. Build config FIRST (needed for getLayout)
    const defaultConfig = this.getDefinitionInitialConfig(definition);
    for (const [key, value] of Object.entries(defaultConfig)) {
      config.set(key, configOverrides?.[key] ?? value);
    }
    // Keys this build does not declare still round-trip. A file written by a
    // newer build must survive open + save here without losing its fields.
    for (const [key, value] of Object.entries(configOverrides ?? {})) {
      if (!config.has(key)) config.set(key, value);
    }

    // 2. Get layout using resolved config (supports variable pin counts).
    // The device record does not exist yet, so this cannot go through the
    // layout cache; the first lookup after registration fills it.
    const layout = definition.getLayout(config);

    // 3. Initialize pins from layout
    for (const [pinName, pinDef] of Object.entries(layout.pins)) {
      // Convert legacy boolean pinConfig to PinConfigOptions
      const override = pinConfigOverrides?.[pinName];
      let pinConfigValue: PinConfigOptions;
      if (typeof override === "boolean") {
        // Legacy format: boolean meaning depends on pin direction
        if (pinDef.direction === "input") {
          pinConfigValue = { inverted: override };
        } else if (pinDef.direction === "output") {
          pinConfigValue = { openCollector: override };
        } else {
          // Bidirectional with legacy format - treat as inverted
          pinConfigValue = { inverted: override };
        }
      } else {
        pinConfigValue = override ?? {};
      }

      const resting = this.restingPinValues(definition, pinDef, pinConfigValue);

      if (pinDef.direction === "input") {
        input.set(pinName, resting.input);
        pinConfig.set(pinName, pinConfigValue);
      } else if (pinDef.direction === "output") {
        output.set(pinName, resting.output); // High-Z (null or empty bus)
        pinConfig.set(pinName, pinConfigValue);
      } else if (pinDef.direction === "bidirectional") {
        // Bidirectional pins exist in BOTH maps for input/output data flow
        // Now also supports pinConfig for inversion, open-collector, and termination
        input.set(pinName, resting.input);
        output.set(pinName, resting.output);
        pinConfig.set(pinName, pinConfigValue);
      }
    }

    // Pin options for pins this layout does not have (a pin of a wider bus
    // width, or a pin this build no longer knows) are kept so they come back
    // when the layout grows again and survive a save. Legacy booleans for
    // such pins have no direction to interpret them by; inversion is the
    // reading that applies to inputs and bidirectional pins alike.
    for (const [pinName, override] of Object.entries(pinConfigOverrides ?? {})) {
      if (pinConfig.has(pinName)) continue;
      pinConfig.set(pinName, typeof override === "boolean" ? { inverted: override } : override);
    }

    // 4. Apply initial state, then any caller-supplied overrides on top.
    const defaultState = this.getDefinitionInitialState(definition);
    for (const [key, value] of Object.entries(defaultState)) {
      state.set(key, value);
    }
    if (stateOverrides) {
      for (const [key, value] of Object.entries(stateOverrides)) {
        state.set(key, value);
      }
    }

    return { input, output, state, config, pinConfig };
  }

  /**
   * What a pin holds with nothing driving it.
   *
   * The input side of a TTL part's input or bidirectional pin floats HIGH and
   * then has the schematic's inversion bubble applied (the bubble sits between
   * the pin and the die); every output side, and every pin of a non-TTL part,
   * rests at High-Z. createDeviceContext and reset() both seed from here, and
   * resolveInputValue applies the same rule on propagation, so a pin reads the
   * same whether it was just created, just reset, or just lost its wire.
   */
  private restingPinValues(
    definition: DeviceDefinition,
    pinDef: PinConfiguration[string],
    pinOpts: PinConfigOptions
  ): { input: SignalValue; output: SignalValue } {
    const isTtl = definition.ttl ?? false;
    const floatsHigh =
      isTtl && (pinDef.direction === "input" || pinDef.direction === "bidirectional");

    let floating: SignalValue;
    let highZ: SignalValue;
    if (isPinBus(pinDef.width)) {
      highZ = createEmptyBusValue(pinDef.width!);
      const bus = createEmptyBusValue(pinDef.width!);
      if (floatsHigh) {
        for (const key of Object.keys(bus)) bus[key] = true;
      }
      floating = bus;
    } else {
      highZ = null;
      floating = floatsHigh ? true : null;
    }

    return {
      input: applySignalInversion(floating, pinOpts.inverted ?? false),
      output: highZ,
    };
  }

  /**
   * Remove a device from the runtime
   * Cleans up connections and removes pending queue items
   */
  removeDevice(deviceId: DeviceId): void {
    const device = this.devices.get(deviceId);
    if (!device) return;

    // Unregister net labels, remembering one that stays: with this label go
    // the drivers wired to it, and the rest of its net reads what is left.
    const labelName = this.netLabelName(device);
    let labelPeer: CompositePin | undefined;
    if (labelName) {
      this.unregisterReferencePoint(deviceId, labelName);
      labelPeer = this.labelOfNet(labelName);
    }

    // Remove connections from this device
    for (const [pinRef] of this.connections) {
      if (pinRef.startsWith(`${deviceId}-`)) {
        this.connections.delete(pinRef);
      }
    }

    // Remove connections to this device
    for (const [pinRef, targets] of this.connections) {
      const filtered = targets.filter((t) => t.deviceId !== deviceId);
      if (filtered.length === 0) {
        this.connections.delete(pinRef);
      } else if (filtered.length !== targets.length) {
        this.connections.set(pinRef, filtered);
      }
    }

    // Drop this device from every source list, remembering the targets that
    // lost a driver so they can recombine from what remains.
    const orphanedTargets: CompositePin[] = [];
    for (const [pinRef, sources] of this.reverseConnections) {
      if (pinRef.startsWith(`${deviceId}-`)) {
        this.reverseConnections.delete(pinRef);
        continue;
      }
      const filtered = sources.filter((s) => s.deviceId !== deviceId);
      if (filtered.length === sources.length) continue;
      if (filtered.length === 0) {
        this.reverseConnections.delete(pinRef);
      } else {
        this.reverseConnections.set(pinRef, filtered);
      }
      const [targetDeviceId, targetPinName] = this.parsePinRef(pinRef);
      orphanedTargets.push({ deviceId: targetDeviceId, pinName: targetPinName });
    }

    // Remove queue items for this device
    this.queue = this.queue.filter((item) => item.deviceId !== deviceId);
    this.delayed = this.delayed.filter((item) => item.deviceId !== deviceId);
    this.delayedIncoming = this.delayedIncoming.filter((item) => item.deviceId !== deviceId);

    // Remove from tick-driven devices if present
    this.tickDrivenDevices.delete(deviceId);

    // A removed device takes its fault record with it, and what it reported from inside
    const hadFault = this.faultedDevices.delete(deviceId);
    const hadReport = this.deviceReports.delete(deviceId);
    if (hadFault || hadReport) {
      this.diagnosticsVersion++;
    }

    // Remove the device
    this.devices.delete(deviceId);

    // Whatever this device was driving now reads its remaining drivers
    for (const target of orphanedTargets) {
      this.refreshTargetInput(target);
    }
    if (labelPeer) this.refreshTargetInput(labelPeer);
  }

  /**
   * Get device info
   */
  getDevice(deviceId: DeviceId): RegisteredDevice | undefined {
    return this.devices.get(deviceId);
  }

  /**
   * Get all registered device IDs
   */
  getAllDevices(): DeviceId[] {
    return Array.from(this.devices.keys());
  }

  // === Config Accessors ===

  /**
   * Get a config value for a device
   */
  getConfig<T = unknown>(deviceId: DeviceId, key: string): T | undefined {
    const device = this.devices.get(deviceId);
    return device?.context.config.get(key) as T | undefined;
  }

  /**
   * Set a config value for a device, and bring the device in line with it
   * (see updateDeviceConfig, which also says what changed).
   */
  setConfig(deviceId: DeviceId, key: string, value: unknown): void {
    this.updateDeviceConfig(deviceId, key, value);
  }

  /**
   * Set a config value and bring the device in line with it: a net label
   * moves to the net of its new name, pins the new layout lacks go with
   * their wires, and pins it gains start at the value they rest at.
   *
   * Every config write comes through here. Writing the value alone left a
   * removed pin's wire in the circuit, and a file saved like that names a
   * pin its device does not have, which the reader refuses whole; a new pin
   * was in no map, so the device read it as Invalid; and a label stayed on
   * the net of the name it was made with, which for a copy is the default.
   *
   * Pin options of a pin that went are kept, as they are on load, so they
   * are there again when the pin comes back.
   *
   * @returns The pins that went and came and the connections that went with them, or null if device not found
   */
  updateDeviceConfig(
    deviceId: DeviceId,
    key: string,
    value: unknown
  ): { removedPins: PinName[]; addedPins: PinName[]; disconnectedWires: Array<{ from: CompositePin; to: CompositePin }> } | null {
    const device = this.devices.get(deviceId);
    if (!device) return null;

    const oldLayout = this.layoutOf(device);
    const oldName = this.netLabelName(device);
    const labelPin = this.netLabelPin(device);

    device.context.config.set(key, value);
    this.layoutCache.delete(device);

    const newLayout = this.layoutOf(device);
    const removedPins = Object.keys(oldLayout.pins).filter((pinName) => !(pinName in newLayout.pins));
    const addedPins = Object.keys(newLayout.pins).filter((pinName) => !(pinName in oldLayout.pins));
    const disconnectedWires: Array<{ from: CompositePin; to: CompositePin }> = [];

    for (const pinName of removedPins) {
      const pin: CompositePin = { deviceId, pinName };
      const pinRef = this.makePinRef(deviceId, pinName);

      // What the pin drove reads the drivers it has left
      const targets = this.connections.get(pinRef) ?? [];
      this.connections.delete(pinRef);
      for (const target of targets) {
        disconnectedWires.push({ from: pin, to: target });
        this.removeSource(this.makePinRef(target.deviceId, target.pinName), pin);
        this.refreshTargetInput(target);
      }

      // What drove the pin no longer does. A wire between two pins that go
      // both ways is stored each way, and is reported once.
      for (const source of this.reverseConnections.get(pinRef) ?? []) {
        if (!targets.some((target) => this.samePin(target, source))) disconnectedWires.push({ from: source, to: pin });
        this.removeEdge(this.makePinRef(source.deviceId, source.pinName), pin);
      }
      this.reverseConnections.delete(pinRef);

      device.context.input.delete(pinName);
      device.context.output.delete(pinName);
    }

    for (const pinName of addedPins) {
      const pinDef = newLayout.pins[pinName];
      const pinOpts = device.context.pinConfig.get(pinName) ?? {};
      const resting = this.restingPinValues(device.definition, pinDef, pinOpts);
      if (pinDef.direction !== "output") device.context.input.set(pinName, resting.input);
      if (pinDef.direction !== "input") device.context.output.set(pinName, resting.output);
      device.context.pinConfig.set(pinName, pinOpts);
    }

    // A device with other pins than it had is run again on what it has now
    if (removedPins.length > 0 || addedPins.length > 0) this.settleDevice(deviceId);

    // A net label under a new name: the net it left reads what is left on
    // it, and the label reads the net it has joined.
    const newName = this.netLabelName(device);
    if (labelPin !== undefined && newName !== oldName) {
      if (oldName) this.unregisterReferencePoint(deviceId, oldName);
      if (newName) this.registerReferencePoint(deviceId, newName);
      const left = oldName ? this.labelOfNet(oldName) : undefined;
      if (left) this.refreshTargetInput(left);
      this.refreshTargetInput({ deviceId, pinName: labelPin });
    }

    return { removedPins, addedPins, disconnectedWires };
  }

  /**
   * Run a device again on what is set on it now, after an edit to its
   * config or to a pin's options.
   *
   * Both were stored and nothing was computed, so the pins kept what they
   * had been given under the old setting: a CONSTANT drove its old value,
   * and an input made inverting went on reading the level it had read. In
   * Debug, which keeps the circuit's state, that stood until Reset.
   *
   * Each input is read again from its drivers, under the options it has
   * now, and then the device is computed once: its results go through the
   * queue, where its outputs' options are applied. Once for an edit, not
   * once for each key the edit sets, and not at all for the writes that
   * build a copy (see settleDevice on why a compute is not free).
   */
  refreshDevice(deviceId: DeviceId): void {
    const device = this.devices.get(deviceId);
    if (!device) return;
    for (const [pinName, pinDef] of Object.entries(this.getDevicePinConfiguration(device))) {
      if (pinDef.direction === "output") continue;
      const wireValue = this.resolveDriversFor({ deviceId, pinName });
      device.context.input.set(pinName, this.resolveInputValue(device, pinName, wireValue));
    }
    this.settleDevice(deviceId);
  }

  /**
   * Get the pin config options for a pin
   */
  getPinConfig(deviceId: DeviceId, pinName: PinName): PinConfigOptions | undefined {
    const device = this.devices.get(deviceId);
    return device?.context.pinConfig.get(pinName);
  }

  /**
   * Set a specific pin config option for a pin
   * Merges with existing options to preserve other settings
   */
  setPinConfigOption(
    deviceId: DeviceId,
    pinName: PinName,
    option: keyof PinConfigOptions,
    value: boolean
  ): void {
    const device = this.devices.get(deviceId);
    if (!device) return;
    const current = device.context.pinConfig.get(pinName) ?? {};
    device.context.pinConfig.set(pinName, { ...current, [option]: value });
  }

  /**
   * Set all pin config options for a pin
   * Replaces existing options
   */
  setPinConfig(deviceId: DeviceId, pinName: PinName, options: PinConfigOptions): void {
    const device = this.devices.get(deviceId);
    if (!device) return;
    device.context.pinConfig.set(pinName, options);
  }

  /**
   * Get all config values for a device as a plain object
   */
  getDeviceConfigs(deviceId: DeviceId): Record<string, unknown> | undefined {
    const device = this.devices.get(deviceId);
    if (!device) return undefined;
    return Object.fromEntries(device.context.config);
  }

  /**
   * Get all pin configs with semantic context for UI display
   * Returns info for all pin types (input, output, and bidirectional)
   */
  getDevicePinConfigs(deviceId: DeviceId): PinConfigInfo[] | undefined {
    const device = this.devices.get(deviceId);
    if (!device) return undefined;

    const result: PinConfigInfo[] = [];
    const pinConfiguration = this.getDevicePinConfiguration(device);

    for (const [pinName, pinDef] of Object.entries(pinConfiguration)) {
      const options = device.context.pinConfig.get(pinName) ?? {};

      // Determine available options based on pin direction
      let availableOptions: PinConfigOptionType[];
      if (pinDef.direction === "input") {
        availableOptions = ["inverted", "terminated"];
      } else if (pinDef.direction === "output") {
        availableOptions = ["inverted", "openCollector", "terminated"];
      } else {
        // bidirectional
        availableOptions = ["inverted", "openCollector", "terminated"];
      }

      result.push({
        pinName,
        direction: pinDef.direction,
        options,
        availableOptions,
      });
    }

    return result;
  }

  // === Connection Management ===

  /**
   * Add a connection between two pins
   * Propagates current value from source to target
   * Stored from the pin that drives to the pin that reads (see orientEdge)
   * Returns false if the target pin already has a connection or bus widths mismatch
   */
  addConnection(from: CompositePin, to: CompositePin): ConnectResult {
    return this.connect(from, to, false);
  }

  /** addConnection; `whateverTheWidths` for a connection read from a file, which is not refused for two widths. */
  private connect(from: CompositePin, to: CompositePin, whateverTheWidths: boolean): ConnectResult {
    [from, to] = this.orientEdge(from, to);
    const fromDevice = this.devices.get(from.deviceId);
    const toDevice = this.devices.get(to.deviceId);
    if (fromDevice && toDevice && !whateverTheWidths) {
      const fromPinConfig = this.getDevicePinConfiguration(fromDevice);
      const toPinConfig = this.getDevicePinConfiguration(toDevice);
      const fromDef = fromPinConfig[from.pinName];
      const toDef = toPinConfig[to.pinName];
      if (fromDef && toDef) {
        // Validate bus width compatibility after potential swap
        const fromWidth = fromPinConfig[from.pinName]?.width;
        const toWidth = toPinConfig[to.pinName]?.width;
        if (!arePinWidthsCompatible(fromWidth, toWidth)) {
          return {
            ok: false,
            reason: "width-mismatch",
            message:
              `Bus width mismatch: ${from.deviceId}-${from.pinName} (width ${getPinWidth(fromWidth)}) ` +
              `cannot connect to ${to.deviceId}-${to.pinName} (width ${getPinWidth(toWidth)})`,
          };
        }
      }
    }

    const toPinRef = `${to.deviceId}-${to.pinName}` as PinRef;
    const fromPinRef = `${from.deviceId}-${from.pinName}` as PinRef;

    // A pin may already have other drivers; only the exact same edge is a no-op
    if (this.hasEdge(fromPinRef, to)) return { ok: true };

    this.addEdge(fromPinRef, to);
    this.addSource(toPinRef, from);

    // Bidirectional-to-bidirectional wires carry data both ways
    let addedReverse = false;
    if (fromDevice && toDevice) {
      const fromDef = this.getDevicePinConfiguration(fromDevice)[from.pinName];
      const toDef = this.getDevicePinConfiguration(toDevice)[to.pinName];
      if (
        fromDef?.direction === "bidirectional" &&
        toDef?.direction === "bidirectional" &&
        !this.hasEdge(toPinRef, from)
      ) {
        this.addEdge(toPinRef, from);
        this.addSource(fromPinRef, to);
        addedReverse = true;
      }
    }

    // Each end now reads every driver attached to it, the new one included
    this.refreshTargetInput(to, from);
    if (addedReverse) this.refreshTargetInput(from, to);

    return { ok: true };
  }

  /**
   * A wire's two ends, from the pin that drives to the pin that reads: an
   * output before anything, a pin that goes both ways before an input. Both
   * adding and removing go by it, so a wire is found again however it was
   * drawn. Removing did not, and a wire drawn from an input stayed live
   * after it was deleted; and an input wired to a pin that goes both ways
   * was left driving it.
   */
  private orientEdge(from: CompositePin, to: CompositePin): [CompositePin, CompositePin] {
    const rank = (pin: CompositePin): number | undefined => {
      const device = this.devices.get(pin.deviceId);
      const direction = device && this.getDevicePinConfiguration(device)[pin.pinName]?.direction;
      return direction === "output" ? 2 : direction === "bidirectional" ? 1 : direction === "input" ? 0 : undefined;
    };
    const fromRank = rank(from);
    const toRank = rank(to);
    return fromRank !== undefined && toRank !== undefined && fromRank < toRank ? [to, from] : [from, to];
  }

  private samePin(a: CompositePin, b: CompositePin): boolean {
    return a.deviceId === b.deviceId && a.pinName === b.pinName;
  }

  private hasEdge(fromPinRef: PinRef, to: CompositePin): boolean {
    return (this.connections.get(fromPinRef) ?? []).some((t) => this.samePin(t, to));
  }

  private addEdge(fromPinRef: PinRef, to: CompositePin): void {
    const targets = this.connections.get(fromPinRef);
    if (targets) targets.push(to);
    else this.connections.set(fromPinRef, [to]);
  }

  private removeEdge(fromPinRef: PinRef, to: CompositePin): void {
    const targets = this.connections.get(fromPinRef);
    if (!targets) return;
    const filtered = targets.filter((t) => !this.samePin(t, to));
    if (filtered.length === 0) this.connections.delete(fromPinRef);
    else this.connections.set(fromPinRef, filtered);
  }

  private addSource(targetPinRef: PinRef, source: CompositePin): void {
    const sources = this.reverseConnections.get(targetPinRef);
    if (!sources) {
      this.reverseConnections.set(targetPinRef, [source]);
    } else if (!sources.some((s) => this.samePin(s, source))) {
      sources.push(source);
    }
  }

  private removeSource(targetPinRef: PinRef, source: CompositePin): void {
    const sources = this.reverseConnections.get(targetPinRef);
    if (!sources) return;
    const filtered = sources.filter((s) => !this.samePin(s, source));
    if (filtered.length === 0) this.reverseConnections.delete(targetPinRef);
    else this.reverseConnections.set(targetPinRef, filtered);
  }

  /**
   * Remove a connection between two pins
   * Resets target input to unconnected (null)
   * Also removes reverse connection for bidirectional pins
   */
  removeConnection(from: CompositePin, to: CompositePin): void {
    [from, to] = this.orientEdge(from, to);
    const fromPinRef = `${from.deviceId}-${from.pinName}` as PinRef;
    const toPinRef = `${to.deviceId}-${to.pinName}` as PinRef;

    this.removeEdge(fromPinRef, to);
    this.removeSource(toPinRef, from);

    // A bidirectional wire was recorded both ways; take the other way out too
    const fromDevice = this.devices.get(from.deviceId);
    const toDevice = this.devices.get(to.deviceId);
    let removedReverse = false;
    if (fromDevice && toDevice) {
      const fromDef = this.getDevicePinConfiguration(fromDevice)[from.pinName];
      const toDef = this.getDevicePinConfiguration(toDevice)[to.pinName];
      if (fromDef?.direction === "bidirectional" && toDef?.direction === "bidirectional") {
        this.removeEdge(toPinRef, from);
        this.removeSource(fromPinRef, to);
        removedReverse = true;
      }
    }

    // Each end now reads whatever drivers it has left (none -> resting value)
    this.refreshTargetInput(to);
    if (removedReverse) this.refreshTargetInput(from);
  }

  /**
   * Get connections from a specific pin or all connections
   */
  getConnections(pinRef?: PinRef): Array<{ from: CompositePin; to: CompositePin }> {
    const result: Array<{ from: CompositePin; to: CompositePin }> = [];

    if (pinRef) {
      // Get connections from specific pin
      const targets = this.connections.get(pinRef);
      if (targets) {
        const [deviceId, pinName] = this.parsePinRef(pinRef);
        for (const to of targets) {
          result.push({ from: { deviceId, pinName }, to });
        }
      }
    } else {
      // Get all connections
      for (const [ref, targets] of this.connections) {
        const [deviceId, pinName] = this.parsePinRef(ref);
        for (const to of targets) {
          result.push({ from: { deviceId, pinName }, to });
        }
      }
    }

    return result;
  }

  /**
   * Build a PinRef from a device and pin name - the inverse of parsePinRef.
   */
  private makePinRef(deviceId: DeviceId, pinName: PinName): PinRef {
    return `${deviceId}-${pinName}` as PinRef;
  }

  /**
   * Parse a PinRef into deviceId and pinName
   */
  private parsePinRef(pinRef: PinRef): [DeviceId, PinName] {
    const dashIndex = pinRef.indexOf("-");
    const deviceId = pinRef.substring(0, dashIndex) as DeviceId;
    const pinName = pinRef.substring(dashIndex + 1);
    return [deviceId, pinName];
  }

  // === Queue Management ===

  /**
   * Add an item to the processing queue
   */
  private enqueue(item: QueueItem): void {
    if (this.getQueueSize() >= MAX_QUEUE_SIZE) {
      // Dropping work is the symptom of a circuit that will not settle;
      // report it as such rather than to the console.
      this.markUnsettled(this.queue.length);
      // And count it, in a report of its own that a later tick does not
      // take back. "Unsettled" clears as soon as the queue drains, while the
      // update that was dropped never arrives: the circuit goes on from
      // values it should not have, with nothing left on screen to say so.
      this.droppedUpdates++;
      this.diagnosticsVersion++;
      return;
    }
    if (item.ticks >= 2) {
      (this.inLoop ? this.delayedIncoming : this.delayed).push(item);
    } else {
      this.queue.push(item);
    }
  }

  // === Processing (Core Logic) ===

  /**
   * Run one simulation tick.
   *
   * A tick drains propagation to quiescence: every ready item is processed
   * level by level - an item enqueued while a level runs joins the next
   * level of the same tick - until nothing is left or MAX_PASSES_PER_TICK
   * levels have run. A combinational chain therefore settles in one tick
   * however deep it is; only a feedback loop with no stable state exhausts
   * the budget, which is recorded as "unsettled" and reported through
   * getRuntimeDiagnostics() as QUEUE_OVERFLOW. Tick-driven devices
   * (clocks) compute after the drain, and their results are processed next
   * tick, so every clock edge keeps its one-tick latency.
   *
   * `ticks` on a result keeps its meaning: 0 and 1 mean "the next level",
   * n >= 2 means "processed on the n-th tick from now" - delayed items count
   * down at the end of each tick, and an item delayed during a tick starts
   * counting at the end of the next one.
   *
   * `maxPasses` is for stepping: with maxPasses = 1 exactly one level runs,
   * and the tick is completed (clocks, tickCount, countdown) only once the
   * ready queue is empty - until then the next call continues the same tick.
   */
  loop(options?: { maxPasses?: number }): void {
    const stepping = options?.maxPasses !== undefined;
    const maxPasses = options?.maxPasses ?? MAX_PASSES_PER_TICK;
    this.queuePositionCounter = 0;
    this.inLoop = true;
    try {
      let passes = 0;
      while (this.queue.length > 0 && passes < maxPasses) {
        const level = this.queue.length;
        for (let i = 0; i < level; i++) {
          const item = this.queue.shift();
          if (!item) break;
          this.processItem(item);
        }
        passes++;
      }

      if (this.queue.length > 0) {
        if (stepping) return; // the tick continues on the next call
        this.markUnsettled(this.queue.length);
      } else {
        this.clearUnsettled();
      }

      this.finishTick();
    } finally {
      this.inLoop = false;
    }
  }

  /** Clocks, the tick counter, and the delayed-item countdown. */
  private finishTick(): void {
    // Process tick-driven devices (e.g., clocks) after the drain; their
    // results are queued for the next tick
    for (const deviceId of this.tickDrivenDevices) {
      this.computeTickDrivenDevice(deviceId);
    }

    this.tickCount++;

    const stillDelayed: QueueItem[] = [];
    for (const item of this.delayed) {
      item.ticks--;
      if (item.ticks <= 1) {
        this.queue.push(item);
      } else {
        stillDelayed.push(item);
      }
    }
    this.delayed = stillDelayed.concat(this.delayedIncoming);
    this.delayedIncoming = [];
  }

  private markUnsettled(pending: number): void {
    if (this.unsettled) return; // keep the first report; the version moved once
    this.unsettled = { pending, tick: this.tickCount };
    this.diagnosticsVersion++;
  }

  private clearUnsettled(): void {
    if (!this.unsettled) return;
    this.unsettled = null;
    this.diagnosticsVersion++;
  }

  /**
   * Compute a tick-driven device and enqueue its results
   * Tick-driven devices get computed every tick, regardless of input changes
   */
  private computeTickDrivenDevice(deviceId: DeviceId): void {
    const device = this.devices.get(deviceId);
    if (!device) return;

    // The virtual <TICK> input tells a device this compute is the per-tick
    // pass rather than a reaction to an input change (the <CLICK> idiom).
    device.context.input.set(TICK_INPUT, true);
    const results = this.safeCompute(deviceId, device);
    device.context.input.delete(TICK_INPUT);
    if (!results) return;

    for (const result of results) {
      // A tick-driven device that reports nothing new must not keep the
      // queue busy, or no circuit containing one could ever read as settled.
      if (this.isNoOpResult(device, result)) continue;
      this.enqueue({
        ticks: result.ticks,
        deviceId,
        output: result.output,
        state: result.state,
      });
    }
  }

  /** True when applying the result would change neither an output nor a state key. */
  private isNoOpResult(device: RegisteredDevice, result: ComputeResult): boolean {
    for (const [key, value] of Object.entries(result.state ?? {})) {
      if (!Object.is(device.context.state.get(key), value)) return false;
    }
    for (const [pinName, rawValue] of Object.entries(result.output ?? {})) {
      const newValue = this.processedOutputValue(device, pinName, rawValue);
      if (!this.signalValuesEqual(device.context.output.get(pinName), newValue)) return false;
    }
    return true;
  }

  /** An output as it will be stored: inversion and open-collector applied. */
  private processedOutputValue(device: RegisteredDevice, pinName: PinName, rawValue: SignalValue): SignalValue {
    const pinOpts = device.context.pinConfig.get(pinName) ?? {};
    const inverted = applySignalInversion(rawValue, pinOpts.inverted ?? false);
    return applySignalOpenCollector(inverted, pinOpts.openCollector ?? false);
  }

  /**
   * Process a single queue item
   */
  private processItem(item: QueueItem): void {
    const device = this.devices.get(item.deviceId);
    if (!device) return;

    // 1. Apply state changes
    if (item.state) {
      for (const [key, value] of Object.entries(item.state)) {
        device.context.state.set(key, value);
      }
    }

    // 2. Process each output
    if (item.output) {
      for (const [pinName, rawValue] of Object.entries(item.output)) {
        const newValue = this.processedOutputValue(device, pinName, rawValue);

        const currentValue = device.context.output.get(pinName);
        if (this.signalValuesEqual(currentValue, newValue)) continue; // Skip if no change

        // Update output
        device.context.output.set(pinName, newValue);

        // Find and propagate to connections
        const pinRef = `${item.deviceId}-${pinName}` as PinRef;
        const targets = this.connections.get(pinRef) ?? [];

        for (const target of targets) {
          this.refreshTargetInput(target, { deviceId: item.deviceId, pinName });
        }
      }
    }
  }

  /**
   * Apply TTL floating-high behavior to a signal value
   * If the device has ttl: true, null (floating) inputs become true (HIGH)
   */
  private applyTtlFloating(
    device: RegisteredDevice,
    value: SignalValue
  ): SignalValue {
    // Check device-level TTL flag
    if (!device.definition.ttl) return value;

    if (isBusValue(value)) {
      const result: BusValue = {};
      for (const [key, sig] of Object.entries(value)) {
        result[key] = sig === null ? true : sig;
      }
      return result;
    }

    return value === null ? true : value;
  }

  /**
   * Resolve the value an input pin stores, given what the wire drives.
   *
   * Order matters, and it is physical: an undriven pin settles to its resting
   * level first - HIGH on a TTL part, High-Z otherwise - and only then does the
   * schematic's inversion bubble apply, because the bubble sits between the pin
   * and the die rather than between the wire and the pin.
   *
   * Doing it the other way round, as this used to, makes a floating inverted
   * TTL input read HIGH when the real part reads LOW.
   *
   * Pass null as wireValue to get the pin's resting value.
   */
  private resolveInputValue(
    device: RegisteredDevice,
    pinName: PinName,
    wireValue: SignalValue
  ): SignalValue {
    const pinOpts = device.context.pinConfig.get(pinName) ?? {};
    // A bus pin with nothing driving it is a bus of High-Z lines, as
    // restingPinValues seeds it. It was left a bare High-Z here, so a bus pin
    // read one way after losing its last wire and another after a reset.
    const width = wireValue === null ? this.getDevicePinConfiguration(device)[pinName]?.width : undefined;
    const undriven = isPinBus(width) ? createEmptyBusValue(width!) : wireValue;
    const rested = this.applyTtlFloating(device, undriven);
    return applySignalInversion(rested, pinOpts.inverted ?? false);
  }

  /**
   * Write an input pin to its resting value - what it reads with nothing
   * driving it. Used when a wire is removed or a pin appears from a config
   * change, both of which previously wrote a bare null and so skipped the TTL
   * rule entirely.
   */
  private restInput(device: RegisteredDevice, pinName: PinName): SignalValue {
    return this.resolveInputValue(device, pinName, null);
  }

  /**
   * Compare two SignalValues for equality
   * Handles both scalar LogicValue and BusValue
   */
  private signalValuesEqual(a: SignalValue | undefined, b: SignalValue | undefined): boolean {
    // Handle undefined
    if (a === undefined && b === undefined) return true;
    if (a === undefined || b === undefined) return false;

    // Handle scalar values
    if (!isBusValue(a) && !isBusValue(b)) {
      return a === b;
    }

    // Handle bus values
    if (isBusValue(a) && isBusValue(b)) {
      const keysA = Object.keys(a);
      const keysB = Object.keys(b);
      if (keysA.length !== keysB.length) return false;
      for (const key of keysA) {
        if (a[key] !== b[key]) return false;
      }
      return true;
    }

    // Mixed types are not equal
    return false;
  }

  /**
   * Propagate a value to a target pin and compute resulting changes
   * Handles both single-bit LogicValue and multi-signal BusValue
   */
  /**
   * What every driver attached to a pin puts on it, combined.
   *
   * Strong drivers (ordinary outputs) decide the net; weak drivers (pull
   * resistors) are consulted only when no strong driver is driving. A net
   * label wired pin-to-pin with the target echoes the target's own value back
   * at it, so such a label counts only when it is the pusher - otherwise a
   * label pair would hold its last value forever after the real driver left.
   */
  private resolveDriversFor(target: CompositePin, pusher?: CompositePin): SignalValue {
    const strong: SignalValue[] = [];
    const weak: SignalValue[] = [];
    // A bus is weighed in the line names of `target`: each driver's value is
    // read as the pin it is wired to names its lines, and that as `target`
    // does, for a label of the same net that lists them differently.
    const targetWidth = this.pinWidthOf(target);
    // Every pin of the net: the drivers of all of a name's labels are weighed together, once.
    for (const netPin of this.netPinsOf(target)) {
      const netPinRef = this.makePinRef(netPin.deviceId, netPin.pinName);
      const netPinWidth = this.pinWidthOf(netPin);
      for (const source of this.reverseConnections.get(netPinRef) ?? []) {
        const sourceDevice = this.devices.get(source.deviceId);
        if (!sourceDevice) continue;
        const role = sourceDevice.definition.role;
        const isPusher = pusher !== undefined && this.samePin(source, pusher);
        if (role?.kind === "net-label" && !isPusher && this.hasEdge(netPinRef, source)) continue;
        const outputs = sourceDevice.context.output;
        const driven: SignalValue = outputs.has(source.pinName) ? outputs.get(source.pinName) : null;
        const value = busLinesAs(busLinesAs(driven, this.pinWidthOf(source), netPinWidth), netPinWidth, targetWidth);
        (role?.kind === "weak-driver" ? weak : strong).push(value);
      }
    }
    const strongValue = resolveDrivers(strong);
    if (!isHighZ(strongValue) || weak.length === 0) return strongValue;
    return resolveDrivers(weak);
  }

  /**
   * Recompute what a pin reads from every driver currently attached to it
   * and, if that changed, run the device. Called when a driver changes
   * value (`pusher` is that driver), when a driver is attached or detached,
   * and when a driving device is removed.
   */
  private refreshTargetInput(target: CompositePin, pusher?: CompositePin): void {
    const wireValue = this.resolveDriversFor(target, pusher);
    const targetWidth = this.pinWidthOf(target);
    // Each label of the net reads the bus in its own line names
    for (const netPin of this.netPinsOf(target)) this.writeInput(netPin, busLinesAs(wireValue, targetWidth, this.pinWidthOf(netPin)));
  }

  /** The width a pin declares: nothing for one line, a count or the lines' names for a bus. */
  private pinWidthOf(pin: CompositePin): PinWidth | undefined {
    const device = this.devices.get(pin.deviceId);
    return device ? this.getDevicePinConfiguration(device)[pin.pinName]?.width : undefined;
  }

  /** Give a pin what its wire carries and, if that is a change, run its device. */
  private writeInput(target: CompositePin, wireValue: SignalValue): void {
    const targetDevice = this.devices.get(target.deviceId);
    if (!targetDevice) return;

    const value = this.resolveInputValue(targetDevice, target.pinName, wireValue);

    const currentInput = targetDevice.context.input.get(target.pinName);
    if (this.signalValuesEqual(currentInput, value)) return; // Skip if same

    // Capture state before compute (for logging)
    const stateBefore = this.computeLogger
      ? new Map(targetDevice.context.state)
      : null;

    // Update input
    targetDevice.context.input.set(target.pinName, value);

    // Compute and enqueue results
    const results = this.safeCompute(target.deviceId, targetDevice);
    if (results) {
      for (const result of results) {
        // Log the compute if logger is set
        if (this.computeLogger) {
          const stateChanges: Record<string, { before: unknown; after: unknown }> = {};
          if (result.state && stateBefore) {
            for (const [key, afterValue] of Object.entries(result.state)) {
              if (isTransientStateKey(key)) continue;
              const beforeValue = stateBefore.get(key);
              if (beforeValue !== afterValue) {
                stateChanges[key] = { before: beforeValue, after: afterValue };
              }
            }
          }

          this.computeLogger({
            deviceId: target.deviceId,
            deviceType: targetDevice.type,
            inputs: Object.fromEntries(targetDevice.context.input),
            outputs: result.output ?? {},
            stateChanges,
            tickDelay: result.ticks,
            queuePosition: this.queuePositionCounter++,
            timestamp: Date.now(),
          });
        }

        this.enqueue({
          ticks: result.ticks,
          deviceId: target.deviceId,
          output: result.output,
          state: result.state,
        });
      }
    }
  }

  /**
   * Compute and enqueue results from initiator outputs
   * Called when a device is added
   */
  /**
   * Compute a device once so its outputs reflect the inputs it was created with.
   *
   * This replaces an earlier version that only computed devices declaring an
   * `initiator` output pin. That was enough while every input rested at null,
   * but TTL parts rest their inputs HIGH, and a driver applying HIGH to a pin
   * that already reads HIGH is not a change - so nothing ever computed and the
   * outputs stayed null forever.
   *
   * Exactly one compute. Calling it twice would enqueue two results for
   * generators whose compute advances a counter, shifting their phase.
   */
  /**
   * Run a device's compute, containing any throw.
   *
   * There was no try/catch anywhere in this class, and a throw propagates out
   * of loop() into the tick callback. In max-speed mode that happens before the
   * next frame is scheduled, so the simulation dies permanently while the UI
   * still reports Running.
   *
   * The reachable case is not hypothetical: getSingleInput throws when handed a
   * bus value, and it is imported by 214 device files.
   *
   * A device that throws is faulted - outputs driven to undefined, which this
   * codebase renders as Invalid rather than leaving them frozen at a stale
   * value - and skipped from then on. Skipping matters because the same throw
   * would otherwise repeat on every propagation, sixty times a second.
   */
  private safeCompute(deviceId: DeviceId, device: RegisteredDevice): ComputeResults {
    if (this.faultedDevices.has(deviceId)) return null;
    try {
      const results = device.definition.compute(device.context);
      if (device.definition.getDiagnostics) this.noteDeviceReport(deviceId, device.definition.getDiagnostics(device.context));
      return results;
    } catch (err) {
      this.faultDevice(deviceId, device, err);
      return null;
    }
  }

  /** Keep what a device reports from inside itself, and move the diagnostics version when it changes. */
  private noteDeviceReport(deviceId: DeviceId, report: string[]): void {
    const before = this.deviceReports.get(deviceId) ?? [];
    if (before.length === report.length && before.every((line, i) => line === report[i])) return;
    if (report.length === 0) this.deviceReports.delete(deviceId);
    else this.deviceReports.set(deviceId, report);
    this.diagnosticsVersion++;
  }

  /** Record a device fault and drive its outputs to Invalid. */
  private faultDevice(deviceId: DeviceId, device: RegisteredDevice, err: unknown): void {
    const message = err instanceof Error ? err.message : String(err);
    this.faultedDevices.set(deviceId, { message, deviceType: device.type });
    this.diagnosticsVersion++;

    // Drive every output Invalid through the queue rather than writing the
    // output map directly: only processItem fans a value out to the pins
    // downstream, so a direct write would leave every consumer computing on
    // the last good value forever.
    const invalidOutputs: Record<PinName, SignalValue> = {};
    for (const [pinName, pinDef] of Object.entries(this.getDevicePinConfiguration(device))) {
      if (pinDef.direction === "input") continue;
      invalidOutputs[pinName] = undefined;
    }
    this.enqueue({ ticks: 0, deviceId, output: invalidOutputs });

    console.error(
      `Device ${deviceId} (${device.type}) threw during compute and has been faulted:`,
      err
    );
  }

  /**
   * Count the input loads a driving pin feeds.
   *
   * Three things this gets right that counting connection targets did not.
   * Reference points are transparent - a label names a net, it is not a load -
   * so an output feeding thirty inputs through labels reports thirty rather
   * than one. Only input and bidirectional pins count; an output on the far end
   * is a collision, already reported as an error. And the visited set stops the
   * reverse edge of a bidirectional pair, which addConnection inserts
   * automatically, from being counted as a second load.
   *
   * A bus target counts as one deliberately: fanout is a per-net property, and
   * a width-N bus is N independent nets each carrying one load per target.
   */
  private countPinLoads(source: CompositePin): number {
    const visited = new Set<PinRef>([this.makePinRef(source.deviceId, source.pinName)]);
    const frontier: CompositePin[] = [source];
    let loads = 0;

    while (frontier.length > 0) {
      const pin = frontier.pop()!;
      const targets = this.connections.get(this.makePinRef(pin.deviceId, pin.pinName)) ?? [];

      for (const target of targets) {
        const ref = this.makePinRef(target.deviceId, target.pinName);
        if (visited.has(ref)) continue;
        visited.add(ref);

        const targetDevice = this.devices.get(target.deviceId);
        if (!targetDevice) continue;

        if (this.netLabelPin(targetDevice) !== undefined) {
          // Pass through the label itself and through every peer sharing its
          // name - the group is a net, not a device that loads it.
          frontier.push(target);
          const name = this.netLabelName(targetDevice);
          for (const peerId of this.referencePointGroups.get(name ?? "") ?? []) {
            if (peerId === target.deviceId) continue;
            const peer = this.devices.get(peerId);
            const peerPin = peer ? this.netLabelPin(peer) : undefined;
            if (peerPin === undefined) continue;
            const peerRef = this.makePinRef(peerId, peerPin);
            if (visited.has(peerRef)) continue;
            visited.add(peerRef);
            frontier.push({ deviceId: peerId, pinName: peerPin });
          }
          continue;
        }

        const pinDef = this.getDevicePinConfiguration(targetDevice)[target.pinName];
        if (pinDef && (pinDef.direction === "input" || pinDef.direction === "bidirectional")) {
          loads += 1;
        }
      }
    }

    return loads;
  }

  /** Devices whose compute threw, and why. Cleared by reset() and clear(). */
  getFaultedDevices(): ReadonlyMap<DeviceId, { message: string; deviceType: string }> {
    return this.faultedDevices;
  }

  /**
   * Diagnostics that describe the runtime's own state rather than the
   * schematic's wiring: one DEVICE_COMPUTE_ERROR per faulted device. Cached
   * on diagnosticsVersion so a UI can call this every tick for free; the
   * version only moves when a device faults, is removed, or the runtime is
   * reset, cleared or reloaded.
   */
  getRuntimeDiagnostics(): CoreValidationResult {
    if (this.diagnosticsCache?.version === this.diagnosticsVersion) {
      return this.diagnosticsCache.result;
    }
    const errors: ValidationError[] = [];
    for (const [deviceId, fault] of this.faultedDevices) {
      errors.push({
        type: "error",
        code: "DEVICE_COMPUTE_ERROR",
        message: `${fault.deviceType} threw during compute: ${fault.message}`,
        deviceId,
      });
    }
    const warnings: ValidationWarning[] = [];
    for (const [deviceId, report] of this.deviceReports) {
      for (const message of report) {
        warnings.push({ type: "warning", code: "SUB_SCHEMATIC_FAULT", message, deviceId });
      }
    }
    if (this.droppedUpdates > 0) {
      const lost = this.droppedUpdates === 1 ? "1 update was" : `${this.droppedUpdates} updates were`;
      warnings.push({
        type: "warning",
        code: "UPDATES_DROPPED",
        message: `${lost} dropped at the ${MAX_QUEUE_SIZE}-item queue limit; values may be wrong until the simulation is reset`,
      });
    }
    if (this.unsettled) {
      warnings.push({
        type: "warning",
        code: "QUEUE_OVERFLOW",
        message:
          `Tick ${this.unsettled.tick} ended with ${this.unsettled.pending} pending updates after ` +
          `${MAX_PASSES_PER_TICK} passes; the circuit may be oscillating`,
      });
    }
    const result: CoreValidationResult = { valid: errors.length === 0, errors, warnings };
    this.diagnosticsCache = { version: this.diagnosticsVersion, result };
    return result;
  }

  /** Increments when a runtime-state diagnostic appears or clears. */
  getDiagnosticsVersion(): number {
    return this.diagnosticsVersion;
  }

  private settleDevice(deviceId: DeviceId): void {
    const device = this.devices.get(deviceId);
    if (!device) return;

    const results = this.safeCompute(deviceId, device);
    if (!results) return;
    for (const result of results) {
      this.enqueue({
        ticks: result.ticks,
        deviceId,
        output: result.output,
        state: result.state,
      });
    }
  }

  // === Utility Methods ===

  /**
   * Reset all devices to initial state
   */
  reset(): void {
    this.faultedDevices.clear();
    this.deviceReports.clear();
    this.droppedUpdates = 0;
    this.unsettled = null;
    this.diagnosticsVersion++;
    this.queue = [];
    this.delayed = [];
    this.delayedIncoming = [];
    this.tickCount = 0;

    // Reset each device
    for (const [deviceId, device] of this.devices) {
      const pinConfiguration = this.getDevicePinConfiguration(device);

      // Reset pins to their resting values - the same rule creation uses
      for (const [pinName, pinDef] of Object.entries(pinConfiguration)) {
        const pinOpts = device.context.pinConfig.get(pinName) ?? {};
        const resting = this.restingPinValues(device.definition, pinDef, pinOpts);

        if (pinDef.direction === "input") {
          device.context.input.set(pinName, resting.input);
        } else if (pinDef.direction === "output") {
          device.context.output.set(pinName, resting.output);
        } else if (pinDef.direction === "bidirectional") {
          device.context.input.set(pinName, resting.input);
          device.context.output.set(pinName, resting.output);
        }
      }

      // Reset state
      const defaultState = this.getDefinitionInitialState(device.definition);
      device.context.state.clear();
      for (const [key, value] of Object.entries(defaultState)) {
        device.context.state.set(key, value);
      }

      // Re-trigger initiators
      this.settleDevice(deviceId);
    }
  }

  /**
   * Clear all devices, connections, and queue
   */
  clear(): void {
    this.faultedDevices.clear();
    this.deviceReports.clear();
    this.droppedUpdates = 0;
    this.unsettled = null;
    this.diagnosticsVersion++;
    this.devices.clear();
    this.connections.clear();
    this.reverseConnections.clear();
    this.queue = [];
    this.delayed = [];
    this.delayedIncoming = [];
    this.tickCount = 0;
    this.nextDeviceId = 0;
    this.tickDrivenDevices.clear();
    this.referencePointGroups.clear();
  }

  /**
   * Replace this runtime's contents with a serialized circuit.
   *
   * Built first, adopted second. fromSerialized throws part-way through its
   * device loop on an unknown type; on a throwaway instance that half-built
   * object is simply discarded, whereas clearing this runtime and then building
   * into it would leave the caller holding a half-loaded circuit with the old
   * one already gone. Either the whole file loads or nothing changes.
   *
   * The instance identity is deliberately preserved - the React layer holds
   * this object in a ref and installs its compute logger against it.
   */
  loadSerialized(data: SerializedRuntime): void {
    const next = LogicRuntime.fromSerialized(data);
    this.adoptFrom(next);
  }

  /**
   * Take over another runtime's contents. Cannot throw: every field cleared by
   * clear() is assigned from `other`, and nothing here calls into device code.
   */
  private adoptFrom(other: LogicRuntime): void {
    this.clear();
    this.devices = other.devices;
    this.connections = other.connections;
    this.reverseConnections = other.reverseConnections;
    this.queue = other.queue;
    this.delayed = other.delayed;
    this.delayedIncoming = other.delayedIncoming;
    this.unsettled = other.unsettled;
    this.tickCount = other.tickCount;
    this.nextDeviceId = other.nextDeviceId;
    this.tickDrivenDevices = other.tickDrivenDevices;
    this.referencePointGroups = other.referencePointGroups;
    // Faults raised while the file's devices settled belong to the loaded
    // circuit; clear() already moved diagnosticsVersion.
    this.faultedDevices = other.faultedDevices;
    this.deviceReports = other.deviceReports;
    this.droppedUpdates = other.droppedUpdates;
    // computeLogger and queuePositionCounter belong to this runtime's
    // lifetime, not the file's, so they are left alone.
  }

  /**
   * Trigger an input change from external source
   */
  triggerInput(deviceId: DeviceId, pinName: PinName, value: SignalValue): void {
    const device = this.devices.get(deviceId);
    if (!device) return;

    // signalValuesEqual rather than ===: a bus value is an object, so reference
    // equality would report every bus write as a change.
    const currentInput = device.context.input.get(pinName);
    if (this.signalValuesEqual(currentInput, value)) return;

    device.context.input.set(pinName, value);

    // Compute and enqueue results
    const results = this.safeCompute(deviceId, device);
    if (results) {
      for (const result of results) {
        this.enqueue({
          ticks: result.ticks,
          deviceId,
          output: result.output,
          state: result.state,
        });
      }
    }
  }

  /**
   * Trigger a virtual click on a device
   * Injects a temporary <CLICK> or <CLICK:id> input, computes, and auto-clears
   * Used for run-mode interactions like toggling switches/buttons
   * @param deviceId - The device to trigger
   * @param clickId - Optional click identifier for devices with multiple clickable areas
   */
  triggerClick(deviceId: DeviceId, clickId?: string): void {
    const device = this.devices.get(deviceId);
    if (!device) return;

    // Determine the virtual input key
    const clickKey = clickId ? `<CLICK:${clickId}>` : "<CLICK>";

    // Temporarily set virtual click input
    device.context.input.set(clickKey, true);

    // Compute and enqueue results
    const results = this.safeCompute(deviceId, device);
    if (results) {
      for (const result of results) {
        // What a click does to the device itself is written now. It is the
        // device's own business and reaches nothing else; queued with the
        // outputs it waited for the next loop, and a second click before
        // that worked from the same old state as the first: two switches of
        // a DIP package clicked in a row left only the second one on. A
        // result due later keeps its state until it is due.
        const now = result.ticks === 0 ? result.state : undefined;
        for (const [key, value] of Object.entries(now ?? {})) {
          device.context.state.set(key, value);
        }
        this.enqueue({
          ticks: result.ticks,
          deviceId,
          output: result.output,
          state: now ? undefined : result.state,
        });
      }
    }

    // Auto-clear the virtual input
    device.context.input.delete(clickKey);
  }

  /**
   * Get the current tick count
   */
  getTickCount(): number {
    return this.tickCount;
  }

  /**
   * Get the current queue size (for debugging)
   */
  getQueueSize(): number {
    return this.queue.length + this.delayed.length + this.delayedIncoming.length;
  }

  /**
   * Get queue debug info for visualization
   * Returns all items, items ready to process (tick <= 1), and pending items
   */
  getQueueDebugInfo(): QueueDebugInfo {
    const pendingItems = [...this.delayed, ...this.delayedIncoming];
    return {
      items: [...this.queue, ...pendingItems],
      currentTickItems: [...this.queue],
      pendingItems,
    };
  }

  /**
   * Set the compute logger callback for debugging
   * When set, the logger is called after each device compute with details
   */
  setComputeLogger(logger: ((entry: ComputeLogEntry) => void) | undefined): void {
    this.computeLogger = logger;
  }

  /**
   * Get the current compute logger
   */
  getComputeLogger(): ((entry: ComputeLogEntry) => void) | undefined {
    return this.computeLogger;
  }

  // === Sheet Device Helpers ===

  /**
   * Set the value on a SHEET_INPUT device's state
   * Used by parent Schematic device or Sheet Test panel to drive inputs
   */
  setSheetInputValue(deviceId: DeviceId, value: SignalValue): void {
    const device = this.devices.get(deviceId);
    if (device?.definition.role?.kind !== "sheet-input") return;

    const currentValue = device.context.state.get("value");
    if (currentValue === value) return;

    device.context.state.set("value", value);

    // Recompute and enqueue the output change
    const results = this.safeCompute(deviceId, device);
    if (results) {
      for (const result of results) {
        this.enqueue({
          ticks: result.ticks,
          deviceId,
          output: result.output,
          state: result.state,
        });
      }
    }
  }

  /**
   * Get the captured value from a SHEET_OUTPUT device's state
   * Used by parent Schematic device or Sheet Test panel to read outputs
   */
  getSheetOutputValue(deviceId: DeviceId): SignalValue {
    const device = this.devices.get(deviceId);
    if (device?.definition.role?.kind !== "sheet-output") return undefined;
    return device.context.state.get("capturedValue") as SignalValue;
  }

  /**
   * Get all SHEET_INPUT devices with their labels
   * Returns array of { deviceId, label } sorted by label
   */
  getSheetInputDevices(): Array<{ deviceId: DeviceId; label: string }> {
    const result: Array<{ deviceId: DeviceId; label: string }> = [];
    for (const [deviceId, device] of this.devices) {
      if (device.definition.role?.kind === "sheet-input") {
        const label = (device.context.config.get("label") as string) ?? "IN";
        result.push({ deviceId, label });
      }
    }
    return result.sort((a, b) => a.label.localeCompare(b.label));
  }

  /**
   * Get all SHEET_OUTPUT devices with their labels
   * Returns array of { deviceId, label } sorted by label
   */
  getSheetOutputDevices(): Array<{ deviceId: DeviceId; label: string }> {
    const result: Array<{ deviceId: DeviceId; label: string }> = [];
    for (const [deviceId, device] of this.devices) {
      if (device.definition.role?.kind === "sheet-output") {
        const label = (device.context.config.get("label") as string) ?? "OUT";
        result.push({ deviceId, label });
      }
    }
    return result.sort((a, b) => a.label.localeCompare(b.label));
  }

  // === Validation ===

  /**
   * Validate the runtime state
   * Checks for connection errors and warnings
   */
  validate(): CoreValidationResult {
    const errors: ValidationError[] = [];
    const warnings: ValidationWarning[] = [];

    // Track which pins have connections (as targets)
    const connectedInputs = new Set<PinRef>();
    const connectedOutputs = new Set<PinRef>();

    // Check all connections for errors
    for (const [fromPinRef, targets] of this.connections) {
      const [fromDeviceId, fromPinName] = this.parsePinRef(fromPinRef);
      const fromDevice = this.devices.get(fromDeviceId);
      if (!fromDevice) continue;

      const fromPinConfig = this.getDevicePinConfiguration(fromDevice);
      const fromPinDef = fromPinConfig[fromPinName];
      if (!fromPinDef) continue;

      for (const to of targets) {
        const toDevice = this.devices.get(to.deviceId);
        if (!toDevice) continue;

        const toPinConfig = this.getDevicePinConfiguration(toDevice);
        const toPinDef = toPinConfig[to.pinName];
        if (!toPinDef) continue;

        const toPinRef = `${to.deviceId}-${to.pinName}` as PinRef;

        // Track connected pins
        if (toPinDef.direction === "input" || toPinDef.direction === "bidirectional") {
          connectedInputs.add(toPinRef);
        }
        if (fromPinDef.direction === "output" || fromPinDef.direction === "bidirectional") {
          connectedOutputs.add(fromPinRef);
        }

        // Check: input -> output (wrong direction)
        if (fromPinDef.direction === "input" && toPinDef.direction === "output") {
          errors.push({
            type: "error",
            code: "WRONG_DIRECTION",
            message: `Connection from input pin to output pin (should be output -> input)`,
            deviceId: fromDeviceId,
            pinName: fromPinName,
            details: { from: { deviceId: fromDeviceId, pinName: fromPinName }, to },
          });
        }

        // Check: output -> output (collision)
        if (fromPinDef.direction === "output" && toPinDef.direction === "output") {
          errors.push({
            type: "error",
            code: "OUTPUT_COLLISION",
            message: `Output-to-output connection creates potential signal collision`,
            deviceId: to.deviceId,
            pinName: to.pinName,
            details: { from: { deviceId: fromDeviceId, pinName: fromPinName }, to },
          });
        }

        // Check: bus width mismatch
        const fromWidth = getPinWidth(fromPinDef.width);
        const toWidth = getPinWidth(toPinDef.width);
        if (fromWidth !== toWidth) {
          errors.push({
            type: "error",
            code: "BUS_WIDTH_MISMATCH",
            message: `Bus width mismatch: source has width ${fromWidth}, target has width ${toWidth}`,
            deviceId: to.deviceId,
            pinName: to.pinName,
            details: { from: { deviceId: fromDeviceId, pinName: fromPinName }, to },
          });
        } else if (Array.isArray(fromPinDef.width) && Array.isArray(toPinDef.width)) {
          // A bus carries its lines by name, and two pins that do not name
          // the same lines are matched by position (busLinesAs). That is a
          // guess at what was meant, so it is said. The order of the names
          // does not matter where they are the same names.
          const carried = fromPinDef.width;
          const read = toPinDef.width;
          if (carried.some((name) => !read.includes(name)) || read.some((name) => !carried.includes(name))) {
            warnings.push({
              type: "warning",
              code: "BUS_SIGNAL_MISMATCH",
              message: `Bus signal names differ: the source carries ${carried.join(", ")} and the target reads ${read.join(", ")}. The lines are matched by position, the first to the first`,
              deviceId: to.deviceId,
              pinName: to.pinName,
            });
          }
        }
      }
    }

    // Check fanout limits for output pins. Iterating devices rather than
    // connections keeps the traversal off every part that declares no limit.
    for (const [deviceId, device] of this.devices) {
      const limit = device.definition.fanout;
      if (!limit || limit <= 0) continue; // 0 or absent means unlimited

      for (const [pinName, pinDef] of Object.entries(this.getDevicePinConfiguration(device))) {
        if (pinDef.direction !== "output" && pinDef.direction !== "bidirectional") continue;

        const loads = this.countPinLoads({ deviceId, pinName });
        if (loads > limit) {
          warnings.push({
            type: "warning",
            code: "FANOUT_EXCEEDED",
            message: `Output "${pinName}" drives ${loads} loads, exceeding the limit of ${limit}`,
            deviceId,
            pinName,
          });
        }
      }
    }

    // Check for unconnected pins (warnings)
    for (const [deviceId, device] of this.devices) {
      const pinConfiguration = this.getDevicePinConfiguration(device);
      for (const [pinName, pinDef] of Object.entries(pinConfiguration)) {
        const pinRef = `${deviceId}-${pinName}` as PinRef;

        // Skip terminated pins - they are intentionally unconnected
        const pinOpts = device.context.pinConfig.get(pinName) ?? {};
        if (pinOpts.terminated) continue;

        if (pinDef.direction === "input") {
          if (!connectedInputs.has(pinRef) && !this.reverseConnections.has(pinRef)) {
            warnings.push({
              type: "warning",
              code: "UNCONNECTED_INPUT",
              message: `Input pin "${pinName}" is not connected`,
              deviceId,
              pinName,
            });
          }
        } else if (pinDef.direction === "output") {
          // Check if output has any connections going out
          const hasOutgoing = this.connections.has(pinRef);
          if (!hasOutgoing) {
            warnings.push({
              type: "warning",
              code: "UNCONNECTED_OUTPUT",
              message: `Output pin "${pinName}" is not connected`,
              deviceId,
              pinName,
            });
          }
        }
        // Note: bidirectional pins are not checked for unconnected warnings
      }
    }

    // Check: several push-pull outputs driving one pin. Open-collector outputs
    // wired together are the wired-AND idiom and are not reported.
    // The labels of one name are one pin for this: their drivers are counted
    // together, and reported once, at the first of them.
    const countedNets = new Set<string>();
    for (const targetPinRef of this.reverseConnections.keys()) {
      const [deviceId, pinName] = this.parsePinRef(targetPinRef);
      const netPins = this.netPinsOf({ deviceId, pinName });
      const first = netPins[0];
      const netRef = this.makePinRef(first.deviceId, first.pinName);
      if (countedNets.has(netRef)) continue;
      countedNets.add(netRef);

      const strong = netPins
        .flatMap((netPin) => this.reverseConnections.get(this.makePinRef(netPin.deviceId, netPin.pinName)) ?? [])
        .filter((source) => {
          const role = this.devices.get(source.deviceId)?.definition.role;
          return role?.kind !== "weak-driver" && role?.kind !== "net-label";
        });
      if (strong.length < 2) continue;
      // Open collector by the user's option on the pin, or by construction:
      // a 74LS05's outputs are, and the wired-AND the part exists for was
      // reported as a clash.
      const allOpenCollector = strong.every((source) => {
        const device = this.devices.get(source.deviceId);
        if (!device) return false;
        if (device.context.pinConfig.get(source.pinName)?.openCollector === true) return true;
        const pinDef = this.getDevicePinConfiguration(device)[source.pinName];
        return pinDef !== undefined && pinDef.direction !== "input" && pinDef.openCollector === true;
      });
      if (allOpenCollector) continue;
      const firstDevice = this.devices.get(first.deviceId);
      const netName = netPins.length > 1 && firstDevice ? this.netLabelName(firstDevice) : undefined;
      warnings.push({
        type: "warning",
        code: "MULTIPLE_DRIVERS",
        message: netName
          ? `Reference point "${netName}" is driven by ${strong.length} outputs; it reads Invalid whenever they disagree`
          : `Pin "${first.pinName}" is driven by ${strong.length} outputs; it reads Invalid whenever they disagree`,
        deviceId: first.deviceId,
        pinName: first.pinName,
      });
    }

    // Check reference point groups for validation issues
    for (const [refName, group] of this.referencePointGroups) {
      const groupArray = Array.from(group);

      // Check for orphan reference points (single reference point with no matching pair)
      if (groupArray.length === 1) {
        const deviceId = groupArray[0];
        const member = this.devices.get(deviceId);
        warnings.push({
          type: "warning",
          code: "ORPHAN_REFERENCE_POINT",
          message: `Reference point "${refName}" has no matching pair`,
          deviceId,
          pinName: member ? this.netLabelPin(member) : undefined,
        });
      }

      // Check for bus width mismatches within the same reference point group
      if (groupArray.length > 1) {
        const busWidths = new Map<DeviceId, number>();
        for (const deviceId of groupArray) {
          const device = this.devices.get(deviceId);
          if (device) {
            const busWidth = (device.context.config.get("busWidth") as number) ?? 1;
            busWidths.set(deviceId, busWidth);
          }
        }

        // Check if all widths are the same
        const widthValues = Array.from(busWidths.values());
        const firstWidth = widthValues[0];
        const hasMismatch = widthValues.some((w) => w !== firstWidth);

        if (hasMismatch) {
          // Report error for each device with mismatched width
          for (const [deviceId, width] of busWidths) {
            if (width !== firstWidth) {
              const member = this.devices.get(deviceId);
              errors.push({
                type: "error",
                code: "REFERENCE_POINT_WIDTH_MISMATCH",
                message: `Reference point "${refName}" has mismatched bus widths (found ${width}, expected ${firstWidth})`,
                deviceId,
                pinName: member ? this.netLabelPin(member) : undefined,
              });
            }
          }
        }
      }
    }

    return {
      valid: errors.length === 0,
      errors,
      warnings,
    };
  }

  // === Serialization ===

  /**
   * Serialize the runtime state
   */
  serialize(options?: SerializeOptions): SerializedRuntime {
    const includeState = options?.includeState ?? false;
    const devices = [];

    for (const [deviceId, device] of this.devices) {
      const entry: SerializedRuntime["devices"][0] = {
        id: deviceId,
        type: device.type,
        config: Object.fromEntries(device.context.config),
        pinConfig: Object.fromEntries(device.context.pinConfig),
      };

      if (includeState) {
        entry.state = {
          input: Object.fromEntries(device.context.input),
          output: Object.fromEntries(device.context.output),
          state: Object.fromEntries(
            Array.from(device.context.state).filter(([key]) => !isTransientStateKey(key))
          ),
        };
      }

      devices.push(entry);
    }

    const result: SerializedRuntime = {
      nextDeviceId: this.nextDeviceId,
      devices,
      connections: this.getConnections(),
    };

    if (includeState) {
      result.tickCount = this.tickCount;
    }

    return result;
  }

  /**
   * Serialize to JSON string
   */
  toJSON(options?: SerializeOptions): string {
    return JSON.stringify(this.serialize(options), null, 2);
  }
}
