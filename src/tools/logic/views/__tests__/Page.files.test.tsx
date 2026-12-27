/**
 * The Logic Simulator's sheet as a file in Files.
 *
 * A sheet was kept nowhere but in a download. The strip under the file
 * toolbar is where it meets Files: Open reads a schematic there, Save and
 * Save As write it, and a link from Files opens the file it names. The page
 * runs on a file store held in memory, and what it wrote is read back from
 * the store as Files would read it.
 */

import { act, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { mountAgentSurface } from "@/core/agent/testing/runAgentContracts";
import { navigation } from "@/core/lib/__tests__/moduleMocks";
import type { FileSystem } from "@/core/vfs/lib/FileSystem";
import { createMemoryFileSystem, setFileSystem } from "@/core/vfs/lib/instance";
import { LogicRuntime } from "@/tools/logic/lib/LogicRuntime";
import { buildSavedSchematic, parseSavedSchematic } from "@/tools/logic/lib/saved-schematic";
import { Page } from "@/tools/logic/views/Page";

jest.mock("next/navigation", () => jest.requireActual("@/core/lib/__tests__/moduleMocks").navigationModule("/tools/logic/"));
jest.mock("@/layout/views/Header", () => ({ Header: () => null }));
jest.mock("@/layout/views/Footer", () => ({ Footer: () => null }));

beforeAll(() => {
  Object.defineProperty(SVGElement.prototype, "getBBox", {
    configurable: true,
    value: () => ({ x: 0, y: 0, width: 40, height: 12 }),
  });
});

/** A saved file: Sheet Input A driving Sheet Output Y. */
const BUFFER = (() => {
  const runtime = new LogicRuntime();
  const a = runtime.addDevice("SHEET_INPUT", { label: "A" });
  const y = runtime.addDevice("SHEET_OUTPUT", { label: "Y" });
  runtime.addConnection({ deviceId: a, pinName: "OUT" }, { deviceId: y, pinName: "IN" });
  return JSON.parse(
    JSON.stringify(
      buildSavedSchematic({
        kind: "circuit",
        runtime: runtime.serialize(),
        positions: new Map([
          [a, { x: 40, y: 40 }],
          [y, { x: 240, y: 40 }],
        ]),
        wires: new Map(),
        junctions: new Map(),
        decorations: new Map(),
        groups: new Map(),
        nextWireId: 0,
        nextJunctionId: 0,
        nextDecorationId: 0,
        nextGroupId: 0,
        sniffers: [],
      }),
    ),
  ) as unknown;
})();

let fs: FileSystem;

beforeEach(async () => {
  window.localStorage.clear();
  window.history.replaceState(null, "", "/tools/logic/");
  navigation.searchParams = new URLSearchParams();
  fs = await createMemoryFileSystem();
  await fs.ensureFolder("/Schematics");
  setFileSystem(fs);
});

afterEach(() => setFileSystem(null));

const strip = () => within(document.querySelector("[data-logic-file-strip]") as HTMLElement);
/** The name the strip shows, without the mark for unsaved work that follows it. */
const stripName = () => (document.querySelector("[data-logic-file-strip] span[title]") as HTMLElement).childNodes[0]!.textContent;
const devicesDrawn = () => document.querySelectorAll("g.devices-layer > g").length;
const devicesIn = async (path: string) => ((await fs.readFile(path)).payload.data as { runtime: { devices: unknown[] } }).runtime.devices.length;
const bufferInFiles = (path = "/Schematics/buffer.wgl.json") => fs.writeFile(path, { encoding: "json", data: BUFFER }, { typeId: "schematic", createParents: true });

async function openEditor() {
  const { ctx, view } = await mountAgentSurface(<Page />, { surface: "/tools/logic" });
  await screen.findByRole("button", { name: "Save As" });
  const placeLed = async (x = 400) => expect(await ctx.call("logic_place_device", { type: "LED", x, y: 40 })).toMatchObject({ ok: true });
  return { ...ctx, placeLed, close: view.unmount };
}

async function saveAs(name: string) {
  await userEvent.click(strip().getByRole("button", { name: "Save As" }));
  await userEvent.clear(screen.getByLabelText("File name"));
  await userEvent.type(screen.getByLabelText("File name"), name);
  await userEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Save" }));
  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
}

async function openFromStrip(name: RegExp) {
  await userEvent.click(strip().getByRole("button", { name: "Open" }));
  await userEvent.dblClick(await screen.findByRole("option", { name }));
}

describe("the sheet's file in Files", () => {
  it("has no file until it is saved to one, and no mark on a blank sheet", async () => {
    await openEditor();

    expect(stripName()).toBe("Untitled schematic");
    expect(strip().queryByLabelText("Unsaved changes")).toBeNull();
  });

  it("marks work that is in no file, as the leave guard counts it", async () => {
    const { placeLed } = await openEditor();

    await placeLed();

    expect(strip().getByLabelText("Unsaved changes")).toBeInTheDocument();
  });

  it("is written by Save As as a schematic the editor opens, where Files lists it, and is then the sheet's file", async () => {
    const { placeLed } = await openEditor();
    await placeLed();

    await saveAs("blinker");

    await waitFor(() => expect(stripName()).toBe("blinker.wgl.json"));
    expect(fs.stat("/Schematics/blinker.wgl.json")).toMatchObject({ kind: "file", typeId: "schematic", toolId: "logic" });
    const stored = parseSavedSchematic(JSON.stringify((await fs.readFile("/Schematics/blinker.wgl.json")).payload.data));
    expect(stored).toMatchObject({ success: true, data: { document: { kind: "circuit" } } });
    expect(await devicesIn("/Schematics/blinker.wgl.json")).toBe(1);
    // The sheet went to a file: it has no unsaved work, for the strip and for the leave guard alike.
    expect(strip().queryByLabelText("Unsaved changes")).toBeNull();
  });

  it("writes later work back with Save, with no dialog in the way", async () => {
    const { placeLed } = await openEditor();
    await placeLed();
    await saveAs("blinker");
    await waitFor(() => expect(stripName()).toBe("blinker.wgl.json"));

    await placeLed(500);
    expect(strip().getByLabelText("Unsaved changes")).toBeInTheDocument();
    await userEvent.click(strip().getByRole("button", { name: "Save" }));

    await waitFor(() => expect(strip().queryByLabelText("Unsaved changes")).toBeNull());
    expect(await devicesIn("/Schematics/blinker.wgl.json")).toBe(2);
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("opens Save As for a sheet that has no file yet, where Save has nowhere to write", async () => {
    await openEditor();

    await userEvent.click(strip().getByRole("button", { name: "Save" }));

    expect(screen.getByLabelText("Save File")).toBeInTheDocument();
  });
});

describe("opening a schematic from Files", () => {
  it("puts the file picked in the strip's Open on the sheet, and Save then writes that file", async () => {
    await bufferInFiles();
    const { placeLed } = await openEditor();

    await openFromStrip(/buffer\.wgl\.json/);

    await waitFor(() => expect(devicesDrawn()).toBe(2));
    expect(stripName()).toBe("buffer.wgl.json");
    expect(strip().queryByLabelText("Unsaved changes")).toBeNull();
    // A blank sheet was there: nothing was asked.
    expect(screen.queryByRole("alertdialog")).toBeNull();

    await placeLed();
    await userEvent.click(strip().getByRole("button", { name: "Save" }));
    await waitFor(() => expect(strip().queryByLabelText("Unsaved changes")).toBeNull());
    expect(await devicesIn("/Schematics/buffer.wgl.json")).toBe(3);
  });

  it("asks before a file replaces a sheet with unsaved work, and leaves it where the user says no", async () => {
    await bufferInFiles();
    const { placeLed } = await openEditor();
    await placeLed();

    await openFromStrip(/buffer\.wgl\.json/);

    const question = await screen.findByRole("alertdialog");
    await userEvent.click(within(question).getByRole("button", { name: "Cancel" }));
    expect(devicesDrawn()).toBe(1);
    expect(stripName()).toBe("Untitled schematic");
  });

  it("replaces it once they say so, and says that it did", async () => {
    await bufferInFiles();
    const { placeLed } = await openEditor();
    await placeLed();

    await openFromStrip(/buffer\.wgl\.json/);
    const question = await screen.findByRole("alertdialog");
    await userEvent.click(within(question).getAllByRole("button").at(-1)!);

    await waitFor(() => expect(devicesDrawn()).toBe(2));
    expect(await within(screen.getByLabelText("Notifications")).findByText('Opened "buffer.wgl.json".')).toBeInTheDocument();
  });

  it("opens the file a link from Files names, and takes the request off the address", async () => {
    const node = await bufferInFiles();
    window.history.replaceState(null, "", `/tools/logic/?file=${node.id}`);
    navigation.searchParams = new URLSearchParams(window.location.search);

    await openEditor();

    await waitFor(() => expect(devicesDrawn()).toBe(2));
    expect(stripName()).toBe("buffer.wgl.json");
    expect(window.location.search).toBe("");
  });

  it("opens a snapshot as a sheet with no file and says why: Save would write a circuit over its saved state", async () => {
    await fs.writeFile("/Schematics/running.wgl.json", { encoding: "json", data: { ...(BUFFER as object), kind: "snapshot" } }, { typeId: "schematic" });
    await openEditor();

    await openFromStrip(/running\.wgl\.json/);

    await waitFor(() => expect(devicesDrawn()).toBe(2));
    expect(screen.getByText("Opened snapshot running.wgl.json")).toBeInTheDocument();
    expect(screen.getByText(/The snapshot stays as it is in Files: Save writes a circuit, to a file of its own\./)).toBeInTheDocument();
    expect(stripName()).toBe("Untitled schematic");
    // Save has nowhere to write: it is Save As.
    await userEvent.click(strip().getByRole("button", { name: "Save" }));
    expect(screen.getByLabelText("Save File")).toBeInTheDocument();
    expect((await fs.readFile("/Schematics/running.wgl.json")).payload.data).toMatchObject({ kind: "snapshot" });
  });

  it("says what the reader says of a schematic file that does not hold one, on the sheet, and takes no file", async () => {
    await fs.writeFile("/Schematics/junk.wgl.json", { encoding: "json", data: { not: "a schematic" } }, { typeId: "schematic" });
    await openEditor();

    await openFromStrip(/junk\.wgl\.json/);

    expect(await screen.findByText("Could not open junk.wgl.json")).toBeInTheDocument();
    expect(stripName()).toBe("Untitled schematic");
  });

  it("refuses a file that is no schematic file, whatever link named it: Save would write a sheet into it", async () => {
    const song = await fs.writeFile("/Songs/intro.rsong.json", { encoding: "json", data: BUFFER }, { typeId: "song", createParents: true });
    window.history.replaceState(null, "", `/tools/logic/?file=${song.id}`);
    navigation.searchParams = new URLSearchParams(window.location.search);

    await openEditor();

    expect(await within(screen.getByLabelText("Notifications")).findByRole("alert")).toHaveTextContent('"intro.rsong.json" is not a schematic.');
    expect(devicesDrawn()).toBe(0);
    expect(stripName()).toBe("Untitled schematic");
  });

  it("says so for a link to a file that is gone", async () => {
    window.history.replaceState(null, "", "/tools/logic/?file=no-such-file");
    navigation.searchParams = new URLSearchParams(window.location.search);

    await openEditor();

    expect(await within(screen.getByLabelText("Notifications")).findByRole("alert")).toHaveTextContent("That file no longer exists.");
  });
});

describe("what is no file's", () => {
  it("lets go of the file when New clears the sheet: Save does not write a blank sheet over it", async () => {
    await bufferInFiles();
    const { call } = await openEditor();
    await openFromStrip(/buffer\.wgl\.json/);
    await waitFor(() => expect(stripName()).toBe("buffer.wgl.json"));

    expect(await call("logic_new_schematic")).toMatchObject({ ok: true });

    await waitFor(() => expect(stripName()).toBe("Untitled schematic"));
    await userEvent.click(strip().getByRole("button", { name: "Save" }));
    // Nowhere to write: it is Save As.
    expect(screen.getByLabelText("Save File")).toBeInTheDocument();
    expect(await devicesIn("/Schematics/buffer.wgl.json")).toBe(2);
  });

  it("turns Save into Save As for a file locked in Files", async () => {
    await bufferInFiles();
    const { placeLed } = await openEditor();
    await openFromStrip(/buffer\.wgl\.json/);
    await waitFor(() => expect(stripName()).toBe("buffer.wgl.json"));
    await placeLed();
    await act(async () => {
      await fs.setLocked("/Schematics/buffer.wgl.json", true);
    });

    await userEvent.click(strip().getByRole("button", { name: "Save" }));

    expect(screen.getByLabelText("Save File")).toBeInTheDocument();
    expect(await devicesIn("/Schematics/buffer.wgl.json")).toBe(2);
  });
});
