/**
 * The GAL Assembler's source as a file in Files.
 *
 * The page keeps one working copy of the source. The strip above the editor
 * is where that copy meets Files: Open reads a GAL source there, Save and
 * Save As write it, and a link from Files opens the file it names. The page
 * runs on a file store held in memory, and what it wrote is read back from
 * the store as Files would read it.
 */
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

jest.mock("@/tools/gal/components/editor/CodeEditor", () => ({
  CodeEditor: ({ value, onChange }: { value: string; onChange: (next: string) => void }) => (
    <textarea aria-label="Source" value={value} onChange={(event) => onChange(event.target.value)} />
  ),
}));
jest.mock("next/navigation", () => jest.requireActual("@/core/lib/__tests__/moduleMocks").navigationModule("/tools/gal/"));
jest.mock("@/layout/views/Header", () => ({ Header: () => null }));
jest.mock("@/layout/views/Footer", () => ({ Footer: () => null }));

import { ToastProvider } from "@/core/components/toast/ToastProvider";
import { navigation } from "@/core/lib/__tests__/moduleMocks";
import type { FileSystem } from "@/core/vfs/lib/FileSystem";
import { createMemoryFileSystem, setFileSystem } from "@/core/vfs/lib/instance";
import { EXAMPLES } from "@/tools/gal/lib/examples";
import { GAL_STORAGE_KEY_OPEN_FILE, GAL_STORAGE_KEY_SOURCE } from "@/tools/gal/lib/storage/keys";
import { Page } from "@/tools/gal/views/Page";

const [GATES, COUNTER] = EXAMPLES;
/** A design that is nobody's example: what a user has typed. */
const MINE = GATES.code.replace("W = A * B * C", "W = A * B");
const DECODER = COUNTER.code.replace("Counter", "Decoder");

let fs: FileSystem;

/*
 * jsdom lays nothing out, so every element is 0 wide and the toolbar, seeing no room, folds all
 * but two of its entries into its overflow menu. The page is tested at a desktop's width.
 */
const offsetWidth = Object.getOwnPropertyDescriptor(HTMLElement.prototype, "offsetWidth")!;
beforeAll(() => Object.defineProperty(HTMLElement.prototype, "offsetWidth", { configurable: true, get: () => 1280 }));
afterAll(() => Object.defineProperty(HTMLElement.prototype, "offsetWidth", offsetWidth));

beforeEach(async () => {
  window.localStorage.clear();
  window.history.replaceState(null, "", "/tools/gal/");
  navigation.searchParams = new URLSearchParams();
  fs = await createMemoryFileSystem();
  await fs.ensureFolder("/GAL");
  setFileSystem(fs);
});

afterEach(() => setFileSystem(null));

const source = () => screen.getByLabelText("Source") as HTMLTextAreaElement;
const strip = () => within(screen.getByText(/Source Code \(\*\.pld\)|\.pld$|\.gal$/, { selector: "span[title]" }).parentElement as HTMLElement);
const stripName = () => screen.getByText(/Source Code \(\*\.pld\)|\.pld$|\.gal$/, { selector: "span[title]" });
const type = (text: string) => fireEvent.change(source(), { target: { value: text } });
const stored = async (path: string) => (await fs.readFile(path)).payload.data;
const pld = (path: string, text: string) => fs.writeFile(path, { encoding: "text", data: text }, { typeId: "gal-source", createParents: true });

async function renderPage() {
  const view = render(
    <ToastProvider>
      <Page />
    </ToastProvider>,
  );
  // The file store is found, and the strip's buttons are there.
  await screen.findByRole("button", { name: "Save As" });
  return view;
}

/** Save As from the strip, under a name, into the folder the dialog opens on. */
async function saveAs(name: string) {
  await userEvent.click(strip().getByRole("button", { name: "Save As" }));
  await userEvent.clear(screen.getByLabelText("File name"));
  await userEvent.type(screen.getByLabelText("File name"), name);
  await userEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Save" }));
  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
}

/** Open from the strip: the file picked in the dialog. */
async function openFromStrip(name: RegExp) {
  await userEvent.click(strip().getByRole("button", { name: "Open" }));
  await userEvent.dblClick(await screen.findByRole("option", { name }));
}

describe("the source's file in Files", () => {
  it("has no file until it is saved to one, and says what the strip always said", async () => {
    await renderPage();

    expect(stripName()).toHaveTextContent("Source Code (*.pld)");
    expect(screen.queryByLabelText("Unsaved changes")).toBeNull();
    expect(window.localStorage.getItem(GAL_STORAGE_KEY_OPEN_FILE)).toBeNull();
  });

  it("is written by Save As as a GAL source, where Files lists it, and is then the open file", async () => {
    await renderPage();
    type(MINE);

    await saveAs("gates");

    await waitFor(() => expect(stripName()).toHaveTextContent("gates.pld"));
    expect(fs.stat("/GAL/gates.pld")).toMatchObject({ kind: "file", typeId: "gal-source", toolId: "gal" });
    expect(await stored("/GAL/gates.pld")).toBe(MINE);
    expect(screen.queryByLabelText("Unsaved changes")).toBeNull();
  });

  it("opens Save As for a source that has no file yet, where Save has nowhere to write", async () => {
    await renderPage();

    await userEvent.click(strip().getByRole("button", { name: "Save" }));

    expect(screen.getByLabelText("Save File")).toBeInTheDocument();
  });

  it("marks an edit as unsaved, and Save writes it back to the file", async () => {
    await renderPage();
    type(MINE);
    await saveAs("gates");
    await waitFor(() => expect(stripName()).toHaveTextContent("gates.pld"));

    type(`${MINE}\n; a comment`);
    expect(screen.getByLabelText("Unsaved changes")).toBeInTheDocument();

    await userEvent.click(strip().getByRole("button", { name: "Save" }));

    await waitFor(() => expect(screen.queryByLabelText("Unsaved changes")).toBeNull());
    expect(await stored("/GAL/gates.pld")).toBe(`${MINE}\n; a comment`);
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("keeps the working copy as it always was: every change is in the browser's own store too", async () => {
    await renderPage();
    type(MINE);
    await saveAs("gates");

    type(`${MINE}\n; not saved to the file`);

    expect(window.localStorage.getItem(GAL_STORAGE_KEY_SOURCE)).toBe(`${MINE}\n; not saved to the file`);
    expect(await stored("/GAL/gates.pld")).toBe(MINE);
  });
});

describe("opening a GAL source from Files", () => {
  it("loads the file picked in the strip's Open, and Save then writes that file", async () => {
    await pld("/GAL/decoder.pld", DECODER);
    await renderPage();

    await openFromStrip(/decoder\.pld/);

    await waitFor(() => expect(source().value).toBe(DECODER));
    expect(stripName()).toHaveTextContent("decoder.pld");
    // An example nobody had changed was in the editor: nothing was asked, and nothing announced.
    expect(screen.queryByRole("alertdialog")).toBeNull();

    type(`${DECODER}\n; edited`);
    await userEvent.click(strip().getByRole("button", { name: "Save" }));
    await waitFor(() => expect(screen.queryByLabelText("Unsaved changes")).toBeNull());
    expect(await stored("/GAL/decoder.pld")).toBe(`${DECODER}\n; edited`);
  });

  it("asks before a file replaces a design the user typed, and leaves it where they say no", async () => {
    await pld("/GAL/decoder.pld", DECODER);
    await renderPage();
    type(MINE);

    await openFromStrip(/decoder\.pld/);

    const question = await screen.findByRole("alertdialog");
    expect(question).toHaveTextContent("Replace the Source?");
    await userEvent.click(within(question).getByRole("button", { name: "Cancel" }));
    expect(source().value).toBe(MINE);
    expect(stripName()).toHaveTextContent("Source Code (*.pld)");
  });

  it("replaces it once they say so, and says that it did", async () => {
    await pld("/GAL/decoder.pld", DECODER);
    await renderPage();
    type(MINE);

    await openFromStrip(/decoder\.pld/);
    await userEvent.click(within(await screen.findByRole("alertdialog")).getByRole("button", { name: "Replace" }));

    await waitFor(() => expect(source().value).toBe(DECODER));
    expect(await within(screen.getByLabelText("Notifications")).findByText('Opened "decoder.pld"')).toBeInTheDocument();
  });

  it("asks nothing over a design that its file holds as it is: Files has it", async () => {
    await pld("/GAL/mine.pld", MINE);
    await pld("/GAL/decoder.pld", DECODER);
    await renderPage();
    await openFromStrip(/mine\.pld/);
    await waitFor(() => expect(source().value).toBe(MINE));

    await openFromStrip(/decoder\.pld/);

    await waitFor(() => expect(source().value).toBe(DECODER));
    expect(screen.queryByRole("alertdialog")).toBeNull();
  });

  it("opens the file a link from Files names, and takes the request off the address", async () => {
    const node = await pld("/GAL/decoder.pld", DECODER);
    window.history.replaceState(null, "", `/tools/gal/?file=${node.id}`);
    navigation.searchParams = new URLSearchParams(window.location.search);

    await renderPage();

    await waitFor(() => expect(source().value).toBe(DECODER));
    expect(stripName()).toHaveTextContent("decoder.pld");
    expect(window.location.search).toBe("");
  });

  it("says so for a link to a file that is gone, and leaves the source as it was", async () => {
    window.history.replaceState(null, "", "/tools/gal/?file=no-such-file");
    navigation.searchParams = new URLSearchParams(window.location.search);

    await renderPage();

    expect(await within(screen.getByLabelText("Notifications")).findByRole("alert")).toHaveTextContent("That file no longer exists.");
    expect(source().value).toBe(GATES.code);
  });

  it("refuses a file that is no GAL source, whatever link named it: Save would write a source into it", async () => {
    const node = await fs.writeFile("/Notes/todo.txt", { encoding: "text", data: "buy solder" }, { createParents: true });
    window.history.replaceState(null, "", `/tools/gal/?file=${node.id}`);
    navigation.searchParams = new URLSearchParams(window.location.search);

    await renderPage();

    expect(await within(screen.getByLabelText("Notifications")).findByRole("alert")).toHaveTextContent('"todo.txt" is not a GAL source.');
    expect(source().value).toBe(GATES.code);
    expect(stripName()).toHaveTextContent("Source Code (*.pld)");
  });

  it("refuses a file that is no text, by what it is", async () => {
    const node = await fs.writeFile("/GAL/chip.pld", { encoding: "bytes", data: new Uint8Array([1, 2, 3]) }, { typeId: "gal-source" });
    window.history.replaceState(null, "", `/tools/gal/?file=${node.id}`);
    navigation.searchParams = new URLSearchParams(window.location.search);

    await renderPage();

    expect(await within(screen.getByLabelText("Notifications")).findByRole("alert")).toHaveTextContent('"chip.pld" is not a text file, so it is no GAL source.');
    expect(source().value).toBe(GATES.code);
    expect(stripName()).toHaveTextContent("Source Code (*.pld)");
  });
});

describe("what is no file's", () => {
  it("lets go of the file when an example is loaded: Save does not write an example over it", async () => {
    await pld("/GAL/mine.pld", MINE);
    await renderPage();
    await openFromStrip(/mine\.pld/);
    await waitFor(() => expect(stripName()).toHaveTextContent("mine.pld"));

    await userEvent.click(screen.getByRole("button", { name: /Examples/ }));
    await userEvent.click(await screen.findByText(COUNTER.name));

    await waitFor(() => expect(source().value).toBe(COUNTER.code));
    expect(stripName()).toHaveTextContent("Source Code (*.pld)");
    expect(window.localStorage.getItem(GAL_STORAGE_KEY_OPEN_FILE)).toBeNull();
    expect(await stored("/GAL/mine.pld")).toBe(MINE);
  });

  it("lets go of the file when a .pld is opened from this computer", async () => {
    await pld("/GAL/mine.pld", MINE);
    await renderPage();
    await openFromStrip(/mine\.pld/);
    await waitFor(() => expect(stripName()).toHaveTextContent("mine.pld"));

    const input = document.querySelector('input[type="file"]') as HTMLInputElement;
    await act(async () => {
      fireEvent.change(input, { target: { files: [new File([DECODER], "from-disk.pld", { type: "text/plain" })] } });
    });

    await waitFor(() => expect(source().value).toBe(DECODER));
    expect(stripName()).toHaveTextContent("Source Code (*.pld)");
  });
});

describe("after a reload", () => {
  it("finds the working copy and the file it belongs to", async () => {
    const first = await renderPage();
    type(MINE);
    await saveAs("gates");
    await waitFor(() => expect(stripName()).toHaveTextContent("gates.pld"));
    first.unmount();

    await renderPage();

    await waitFor(() => expect(stripName()).toHaveTextContent("gates.pld"));
    expect(source().value).toBe(MINE);
    expect(screen.queryByLabelText("Unsaved changes")).toBeNull();
  });

  it("keeps what was typed and not saved to the file, and says it is unsaved", async () => {
    const first = await renderPage();
    type(MINE);
    await saveAs("gates");
    type(`${MINE}\n; typed after the save`);
    first.unmount();

    await renderPage();

    await waitFor(() => expect(stripName()).toHaveTextContent("gates.pld"));
    expect(source().value).toBe(`${MINE}\n; typed after the save`);
    expect(screen.getByLabelText("Unsaved changes")).toBeInTheDocument();
    expect(await stored("/GAL/gates.pld")).toBe(MINE);
  });

  it("is an untitled working copy again where the file has been deleted since", async () => {
    const first = await renderPage();
    type(MINE);
    await saveAs("gates");
    first.unmount();
    await fs.remove("/GAL/gates.pld");

    await renderPage();

    expect(stripName()).toHaveTextContent("Source Code (*.pld)");
    expect(source().value).toBe(MINE);
    expect(window.localStorage.getItem(GAL_STORAGE_KEY_OPEN_FILE)).toBeNull();
  });
});

describe("a file that cannot be written", () => {
  it("turns Save into Save As for a file locked in Files", async () => {
    await pld("/GAL/mine.pld", MINE);
    await renderPage();
    await openFromStrip(/mine\.pld/);
    await waitFor(() => expect(stripName()).toHaveTextContent("mine.pld"));
    await act(async () => {
      await fs.setLocked("/GAL/mine.pld", true);
    });

    await userEvent.click(strip().getByRole("button", { name: "Save" }));

    expect(screen.getByLabelText("Save File")).toBeInTheDocument();
    expect(await stored("/GAL/mine.pld")).toBe(MINE);
  });
});
