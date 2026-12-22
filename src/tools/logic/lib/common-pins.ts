import type { PinConfigInfo } from "@/tools/logic/lib/types";

/**
 * The pins every one of several devices has, by name and direction, in the
 * first device's order: each as it is on every device, in the devices' order.
 *
 * Devices of one type need not have the same pins: an AND with four inputs
 * and one with two are both an AND. The batch rows listed the first device's
 * pins and wrote each toggle to all the devices, so what was offered went by
 * the order of the selection, and an option set on IN3 was stored on the
 * gate that has no IN3, to appear when that gate was widened.
 */
export function pinsOnEveryDevice(perDevice: ReadonlyArray<readonly PinConfigInfo[] | undefined>): PinConfigInfo[][] {
  const [first, ...others] = perDevice;
  if (!first) return [];
  const common: PinConfigInfo[][] = [];
  for (const pin of first) {
    const onOthers = others.map((pins) => pins?.find((other) => other.pinName === pin.pinName && other.direction === pin.direction));
    if (onOthers.every((other): other is PinConfigInfo => other !== undefined)) common.push([pin, ...onOthers]);
  }
  return common;
}
