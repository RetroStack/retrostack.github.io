/**
 * Parts coloured by a diagnosis: the boxes the schematic draws around them, the hover text, and
 * the legend's counts, its parts by name, Hide and Clear. jsdom cannot draw, so the canvas's
 * controller is stood in for and records the overlays it is given.
 */
import { act, fireEvent, screen } from "@testing-library/react";
import { MarkLegend } from "@/tools/schematics/components/viewer/MarkLegend";
import { SchematicPane } from "@/tools/schematics/components/viewer/SchematicPane";
import type { Overlay } from "@/tools/schematics/lib/render/core/canvasRenderer";
import type { LoadedProject } from "@/tools/schematics/lib/viewer/loadProject";
import { MARK_STYLES, type MarkState } from "@/tools/schematics/lib/viewer/partMarks";
import { loadMiniProject, renderInView, storeFor } from "@/tools/schematics/components/viewer/__tests__/viewerFixture";

jest.mock("@/layout/views/Header", () => ({ Header: () => null }));

const mockOverlays: Overlay[][] = [];
jest.mock("@/tools/schematics/lib/viewer/viewController", () => ({
  ViewController: jest.fn().mockImplementation(() => ({
    zoom: jest.fn(),
    fit: jest.fn(),
    setScene: jest.fn(),
    setHighlight: jest.fn(),
    setOverlays: (overlays: Overlay[]) => mockOverlays.push(overlays),
    setEvents: jest.fn(),
    dispose: jest.fn(),
  })),
  ViewRequests: jest.fn().mockImplementation(() => ({ update: jest.fn() })),
}));

let loaded: LoadedProject;

beforeAll(async () => {
  loaded = await loadMiniProject();
});

beforeEach(() => {
  mockOverlays.length = 0;
});

const marked = (...entries: [string, MarkState][]) => storeFor(loaded, { marks: new Map(entries) });

describe("SchematicPane with marks", () => {
  it("boxes each marked part on the sheet on screen in the paper's tone, under nothing selected", () => {
    const store = marked(["U1", "suspect"], ["J1", "tested-good"], ["R10", "suspect"]);
    renderInView(<SchematicPane loaded={loaded} />, store);
    const boxes = mockOverlays.at(-1)!.filter((overlay) => overlay.kind === "box");
    // Both units of U1 are on the root sheet, J1 too; R10 is on a sub-sheet.
    const suspect = boxes.filter((box) => box.stroke === MARK_STYLES.suspect.schematic.stroke);
    const good = boxes.filter((box) => box.stroke === MARK_STYLES["tested-good"].schematic.stroke);
    expect([boxes.length, suspect.length, good.length]).toEqual([3, 2, 1]);
    expect(suspect.every((box) => box.kind === "box" && box.lineWidth === 3)).toBe(true);
    expect(good[0]).toMatchObject({ lineWidth: 2 });
    expect(store.getState().selection.items).toEqual([]);
  });

  it("shows the legend itself when there is no board pane", () => {
    renderInView(<SchematicPane loaded={loaded} />, marked(["U1", "suspect"]));
    expect(screen.getByRole("region", { name: "Diagnosis" })).toHaveTextContent("Suspect1");
  });
});

describe("MarkLegend", () => {
  it("counts each state present, in the order of the states", () => {
    renderInView(<MarkLegend />, marked(["J1", "tested-good"], ["U1", "suspect"], ["R10", "suspect"], ["R11", "not-tested"]));
    const rows = screen.getAllByRole("listitem").map((row) => row.textContent);
    expect(rows).toEqual(["Suspect2R10U1", "Not tested1", "Tested good1"]);
  });

  it("selects a suspect from its name, in both views, and keeps the marks", () => {
    const store = marked(["U1", "suspect"], ["R10", "undecided"]);
    renderInView(<MarkLegend />, store);
    fireEvent.click(screen.getByRole("button", { name: "R10" }));
    expect(store.getState().selection).toMatchObject({ items: [{ kind: "device", ref: "R10" }], origin: "external" });
    expect(store.getState().marks.size).toBe(2);
  });

  it("folds away to a chip with Hide and back, and Clear removes every mark", () => {
    const store = marked(["U1", "suspect"], ["R10", "suspect"]);
    renderInView(<MarkLegend />, store);
    fireEvent.click(screen.getByRole("button", { name: "Hide" }));
    expect(screen.queryByRole("region", { name: "Diagnosis" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Diagnosis · 2 suspect" }));
    fireEvent.click(screen.getByRole("button", { name: "Clear" }));
    expect(store.getState().marks.size).toBe(0);
    expect(screen.queryByRole("region", { name: "Diagnosis" })).toBeNull();
  });

  it("shows nothing without marks", () => {
    const store = marked();
    const { container } = renderInView(<MarkLegend />, store);
    expect(container).toBeEmptyDOMElement();
    act(() => store.getState().setMarks(new Map([["U1", "by-eye"]])));
    expect(screen.getByRole("region", { name: "Diagnosis" })).toHaveTextContent("Checked by eye1");
  });
});
