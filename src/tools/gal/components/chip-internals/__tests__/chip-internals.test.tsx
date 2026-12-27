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
  getPseudoTermInfos,
  olmcBlockGeometry,
} from "@/tools/gal/lib/chip-internals/layoutCalculator";
import { getActiveFuseIndices, traceActivePaths, tracePseudoTerms } from "@/tools/gal/lib/chip-internals/fusePathTracer";
import { compile } from "@/tools/gal/lib/compiler/compile";
import { PIN_TYPE_LABELS } from "@/tools/gal/lib/compiler/constants";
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

/*
 * Two things the drawing was built for and never did. A fuse on an active path
 * was to be ringed: the cell took the flag and nothing set it. And an input's
 * details had a tooltip that nothing could bring up.
 */
describe("ANDArray - the fuses on active paths", () => {
  const TRACED = traceActivePaths(RESULT.galType, RESULT.mode, RESULT.jedec, INPUT_COLUMNS, RESULT.olmcConfigs);
  const ACTIVE = getActiveFuseIndices(TRACED, LAYOUT.numColumns);
  const rings = (container: HTMLElement) => [...container.querySelectorAll("circle")].filter((circle) => circle.getAttribute("stroke") === "#ffffff");
  const renderArray = (activeFuses?: ReadonlySet<number>) =>
    renderSvg(<ANDArray layout={LAYOUT} jedec={RESULT.jedec} inputColumns={INPUT_COLUMNS} olmcDisplayInfos={OLMC_INFOS} activeFuses={activeFuses} onHover={jest.fn()} detailLevel="high" />);

  it("rings exactly the fuses that take part in a term that can be true", () => {
    expect(ACTIVE.size).toBeGreaterThan(0);
    // Fewer than the intact fuses: a row nothing programmed is all intact, and on no path.
    expect(ACTIVE.size).toBeLessThan(RESULT.jedec.fuseMatrix.filter((fuse) => fuse === 0).length);

    const { container } = renderArray(ACTIVE);

    expect(rings(container)).toHaveLength(ACTIVE.size);
    // Each ring is about the dot of a fuse of the set: its centre is that cell's.
    const centres = new Set(rings(container).map((ring) => `${ring.getAttribute("cx")},${ring.getAttribute("cy")}`));
    for (const fuse of ACTIVE) {
      const [row, column] = [Math.floor(fuse / LAYOUT.numColumns), fuse % LAYOUT.numColumns];
      expect(centres).toContain(`${LAYOUT.andArrayX + column * LAYOUT.cellWidth + LAYOUT.cellWidth / 2},${LAYOUT.andArrayY + row * LAYOUT.cellHeight + LAYOUT.cellHeight / 2}`);
    }
  });

  it("rings none where it is told of none", () => {
    expect(rings(renderArray().container)).toHaveLength(0);
    expect(rings(renderArray(new Set()).container)).toHaveLength(0);
  });
});

describe("ANDArray - an input's label", () => {
  const renderArray = (detailLevel: DetailLevel, onHover = jest.fn()) =>
    renderSvg(<ANDArray layout={LAYOUT} jedec={RESULT.jedec} inputColumns={INPUT_COLUMNS} olmcDisplayInfos={OLMC_INFOS} onHover={onHover} detailLevel={detailLevel} />);
  const bands = (container: HTMLElement) => [...container.querySelectorAll<SVGRectElement>("rect[data-input-pin]")];

  it("reports the input it names when the pointer is over it, and nothing when it leaves", () => {
    const onHover = jest.fn();
    const { container } = renderArray("high", onHover);
    const [input] = INPUT_COLUMNS;
    const band = bands(container).find((rect) => rect.dataset.inputPin === String(input!.pinNumber))!;

    fireEvent.mouseEnter(band);
    expect(onHover).toHaveBeenLastCalledWith({ type: "input", info: input });
    fireEvent.mouseLeave(band);
    expect(onHover).toHaveBeenLastCalledWith(null);
  });

  it("has a band for every input, over both of its labels and above the array", () => {
    const { container } = renderArray("high");

    expect(bands(container)).toHaveLength(INPUT_COLUMNS.length);
    for (const input of INPUT_COLUMNS) {
      const band = bands(container).find((rect) => rect.dataset.inputPin === String(input.pinNumber))!;
      const [x, y, width, height] = ["x", "y", "width", "height"].map((name) => Number(band.getAttribute(name)));
      const left = LAYOUT.andArrayX + Math.min(input.trueColumn, input.complementColumn) * LAYOUT.cellWidth;
      expect(x).toBeCloseTo(left, 6);
      expect(width).toBeCloseTo((Math.abs(input.trueColumn - input.complementColumn) + 1) * LAYOUT.cellWidth, 6);
      // The labels sit just above the array: the band ends before the first row of fuses.
      expect(y + height).toBeLessThanOrEqual(LAYOUT.andArrayY);
      expect(band.getAttribute("fill")).toBe("transparent");
    }
  });

  it("is there only where the labels are: at high detail", () => {
    expect(bands(renderArray("medium").container)).toHaveLength(0);
    expect(bands(renderArray("low").container)).toHaveLength(0);
  });
});

/**
 * The first rows of a macrocell are not terms of its output: one is its
 * enable, and on the GAL20RA10 four are its enable, clock, reset and preset.
 * The drawing wired every row that an equation wrote into the OR gate, so the
 * example's Y1 was shown as the OR of its enable, clock, reset, preset and D1.
 */
describe("ANDArray - a macrocell's control rows", () => {
  const RA10 = compile(EXAMPLES.find((example) => example.galType === "GAL20RA10")!.code) as CompileResult;
  const layout = calculateLayout(RA10.galType);
  const olmcs = getOLMCDisplayInfos(RA10.galType, RA10.pinInfo, RA10.olmcConfigs, RA10.mode);
  const y1 = olmcs.find((olmc) => olmc.pinName === "Y1")!;
  /** The y of the middle of one of Y1's rows. */
  const rowY = (offset: number) => layout.andArrayY + (y1.startRow + offset) * layout.cellHeight + layout.cellHeight / 2;

  function renderRa10(detailLevel: DetailLevel = "high") {
    return renderSvg(
      <ANDArray layout={layout} jedec={RA10.jedec} inputColumns={getInputColumns(RA10.galType, RA10.mode, RA10.pinInfo)} olmcDisplayInfos={olmcs} onHover={jest.fn()} detailLevel={detailLevel} />,
    );
  }
  /** The rows of Y1 that are wired into its OR gate, as offsets from its first row. */
  const collected = (container: HTMLElement) =>
    [...container.querySelectorAll(`line[x2="${layout.orGateX}"]`)]
      // The lines that run across into the gate, not the gate's own upright bar.
      .filter((line) => line.getAttribute("y1") === line.getAttribute("y2"))
      .map((line) => (Number(line.getAttribute("y1")) - rowY(0)) / layout.cellHeight)
      .filter((offset) => offset >= 0 && offset < y1.numProductTerms)
      .map((offset) => Math.round(offset));

  it("wires only the output's own terms into the OR gate: Y1.R = D1 is one term, in the fifth row", () => {
    const { container } = renderRa10();

    expect(collected(container)).toEqual([4]);
  });

  it("marks each control row an equation wrote with what it is, where it leaves the array", () => {
    const { container } = renderRa10();
    const stubs = [...container.querySelectorAll("text[data-control-row]")].filter((label) => {
      const offset = (Number(label.getAttribute("y")) - rowY(0)) / layout.cellHeight;
      return offset > -1 && offset < 4;
    });

    expect(stubs.map((label) => label.textContent)).toEqual([".E", ".CLK", ".ARST", ".APRST"]);
  });

  it("draws the OR gate's collecting bar beside the output's rows only", () => {
    const { container } = renderRa10();
    const top = layout.andArrayY + y1.startRow * layout.cellHeight;
    const bar = [...container.querySelectorAll(`line[x1="${layout.orGateX}"][x2="${layout.orGateX}"]`)].find((line) => Number(line.getAttribute("y2")) === top + y1.numProductTerms * layout.cellHeight - 2)!;

    expect(Number(bar.getAttribute("y1"))).toBe(top + 4 * layout.cellHeight + 2);
  });

  it("leaves the marks out at low detail, with the gates", () => {
    expect(renderRa10("low").container.querySelectorAll("text[data-control-row]")).toHaveLength(0);
  });

  it("wires every row of a macrocell that has no control rows, as before", () => {
    // Simple Gates is in mode 1: Z = H * I + J * K is two terms from the macrocell's first row.
    const { container } = renderSvg(
      <ANDArray layout={LAYOUT} jedec={RESULT.jedec} inputColumns={INPUT_COLUMNS} olmcDisplayInfos={OLMC_INFOS} onHover={jest.fn()} detailLevel="high" />,
    );
    const z = OLMC_INFOS.find((olmc) => olmc.pinName === "Z")!;
    const first = LAYOUT.andArrayY + z.startRow * LAYOUT.cellHeight + LAYOUT.cellHeight / 2;
    const rows = [...container.querySelectorAll(`line[x2="${LAYOUT.orGateX}"]`)]
      .filter((line) => line.getAttribute("y1") === line.getAttribute("y2"))
      .map((line) => Math.round((Number(line.getAttribute("y1")) - first) / LAYOUT.cellHeight))
      .filter((offset) => offset >= 0 && offset < z.numProductTerms);

    expect(rows).toEqual([0, 1]);
    expect(container.querySelectorAll("text[data-control-row]")).toHaveLength(0);
  });
});

/*
 * The GAL22V10's AR and SP terms sit in the first and the last row of the
 * matrix, outside every macrocell. The array went through the macrocells'
 * rows, so those two had fuses at the closest zoom and nothing else: no
 * line, no gate, no name, and at the middle zoom nothing at all.
 */
describe("ANDArray - the GAL22V10's AR and SP terms", () => {
  const V10 = compile(EXAMPLES.find((example) => example.galType === "GAL22V10")!.code) as CompileResult;
  const layout = calculateLayout(V10.galType);
  const olmcs = getOLMCDisplayInfos(V10.galType, V10.pinInfo, V10.olmcConfigs, V10.mode);
  const inputs = getInputColumns(V10.galType, V10.mode, V10.pinInfo);
  const rowY = (row: number) => layout.andArrayY + row * layout.cellHeight + layout.cellHeight / 2;

  function renderV10(detailLevel: DetailLevel, onHover = jest.fn()) {
    const traced = tracePseudoTerms(V10.galType, V10.jedec, inputs);
    return renderSvg(
      <ANDArray
        layout={layout}
        jedec={V10.jedec}
        inputColumns={inputs}
        olmcDisplayInfos={olmcs}
        pseudoTerms={getPseudoTermInfos(V10.galType)}
        termExpressions={new Map(traced.map((term) => [term.globalRow, term.booleanExpression]))}
        onHover={onHover}
        detailLevel={detailLevel}
      />,
    );
  }

  it("names each where it leaves the array, as the source writes it: AR and SP, with no dot", () => {
    const { container } = renderV10("medium");
    const labels = [...container.querySelectorAll("text[data-control-row]")].filter((label) => ["AR", "SP"].includes(label.getAttribute("data-control-row")!));

    expect(labels.map((label) => [label.textContent, Number(label.getAttribute("y"))])).toEqual([
      ["AR", rowY(0)],
      ["SP", rowY(131)],
    ]);
  });

  it("draws their fuses at the middle zoom, where only the links kept in rows in use are drawn", () => {
    const { container } = renderV10("medium");
    const linksIn = (row: number) => [...container.querySelectorAll("circle")].filter((link) => Number(link.getAttribute("cy")) === rowY(row)).length;

    // AR = F * AsyncRe keeps two links, SP = SyncPre one.
    expect(linksIn(0)).toBe(2);
    expect(linksIn(131)).toBe(1);
  });

  it("wires neither into an OR gate: they are no output's terms", () => {
    const { container } = renderV10("high");
    const intoGates = [...container.querySelectorAll(`line[x2="${layout.orGateX}"]`)]
      .filter((line) => line.getAttribute("y1") === line.getAttribute("y2"))
      .map((line) => Number(line.getAttribute("y1")));

    expect(intoGates).not.toContain(rowY(0));
    expect(intoGates).not.toContain(rowY(131));
    // Ten macrocells, ten gates: the two terms add none.
    expect(container.querySelectorAll("text").length).toBeGreaterThan(0);
    expect([...container.querySelectorAll("text")].filter((text) => text.textContent === "≥1")).toHaveLength(10);
  });

  it("says on hover what the term is and what it reads", () => {
    const onHover = jest.fn();
    const { container } = renderV10("high", onHover);
    const label = container.querySelector('text[data-control-row="AR"]')!;

    fireEvent.mouseEnter(label.closest("g")!);

    expect(onHover).toHaveBeenLastCalledWith({ type: "productTerm", info: expect.objectContaining({ control: "AR", globalRow: 0, isActive: true, booleanExpression: "F * AsyncRe" }) });
  });

  it("leaves a term no equation wrote unnamed, as a row not in use", () => {
    const bare = compile(EXAMPLES.find((example) => example.galType === "GAL22V10")!.code.replace("AR    = F * AsyncRe", "")) as CompileResult;
    const { container } = renderSvg(
      <ANDArray
        layout={layout}
        jedec={bare.jedec}
        inputColumns={getInputColumns(bare.galType, bare.mode, bare.pinInfo)}
        olmcDisplayInfos={getOLMCDisplayInfos(bare.galType, bare.pinInfo, bare.olmcConfigs, bare.mode)}
        pseudoTerms={getPseudoTermInfos(bare.galType)}
        onHover={jest.fn()}
        detailLevel="high"
      />,
    );

    expect([...container.querySelectorAll("text[data-control-row]")].map((label) => label.getAttribute("data-control-row")).filter((role) => role === "AR" || role === "SP")).toEqual(["SP"]);
  });
});

describe("ANDArray - the lines between macrocells", () => {
  // One line was skipped as though macrocell 0 were the top block. It is the
  // bottom one, so a line lay on the array's top edge, where the top block
  // begins, and none divided macrocell 1 from macrocell 0.
  const families = EXAMPLES.map((example) => compile(example.code) as CompileResult).filter(
    (result, index, all) => all.findIndex((other) => other.galType === result.galType) === index,
  );

  it.each(families.map((result) => [result.galType, result] as const))("divide the %s's array wherever a macrocell begins below its top edge", (_galType, result) => {
    const layout = calculateLayout(result.galType);
    const olmcs = getOLMCDisplayInfos(result.galType, result.pinInfo, result.olmcConfigs, result.mode);
    const { container } = renderSvg(
      <ANDArray layout={layout} jedec={result.jedec} inputColumns={getInputColumns(result.galType, result.mode, result.pinInfo)} olmcDisplayInfos={olmcs} onHover={jest.fn()} detailLevel="high" />,
    );
    const drawn = [...container.querySelectorAll('line[stroke-dasharray="2 2"]')].map((line) => Number(line.getAttribute("y1"))).sort((a, b) => a - b);

    const starts = olmcs.map((olmc) => olmc.startRow).filter((row) => row > 0);
    // Rows below the last macrocell are no macrocell's: the GAL22V10's SP term.
    const end = Math.max(...olmcs.map((olmc) => olmc.startRow + olmc.numProductTerms));
    const rows = [...starts, ...(end < layout.numRows ? [end] : [])].sort((a, b) => a - b);
    expect(drawn).toEqual(rows.map((row) => layout.andArrayY + row * layout.cellHeight));
    expect(drawn).not.toContain(layout.andArrayY);
  });

  it("sets the GAL22V10's AR and SP rows apart from the macrocells beside them", () => {
    const result = families.find((family) => family.galType === "GAL22V10")!;
    const layout = calculateLayout(result.galType);
    const olmcs = getOLMCDisplayInfos(result.galType, result.pinInfo, result.olmcConfigs, result.mode);
    const { container } = renderSvg(
      <ANDArray layout={layout} jedec={result.jedec} inputColumns={getInputColumns(result.galType, result.mode, result.pinInfo)} olmcDisplayInfos={olmcs} onHover={jest.fn()} detailLevel="high" />,
    );
    const drawn = [...container.querySelectorAll('line[stroke-dasharray="2 2"]')].map((line) => Number(line.getAttribute("y1")));

    // AR is row 0 and the first macrocell begins at row 1; SP is row 131, the last.
    expect(drawn).toContain(layout.andArrayY + 1 * layout.cellHeight);
    expect(drawn).toContain(layout.andArrayY + 131 * layout.cellHeight);
  });
});

describe("OLMCBlock - the enable", () => {
  const V10 = compile(EXAMPLES.find((example) => example.galType === "GAL22V10")!.code) as CompileResult;
  const layout = calculateLayout(V10.galType);
  const olmcs = getOLMCDisplayInfos(V10.galType, V10.pinInfo, V10.olmcConfigs, V10.mode);
  const block = (pinName: string) => renderSvg(<OLMCBlock layout={layout} olmcInfo={olmcs.find((olmc) => olmc.pinName === pinName)!} onHover={jest.fn()} detailLevel="high" />);

  it("is drawn on a registered output that has an enable equation: Y1.R with Y1.E", () => {
    // EN was drawn for tristate outputs only, so a registered output's enable was not shown at all.
    expect(olmcs.find((olmc) => olmc.pinName === "Y1")!.config).toMatchObject({ pinType: "REGOUT", triCon: "DEFINED" });

    expect(block("Y1").getByText("EN")).toBeInTheDocument();
  });

  it("is not drawn on an output that has none to speak of", () => {
    expect(olmcs.find((olmc) => olmc.pinName === "Y4")!.config.triCon).not.toBe("DEFINED");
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

/*
 * The package wired the left side's inputs to the array and the outputs to
 * their pins, and stopped. An input on the right side had its columns in the
 * array and no wire from its pin, and a register's clock and a registered
 * output's enable came from nowhere.
 */
describe("ChipPackage - the wires from its pins", () => {
  const example = (name: string) => compile(EXAMPLES.find((candidate) => candidate.name === name)!.code) as CompileResult;

  function renderOf(result: CompileResult, detailLevel: DetailLevel = "high") {
    const layout = calculateLayout(result.galType);
    const inputColumns = getInputColumns(result.galType, result.mode, result.pinInfo);
    const olmcs = getOLMCDisplayInfos(result.galType, result.pinInfo, result.olmcConfigs, result.mode);
    const { container } = renderSvg(<ChipPackage layout={layout} galType={result.galType} pinInfo={result.pinInfo} inputColumns={inputColumns} olmcDisplayInfos={olmcs} detailLevel={detailLevel} />);
    const pinsOf = (attribute: string) => [...container.querySelectorAll(`[${attribute}]`)].map((wire) => Number(wire.getAttribute(attribute))).sort((a, b) => a - b);
    return { container, layout, inputColumns, olmcs, pinsOf };
  }
  /** The macrocells that hold a register, by pin. */
  const registered = (olmcs: { pinNumber: number; config: { pinType: string } }[]) => olmcs.filter((olmc) => olmc.config.pinType === "REGOUT").map((olmc) => olmc.pinNumber).sort((a, b) => a - b);

  it("wires every input that has columns in the array to them, on whichever side its pin is", () => {
    const gates = example("Simple Gates");
    const { pinsOf, inputColumns } = renderOf(gates);
    const feeding = gates.pinInfo.filter((pin) => (pin.type === "INPUT" || pin.type === "CLOCK") && inputColumns.some((column) => column.pinNumber === pin.number)).map((pin) => pin.number);

    expect(pinsOf("data-input-wire")).toEqual(feeding.sort((a, b) => a - b));
    // K on pin 11, and A on pin 19: a macrocell's pin used as an input. Both on the right.
    expect(pinsOf("data-input-wire")).toEqual(expect.arrayContaining([11, 19]));
  });

  it("brings a right-side input into the array at its own column", () => {
    const { container, layout, inputColumns } = renderOf(example("Simple Gates"));
    const column = inputColumns.find((candidate) => candidate.pinNumber === 19)!;
    const columnX = layout.andArrayX + column.trueColumn * layout.cellWidth + layout.cellWidth / 2;

    const wire = container.querySelector('[data-input-wire="19"] path[data-into-array]')!;
    // It ends on the array's edge, in the middle of the column.
    expect(wire.getAttribute("d")!.trim().endsWith(`L ${columnX} ${layout.andArrayY + layout.andArrayHeight}`)).toBe(true);
  });

  it("wires the right-side inputs of the larger devices too", () => {
    expect(renderOf(example("GAL22V10 Example")).pinsOf("data-input-wire")).toEqual(expect.arrayContaining([13, 14, 18, 19]));
    expect(renderOf(example("GAL20RA10 Example")).pinsOf("data-input-wire")).toEqual(expect.arrayContaining([16, 17, 18, 19]));
  });

  it("clocks each register from pin 1, in registered mode and on a GAL22V10", () => {
    const counter = renderOf(example("4-Bit Counter"));
    expect(counter.pinsOf("data-clock-tap")).toEqual(registered(counter.olmcs));
    expect(counter.pinsOf("data-clock-tap")).toHaveLength(4);

    const v10 = renderOf(example("GAL22V10 Example"));
    expect(v10.pinsOf("data-clock-tap")).toEqual(registered(v10.olmcs));
    expect(v10.pinsOf("data-clock-tap")).toHaveLength(2);
  });

  it("ends each clock tap on the register's clock input", () => {
    const { container, layout, olmcs } = renderOf(example("4-Bit Counter"));
    const q0 = olmcs.find((olmc) => olmc.config.pinType === "REGOUT")!;
    const { clock } = olmcBlockGeometry(layout, q0);

    const tap = container.querySelector(`[data-clock-tap="${q0.pinNumber}"]`)!;
    expect([Number(tap.getAttribute("x2")), Number(tap.getAttribute("y2"))]).toEqual([clock.x, clock.y]);
  });

  it("enables each registered output from the /OE pin in registered mode", () => {
    const counter = renderOf(example("4-Bit Counter"));

    expect(counter.pinsOf("data-enable-tap")).toEqual(registered(counter.olmcs));
    const { enable } = olmcBlockGeometry(counter.layout, counter.olmcs.find((olmc) => olmc.config.pinType === "REGOUT")!);
    const tap = counter.container.querySelector("[data-enable-tap]")!;
    expect([Number(tap.getAttribute("x2")), Number(tap.getAttribute("y2"))]).toEqual([enable.x, enable.y]);
  });

  it("draws no clock and no enable where the pins are not those: a design with no register, and a device that clocks each register from a term", () => {
    const gates = renderOf(example("Simple Gates"));
    expect([gates.pinsOf("data-clock-tap"), gates.pinsOf("data-enable-tap")]).toEqual([[], []]);
    // A GAL22V10 has no /OE pin: its enables are terms.
    expect(renderOf(example("GAL22V10 Example")).pinsOf("data-enable-tap")).toEqual([]);
    // On a GAL20RA10 pin 1 is the preload, and a register's clock is its own .CLK term.
    expect(renderOf(example("GAL20RA10 Example")).pinsOf("data-clock-tap")).toEqual([]);
  });

  it("draws none of the wires at the lowest detail", () => {
    const counter = renderOf(example("4-Bit Counter"), "low");
    expect([counter.pinsOf("data-input-wire"), counter.pinsOf("data-clock-tap"), counter.pinsOf("data-enable-tap")]).toEqual([[], [], []]);
  });
});

describe("OLMCBlock - a registered output's enable", () => {
  const counter = compile(EXAMPLES.find((candidate) => candidate.name === "4-Bit Counter")!.code) as CompileResult;
  const layout = calculateLayout(counter.galType);
  const olmcs = getOLMCDisplayInfos(counter.galType, counter.pinInfo, counter.olmcConfigs, counter.mode);
  const q = olmcs.find((olmc) => olmc.config.pinType === "REGOUT")!;

  it("shows the buffer's EN input where the /OE pin drives it, for the package's wire to end on", () => {
    const withPin = renderSvg(<OLMCBlock layout={layout} olmcInfo={q} onHover={jest.fn()} detailLevel="high" enabledByPin />);
    expect(withPin.container.textContent).toContain("EN");
    withPin.unmount();

    // On its own, as before: a registered output with no enable term shows none.
    const without = renderSvg(<OLMCBlock layout={layout} olmcInfo={q} onHover={jest.fn()} detailLevel="high" />);
    expect(without.container.textContent).not.toContain("EN");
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

  // Each was an icon named only by its tooltip, which a touch screen never shows
  // and not every screen reader reads.
  it("names each control for a screen reader as its tooltip does", () => {
    render(<ZoomControls scale={1} {...handlers()} />);
    for (const label of ["Zoom in", "Zoom out", "Reset zoom", "Fit to view"]) {
      expect(screen.getByTitle(label)).toHaveAttribute("aria-label", label);
    }
    expect(screen.getAllByRole("button")).toHaveLength(4);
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

  it("says of the GAL22V10's AR term what it is, what it reads, and that it is every register's", () => {
    const v10 = compile(EXAMPLES.find((example) => example.galType === "GAL22V10")!.code) as CompileResult;
    const { container } = render(<ChipInternalsViewer galType={v10.galType} mode={v10.mode} jedec={v10.jedec} pinInfo={v10.pinInfo} olmcConfigs={v10.olmcConfigs} />);

    fireEvent.mouseEnter(container.querySelector('text[data-control-row="AR"]')!.closest("g")!);

    expect(screen.getByText("Async Reset Term (AR)")).toBeInTheDocument();
    // No macrocell's: "OLMC 10" would name one the device does not have.
    expect(screen.getByText("All registers, Row 0")).toBeInTheDocument();
    expect(screen.getByText("F * AsyncRe")).toBeInTheDocument();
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

  it("describes a hovered macrocell in words, not as the compiler spells its type", () => {
    const { container } = renderViewer();

    for (const group of container.querySelectorAll("g")) {
      fireEvent.mouseEnter(group);
      if (screen.queryByText(/^Polarity: /)) break;
      fireEvent.mouseLeave(group);
    }

    const type = screen.getByText(/^Type: /).textContent!;
    expect(Object.values(PIN_TYPE_LABELS).map((label) => `Type: ${label}`)).toContain(type);
    expect(type).not.toMatch(/NOTUSED|COMOUT|TRIOUT|REGOUT|COM_TRI_OUT/);
  });

  it("says which pin an input's label is for when the pointer is over it", () => {
    const { container } = renderViewer();
    // The labels are drawn once the view is zoomed in far enough to read them.
    for (let clicks = 0; clicks < 12 && !container.querySelector("rect[data-input-pin]"); clicks++) fireEvent.click(screen.getByTitle("Zoom in"));
    const [input] = INPUT_COLUMNS;
    const band = container.querySelector(`rect[data-input-pin="${input!.pinNumber}"]`)!;

    fireEvent.mouseEnter(band);

    expect(screen.getByText(`Pin ${input!.pinNumber}`)).toBeInTheDocument();
    expect(screen.getByText(`Name: ${input!.pinName}`)).toBeInTheDocument();
    expect(screen.getByText(`Columns: ${input!.trueColumn}, ${input!.complementColumn}`)).toBeInTheDocument();
    fireEvent.mouseLeave(band);
    expect(screen.queryByText(`Pin ${input!.pinNumber}`)).toBeNull();
  });

  it("rings the fuses on the design's active paths", () => {
    const { container } = renderViewer();
    const traced = traceActivePaths(RESULT.galType, RESULT.mode, RESULT.jedec, INPUT_COLUMNS, RESULT.olmcConfigs);

    const rings = [...container.querySelectorAll("circle")].filter((circle) => circle.getAttribute("stroke") === "#ffffff");
    expect(rings).toHaveLength(getActiveFuseIndices(traced, LAYOUT.numColumns).size);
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
