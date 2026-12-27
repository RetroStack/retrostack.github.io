/**
 * What is at a wire's end, in the words the Properties panel uses.
 */

import type { DeviceId, JunctionId, WireSegment } from "@/tools/logic/lib/types";
import { formatDeviceId } from "@/tools/logic/lib/utils";

/**
 * What is at the other end of a wire that meets `junctionId`: a pin as the
 * wire's own properties name it ("D0 (U1)-OUT"), another junction's id, or
 * an open end.
 */
export function farEndLabel(wire: WireSegment, junctionId: JunctionId, refOf: (deviceId: DeviceId) => string | undefined): string {
  // The far end is the one that is not this junction. A wire that leaves
  // and comes back to it has the junction at both.
  const leavesHere = wire.fromJunction === junctionId;
  const pin = leavesHere ? wire.toPin : wire.fromPin;
  if (pin) return `${formatDeviceId(pin.deviceId, refOf(pin.deviceId as DeviceId))}-${pin.pinName}`;
  return (leavesHere ? wire.toJunction : wire.fromJunction) ?? "Open end";
}
