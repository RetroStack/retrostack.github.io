/** @jest-environment jsdom */

/**
 * The ghost of a device that is about to be placed.
 *
 * The dashed frame is sized from the layout of the type's initial config,
 * and the device inside it was drawn from an empty config, by whatever its
 * drawing falls back to. For a ROM and a RAM the two were not the same: the
 * ghost showed eight data pins in a frame sized for four, and the device
 * that was then placed had four.
 */
import { render } from "@testing-library/react";
import { DevicePlacementPreview } from "@/tools/logic/components/interaction/DevicePlacementPreview";
import { DEVICE_INDEX, getInitialLayout } from "@/tools/logic/lib/devices";

beforeAll(() => {
  Object.defineProperty(SVGElement.prototype, "getBBox", { configurable: true, value: () => ({ x: 0, y: 0, width: 40, height: 12 }) });
});

describe.each(["ROM", "RAM"] as const)("the ghost of a %s", (type) => {
  it("shows the data pins of the device that will be placed", () => {
    const { container } = render(
      <svg>
        <DevicePlacementPreview deviceType={type} position={{ x: 200, y: 200 }} />
      </svg>,
    );
    const drawn = [...container.querySelectorAll("text")].map((label) => label.textContent ?? "").filter((label) => /^Q\d$/.test(label));
    const placed = Object.keys(getInitialLayout(DEVICE_INDEX[type]).pins).filter((name) => /^Q\d$/.test(name));

    expect(placed).toEqual(["Q0", "Q1", "Q2", "Q3"]);
    expect(drawn).toEqual(placed);
  });
});
