/**
 * A Schematic device's sub-sheet, in the Properties panel.
 *
 * It was a one-line text field: a sub-circuit could be given only by pasting
 * a whole saved file's JSON into it, and there was no way to get it out
 * again. It is a file now, loaded and downloaded, with its ports counted.
 */
import "@testing-library/jest-dom";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MAX_FILE_INPUT_BYTES } from "@/core/agent/lib/files";
import { triggerDownload } from "@/core/lib/download";
import { ConfigRow } from "@/tools/logic/components/property-panel/ConfigRow";
import { LogicRuntime } from "@/tools/logic/lib/LogicRuntime";
import { getDeviceDefinition } from "@/tools/logic/lib/devices/index";
import { buildSavedSchematic, NOT_A_SCHEMATIC_MESSAGE } from "@/tools/logic/lib/saved-schematic";

jest.mock("@/core/lib/download", () => ({ triggerDownload: jest.fn() }));

beforeEach(() => jest.mocked(triggerDownload).mockClear());

const SUB_SHEET = getDeviceDefinition("SCHEMATIC")!.getConfigMetadata!().schematicJson;

/** A saved sheet: inputs A and B into an AND gate, and its output Y. */
const AND_SHEET = (() => {
  const runtime = new LogicRuntime();
  const a = runtime.addDevice("SHEET_INPUT", { label: "A" });
  const b = runtime.addDevice("SHEET_INPUT", { label: "B" });
  const gate = runtime.addDevice("AND");
  const y = runtime.addDevice("SHEET_OUTPUT", { label: "Y" });
  runtime.addConnection({ deviceId: a, pinName: "OUT" }, { deviceId: gate, pinName: "IN0" });
  runtime.addConnection({ deviceId: b, pinName: "OUT" }, { deviceId: gate, pinName: "IN1" });
  runtime.addConnection({ deviceId: gate, pinName: "OUT" }, { deviceId: y, pinName: "IN" });
  const positions = new Map([a, b, gate, y].map((id, index) => [id, { x: 40 + 100 * index, y: 40 }]));
  return JSON.stringify(
    buildSavedSchematic({ kind: "circuit", runtime: runtime.serialize(), positions, wires: new Map(), junctions: new Map(), decorations: new Map(), groups: new Map(), nextWireId: 0, nextJunctionId: 0, nextDecorationId: 0, nextGroupId: 0 }),
  );
})();

function mount(value: string) {
  const onChange = jest.fn();
  const view = render(<ConfigRow label="schematicJson" value={value} onChange={onChange} metadata={SUB_SHEET} />);
  const choose = (file: File) => fireEvent.change(view.container.querySelector('input[type="file"]')!, { target: { files: [file] } });
  return { onChange, choose };
}

describe("a Schematic device's sub-sheet", () => {
  it("is a file to load, not a field to paste into", () => {
    mount("");

    expect(SUB_SHEET).toMatchObject({ type: "schematic-file" });
    expect(screen.queryByRole("textbox")).toBeNull();
    expect(screen.getByRole("button", { name: "Load Sheet" })).toBeEnabled();
    expect(screen.getByText("No sheet loaded")).toBeVisible();
    // Nothing to download yet.
    expect(screen.getByRole("button", { name: "Download Sheet" })).toBeDisabled();
  });

  it("takes a saved sheet's file: the config is the file's text", async () => {
    const { onChange, choose } = mount("");

    choose(new File([AND_SHEET], "and-gate.json", { type: "application/json" }));

    await waitFor(() => expect(onChange).toHaveBeenCalledWith(AND_SHEET));
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("counts the ports of the sheet it holds", () => {
    mount(AND_SHEET);

    expect(screen.getByText("2 inputs, 1 output")).toBeVisible();
    expect(screen.queryByText("No sheet loaded")).toBeNull();
  });

  it("refuses a file that carries no circuit, says why, and keeps the sheet it holds", async () => {
    const { onChange, choose } = mount(AND_SHEET);

    choose(new File(['{"notes": "nothing here"}'], "notes.json", { type: "application/json" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(`notes.json was not loaded. ${NOT_A_SCHEMATIC_MESSAGE}`);
    expect(onChange).not.toHaveBeenCalled();
    expect(screen.getByText("2 inputs, 1 output")).toBeVisible();
  });

  it("refuses a file larger than a sheet may be", async () => {
    const { onChange, choose } = mount("");
    const huge = new File(["{}"], "huge.json", { type: "application/json" });
    Object.defineProperty(huge, "size", { value: MAX_FILE_INPUT_BYTES + 1 });

    choose(huge);

    expect(await screen.findByRole("alert")).toHaveTextContent("huge.json was not loaded. A sheet can be up to 16 MB.");
    expect(onChange).not.toHaveBeenCalled();
  });

  it("takes the next file after one it refused, and stops saying the first was refused", async () => {
    const { onChange, choose } = mount("");
    choose(new File(["just words"], "notes.txt", { type: "text/plain" }));
    await screen.findByRole("alert");

    choose(new File([AND_SHEET], "and-gate.json", { type: "application/json" }));

    await waitFor(() => expect(onChange).toHaveBeenCalledWith(AND_SHEET));
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("downloads the sheet as it is held", async () => {
    mount(AND_SHEET);

    fireEvent.click(screen.getByRole("button", { name: "Download Sheet" }));

    expect(triggerDownload).toHaveBeenCalledTimes(1);
    const [blob, name] = jest.mocked(triggerDownload).mock.calls[0]!;
    expect(name).toBe("sub-sheet.json");
    expect((blob as Blob).size).toBe(new Blob([AND_SHEET]).size);
    expect((blob as Blob).type).toBe("application/json");
  });

  it("says what is wrong with a sheet it holds that carries no circuit, as one pasted before may", () => {
    mount('{"notes": "nothing here"}');

    expect(screen.getByText(NOT_A_SCHEMATIC_MESSAGE)).toBeVisible();
    // It can still be taken out to be looked at.
    expect(screen.getByRole("button", { name: "Download Sheet" })).toBeEnabled();
  });

  // A sheet that reads and cannot be built (two devices under one id) said nothing here: its ports were counted as a sheet's that runs.
  it("says what is wrong with a sheet it holds whose circuit cannot be built", () => {
    const twice = JSON.parse(AND_SHEET);
    const circuit = twice.runtime ?? twice;
    circuit.devices.push({ ...circuit.devices.find((device: { type: string }) => device.type === "AND") });
    mount(JSON.stringify(twice));

    expect(screen.getByText(/^Duplicate device id: /)).toBeVisible();
    expect(screen.queryByText(/2 inputs, 1 output/)).toBeNull();
  });
});
