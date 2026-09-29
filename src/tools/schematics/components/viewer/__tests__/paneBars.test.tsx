import { fireEvent, screen, within } from "@testing-library/react";
import { BoardPane } from "@/tools/schematics/components/viewer/BoardPane";
import { SchematicPane } from "@/tools/schematics/components/viewer/SchematicPane";
import { loadMiniProject, renderInView, storeFor } from "@/tools/schematics/components/viewer/__tests__/viewerFixture";

// jsdom has no 2D canvas; what the view draws is covered by the scene and controller tests.
jest.mock("@/tools/schematics/components/viewer/CanvasView", () => ({
  CanvasView: ({ label }: { label: string }) => <canvas aria-label={label} />,
}));

/** A pane's title bar controls in reading order, by accessible name. */
function barControls(pane: "Schematic" | "PCB"): string[] {
  const region = screen.getByRole("region", { name: pane });
  const bar = region.firstElementChild as HTMLElement;
  return within(bar)
    .getAllByRole("button")
    .map((button) => button.getAttribute("aria-label") ?? button.textContent ?? "");
}

describe("the schematic pane's bar", () => {
  it("puts Sheets right after the sheet path, the cross-probing pair next, and Close last", async () => {
    const loaded = await loadMiniProject();
    renderInView(<SchematicPane loaded={loaded} />, storeFor(loaded));
    // The sheet on screen is the root, so the path has no link to press.
    expect(barControls("Schematic")).toEqual(["Sheets", "Follow", "Zoom to fit", "Close pane"]);
    // Nothing comes between the sheet path and its toggle.
    const path = screen.getByRole("navigation", { name: "Sheet path" });
    expect(path.parentElement!.nextElementSibling).toBe(screen.getByRole("button", { name: "Sheets" }));
  });

  it("shows and hides the sheet tree from Sheets", async () => {
    const loaded = await loadMiniProject();
    renderInView(<SchematicPane loaded={loaded} />, storeFor(loaded));
    expect(screen.getByRole("navigation", { name: "Sheets" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Sheets", pressed: true }));
    expect(screen.queryByRole("navigation", { name: "Sheets" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Sheets", pressed: false })).toBeInTheDocument();
  });
});

describe("the PCB pane's bar", () => {
  it("puts View back right after the side it names, the cross-probing pair next, and Layers by Close", async () => {
    const loaded = await loadMiniProject(true);
    renderInView(<BoardPane loaded={loaded} />, storeFor(loaded));
    expect(barControls("PCB")).toEqual(["View back", "Follow", "Zoom to fit", "Layers", "Close pane"]);
    const title = screen.getByText("PCB · Front");
    expect(title.nextElementSibling).toContainElement(screen.getByRole("button", { name: "View back" }));
  });

  it("views the board from the back and the front again, keeping its name", async () => {
    const loaded = await loadMiniProject(true);
    const store = storeFor(loaded);
    renderInView(<BoardPane loaded={loaded} />, store);
    fireEvent.click(screen.getByRole("button", { name: "View back", pressed: false }));
    expect(store.getState().boardSide).toBe("back");
    expect(screen.getByText("PCB · Back")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "View back", pressed: true })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "View back" }));
    expect(store.getState().boardSide).toBe("front");
    expect(screen.getByText("PCB · Front")).toBeInTheDocument();
  });

  it("opens with the toggles a link set", async () => {
    const loaded = await loadMiniProject(true);
    const store = storeFor(loaded, { boardSide: "back", followSelection: { schematic: true, board: false }, zoomToFit: { schematic: true, board: false } });
    renderInView(<BoardPane loaded={loaded} />, store);
    expect(screen.getByRole("button", { name: "View back", pressed: true })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Follow", pressed: false })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Zoom to fit", pressed: false })).toBeDisabled();
  });

  it("shows and hides the layer list from Layers", async () => {
    const loaded = await loadMiniProject(true);
    renderInView(<BoardPane loaded={loaded} />, storeFor(loaded));
    expect(screen.queryByRole("list", { name: "Layers" })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Layers", pressed: false }));
    expect(screen.getByRole("list", { name: "Layers" })).toBeInTheDocument();
  });
});
