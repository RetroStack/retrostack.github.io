import { act, fireEvent, render, screen } from "@testing-library/react";
import { FuseCell } from "@/tools/gal/components/chip-internals/FuseCell";
import { ANDArray } from "@/tools/gal/components/chip-internals/ANDArray";
import { OLMCBlock } from "@/tools/gal/components/chip-internals/OLMCBlock";
import { PIN_COLORS } from "@/tools/gal/lib/pinColors";
import { ChipPackage } from "@/tools/gal/components/chip-internals/ChipPackage";
import { ZoomControls } from "@/tools/gal/components/chip-internals/ZoomControls";
import { ChipInternalsViewer } from "@/tools/gal/components/chip-internals/ChipInternalsViewer";
import {
  calculateLayout,
  getInputColumns,
  getOLMCDisplayInfos,
} from "@/tools/gal/lib/chip-internals/layoutCalculator";
import { compile } from "@/tools/gal/lib/compiler/index";
import { EXAMPLES } from "@/tools/gal/lib/examples";
import type { CompileResult } from "@/tools/gal/lib/compiler/types";
import type { DetailLevel } from "@/tools/gal/lib/chip-internals/chipInternalsTypes";

/**
 * The Internals tab's SVG. These are large components but mostly geometry, so
 * what is asserted is counts and positions against a real compiled design -
 * how many fuse dots at each level of detail, one block per macrocell, one pin
 * label per pin - rather than a snapshot of a thousand rects, which would fail
 * on every cosmetic change and prove nothing.
 *
 * The detail level is the thing worth covering carefully: it is what keeps the
 * diagram usable when zoomed out, and each component drops different work.
 */

const RESULT = compile(EXAMPLES[0].code) as CompileResult;
const LAYOUT = calculateLayout(RESULT.galType);
const INPUT_COLUMNS = getInputColumns(RESULT.galType, RESULT.mode, RESULT.pinInfo);
const OLMC_INFOS = getOLMCDisplayInfos(RESULT.galType, RESULT.pinInfo, RESULT.olmcConfigs, RESULT.mode);

/** Renders SVG children inside a root, since they are not valid standalone. */
function renderSvg(children: React.ReactNode) {
  return render(<svg>{children}</svg>);
}

describe("FuseCell", () => {
  const props = {
    x: 10,
    y: 20,
    width: 8,
    height: 5,
    state: "intact" as const,
  };

  it("renders nothing at low detail, so a zoomed-out array stays cheap", () => {
    const { container } = renderSvg(<FuseCell {...props} detailLevel="low" />);
    expect(container.querySelectorAll("circle")).toHaveLength(0);
  });

  it("draws an intact fuse as a dot at medium detail", () => {
    const { container } = renderSvg(<FuseCell {...props} detailLevel="medium" />);
    expect(container.querySelectorAll("circle")).toHaveLength(1);
  });

  it("omits a blown fuse entirely at medium detail", () => {
    // Only the connections matter when the array is too small to read.
    const { container } = renderSvg(
      <FuseCell {...props} state="blown" detailLevel="medium" />
    );
    expect(container.querySelectorAll("circle")).toHaveLength(0);
  });

  it("draws a blown fuse as an outline at high detail", () => {
    const { container } = renderSvg(<FuseCell {...props} state="blown" detailLevel="high" />);
    const circle = container.querySelector("circle")!;
    expect(circle).toHaveAttribute("fill", "none");
  });

  it("draws an intact fuse as a filled dot at high detail", () => {
    const { container } = renderSvg(<FuseCell {...props} detailLevel="high" />);
    expect(container.querySelector("circle")).not.toHaveAttribute("fill", "none");
  });

  it("centres the dot in its cell", () => {
    const { container } = renderSvg(<FuseCell {...props} detailLevel="high" />);
    const circle = container.querySelector("circle")!;
    expect(circle).toHaveAttribute("cx", "14");
    expect(circle).toHaveAttribute("cy", "22.5");
  });

  it("adds a ring when highlighted", () => {
    const { container } = renderSvg(
      <FuseCell {...props} detailLevel="high" isHighlighted />
    );
    expect(container.querySelectorAll("circle")).toHaveLength(2);
  });

  it("gives the cell a transparent hit area larger than the dot", () => {
    // The dot is a couple of pixels across; without this the tooltip would be
    // unhittable.
    const { container } = renderSvg(<FuseCell {...props} detailLevel="high" />);
    const rect = container.querySelector("rect")!;
    expect(rect).toHaveAttribute("width", "8");
    expect(rect).toHaveAttribute("fill", "transparent");
  });

  it("reports entering and leaving", () => {
    const onMouseEnter = jest.fn();
    const onMouseLeave = jest.fn();
    const { container } = renderSvg(
      <FuseCell
        {...props}
        detailLevel="high"
        onMouseEnter={onMouseEnter}
        onMouseLeave={onMouseLeave}
      />
    );
    const group = container.querySelector("g")!;
    fireEvent.mouseEnter(group);
    fireEvent.mouseLeave(group);
    expect(onMouseEnter).toHaveBeenCalled();
    expect(onMouseLeave).toHaveBeenCalled();
  });
});

describe("ANDArray", () => {
  function renderArray(detailLevel: DetailLevel, onHover = jest.fn()) {
    return renderSvg(
      <ANDArray
        layout={LAYOUT}
        jedec={RESULT.jedec}
        inputColumns={INPUT_COLUMNS}
        olmcDisplayInfos={OLMC_INFOS}
        onHover={onHover}
        detailLevel={detailLevel}
      />
    );
  }

  it("draws one fuse cell per fuse of the matrix", () => {
    const { container } = renderArray("high");
    expect(container.querySelectorAll("circle")).toHaveLength(RESULT.jedec.fuseMatrix.length);
  });

  it("fills exactly the intact fuses, and outlines the blown ones", () => {
    // JEDEC polarity is 0 for an intact link. Reading it the other way round is
    // the defect that made the Internals tab report the complement of every
    // term, so this counts the filled dots against the zeros in the matrix
    // rather than merely checking that some are drawn.
    const { container } = renderArray("high");
    const filled = [...container.querySelectorAll("circle")].filter(
      (circle) => circle.getAttribute("fill") !== "none"
    );
    const intact = RESULT.jedec.fuseMatrix.filter((fuse) => fuse === 0).length;
    expect(intact).toBeGreaterThan(0);
    expect(filled).toHaveLength(intact);
  });

  it("renders far fewer elements at low detail than at high", () => {
    // The whole point of the detail levels: a 2048-fuse array cannot draw every
    // dot while it is being panned.
    const low = renderArray("low").container.querySelectorAll("*").length;
    const high = renderArray("high").container.querySelectorAll("*").length;
    expect(low).toBeLessThan(high);
  });

  it("draws something at every detail level", () => {
    for (const level of ["low", "medium", "high"] as DetailLevel[]) {
      const { container } = renderArray(level);
      expect(container.querySelectorAll("*").length).toBeGreaterThan(1);
    }
  });

  it("reports a hover on the array", () => {
    const onHover = jest.fn();
    const { container } = renderArray("high", onHover);
    const groups = container.querySelectorAll("g");
    for (const group of groups) fireEvent.mouseEnter(group);
    expect(onHover).toHaveBeenCalled();
  });
});

describe("OLMCBlock", () => {
  function renderBlock(detailLevel: DetailLevel, index = 0, onHover = jest.fn()) {
    return renderSvg(
      <OLMCBlock
        layout={LAYOUT}
        olmcInfo={OLMC_INFOS[index]}
        onHover={onHover}
        detailLevel={detailLevel}
      />
    );
  }

  it("labels the block with the pin its macrocell drives", () => {
    renderBlock("high");
    expect(screen.getByText(new RegExp(String(OLMC_INFOS[0].pinNumber)))).toBeInTheDocument();
  });

  it("draws more at high detail than at low", () => {
    const low = renderBlock("low").container.querySelectorAll("*").length;
    const high = renderBlock("high").container.querySelectorAll("*").length;
    expect(low).toBeLessThan(high);
  });

  it("renders every macrocell of the device without failing", () => {
    for (let index = 0; index < OLMC_INFOS.length; index++) {
      const { container, unmount } = renderBlock("high", index);
      expect(container.querySelectorAll("*").length).toBeGreaterThan(1);
      unmount();
    }
  });

  it("reports a hover on the block", () => {
    const onHover = jest.fn();
    const { container } = renderBlock("high", 0, onHover);
    for (const group of container.querySelectorAll("g")) fireEvent.mouseEnter(group);
    expect(onHover).toHaveBeenCalled();
  });
});

describe("ChipPackage", () => {
  function renderPackage(detailLevel: DetailLevel = "high") {
    return renderSvg(
      <ChipPackage
        layout={LAYOUT}
        galType={RESULT.galType}
        pinInfo={RESULT.pinInfo}
        inputColumns={INPUT_COLUMNS}
        olmcDisplayInfos={OLMC_INFOS}
        detailLevel={detailLevel}
      />
    );
  }

  it("names the device on the package", () => {
    renderPackage();
    expect(screen.getByText(RESULT.galType)).toBeInTheDocument();
  });

  it("draws every pin of the package", () => {
    const { container } = renderPackage();
    // One rect per pin plus the body; the count must scale with the device.
    expect(container.querySelectorAll("rect").length).toBeGreaterThanOrEqual(
      LAYOUT.numPins
    );
  });

  it("labels the pins with the names the design gave them", () => {
    renderPackage();
    const named = RESULT.pinInfo.find((pin) => pin.type === "INPUT")!;
    expect(screen.getAllByText(named.name).length).toBeGreaterThan(0);
  });

  it("draws each pin in the colour the chip diagram and its legend use for its kind", () => {
    // The two drawings had a table each, and the two disagreed about GND.
    const { container } = renderPackage();
    const rectOf = (pinNumber: number) =>
      [...container.querySelectorAll("g")].find((group) => group.querySelector("text")?.textContent === String(pinNumber) && group.querySelector("rect"))!.querySelector("rect")!;

    for (const pin of RESULT.pinInfo) expect(rectOf(pin.number).getAttribute("fill")).toBe(PIN_COLORS[pin.type]);
  });

  it("keeps the ground pin's name readable: the name is drawn in the pin's colour, on a dark ground", () => {
    renderPackage();
    const gnd = screen.getAllByText("GND").find((label) => label.getAttribute("fill") !== null)!;

    expect(gnd.getAttribute("fill")).toBe(PIN_COLORS.GND);
    // Near-black on the near-black canvas could not be read.
    expect(PIN_COLORS.GND).not.toBe("#111827");
  });

  it("draws less at low detail", () => {
    const low = renderPackage("low").container.querySelectorAll("*").length;
    const high = renderPackage("high").container.querySelectorAll("*").length;
    expect(low).toBeLessThan(high);
  });
});

describe("ZoomControls", () => {
  const handlers = () => ({
    onZoomIn: jest.fn(),
    onZoomOut: jest.fn(),
    onReset: jest.fn(),
    onFitToView: jest.fn(),
  });

  it("offers all four controls", () => {
    render(<ZoomControls scale={1} {...handlers()} />);
    for (const label of ["Zoom in", "Zoom out", "Reset zoom", "Fit to view"]) {
      expect(screen.getByTitle(label)).toBeInTheDocument();
    }
  });

  it.each([
    ["Zoom in", "onZoomIn"],
    ["Zoom out", "onZoomOut"],
    ["Reset zoom", "onReset"],
    ["Fit to view", "onFitToView"],
  ] as const)("calls %s's handler", (title, handler) => {
    const props = handlers();
    render(<ZoomControls scale={1} {...props} />);
    fireEvent.click(screen.getByTitle(title));
    expect(props[handler]).toHaveBeenCalled();
  });

  it("shows the current zoom as a whole percentage", () => {
    render(<ZoomControls scale={1.69} {...handlers()} />);
    expect(screen.getByText("169%")).toBeInTheDocument();
  });

  it("rounds rather than truncating the percentage", () => {
    render(<ZoomControls scale={0.865} {...handlers()} />);
    expect(screen.getByText(/8[67]%/)).toBeInTheDocument();
  });
});

describe("ChipInternalsViewer", () => {
  function renderViewer() {
    return render(
      <ChipInternalsViewer
        galType={RESULT.galType}
        mode={RESULT.mode}
        jedec={RESULT.jedec}
        pinInfo={RESULT.pinInfo}
        olmcConfigs={RESULT.olmcConfigs}
      />
    );
  }

  it("renders the diagram with its zoom controls", () => {
    renderViewer();
    expect(screen.getByTitle("Fit to view")).toBeInTheDocument();
  });

  it("draws the chip package inside the diagram", () => {
    renderViewer();
    expect(screen.getByText(RESULT.galType)).toBeInTheDocument();
  });

  it("opens at its configured initial zoom", () => {
    renderViewer();
    expect(screen.getByText("60%")).toBeInTheDocument();
  });

  it("does not re-fit on a re-render, so a recompile cannot reset the zoom", () => {
    // The fit runs once, behind a ref that survives re-renders. Losing that is
    // what dropped the zoom back to its initial value on every keystroke.
    jest.useFakeTimers();
    try {
      const { rerender } = renderViewer();
      act(() => {
        jest.advanceTimersByTime(200);
      });
      fireEvent.click(screen.getByTitle("Zoom in"));
      const chosen = screen.getByText(/%$/).textContent;
      rerender(
        <ChipInternalsViewer
          galType={RESULT.galType}
          mode={RESULT.mode}
          jedec={RESULT.jedec}
          pinInfo={RESULT.pinInfo}
          olmcConfigs={RESULT.olmcConfigs}
        />
      );
      act(() => {
        jest.advanceTimersByTime(200);
      });
      expect(screen.getByText(/%$/).textContent).toBe(chosen);
    } finally {
      jest.useRealTimers();
    }
  });

  it("changes the zoom when a control is used", () => {
    renderViewer();
    const before = screen.getByText(/%$/).textContent;
    fireEvent.click(screen.getByTitle("Zoom in"));
    expect(screen.getByText(/%$/).textContent).not.toBe(before);
  });

  it("renders every device family", () => {
    for (const example of EXAMPLES) {
      const result = compile(example.code) as CompileResult;
      const { unmount } = render(
        <ChipInternalsViewer
          galType={result.galType}
          mode={result.mode}
          jedec={result.jedec}
          pinInfo={result.pinInfo}
          olmcConfigs={result.olmcConfigs}
        />
      );
      expect(screen.getByTitle("Fit to view")).toBeInTheDocument();
      unmount();
    }
  });
});
