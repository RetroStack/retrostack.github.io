import { act, fireEvent, render, screen } from "@testing-library/react";
import { CanvasView } from "@/tools/schematics/components/viewer/CanvasView";
import { SchematicPane } from "@/tools/schematics/components/viewer/SchematicPane";
import type { Scene } from "@/tools/schematics/lib/viewer/viewController";
import type { ZoomRequest } from "@/tools/schematics/lib/viewer/viewerStore";
import { loadMiniProject, renderInView, storeFor } from "@/tools/schematics/components/viewer/__tests__/viewerFixture";

/** Each view's controller, as the canvas made it; jsdom has no 2D canvas to draw on. */
const mockViews: { zoom: jest.Mock; fit: jest.Mock }[] = [];
jest.mock("@/tools/schematics/lib/viewer/viewController", () => ({
  ViewController: jest.fn().mockImplementation(() => {
    const view = { zoom: jest.fn(), fit: jest.fn(), setScene: jest.fn(), setHighlight: jest.fn(), setOverlays: jest.fn(), setEvents: jest.fn(), dispose: jest.fn() };
    mockViews.push(view);
    return view;
  }),
  ViewRequests: jest.fn().mockImplementation(() => ({ update: jest.fn() })),
}));

beforeEach(() => {
  mockViews.length = 0;
});

const SCENE = {} as Scene<unknown>;
const view = () => mockViews.at(-1)!;
const canvas = (zoom?: ZoomRequest) => <CanvasView scene={SCENE} highlight={new Set()} zoom={zoom} label="Schematic sheet /" />;

describe("CanvasView's zoom", () => {
  it("zooms in and out a step, or fits the view, from its buttons", () => {
    render(canvas());
    fireEvent.click(screen.getByRole("button", { name: "Zoom in" }));
    fireEvent.click(screen.getByRole("button", { name: "Zoom out" }));
    fireEvent.click(screen.getByRole("button", { name: "Fit view" }));
    expect(view().zoom.mock.calls).toEqual([[1], [-1]]);
    expect(view().fit).toHaveBeenCalledTimes(1);
  });

  it("applies each zoom asked from outside once, but not one made before the view opened", () => {
    const { rerender } = render(canvas({ id: 1, action: "in" }));
    expect(view().zoom).not.toHaveBeenCalled();
    rerender(canvas({ id: 2, action: "out" }));
    rerender(canvas({ id: 2, action: "out" }));
    expect(view().zoom.mock.calls).toEqual([[-1]]);
    rerender(canvas({ id: 3, action: "fit" }));
    expect(view().fit).toHaveBeenCalledTimes(1);
  });

  it("zooms a pane that the viewer's store asks to, as its buttons would", async () => {
    const loaded = await loadMiniProject();
    const store = storeFor(loaded);
    renderInView(<SchematicPane loaded={loaded} />, store);
    act(() => store.getState().zoomPane("schematic", "in"));
    act(() => store.getState().zoomPane("board", "fit"));
    expect(view().zoom.mock.calls).toEqual([[1]]);
    expect(view().fit).not.toHaveBeenCalled();
  });
});
