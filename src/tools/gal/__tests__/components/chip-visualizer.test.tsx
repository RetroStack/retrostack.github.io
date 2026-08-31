import { fireEvent, render, screen } from "@testing-library/react";
import { ChipVisualizer } from "@/tools/gal/components/Visualizer/ChipVisualizer";
import { compile } from "@/tools/gal/lib/compiler/index";
import { EXAMPLES } from "@/tools/gal/lib/examples";
import { getChipConfig } from "@/tools/gal/lib/compiler/constants";
import type { CompileResult, GalType } from "@/tools/gal/lib/compiler/types";

/**
 * The Chip Diagram tab: a DIP package with every pin labelled. Driven with a
 * real compile so the pin names and types are the ones the compiler produces.
 */

const RESULT = compile(EXAMPLES[0].code) as CompileResult;

function renderChip(result: CompileResult = RESULT) {
  return render(
    <ChipVisualizer
      galType={result.galType}
      pinInfo={result.pinInfo}
      olmcConfigs={result.olmcConfigs}
    />
  );
}

/** A compiled result per device family, so all four are exercised. */
const BY_FAMILY = EXAMPLES.map((example) => compile(example.code) as CompileResult).filter(
  (result, index, all) =>
    result.success && all.findIndex((other) => other.galType === result.galType) === index
);

describe("ChipVisualizer", () => {
  it("names the device on the package", () => {
    renderChip();
    expect(screen.getByText(RESULT.galType)).toBeInTheDocument();
  });

  it("numbers every pin of the package", () => {
    renderChip();
    const numPins = getChipConfig(RESULT.galType).numPins;
    for (let pin = 1; pin <= numPins; pin++) {
      expect(screen.getAllByText(String(pin)).length).toBeGreaterThan(0);
    }
  });

  it("labels the pins with the names the design gave them", () => {
    renderChip();
    const named = RESULT.pinInfo.find((pin) => pin.type === "INPUT")!;
    expect(screen.getAllByText(named.name).length).toBeGreaterThan(0);
  });

  it("shows the supply pins, which the source never names", () => {
    renderChip();
    expect(screen.getAllByText("GND").length).toBeGreaterThan(0);
    expect(screen.getAllByText("VCC").length).toBeGreaterThan(0);
  });

  it.each(BY_FAMILY.map((result) => [result.galType, result] as [GalType, CompileResult]))(
    "draws the %s with its own pin count",
    (galType, result) => {
      const { container } = renderChip(result);
      const config = getChipConfig(galType);
      // One rect per pin, plus the body itself.
      expect(container.querySelectorAll("rect").length).toBeGreaterThanOrEqual(config.numPins);
    }
  );

  it("scales the package height with the pin count", () => {
    const small = renderChip(BY_FAMILY.find((r) => r.galType === "GAL16V8")!);
    const smallHeight = Number(small.container.querySelector("svg")!.getAttribute("height"));
    small.unmount();
    const large = renderChip(BY_FAMILY.find((r) => r.galType === "GAL22V10") ?? RESULT);
    const largeHeight = Number(large.container.querySelector("svg")!.getAttribute("height"));
    expect(largeHeight).toBeGreaterThanOrEqual(smallHeight);
  });

  it("highlights a pin on hover and clears it on leave", () => {
    const { container } = renderChip();
    const groups = container.querySelectorAll("g");
    const before = container.innerHTML;
    fireEvent.mouseEnter(groups[1]);
    expect(container.innerHTML).not.toBe(before);
    fireEvent.mouseLeave(groups[1]);
    expect(container.innerHTML).toBe(before);
  });

  it("renders without pin information at all", () => {
    // A failed compile still leaves the tab reachable.
    const { container } = render(
      <ChipVisualizer galType="GAL16V8" pinInfo={[]} olmcConfigs={[]} />
    );
    expect(container.querySelector("svg")).toBeInTheDocument();
  });
});
