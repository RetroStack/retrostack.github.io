/**
 * The editor and the file store: Open, Save As into a folder, and a set whose
 * file was locked or deleted in Files while it was open.
 *
 * Nothing of the library is stubbed here. The page runs on the real storage
 * over a file store held in memory, because what is asserted is what ends up
 * in that store: where a copy was written, and that a locked or deleted file
 * was not written over or brought back.
 *
 * The file store's Open and Save dialogs, its folder memory and its "this
 * file cannot be saved in place" rule were reached by nothing but their own
 * tests. Save As asked for a name and put every set in one folder.
 */
const push = jest.fn();
const replace = jest.fn();
let searchParams = new URLSearchParams();
jest.mock("next/navigation", () => ({
  useRouter: () => ({ push, replace, back: jest.fn() }),
  useSearchParams: () => searchParams,
  usePathname: () => "/tools/character-rom-editor/edit",
}));
jest.mock("@/core/components/toast/useToast", () => jest.requireActual("@/core/lib/__tests__/moduleMocks").toastModule());
jest.mock("@/layout/views/Header", () => ({ Header: () => null }));
jest.mock("@/layout/views/Footer", () => ({ Footer: () => null }));
// The hundred-odd bundled sets have their own tests and are not this file's subject.
jest.mock("@/tools/character-editor/lib/storage/seedCharacterSets", () => ({
  ...jest.requireActual("@/tools/character-editor/lib/storage/seedCharacterSets"),
  seedCharacterSets: async () => ({ written: 0, updated: 0, unchanged: 0, blocked: [] }),
}));

import { act, cleanup, configure, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { installCanvas2D, uninstallCanvas2D } from "@/core/lib/__tests__/canvasFake";
import { toasts } from "@/core/lib/__tests__/moduleMocks";
import { ToolProvider } from "@/core/hooks/useToolContext";
import { serializeCharacterSet } from "@/core/lib/rom/codec";
import type { FileSystem } from "@/core/vfs/lib/FileSystem";
import { createMemoryFileSystem, setFileSystem } from "@/core/vfs/lib/instance";
import { vfsLastFolderKey } from "@/core/vfs/lib/keys";
import { createMockCharacterSet } from "@/tools/character-editor/lib/__tests__/testUtils";
import { SET_FILE_GONE, SET_FILE_LOCKED } from "@/tools/character-editor/lib/messages";
import { characterStorage } from "@/tools/character-editor/lib/storage/characterStorage";
import { CHARACTER_SET_TOOL_ID } from "@/tools/character-editor/lib/storage/vfsMapping";
import { characterEditorConfig } from "@/tools/character-editor/lib/toolConfig";
import { Page } from "../Page";

jest.setTimeout(30_000);
configure({ asyncUtilTimeout: 10_000 });

const ROOT = "/Character ROMs";
let fs: FileSystem;

/** A set of the user's own, stored as the app stores one; answers its id. */
const store = (name: string, folder?: string) =>
  characterStorage.save(serializeCharacterSet(createMockCharacterSet({ metadata: { id: "", name, isBuiltIn: false }, characterCount: 4 })), folder ? { folder } : undefined);

async function open(id: string) {
  searchParams = new URLSearchParams(`id=${id}`);
  render(
    <ToolProvider config={characterEditorConfig}>
      <Page />
    </ToolProvider>,
  );
  await waitFor(() => expect(screen.queryByText("Loading character set...")).not.toBeInTheDocument());
  return userEvent.setup();
}
const toolbar = (name: string) => screen.getAllByRole("button", { name })[0]!;
const filesIn = (folder: string) => fs.list(folder).nodes.map((node) => node.name);

beforeAll(async () => {
  Object.defineProperty(HTMLElement.prototype, "offsetWidth", { configurable: true, get: () => 4000 });
  // One file store for the file, as a page has one: the storage keeps the store it first opened.
  fs = await createMemoryFileSystem();
  setFileSystem(fs);
  await fs.ensureFolder(`${ROOT}/Projects`);
});
beforeEach(() => {
  installCanvas2D();
  localStorage.clear();
  toasts.length = 0;
  push.mockReset();
});
afterEach(() => {
  cleanup();
  uninstallCanvas2D();
});

describe("Save Set As, through the file dialog", () => {
  it("opens beside the open set, named as a copy of it, and saves into the folder that is chosen", async () => {
    const id = await store("Alpha");
    const user = await open(id);

    await user.click(toolbar("Save Set As"));
    const dialog = await screen.findByRole("dialog", { name: "Save Set As" });
    expect(within(dialog).getByLabelText("File name")).toHaveValue("Alpha (Copy)");
    expect(within(dialog).getByText(`Saves to ${ROOT}/Alpha (Copy).chr`)).toBeInTheDocument();

    await user.dblClick(within(dialog).getByRole("option", { name: /Projects/ }));
    await user.clear(within(dialog).getByLabelText("File name"));
    await user.type(within(dialog).getByLabelText("File name"), "Mine");
    await user.click(within(dialog).getByRole("button", { name: "Save" }));

    await waitFor(() => expect(filesIn(`${ROOT}/Projects`)).toEqual(["Mine.chr"]));
    const copy = fs.stat(`${ROOT}/Projects/Mine.chr`)!;
    // The copy is opened, the folder remembered, and the set it was made from is as it was.
    await waitFor(() => expect(push).toHaveBeenCalledWith(`/tools/character-rom-editor/edit?id=${copy.id}`));
    expect(toasts).toContainEqual({ kind: "success", message: 'Saved as "Mine"' });
    expect(localStorage.getItem(vfsLastFolderKey(CHARACTER_SET_TOOL_ID))).toBe(`${ROOT}/Projects`);
    expect(screen.queryByRole("dialog", { name: "Save Set As" })).toBeNull();
    expect((await characterStorage.getById(copy.id))?.metadata).toMatchObject({ name: "Mine", origin: "copied", copiedFromName: "Alpha" });
    expect(fs.statById(id)?.path).toBe(`${ROOT}/Alpha.chr`);
  });

  it("opens again in the folder the copy went to, once that copy is the open set", async () => {
    const id = await store("Beta", `${ROOT}/Projects`);
    const user = await open(id);

    await user.click(toolbar("Save Set As"));

    const dialog = await screen.findByRole("dialog", { name: "Save Set As" });
    expect(within(dialog).getByText(`Saves to ${ROOT}/Projects/Beta (Copy).chr`)).toBeInTheDocument();
  });

  // A copy is a new set. It never takes another's place, so the dialog has no Replace to offer.
  it("refuses a name already taken in that folder, and writes nothing", async () => {
    const taken = await store("Taken");
    const id = await store("Gamma");
    const user = await open(id);
    await user.click(toolbar("Save Set As"));
    const dialog = await screen.findByRole("dialog", { name: "Save Set As" });

    await user.clear(within(dialog).getByLabelText("File name"));
    await user.type(within(dialog).getByLabelText("File name"), "taken");

    expect(within(dialog).getByText("A file of that name is already here. Choose another name.")).toBeInTheDocument();
    expect(within(dialog).queryByRole("button", { name: "Replace" })).toBeNull();
    expect(within(dialog).getByRole("button", { name: "Save" })).toBeDisabled();
    expect(fs.statById(taken)?.path).toBe(`${ROOT}/Taken.chr`);
    expect(push).not.toHaveBeenCalled();
  });
});

describe("Open Set", () => {
  it("lists the sets in Files and opens the one that is chosen", async () => {
    const other = await store("Delta");
    const id = await store("Epsilon");
    const user = await open(id);

    await user.click(toolbar("Open Set"));
    const dialog = await screen.findByRole("dialog", { name: "Open Set" });
    await user.dblClick(within(dialog).getByRole("option", { name: /Delta\.chr/ }));

    expect(push).toHaveBeenCalledWith(`/tools/character-rom-editor/edit?id=${other}`);
    expect(screen.queryByRole("dialog", { name: "Open Set" })).toBeNull();
  });

  it("asks about unsaved changes before it leaves the set that has them", async () => {
    const other = await store("Zeta");
    const id = await store("Eta");
    const user = await open(id);
    await user.click(toolbar("Invert Colors"));

    await user.click(toolbar("Open Set"));
    await user.dblClick(within(await screen.findByRole("dialog", { name: "Open Set" })).getByRole("option", { name: /Zeta\.chr/ }));

    expect(push).not.toHaveBeenCalled();
    expect(await screen.findByText("You have unsaved changes. Save them before leaving this set?")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Don't Save" }));
    expect(push).toHaveBeenCalledWith(`/tools/character-rom-editor/edit?id=${other}`);
  });

  it("does nothing for the set that is already open", async () => {
    const id = await store("Theta");
    const user = await open(id);

    await user.click(toolbar("Open Set"));
    await user.dblClick(within(await screen.findByRole("dialog", { name: "Open Set" })).getByRole("option", { name: /Theta\.chr/ }));

    expect(push).not.toHaveBeenCalled();
    expect(screen.queryByRole("dialog", { name: "Open Set" })).toBeNull();
  });
});

/*
 * Save wrote where the set was opened from, whatever had become of that file.
 * Locked in Files, the write was refused with the store's own words. Deleted
 * there, the set was saved as a new file under an id the page did not have, so
 * the next save found its own name taken and was refused for good.
 */
describe("Save, on a set whose file changed in Files while it was open", () => {
  it("turns into Save As when the file was locked, says why, and leaves the file as it was", async () => {
    const id = await store("Iota");
    const user = await open(id);
    const before = (await fs.readFileById(id)).payload.data;
    await user.click(toolbar("Invert Colors"));
    await act(async () => {
      await fs.setLocked(`${ROOT}/Iota.chr`, true);
    });

    await user.click(toolbar("Save Set"));

    expect(await screen.findByRole("dialog", { name: "Save Set As" })).toBeInTheDocument();
    expect(toasts).toEqual([{ kind: "info", message: SET_FILE_LOCKED }]);
    expect((await fs.readFileById(id)).payload.data).toEqual(before);
  });

  it("turns into Save As when the file was deleted, and does not bring the set back under another id", async () => {
    const id = await store("Kappa");
    const user = await open(id);
    await user.click(toolbar("Invert Colors"));
    await act(async () => {
      await fs.remove(`${ROOT}/Kappa.chr`);
    });

    await user.click(toolbar("Save Set"));

    expect(await screen.findByRole("dialog", { name: "Save Set As" })).toBeInTheDocument();
    expect(toasts).toEqual([{ kind: "info", message: SET_FILE_GONE }]);
    expect(fs.stat(`${ROOT}/Kappa.chr`)).toBeNull();
    // The work is kept by saving it under a name: the dialog offers the set's own.
    expect(within(screen.getByRole("dialog", { name: "Save Set As" })).getByLabelText("File name")).toHaveValue("Kappa");
  });

  it("saves in place as it always did while the file is there and unlocked", async () => {
    const id = await store("Lambda");
    const user = await open(id);
    await user.click(toolbar("Invert Colors"));

    await user.click(toolbar("Save Set"));

    await waitFor(() => expect(toasts).toEqual([{ kind: "success", message: expect.stringContaining("Lambda") }]));
    expect(screen.queryByRole("dialog", { name: "Save Set As" })).toBeNull();
    expect(fs.statById(id)?.path).toBe(`${ROOT}/Lambda.chr`);
  });
});
