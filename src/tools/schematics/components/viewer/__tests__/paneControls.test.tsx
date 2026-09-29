import { fireEvent, screen } from "@testing-library/react";
import { FollowToggles } from "@/tools/schematics/components/viewer/FollowToggles";
import { LayerPanel } from "@/tools/schematics/components/viewer/LayerPanel";
import { PaneFrame } from "@/tools/schematics/components/viewer/PaneFrame";
import type { BoardLayer } from "@/tools/schematics/lib/kicad/board/BoardTypes";
import { loadMiniProject, renderInView, storeFor } from "@/tools/schematics/components/viewer/__tests__/viewerFixture";

describe("PaneFrame", () => {
  it("keeps the last open pane from closing, and says why", async () => {
    const store = storeFor(await loadMiniProject());
    renderInView(<PaneFrame pane="schematic" title="Root">content</PaneFrame>, store);
    expect(screen.getByRole("region", { name: "Schematic" })).toHaveTextContent("content");
    const close = screen.getByRole("button", { name: "Close pane" });
    expect(close).toBeDisabled();
    expect(close).toHaveAttribute("title", "The last open pane cannot be closed");
  });

  it("closes a pane while the other stays open", async () => {
    const store = storeFor(await loadMiniProject(true));
    renderInView(<PaneFrame pane="board" title="PCB">board</PaneFrame>, store);
    expect(screen.getByRole("region", { name: "PCB" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Close pane" }));
    expect(store.getState().panes).toEqual({ schematic: true, board: false });
  });
});

describe("FollowToggles", () => {
  it("follows and zooms to fit by default", async () => {
    renderInView(<FollowToggles pane="schematic" />, storeFor(await loadMiniProject()));
    expect(screen.getByRole("switch", { name: "Follow" })).toHaveAttribute("aria-checked", "true");
    expect(screen.getByRole("switch", { name: "Zoom to fit" })).toHaveAttribute("aria-checked", "true");
  });

  it("offers zoom to fit only while the pane follows", async () => {
    const store = storeFor(await loadMiniProject());
    renderInView(<FollowToggles pane="board" />, store);
    fireEvent.click(screen.getByRole("switch", { name: "Follow" }));
    expect(store.getState().followSelection.board).toBe(false);
    expect(screen.getByRole("switch", { name: "Zoom to fit" })).toBeDisabled();
    fireEvent.click(screen.getByRole("switch", { name: "Follow" }));
    fireEvent.click(screen.getByRole("switch", { name: "Zoom to fit" }));
    expect(store.getState().zoomToFit.board).toBe(false);
    expect(store.getState().zoomToFit.schematic).toBe(true);
  });

  it("toggles from its label text too", async () => {
    const store = storeFor(await loadMiniProject());
    renderInView(<FollowToggles pane="schematic" />, store);
    fireEvent.click(screen.getByText("Follow"));
    expect(store.getState().followSelection.schematic).toBe(false);
  });
});

describe("LayerPanel", () => {
  const LAYERS: BoardLayer[] = [
    { id: 0, name: "F.Cu", type: "signal" },
    { id: 31, name: "B.Cu", type: "signal" },
    { id: 37, name: "F.SilkS", type: "user", userName: "F.Silkscreen" },
    { id: 44, name: "Edge.Cuts", type: "user" },
  ];

  it("lists the layers in pcbnew's order, each with a switch named as the board names it", async () => {
    renderInView(<LayerPanel layers={LAYERS} />, storeFor(await loadMiniProject()));
    const names = screen.getAllByRole("switch").map((control) => control.getAttribute("aria-label"));
    expect(names).toEqual(expect.arrayContaining(["F.Cu", "B.Cu", "F.Silkscreen", "Edge.Cuts"]));
    expect(names.indexOf("F.Cu")).toBeLessThan(names.indexOf("B.Cu"));
    for (const control of screen.getAllByRole("switch")) expect(control).toHaveAttribute("aria-checked", "true");
  });

  it("hides and shows a layer", async () => {
    const store = storeFor(await loadMiniProject());
    renderInView(<LayerPanel layers={LAYERS} />, store);
    fireEvent.click(screen.getByRole("switch", { name: "F.Silkscreen" }));
    expect(store.getState().hiddenLayers.has("F.SilkS")).toBe(true);
    expect(screen.getByRole("switch", { name: "F.Silkscreen" })).toHaveAttribute("aria-checked", "false");
    fireEvent.click(screen.getByRole("switch", { name: "F.Silkscreen" }));
    expect(store.getState().hiddenLayers.has("F.SilkS")).toBe(false);
  });
});
