import { fireEvent, render, screen } from "@testing-library/react";
import { ChipVisualizer } from "@/tools/gal/components/visualizer/ChipVisualizer";
import { compile } from "@/tools/gal/lib/compiler/compile";
import { EXAMPLES } from "@/tools/gal/lib/examples";
import { getChipConfig, PIN_TYPE_LABELS } from "@/tools/gal/lib/compiler/constants";
import type { CompileResult, GalType } from "@/tools/gal/lib/compiler/types";
import { PIN_COLORS, PIN_LEGEND } from "@/tools/gal/lib/pinColors";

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

  describe("the legend", () => {
    /** The legend's entries as [label, swatch colour], read from the page. */
    function legend(container: HTMLElement): [string, string][] {
      return [...container.querySelectorAll<HTMLElement>("[data-pin-legend] > div")].map((entry) => [
        entry.textContent ?? "",
        entry.querySelector("span")!.style.backgroundColor,
      ]);
    }
    /** A hex colour as jsdom reports a style's. */
    const rgb = (hex: string) => `rgb(${[1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16)).join(", ")})`;

    it("explains every kind of pin the diagram draws: OE and NC pins were drawn and not explained", () => {
      const { container } = renderChip();

      expect(legend(container).map(([label]) => label)).toEqual(PIN_LEGEND.map((entry) => entry.label));
      expect(PIN_LEGEND.map((entry) => entry.type).sort()).toEqual(Object.keys(PIN_COLORS).sort());
      // By the names the pin table gives them: the legend said "OE" for the pin the table calls "/OE".
      expect(PIN_LEGEND.map((entry) => entry.label)).toEqual(expect.arrayContaining(["/OE", "NC"]));
    });

    it("shows each kind in the colour its pins are drawn in", () => {
      // The 4-bit counter has a clock, an /OE, inputs, outputs, unused pins and both supplies.
      const counter = compile(EXAMPLES.find((example) => /Counter/i.test(example.name))!.code) as CompileResult;
      const { container } = renderChip(counter);
      const swatch = new Map(legend(container));
      const drawn = (pinNumber: number) => {
        const number = [...container.querySelectorAll("svg g")].find((group) => group.querySelector("text")?.textContent === String(pinNumber))!;
        return number.querySelector("rect")!.getAttribute("fill");
      };

      for (const pin of counter.pinInfo) {
        const entry = PIN_LEGEND.find((candidate) => candidate.type === pin.type)!;
        expect(drawn(pin.number)).toBe(PIN_COLORS[pin.type]);
        expect(swatch.get(entry.label)).toBe(rgb(PIN_COLORS[pin.type]));
      }
      expect(new Set(counter.pinInfo.map((pin) => pin.type))).toEqual(new Set(["CLOCK", "OE", "INPUT", "OUTPUT", "NC", "GND", "VCC"]));
    });
  });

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

  /*
   * The tooltip printed the compiler's values as it spells them ("Type:
   * OUTPUT", "Type: COMOUT") and called the polarity "Active" where the
   * Internals tab beside it says "Polarity".
   */
  it("describes a hovered output in words, and calls its polarity what the other tab calls it", () => {
    const { container } = renderChip();
    const output = RESULT.pinInfo.find((pin) => pin.type === "OUTPUT" && pin.olmcIndex !== undefined)!;
    const olmc = RESULT.olmcConfigs[output.olmcIndex!];

    for (const group of container.querySelectorAll("g")) {
      fireEvent.mouseEnter(group);
      if (screen.queryByText(new RegExp(`^Pin ${output.number}:`))) break;
      fireEvent.mouseLeave(group);
    }

    expect(screen.getByText("Type: Output")).toBeInTheDocument();
    const details = screen.getByText(new RegExp(`^OLMC ${output.olmcIndex}`)).textContent!;
    expect(details.split("\n")).toEqual(expect.arrayContaining([`Type: ${PIN_TYPE_LABELS[olmc.pinType]}`, `Polarity: ${olmc.active}`]));
    expect(details).not.toMatch(/Active:|COMOUT|TRIOUT|REGOUT/);
  });

  it("renders without pin information at all", () => {
    // A failed compile still leaves the tab reachable.
    const { container } = render(
      <ChipVisualizer galType="GAL16V8" pinInfo={[]} olmcConfigs={[]} />
    );
    expect(container.querySelector("svg")).toBeInTheDocument();
  });
});
