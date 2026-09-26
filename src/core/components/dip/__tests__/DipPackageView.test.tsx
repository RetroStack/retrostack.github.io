import { render } from "@testing-library/react";
import { DipPackageView, dipPinTableFromNames } from "../DipPackageView";

const NAMES_14 = ["1A", "1B", "1Y", "2A", "2B", "2Y", "GND", "3Y", "3A", "3B", "4Y", "4A", "4B", "VCC"];

describe("dipPinTableFromNames", () => {
  it("maps a datasheet pinout list to numbered pins", () => {
    const table = dipPinTableFromNames(14, NAMES_14);
    expect(table.pinCount).toBe(14);
    expect(table.pins).toHaveLength(14);
    expect(table.pins[0]).toEqual({ number: 1, name: "1A" });
    expect(table.pins[13]).toEqual({ number: 14, name: "VCC" });
  });

  it("tolerates a name list shorter than the pin count", () => {
    const table = dipPinTableFromNames(16, NAMES_14);
    expect(table.pinCount).toBe(16);
    expect(table.pins).toHaveLength(14);
  });
});

describe("DipPackageView", () => {
  it("renders every pin with DIP numbering - down the left, up the right", () => {
    const { container } = render(<DipPackageView table={dipPinTableFromNames(14, NAMES_14)} label="74LS00" />);

    const groups = container.querySelectorAll("g[data-pin]");
    expect(groups).toHaveLength(14);

    const yOf = (pin: number) => {
      const text = container.querySelector(`g[data-pin="${pin}"] text`)!;
      return Number(text.getAttribute("y"));
    };
    // Pin 1 sits at the top of the left column, pin 7 at its bottom.
    expect(yOf(1)).toBeLessThan(yOf(7));
    // Pin 14 tops the right column and shares pin 1's row; pin 8 sits at its bottom.
    expect(yOf(14)).toBe(yOf(1));
    expect(yOf(8)).toBe(yOf(7));
  });

  it("classifies ground and power pins for styling", () => {
    const { container } = render(<DipPackageView table={dipPinTableFromNames(14, NAMES_14)} />);

    expect(container.querySelector('g[data-pin="7"]')).toHaveClass("dip-pin-ground");
    expect(container.querySelector('g[data-pin="14"]')).toHaveClass("dip-pin-power");
    expect(container.querySelector('g[data-pin="1"]')).toHaveClass("dip-pin-signal");
  });

  it("labels the package accessibly and prints the part on the body", () => {
    const { container, getByRole } = render(
      <DipPackageView table={dipPinTableFromNames(14, NAMES_14)} label="74LS00" />,
    );

    expect(getByRole("img", { name: "74LS00" })).toBeInTheDocument();
    const texts = Array.from(container.querySelectorAll("text")).map((t) => t.textContent);
    expect(texts).toContain("74LS00");
    expect(texts).toContain("GND");
    expect(texts).toContain("VCC");
  });

  it("omits names and numbers for thumbnail rendering", () => {
    const { container } = render(
      <DipPackageView table={dipPinTableFromNames(14, NAMES_14)} showPinNames={false} showPinNumbers={false} />,
    );

    expect(container.querySelectorAll("text")).toHaveLength(0);
    expect(container.querySelectorAll("g[data-pin]")).toHaveLength(14);
  });
});

describe("DipPackageView annotations", () => {
  const widthOf = (container: HTMLElement) =>
    Number(container.querySelector("svg")!.getAttribute("viewBox")!.split(" ")[2]);

  it("draws nothing extra and keeps its width when no pin is annotated", () => {
    const { container } = render(<DipPackageView table={dipPinTableFromNames(14, NAMES_14)} />);

    expect(container.querySelectorAll("[data-mark]")).toHaveLength(0);
    expect(widthOf(container)).toBe(232);
  });

  it("marks a pin that has to be tied off, and prints where to tie it", () => {
    const { container } = render(
      <DipPackageView
        table={dipPinTableFromNames(14, NAMES_14)}
        annotations={new Map([[3, { mark: "tie-gnd" as const, note: "▼ GND" }]])}
      />,
    );

    expect(container.querySelector('g[data-pin="3"]')).toHaveAttribute("data-mark", "tie-gnd");
    const texts = Array.from(container.querySelectorAll("text")).map((t) => t.textContent);
    expect(texts).toContain("▼ GND");
  });

  it("marks a pin that has to be cut, and prints what the board carries there", () => {
    const { container } = render(
      <DipPackageView
        table={dipPinTableFromNames(14, NAMES_14)}
        annotations={new Map([[5, { mark: "cut" as const, note: "PGM" }]])}
      />,
    );

    expect(container.querySelector('g[data-pin="5"]')).toHaveAttribute("data-mark", "cut");
    expect(Array.from(container.querySelectorAll("text")).map((t) => t.textContent)).toContain("PGM");
  });

  it("rings a pin hanging outside the socket without widening the drawing", () => {
    const { container } = render(
      <DipPackageView
        table={dipPinTableFromNames(14, NAMES_14)}
        annotations={new Map([[1, { mark: "outside" as const }]])}
      />,
    );

    expect(container.querySelector('g[data-pin="1"]')).toHaveAttribute("data-mark", "outside");
    // A mark alone costs no width - only a note needs a column to print in.
    expect(widthOf(container)).toBe(232);
  });

  it("widens the drawing only when a note needs a column", () => {
    const { container } = render(
      <DipPackageView
        table={dipPinTableFromNames(14, NAMES_14)}
        annotations={new Map([[5, { mark: "cut" as const, note: "PGM" }]])}
      />,
    );

    expect(widthOf(container)).toBe(232 + 2 * 52);
  });
});
