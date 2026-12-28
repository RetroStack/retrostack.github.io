/**
 * Which devices the catalogue says can be clicked.
 *
 * It was told from a device's category: "switches" and "sources" could be
 * clicked and nothing else. A DIP Switch is among the inputs and takes a
 * click on each of its switches; VCC and GND are sources and ignore one. For
 * those three an agent reading the catalogue was told the opposite of what
 * `logic_click_device` does.
 *
 * So each device is asked here: one copy of it is clicked and another is
 * only computed again, and a device a click does something to is one where
 * the two then differ.
 */
import { describeType } from "@/tools/logic/lib/agent/logic/describe";
import { DEVICE_INDEX } from "@/tools/logic/lib/devices/index";
import { LogicRuntime } from "@/tools/logic/lib/LogicRuntime";
import type { DeviceId } from "@/tools/logic/lib/types";

/** The parts of a device a click can name; a DIP Switch's first switch is sw0. */
const TARGETS = [undefined, "sw0"];

/** A device placed, settled, then clicked or only computed again, and what it is left as. */
function after(type: string, act: (runtime: LogicRuntime, id: DeviceId) => void): string {
  const runtime = new LogicRuntime();
  const id = runtime.addDevice(type);
  runtime.loop();
  act(runtime, id);
  runtime.loop();
  runtime.loop();
  return JSON.stringify(runtime.serialize({ includeState: true }).devices);
}

const respondsToClick = (type: string): boolean => {
  const computedAgain = after(type, (runtime, id) => runtime.refreshDevice(id));
  return TARGETS.some((target) => after(type, (runtime, id) => runtime.triggerClick(id, target)) !== computedAgain);
};

const saysClickable = (type: string): boolean => (describeType(type, DEVICE_INDEX[type], true) as { clickable?: boolean }).clickable === true;

describe("the catalogue's clickable", () => {
  const types = Object.keys(DEVICE_INDEX);
  // The two random generators would differ from one run to the next by themselves.
  beforeAll(() => jest.spyOn(Math, "random").mockReturnValue(0.25));
  afterAll(() => jest.restoreAllMocks());

  it("is asked of every device", () => {
    expect(types.length).toBeGreaterThan(250);
  });

  it("is said of exactly the devices a click does something to", () => {
    const clicked = types.filter(respondsToClick).sort();

    expect(types.filter(saysClickable).sort()).toEqual(clicked);
    expect(clicked).toEqual(["DIP_SWITCH", "PUSH_BUTTON", "SPDT_SWITCH", "SPST_SWITCH", "VALUE_TOGGLE"]);
  });

  it("is said of a DIP Switch, and not of VCC or GND", () => {
    expect(["DIP_SWITCH", "VCC", "GND"].map(saysClickable)).toEqual([true, false, false]);
  });
});
