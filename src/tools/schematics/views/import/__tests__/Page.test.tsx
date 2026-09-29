/**
 * The import page, driven through its real flow over an in-memory file system: files are read,
 * the project is built by the same runImport the worker runs (here in place), and saved.
 */
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { strToU8, zipSync } from "fflate";
import { ToastProvider } from "@/core/components/toast/ToastProvider";
import { createMemoryFileSystem } from "@/core/vfs/lib/instance";
import type { FileSystem } from "@/core/vfs/lib/FileSystem";
import { buildBundle } from "@/tools/schematics/lib/kicad/bundle/buildBundle";
import { DEFAULT_DRAWING_SHEET } from "@/tools/schematics/lib/kicad/wks/defaultDrawingSheet";
import { embeddedProjectDocument, hostedProjectDocument } from "@/tools/schematics/lib/storage/projectDocument";
import { PROJECT_TYPE_ID } from "@/tools/schematics/lib/storage/projectFiles";
import { readMini } from "@/tools/schematics/lib/viewer/__tests__/miniProject";
import { Page } from "@/tools/schematics/views/import/Page";
import { runImport } from "@/tools/schematics/worker/runImport";
import type { ImportJob, ImportResult } from "@/tools/schematics/worker/protocol";

jest.mock("@/tools/schematics/worker/importWorkerFactory", () => ({
  createImportWorker: () => {
    throw new Error("these tests run the import in place");
  },
}));
const push = jest.fn();
jest.mock("next/navigation", () => ({ useRouter: () => ({ push, replace: jest.fn(), prefetch: jest.fn() }), useSearchParams: () => new URLSearchParams() }));

const MINI = path.join(process.cwd(), "test-fixtures/schematics/kicad/mini");
const miniEntries = (prefix: string) => Object.fromEntries(readdirSync(MINI).filter((name) => /\.kicad_(pro|sch)$/.test(name)).map((name) => [`${prefix}/${name}`, new Uint8Array(readFileSync(path.join(MINI, name)))]));
const zip = (name: string, entries: Record<string, Uint8Array>) => new File([zipSync(entries)], name, { type: "application/zip" });
const inPlace = (job: ImportJob): Promise<ImportResult> => runImport(job);
/** The import as it runs, with nothing to report: the mini fixture itself notes that it has no board. */
const clean = async (job: ImportJob): Promise<ImportResult> => {
  const result = await runImport(job);
  return { ...result, report: { ...result.report, warnings: [], hierarchy: [], crossref: [], skipped: {} } };
};

let fs: FileSystem;

beforeEach(async () => {
  fs = await createMemoryFileSystem();
  push.mockReset();
});

/**
 * The page under the site's real toast provider, whose every toast re-renders the page: an
 * import must still toast once and navigate once.
 */
function renderPage(props: Parameters<typeof Page>[0]) {
  return render(
    <ToastProvider>
      <Page {...props} />
    </ToastProvider>,
  );
}

/** The toasts on screen, by text. */
const toasts = () => screen.queryAllByText("Project imported");

const projectFiles = () => fs.search({ typeIds: [PROJECT_TYPE_ID] }).nodes;
const fileInput = (container: HTMLElement) => container.querySelector('input[type="file"]:not([webkitdirectory])') as HTMLInputElement;
const folderInput = (container: HTMLElement) => container.querySelector("input[webkitdirectory]") as HTMLInputElement;

describe("importing a KiCad project", () => {
  it("builds a zipped project, saves it to the projects folder and opens it when there is nothing to report", async () => {
    const { container } = renderPage({ fs, runJob: clean });
    await userEvent.upload(fileInput(container), zip("mini-main.zip", miniEntries("mini-main")));
    await waitFor(() => expect(push).toHaveBeenCalled());
    const [saved] = projectFiles();
    expect(saved).toMatchObject({ name: "Mini fixture.kicad.json", path: "/KiCad Projects/Mini fixture.kicad.json", origin: "user" });
    expect(push).toHaveBeenCalledWith(`/tools/schematics/view/?file=${saved!.id}`);
    expect(push).toHaveBeenCalledTimes(1);
    expect(toasts()).toHaveLength(1);
  });

  it("reads a folder chosen with the folder picker", async () => {
    const { container } = renderPage({ fs, runJob: clean });
    const files = Object.entries(miniEntries("mini")).map(([relative, bytes]) => {
      const file = new File([bytes], path.basename(relative));
      Object.defineProperty(file, "webkitRelativePath", { value: relative });
      return file;
    });
    await userEvent.upload(folderInput(container), files);
    await waitFor(() => expect(push).toHaveBeenCalled());
    expect(projectFiles().map((node) => node.name)).toEqual(["Mini fixture.kicad.json"]);
  });

  it("asks which project to import when the zip holds several", async () => {
    const { container } = renderPage({ fs, runJob: clean });
    await userEvent.upload(fileInput(container), zip("boards.zip", { ...miniEntries("one"), ...miniEntries("two") }));
    expect(await screen.findByText("boards.zip holds several KiCad projects. Which one?")).toBeInTheDocument();
    expect(projectFiles()).toHaveLength(0);
    fireEvent.click(screen.getByRole("button", { name: /two\/mini\.kicad_pro/ }));
    await waitFor(() => expect(push).toHaveBeenCalled());
    expect(projectFiles()).toHaveLength(1);
  });

  it("shows what the import noted before opening the project", async () => {
    const { container } = renderPage({ fs, runJob: inPlace });
    // The sub-sheet is missing, and the fixture has no board: both are reported.
    const entries = miniEntries("mini");
    delete entries["mini/sub.kicad_sch"];
    await userEvent.upload(fileInput(container), zip("mini.zip", entries));
    expect(await screen.findByText(/The import noted:/)).toBeInTheDocument();
    const notes = screen.getAllByRole("listitem").map((item) => item.textContent);
    expect(notes).toContain("mini.kicad_pcb not found; the project has no board view");
    expect(notes.some((note) => note?.includes("sub.kicad_sch"))).toBe(true);
    const [saved] = projectFiles();
    expect(screen.getByRole("link", { name: "Open the project" })).toHaveAttribute("href", `/tools/schematics/view/?file=${saved!.id}`);
    expect(push).not.toHaveBeenCalled();
    expect(toasts()).toHaveLength(1);
  });

  it("saves a project file of an imported project as it is", async () => {
    const mini = await buildBundle({ id: "mini", name: "mini", source: { kind: "directory", name: "mini.zip" }, read: readMini, defaultDrawingSheet: DEFAULT_DRAWING_SHEET });
    const { container } = renderPage({ fs, runJob: inPlace });
    await userEvent.upload(fileInput(container), new File([JSON.stringify(embeddedProjectDocument(mini))], "Mini fixture.kicad.json", { type: "application/json" }));
    await waitFor(() => expect(push).toHaveBeenCalled());
    const saved = await fs.readFileById(projectFiles()[0]!.id);
    expect(saved.payload.data).toEqual(embeddedProjectDocument(mini));
  });

  it("points a project file that only links to a hosted board at the board", async () => {
    const { container } = renderPage({ fs, runJob: inPlace });
    await userEvent.upload(fileInput(container), new File([JSON.stringify(hostedProjectDocument("trs80-model-i-g-e1"))], "Rev G.kicad.json", { type: "application/json" }));
    expect(await screen.findByText(/links to a project the site hosts/)).toBeInTheDocument();
    // Next's Link adds the trailing slash only under the site's build configuration.
    expect(screen.getByRole("link", { name: "Open it" })).toHaveAttribute("href", expect.stringMatching(/^\/tools\/schematics\/trs80-model-i-g-e1\/?$/));
    expect(projectFiles()).toHaveLength(0);
  });

  it("says what went wrong, and starts over", async () => {
    const { container } = renderPage({ fs, runJob: inPlace });
    await userEvent.upload(fileInput(container), zip("docs.zip", { "README.md": strToU8("# none") }));
    expect(await screen.findByRole("alert")).toHaveTextContent("No KiCad project (.kicad_pro) in docs.zip.");
    fireEvent.click(screen.getByRole("button", { name: "Try another" }));
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("can be cancelled while it runs, saving nothing", async () => {
    let signal: AbortSignal | undefined;
    const hanging = (_job: ImportJob, options: { signal: AbortSignal }) => {
      signal = options.signal;
      return new Promise<ImportResult>(() => {});
    };
    const { container } = renderPage({ fs, runJob: hanging });
    await userEvent.upload(fileInput(container), zip("mini.zip", miniEntries("mini")));
    expect(await screen.findByText(/Importing mini/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(signal?.aborted).toBe(true);
    expect(screen.queryByText(/Importing mini/)).toBeNull();
    expect(projectFiles()).toHaveLength(0);
  });

  it("explains that a dropped folder has to be chosen instead", () => {
    renderPage({ fs, runJob: inPlace });
    const zone = screen.getByRole("region", { name: "Choose a project" });
    act(() => {
      fireEvent.drop(zone, { dataTransfer: { items: [{ webkitGetAsEntry: () => ({ isDirectory: true }) }], files: [] } });
    });
    expect(screen.getByText("A dropped folder cannot be read here; use Choose a folder.")).toBeInTheDocument();
  });
});
