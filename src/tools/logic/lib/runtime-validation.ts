/**
 * What is wrong with a circuit as it is wired, or worth saying about it: the
 * checks behind `LogicRuntime.validate()`. They read the runtime's graph
 * through a view of it and change nothing.
 */
import {
  getPinWidth,
  type CompositePin,
  type DeviceId,
  type PinConfiguration,
  type PinName,
  type PinRef,
  type RegisteredDevice,
  type ValidationError,
  type ValidationResult,
  type ValidationWarning,
} from "@/tools/logic/lib/types";
import { busWidthMismatch, formatPin, refOf } from "@/tools/logic/lib/utils";

/** What validation reads of a runtime. The runtime hands these over; nothing here reaches further into it. */
export interface RuntimeGraph {
  devices: ReadonlyMap<DeviceId, RegisteredDevice>;
  /** Source pin -> the pins it drives. */
  connections: ReadonlyMap<PinRef, readonly CompositePin[]>;
  /** Target pin -> every source pin driving it. */
  reverseConnections: ReadonlyMap<PinRef, readonly CompositePin[]>;
  /** Reference name -> the reference points of that name, which are one net. */
  referencePointGroups: ReadonlyMap<string, ReadonlySet<DeviceId>>;
  /** A device's pins as its config has them now. */
  pinConfigurationOf(device: RegisteredDevice): PinConfiguration;
  countPinLoads(source: CompositePin): number;
  /** The pin with every pin its reference points make one with it. */
  netPinsOf(target: CompositePin): CompositePin[];
  netLabelPin(device: RegisteredDevice): PinName | undefined;
  netLabelName(device: RegisteredDevice): string | undefined;
  makePinRef(deviceId: DeviceId, pinName: PinName): PinRef;
  parsePinRef(pinRef: PinRef): [DeviceId, PinName];
}

/** Connection errors and warnings for the graph as it stands. */
export function validateGraph(graph: RuntimeGraph): ValidationResult {
  const errors: ValidationError[] = [];
  const warnings: ValidationWarning[] = [];

  // Track which pins have connections (as targets)
  const connectedInputs = new Set<PinRef>();

  // Check all connections for errors
  for (const [fromPinRef, targets] of graph.connections) {
    const [fromDeviceId, fromPinName] = graph.parsePinRef(fromPinRef);
    const fromDevice = graph.devices.get(fromDeviceId);
    if (!fromDevice) continue;

    const fromPinConfig = graph.pinConfigurationOf(fromDevice);
    const fromPinDef = fromPinConfig[fromPinName];
    if (!fromPinDef) continue;

    for (const to of targets) {
      const toDevice = graph.devices.get(to.deviceId);
      if (!toDevice) continue;

      const toPinConfig = graph.pinConfigurationOf(toDevice);
      const toPinDef = toPinConfig[to.pinName];
      if (!toPinDef) continue;

      const toPinRef = `${to.deviceId}-${to.pinName}` as PinRef;

      // Track connected pins
      if (toPinDef.direction === "input" || toPinDef.direction === "bidirectional") {
        connectedInputs.add(toPinRef);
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
          message: busWidthMismatch(formatPin(fromDeviceId, fromPinName, refOf(fromDevice)), fromWidth, formatPin(to.deviceId, to.pinName, refOf(toDevice)), toWidth),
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
  for (const [deviceId, device] of graph.devices) {
    const limit = device.definition.fanout;
    if (!limit || limit <= 0) continue; // 0 or absent means unlimited

    for (const [pinName, pinDef] of Object.entries(graph.pinConfigurationOf(device))) {
      if (pinDef.direction !== "output" && pinDef.direction !== "bidirectional") continue;

      const loads = graph.countPinLoads({ deviceId, pinName });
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
  for (const [deviceId, device] of graph.devices) {
    const pinConfiguration = graph.pinConfigurationOf(device);
    for (const [pinName, pinDef] of Object.entries(pinConfiguration)) {
      const pinRef = `${deviceId}-${pinName}` as PinRef;

      // Skip terminated pins - they are intentionally unconnected
      const pinOpts = device.context.pinConfig.get(pinName) ?? {};
      if (pinOpts.terminated) continue;

      if (pinDef.direction === "input") {
        if (!connectedInputs.has(pinRef) && !graph.reverseConnections.has(pinRef)) {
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
        const hasOutgoing = graph.connections.has(pinRef);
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
  for (const targetPinRef of graph.reverseConnections.keys()) {
    const [deviceId, pinName] = graph.parsePinRef(targetPinRef);
    const netPins = graph.netPinsOf({ deviceId, pinName });
    const first = netPins[0];
    const netRef = graph.makePinRef(first.deviceId, first.pinName);
    if (countedNets.has(netRef)) continue;
    countedNets.add(netRef);

    const strong = netPins
      .flatMap((netPin) => graph.reverseConnections.get(graph.makePinRef(netPin.deviceId, netPin.pinName)) ?? [])
      .filter((source) => {
        const role = graph.devices.get(source.deviceId)?.definition.role;
        return role?.kind !== "weak-driver" && role?.kind !== "net-label";
      });
    if (strong.length < 2) continue;
    // Open collector by the user's option on the pin, or by construction:
    // a 74LS05's outputs are, and the wired-AND the part exists for was
    // reported as a clash.
    const allOpenCollector = strong.every((source) => {
      const device = graph.devices.get(source.deviceId);
      if (!device) return false;
      if (device.context.pinConfig.get(source.pinName)?.openCollector === true) return true;
      const pinDef = graph.pinConfigurationOf(device)[source.pinName];
      return pinDef !== undefined && pinDef.direction !== "input" && pinDef.openCollector === true;
    });
    if (allOpenCollector) continue;
    const firstDevice = graph.devices.get(first.deviceId);
    const netName = netPins.length > 1 && firstDevice ? graph.netLabelName(firstDevice) : undefined;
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
  for (const [refName, group] of graph.referencePointGroups) {
    const groupArray = Array.from(group);

    // Check for orphan reference points (single reference point with no matching pair)
    if (groupArray.length === 1) {
      const deviceId = groupArray[0];
      const member = graph.devices.get(deviceId);
      warnings.push({
        type: "warning",
        code: "ORPHAN_REFERENCE_POINT",
        message: `Reference point "${refName}" has no matching pair`,
        deviceId,
        pinName: member ? graph.netLabelPin(member) : undefined,
      });
    }

    // Check for bus width mismatches within the same reference point group
    if (groupArray.length > 1) {
      const busWidths = new Map<DeviceId, number>();
      for (const deviceId of groupArray) {
        const device = graph.devices.get(deviceId);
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
            const member = graph.devices.get(deviceId);
            errors.push({
              type: "error",
              code: "REFERENCE_POINT_WIDTH_MISMATCH",
              message: `Reference point "${refName}" has mismatched bus widths (found ${width}, expected ${firstWidth})`,
              deviceId,
              pinName: member ? graph.netLabelPin(member) : undefined,
            });
          }
        }
      }
    }
  }

  // A sheet's inputs and outputs are columns of its test and the pins of the
  // device it becomes, both by label. Two with one label were one of each,
  // and the sheet said nothing until another sheet failed to load it.
  const ports: Array<[DeviceId, string]> = [];
  for (const [deviceId, device] of graph.devices) {
    const kind = device.definition.role?.kind;
    const label = device.context.config.get("label");
    if ((kind === "sheet-input" || kind === "sheet-output") && typeof label === "string") ports.push([deviceId, label]);
  }
  for (const [deviceId, label] of ports) {
    if (ports.some(([otherId, otherLabel]) => otherId !== deviceId && otherLabel === label)) {
      warnings.push({
        type: "warning",
        code: "DUPLICATE_PORT_LABEL",
        message: `Two sheet ports are labelled ${JSON.stringify(label)}; each needs a label of its own.`,
        deviceId,
      });
    }
  }

  return {
    valid: errors.length === 0,
    errors,
    warnings,
  };
}
