/**
 * The project library, the KiCad Viewer's landing page.
 *
 * Driven over a real in-memory file system, so seeding, listing, filtering and the card
 * actions all run; only the hosted index's fetch, navigation and toasts are stood in for.
 */
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { setFileSystem, createMemoryFileSystem } from "@/core/vfs/lib/instance";
import type { FileSystem } from "@/core/vfs/lib/FileSystem";
import { buildBundle } from "@/tools/schematics/lib/kicad/bundle/buildBundle";
import { DEFAULT_DRAWING_SHEET } from "@/tools/schematics/lib/kicad/wks/defaultDrawingSheet";
import { PROJECTS_FOLDER, saveImportedProject } from "@/tools/schematics/lib/storage/projectFiles";
import { readMini } from "@/tools/schematics/testing/miniProject";
import { Page } from "@/tools/schematics/views/Page";
import { readProjectFiles } from "@/tools/schematics/lib/import/readProjectFiles";
import { downloads, navigation } from "@/core/lib/__tests__/moduleMocks";
const { push } = navigation;

jest.mock("@/core/lib/download", () => jest.requireActual("@/core/lib/__tests__/moduleMocks").downloadModule());
/** What the browser was handed to save: each file's name and text. */
const saved = async () => Promise.all(downloads.map(async ({ name, blob }) => ({ name, text: new TextDecoder().decode(await blob.arrayBuffer()) })));

const toasts: string[] = [];
jest.mock("@/core/components/toast/useToast", () => ({
  useToast: () => ({ success: (message: string) => toasts.push(message), error: (message: string) => toasts.push(`error: ${message}`) }),
}));
jest.mock("next/navigation", () => jest.requireActual("@/core/lib/__tests__/moduleMocks").navigationModule("/tools/schematics/"));
jest.mock("@/core/hooks/useFocusTrap", () => ({ useFocusTrap: () => ({ current: null }) }));

let hostedIndex: () => Promise<unknown>;
jest.mock("@/tools/schematics/lib/storage/hostedIndex", () => ({ loadHostedIndex: () => hostedIndex() }));

let fs: FileSystem;

beforeEach(async () => {
  const { readProjectIndex } = jest.requireActual<typeof import("@/tools/schematics/lib/readProjectIndex")>("@/tools/schematics/lib/readProjectIndex");
  hostedIndex = async () => readProjectIndex();
  fs = await createMemoryFileSystem();
  setFileSystem(fs);
  toasts.length = 0;
  downloads.length = 0;
  push.mockReset();
  localStorage.clear();
});

afterEach(() => setFileSystem(null));

/** The cards' headings, in the order shown. */
const headings = () =>
  screen
    .queryAllByRole("heading", { level: 3 })
    .filter((heading) => heading.closest(".card-retro"))
    .map((heading) => heading.textContent);

async function importMini() {
  const mini = await buildBundle({ id: "mini", name: "mini", source: { kind: "directory", name: "mini.zip" }, read: readMini, defaultDrawingSheet: DEFAULT_DRAWING_SHEET });
  return saveImportedProject(fs, mini);
}

describe("the KiCad Viewer's library", () => {
  it("lists the hosted boards by name, seeded into this browser's files", async () => {
    render(<Page />);
    await waitFor(() => expect(headings()).toHaveLength(9));
    expect(headings()[0]).toBe("TRS-80 Model I - Expansion Interface - Rev D");
    expect(headings()).toContain("TRS-80 Model I Rev G");
    expect(screen.getByText("9 projects")).toBeInTheDocument();
    expect(fs.list(PROJECTS_FOLDER).nodes).toHaveLength(9);
  });

  it("opens a hosted project at its own address, and an imported one by its file", async () => {
    const imported = await importMini();
    render(<Page />);
    await waitFor(() => expect(headings()).toHaveLength(10));
    const card = (name: string) => screen.getByRole("heading", { name }).closest(".card-retro") as HTMLElement;
    fireEvent.click(within(card("TRS-80 Model I Rev G")).getByRole("button", { name: "Open" }));
    expect(push).toHaveBeenLastCalledWith("/tools/schematics/trs80-model-i-g-e1/");
    fireEvent.click(within(card("Mini fixture")).getByRole("button", { name: "Open" }));
    expect(push).toHaveBeenLastCalledWith(`/tools/schematics/view/?file=${imported.id}`);
  });

  it("finds a project by its repository", async () => {
    render(<Page />);
    await waitFor(() => expect(headings()).toHaveLength(9));
    fireEvent.change(screen.getByPlaceholderText("Search projects..."), { target: { value: "XRX-III" } });
    expect(headings()).toEqual(["XRX"]);
  });

  it("deletes an imported project after asking, and says so", async () => {
    await importMini();
    render(<Page />);
    await waitFor(() => expect(headings()).toHaveLength(10));
    const card = screen.getByRole("heading", { name: "Mini fixture" }).closest(".card-retro") as HTMLElement;
    fireEvent.click(within(card).getByRole("button", { name: "Project actions" }));
    fireEvent.click(screen.getByRole("menuitem", { name: "Delete" }));
    fireEvent.click(within(screen.getByRole("alertdialog")).getByRole("button", { name: "Delete" }));
    await waitFor(() => expect(headings()).toHaveLength(9));
    expect(toasts.some((message) => /deleted/i.test(message))).toBe(true);
    expect(fs.exists(`${PROJECTS_FOLDER}/Mini fixture.kicad.json`)).toBe(false);
  });

  it("selects imports only, and a bulk delete removes every one of them", async () => {
    // A tap on a built-in selected it, and the bulk delete then failed
    // part-way, at the built-in, with the imports after it still there.
    await importMini();
    // The same design imported a second time, under an id of its own.
    const again = await buildBundle({ id: "mini-two", name: "mini", source: { kind: "directory", name: "again.zip" }, read: readMini, defaultDrawingSheet: DEFAULT_DRAWING_SHEET });
    await saveImportedProject(fs, again);
    render(<Page />);
    await waitFor(() => expect(headings()).toHaveLength(11));
    const importedFiles = () => fs.list(PROJECTS_FOLDER).nodes.filter((node) => node.name.startsWith("Mini fixture"));
    const imported = importedFiles().map((node) => node.name.replace(/\.kicad\.json$/, ""));
    expect(imported).toHaveLength(2);
    const card = (name: string) => screen.getAllByRole("heading", { name }).map((heading) => heading.closest(".card-retro")).find(Boolean) as HTMLElement;

    fireEvent.click(screen.getByRole("button", { name: "Select" }));
    fireEvent.click(card("TRS-80 Model I Rev G"));
    expect(screen.queryByRole("button", { name: /^Delete \(/ })).toBeNull();

    for (const name of imported) fireEvent.click(card(name));
    fireEvent.click(screen.getByRole("button", { name: "Delete (2)" }));
    fireEvent.click(within(screen.getByRole("alertdialog")).getByRole("button", { name: /Delete/ }));

    await waitFor(() => expect(headings()).toHaveLength(9));
    expect(toasts.filter((message) => message.startsWith("error"))).toEqual([]);
    expect(importedFiles()).toEqual([]);
  });

  it("downloads an imported project's file from its card, which imports again", async () => {
    await importMini();
    render(<Page />);
    const card = (await screen.findByRole("heading", { name: "Mini fixture", level: 3 })).closest(".card-retro") as HTMLElement;
    fireEvent.click(within(card).getByRole("button", { name: "Project actions" }));
    fireEvent.click(screen.getByRole("menuitem", { name: "Download Project File" }));

    await waitFor(() => expect(downloads).toHaveLength(1));
    const [file] = await saved();
    expect(file!.name).toBe("Mini fixture.kicad.json");
    expect(await readProjectFiles([new File([file!.text], file!.name)])).toMatchObject({ kind: "document", document: { bundle: { location: "embedded" } } });
    // A download is the browser's to announce.
    expect(toasts).toEqual([]);
  });

  it("offers no delete for a hosted project", async () => {
    render(<Page />);
    await waitFor(() => expect(headings()).toHaveLength(9));
    const card = screen.getByRole("heading", { name: "TRS-80 Model I Rev G" }).closest(".card-retro") as HTMLElement;
    fireEvent.click(within(card).getByRole("button", { name: "Project actions" }));
    expect(screen.getAllByRole("menuitem").map((entry) => entry.textContent)).toEqual(["Pin to top", "Open"]);
  });

  it("keeps the imported projects, and says why the hosted ones are missing, when their list cannot be loaded", async () => {
    hostedIndex = async () => Promise.reject(new Error("offline"));
    await importMini();
    render(<Page />);
    await waitFor(() => expect(screen.getByRole("status")).toHaveTextContent("The hosted projects could not be listed (offline)."));
    expect(headings()).toEqual(["Mini fixture"]);
  });
});
