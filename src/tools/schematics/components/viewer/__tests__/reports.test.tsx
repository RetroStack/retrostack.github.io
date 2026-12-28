import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { DeviceSummary } from "@/tools/schematics/components/viewer/DeviceSummary";
import { NetSummary } from "@/tools/schematics/components/viewer/NetSummary";
import { NetTable } from "@/tools/schematics/components/viewer/NetTable";
import { PrintReport } from "@/tools/schematics/components/viewer/PrintReport";
import { buildDeviceReport, buildNetReport } from "@/tools/schematics/lib/viewer/netReport";
import type { NetItem } from "@/tools/schematics/lib/viewer/selection";
import { buildDeviceIndex } from "@/tools/schematics/lib/viewer/devices";
import { loadMini, miniSheetWithFlags } from "@/tools/schematics/testing/miniProject";
import { loadMiniProject, MINI_BOARD, renderInView, storeFor } from "@/tools/schematics/components/viewer/__tests__/viewerFixture";

const netOf = (loaded: Awaited<ReturnType<typeof loadMiniProject>>, name: string) => loaded.netlist.nets.find((net) => net.name === name)!;
const schematicItem = (net: number): NetItem => ({ kind: "net", side: "schematic", net, sch: [net], pcb: [] });

describe("NetTable", () => {
  it("lists a net's pins and locates the one clicked", async () => {
    const loaded = await loadMiniProject();
    const report = buildNetReport(loaded, { sch: [netOf(loaded, "/D0").id], pcb: [] });
    const onLocate = jest.fn();
    render(<NetTable loaded={loaded} report={report} onLocate={onLocate} />);
    const rows = screen.getAllByRole("row").slice(1);
    expect(rows.map((row) => within(row).getAllByRole("cell")[0]!.textContent)).toEqual(["J2", "R11", "R21"]);
    fireEvent.click(rows[1]!);
    expect(onLocate).toHaveBeenCalledWith(expect.objectContaining({ ref: "R11", pin: "1" }));
  });

  it("outlines the row of the pin last shown", async () => {
    const loaded = await loadMiniProject();
    const report = buildNetReport(loaded, { sch: [netOf(loaded, "/D0").id], pcb: [] });
    render(<NetTable loaded={loaded} report={report} marked={{ ref: "R21", pin: "1" }} />);
    const current = screen.getAllByRole("row").filter((row) => row.getAttribute("aria-current") === "true");
    expect(current).toHaveLength(1);
    expect(current[0]).toHaveTextContent("R21");
  });

  it("says why a pin has no board net when the project has a board", async () => {
    const loaded = await loadMiniProject(true);
    const report = buildNetReport(loaded, { sch: [netOf(loaded, "/D0").id], pcb: [] });
    render(<NetTable loaded={loaded} report={report} />);
    expect(screen.getByRole("columnheader", { name: "PCB net" })).toBeInTheDocument();
    expect(screen.getAllByText("no footprint")).toHaveLength(3);
  });
});

describe("NetSummary", () => {
  it("counts the net's pins and sheets, and links its sheets", async () => {
    const loaded = await loadMiniProject();
    const net = netOf(loaded, "/D0");
    const onShowSheet = jest.fn();
    render(<NetSummary loaded={loaded} item={schematicItem(net.id)} report={buildNetReport(loaded, { sch: [net.id], pcb: [] })} onShowSheet={onShowSheet} />);
    expect(screen.getByText(`3 pins · ${net.sheets.length} ${net.sheets.length === 1 ? "sheet" : "sheets"}`)).toBeInTheDocument();
    fireEvent.click(screen.getAllByRole("button")[0]!);
    expect(onShowSheet).toHaveBeenCalledWith(net.sheets[0]);
  });
});

describe("DeviceSummary", () => {
  it("tells where the board lacks the part", async () => {
    const loaded = await loadMiniProject(true);
    render(<DeviceSummary loaded={loaded} reference="R11" device={undefined} report={buildDeviceReport(loaded, "R11")} />);
    expect(screen.getByRole("status")).toHaveTextContent("Only the board has this part; the schematic does not.");
  });
});

describe("DeviceSummary, of a part its symbol flags", () => {
  it("says the part is not fitted and not on the board, beside its value", async () => {
    const loaded = await loadMini({ "mini.kicad_pcb": MINI_BOARD, "mini.kicad_sch": miniSheetWithFlags("076", { dnp: "yes", on_board: "no" }) });
    render(<DeviceSummary loaded={loaded} reference="R2" device={buildDeviceIndex(loaded).byRef.get("R2")} report={buildDeviceReport(loaded, "R2")} />);

    expect(screen.getByText("Do not populate")).toBeInTheDocument();
    expect(screen.getByText("Not on the board")).toBeInTheDocument();
    expect(screen.queryByText("Excluded from BOM")).toBeNull();
    // Off the board on purpose: the board lacking it is no warning.
    expect(screen.queryByRole("status")).toBeNull();
  });

  it("says nothing of a part its symbol does not flag", async () => {
    const loaded = await loadMiniProject(true);
    render(<DeviceSummary loaded={loaded} reference="R2" device={buildDeviceIndex(loaded).byRef.get("R2")} report={buildDeviceReport(loaded, "R2")} />);

    expect(screen.queryByText("Do not populate")).toBeNull();
    expect(screen.getByRole("status")).toHaveTextContent("The board has no footprint for this part.");
  });
});

/*
 * "Show this pin" was a click on a row: a table row takes no Tab and no
 * Enter, so the pin could not be shown from the keyboard.
 */
describe("a net table's rows, from the keyboard", () => {
  it("makes each row's reference a button that shows its pin, once", async () => {
    const loaded = await loadMiniProject();
    const report = buildNetReport(loaded, { sch: [netOf(loaded, "/D0").id], pcb: [] });
    const onLocate = jest.fn();
    render(<NetTable loaded={loaded} report={report} onLocate={onLocate} />);

    const refs = screen.getAllByRole("button", { name: /^Show pin / });
    expect(refs.map((button) => button.textContent)).toEqual(["J2", "R11", "R21"]);
    expect(refs[1]).toHaveAccessibleName(`Show pin ${report.rows[1]!.pin} of R11`);

    // The row takes a click too; a press on the button is not taken twice.
    fireEvent.click(refs[1]!);
    expect(onLocate.mock.calls).toEqual([[report.rows[1]]]);
  });

  it("writes the reference as words where there is no pin to show, as on a printed page", async () => {
    const loaded = await loadMiniProject();
    const report = buildNetReport(loaded, { sch: [netOf(loaded, "/D0").id], pcb: [] });
    render(<NetTable loaded={loaded} report={report} />);

    expect(screen.queryByRole("button")).toBeNull();
    expect(screen.getByText("R11")).toBeInTheDocument();
  });
});

describe("PrintReport", () => {
  it("prints what to do until something is selected, then the selection under the project's title and source", async () => {
    const loaded = await loadMiniProject();
    const store = storeFor(loaded);
    renderInView(<PrintReport loaded={loaded} title="Mini · Rev A" />, store);
    // Ctrl+P with nothing selected printed a blank page.
    expect(screen.getByText("Mini · Rev A")).toBeInTheDocument();
    expect(screen.getByText("Nothing is selected. Select a net or a part to print its pins.")).toBeInTheDocument();
    expect(screen.queryByRole("row")).toBeNull();
    act(() => store.getState().pickNet("schematic", netOf(loaded, "/D0").id, "replace", "external"));
    expect(screen.queryByText(/Nothing is selected/)).toBeNull();
    expect(screen.getByRole("heading", { name: "Mini · Rev A" })).toBeInTheDocument();
    expect(screen.getByText("mini")).toBeInTheDocument();
    expect(screen.getAllByRole("row")).toHaveLength(4);
  });
});
