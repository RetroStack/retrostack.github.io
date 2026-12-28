import { act, fireEvent, screen, within } from "@testing-library/react";
import { HierarchyTree } from "@/tools/schematics/components/viewer/HierarchyTree";
import { SheetBreadcrumb } from "@/tools/schematics/components/viewer/SheetBreadcrumb";
import { loadMiniProject, renderInView, storeFor } from "@/tools/schematics/components/viewer/__tests__/viewerFixture";

describe("HierarchyTree", () => {
  it("lists every sheet instance and marks the one on screen", async () => {
    const loaded = await loadMiniProject();
    renderInView(<HierarchyTree instances={loaded.project.instances} netlist={loaded.netlist} />, storeFor(loaded));
    const tree = screen.getByRole("navigation", { name: "Sheets" });
    const buttons = within(tree).getAllByRole("button");
    expect(buttons).toHaveLength(loaded.project.instances.length);
    expect(buttons[0]).toHaveTextContent("Root");
    expect(buttons[0]).toHaveAttribute("aria-current", "page");
  });

  it("shows a sheet on click", async () => {
    const loaded = await loadMiniProject();
    const store = storeFor(loaded);
    renderInView(<HierarchyTree instances={loaded.project.instances} netlist={loaded.netlist} />, store);
    const child = loaded.project.instances.find((instance) => instance.depth > 0)!;
    fireEvent.click(within(screen.getByRole("navigation", { name: "Sheets" })).getAllByRole("button")[loaded.project.instances.indexOf(child)]!);
    expect(store.getState().sheetPath).toBe(child.path);
  });

  it("marks the sheets that hold the selected net", async () => {
    const loaded = await loadMiniProject();
    const store = storeFor(loaded);
    renderInView(<HierarchyTree instances={loaded.project.instances} netlist={loaded.netlist} />, store);
    expect(screen.queryAllByText(", has the selected net")).toHaveLength(0);
    const net = loaded.netlist.nets.find((candidate) => candidate.name && candidate.sheets.length > 1)!;
    act(() => store.getState().pickNet("schematic", net.id, "replace", "external"));
    expect(screen.getAllByText(", has the selected net")).toHaveLength(net.sheets.length);
    // Read with the sheet's name, as part of its button.
    expect(screen.getAllByRole("button", { name: /, has the selected net$/ })).toHaveLength(net.sheets.length);
  });
});

describe("SheetBreadcrumb", () => {
  it("links each ancestor of the sheet on screen", async () => {
    const loaded = await loadMiniProject();
    const store = storeFor(loaded);
    const child = loaded.project.instances.find((instance) => instance.depth > 0)!;
    store.getState().showSheet(child.path);
    renderInView(<SheetBreadcrumb instances={loaded.project.instances} />, store);
    const trail = screen.getByRole("navigation", { name: "Sheet path" });
    expect(within(trail).getByText(child.name)).toHaveAttribute("aria-current", "page");
    fireEvent.click(within(trail).getByRole("button", { name: "Root" }));
    expect(store.getState().sheetPath).toBe(loaded.project.instances[0]!.path);
  });
});
