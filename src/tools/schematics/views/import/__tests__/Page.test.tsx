/**
 * The import page, driven through its real flow over an in-memory file system: files are read,
 * the project is built by the same runImport the worker runs (here in place), and saved.
 */
import path from "node:path";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { strToU8, zipSync } from "fflate";
import { ToastProvider } from "@/core/components/toast/ToastProvider";
import { createMemoryFileSystem } from "@/core/vfs/lib/instance";
import type { FileSystem } from "@/core/vfs/lib/FileSystem";
import { buildBundle } from "@/tools/schematics/lib/kicad/bundle/buildBundle";
import { DEFAULT_DRAWING_SHEET } from "@/tools/schematics/lib/kicad/wks/defaultDrawingSheet";
import { readProjectIndex } from "@/tools/schematics/lib/readProjectIndex";
import type { LoadHostedIndex } from "@/tools/schematics/lib/storage/hostedIndex";
import { embeddedProjectDocument, hostedProjectDocument } from "@/tools/schematics/lib/storage/projectDocument";
import { PROJECT_TYPE_ID } from "@/tools/schematics/lib/storage/projectFiles";
import { droppedFolder, fakeFolder } from "@/tools/schematics/testing/folderEntries";
import { miniKicadFiles, miniZipEntries, readMini } from "@/tools/schematics/testing/miniProject";
import { Page } from "@/tools/schematics/views/import/Page";
import { runImport } from "@/tools/schematics/worker/runImport";
import type { ImportJob, ImportResult } from "@/tools/schematics/worker/protocol";
import { navigation } from "@/core/lib/__tests__/moduleMocks";
const { push } = navigation;

jest.mock("@/tools/schematics/worker/importWorkerFactory", () => ({
  createImportWorker: () => {
    throw new Error("these tests run the import in place");
  },
}));
/** Set to make this browser's file store fail to open, as a closed private window's does. */
let mockOpenFailure: Error | null = null;
jest.mock("@/core/vfs/lib/instance", () => {
  const actual = jest.requireActual<typeof import("@/core/vfs/lib/instance")>("@/core/vfs/lib/instance");
  return {
    ...actual,
    getFileSystem: () => (mockOpenFailure ? Promise.reject(mockOpenFailure) : actual.getFileSystem()),
    getOpenFileSystem: () => (mockOpenFailure ? null : actual.getOpenFileSystem()),
  };
});
jest.mock("next/navigation", () => jest.requireActual("@/core/lib/__tests__/moduleMocks").navigationModule("/tools/schematics/import/"));

const zip = (name: string, entries: Record<string, Uint8Array>) => new File([zipSync(entries)], name, { type: "application/zip" });
const inPlace = (job: ImportJob): Promise<ImportResult> => runImport(job);
/** The site's own list of hosted projects, as committed, less the ones named. */
const hostedIndexWithout =
  (...gone: string[]): LoadHostedIndex =>
  async () => {
    const index = readProjectIndex();
    return { ...index, projects: index.projects.filter((project) => !gone.includes(project.id)) };
  };
/** The import as it runs, with nothing to report: the mini fixture itself notes that it has no board. */
const clean = async (job: ImportJob): Promise<ImportResult> => {
  const result = await runImport(job);
  return { ...result, report: { ...result.report, warnings: [], hierarchy: [], crossref: [], skipped: {} } };
};

let fs: FileSystem;

beforeEach(async () => {
  fs = await createMemoryFileSystem();
  push.mockReset();
  mockOpenFailure = null;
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
    await userEvent.upload(fileInput(container), zip("mini-main.zip", miniZipEntries("mini-main")));
    await waitFor(() => expect(push).toHaveBeenCalled());
    const [saved] = projectFiles();
    expect(saved).toMatchObject({ name: "Mini fixture.kicad.json", path: "/KiCad Projects/Mini fixture.kicad.json", origin: "user" });
    expect(push).toHaveBeenCalledWith(`/tools/schematics/view/?file=${saved!.id}`);
    expect(push).toHaveBeenCalledTimes(1);
    expect(toasts()).toHaveLength(1);
  });

  it("reads a folder chosen with the folder picker", async () => {
    const { container } = renderPage({ fs, runJob: clean });
    const files = Object.entries(miniZipEntries("mini")).map(([relative, bytes]) => {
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
    await userEvent.upload(fileInput(container), zip("boards.zip", { ...miniZipEntries("one"), ...miniZipEntries("two") }));
    expect(await screen.findByText("boards.zip holds several KiCad projects. Which one?")).toBeInTheDocument();
    expect(projectFiles()).toHaveLength(0);
    fireEvent.click(screen.getByRole("button", { name: /two\/mini\.kicad_pro/ }));
    await waitFor(() => expect(push).toHaveBeenCalled());
    expect(projectFiles()).toHaveLength(1);
  });

  it("shows what the import noted before opening the project", async () => {
    const { container } = renderPage({ fs, runJob: inPlace });
    // The sub-sheet is missing, and the fixture has no board: both are reported.
    const entries = miniZipEntries("mini");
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

  it("says so when a project file links to a hosted board the site no longer has", async () => {
    // It said the library already lists the project, and linked to a page that is not there.
    const { container } = renderPage({ fs, runJob: inPlace, loadHostedIndex: hostedIndexWithout("trs80-model-i-g-e1") });
    await userEvent.upload(fileInput(container), new File([JSON.stringify(hostedProjectDocument("trs80-model-i-g-e1"))], "Rev G.kicad.json", { type: "application/json" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("This file links to a hosted project the site no longer has.");
    expect(screen.queryByText(/links to a project the site hosts/)).toBeNull();
    expect(screen.queryByRole("link", { name: "Open it" })).toBeNull();
  });

  it("still points at the board when the list of hosted projects cannot be loaded, since it cannot be said to be gone", async () => {
    const offline = async () => {
      throw new Error("offline");
    };
    const { container } = renderPage({ fs, runJob: inPlace, loadHostedIndex: offline });
    await userEvent.upload(fileInput(container), new File([JSON.stringify(hostedProjectDocument("trs80-model-i-g-e1"))], "Rev G.kicad.json", { type: "application/json" }));

    expect(await screen.findByText(/links to a project the site hosts/)).toBeInTheDocument();
  });

  it("saves and opens nothing when Cancel is pressed just as the import's answer arrives", async () => {
    // The worker's answer and the press can cross: the answer was saved and opened all the same.
    let finish: (() => void) | undefined;
    const held = async (job: ImportJob) => {
      const result = await clean(job);
      await new Promise<void>((resolve) => (finish = resolve));
      return result;
    };
    const { container } = renderPage({ fs, runJob: held });
    await userEvent.upload(fileInput(container), zip("mini.zip", miniZipEntries("mini")));
    await waitFor(() => expect(finish).toBeDefined());

    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
      finish!();
    });
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 50));
    });

    expect(projectFiles()).toHaveLength(0);
    expect(push).not.toHaveBeenCalled();
    expect(toasts()).toHaveLength(0);
  });

  it("neither opens nor announces a project when Cancel is pressed while it is being saved", async () => {
    // The page went to the viewer a moment after Cancel had put it back at the start.
    const write = fs.writeFile.bind(fs);
    let release: (() => void) | undefined;
    const gate = new Promise<void>((resolve) => (release = resolve));
    const writing = jest.spyOn(fs, "writeFile").mockImplementation(async (...args) => {
      await gate;
      return write(...args);
    });
    const { container } = renderPage({ fs, runJob: clean });
    await userEvent.upload(fileInput(container), zip("mini.zip", miniZipEntries("mini")));
    await waitFor(() => expect(writing).toHaveBeenCalled());

    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    await act(async () => {
      release!();
      await new Promise((resolve) => setTimeout(resolve, 50));
    });

    expect(push).not.toHaveBeenCalled();
    expect(toasts()).toHaveLength(0);
    expect(screen.getByRole("button", { name: "Choose a file" })).toBeEnabled();
  });

  it("points a project file that only links to a hosted board at the board", async () => {
    const { container } = renderPage({ fs, runJob: inPlace, loadHostedIndex: hostedIndexWithout() });
    await userEvent.upload(fileInput(container), new File([JSON.stringify(hostedProjectDocument("trs80-model-i-g-e1"))], "Rev G.kicad.json", { type: "application/json" }));
    expect(await screen.findByText(/links to a project the site hosts/)).toBeInTheDocument();
    // Next's Link adds the trailing slash only under the site's build configuration.
    expect(screen.getByRole("link", { name: "Open it" })).toHaveAttribute("href", expect.stringMatching(/^\/tools\/schematics\/trs80-model-i-g-e1\/?$/));
    expect(projectFiles()).toHaveLength(0);
  });

  /*
   * A sheet saved by itself is all some people have, and a KiCad 5 project is
   * what many old boards are. The first was refused as "not a .zip", and the
   * second was told it held "No KiCad project (.kicad_pro)".
   */
  it("imports a schematic file chosen by itself, and says its settings are KiCad's defaults", async () => {
    const { container } = renderPage({ fs, runJob: inPlace });
    await userEvent.upload(fileInput(container), new File([readMini("sub.kicad_sch")!], "amp.kicad_sch"));

    expect(await screen.findByText(/The import noted:/)).toBeInTheDocument();
    const notes = screen.getAllByRole("listitem").map((item) => item.textContent);
    expect(notes).toContain("No project settings: amp.kicad_pro is empty, or the schematic was imported by itself. KiCad's defaults are used.");
    expect(projectFiles()).toHaveLength(1);
  });

  it("takes a schematic and its board together from the picker", async () => {
    const { container } = renderPage({ fs, runJob: inPlace });
    const board = `(kicad_pcb (version 20240108) (generator "pcbnew") (net 0 "") (net 1 "GND"))`;
    await userEvent.upload(fileInput(container), [new File([readMini("sub.kicad_sch")!], "amp.kicad_sch"), new File([board], "amp.kicad_pcb")]);

    expect(await screen.findByText(/The import noted:/)).toBeInTheDocument();
    const notes = screen.getAllByRole("listitem").map((item) => item.textContent);
    // The board came along: nothing says the project has none.
    expect(notes).not.toContain("amp.kicad_pcb not found; the project has no board view");
    expect(projectFiles()).toHaveLength(1);
  });

  it("says what a KiCad 5 project is, and what to do with it", async () => {
    const { container } = renderPage({ fs, runJob: inPlace });
    await userEvent.upload(fileInput(container), zip("old.zip", { "old/amp.pro": strToU8("update=..."), "old/amp.sch": strToU8("EESchema Schematic File Version 4") }));

    expect(await screen.findByRole("alert")).toHaveTextContent("old.zip is a KiCad 5 project (amp.pro). Open and save it in KiCad 6 or later, then import it.");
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
    await userEvent.upload(fileInput(container), zip("mini.zip", miniZipEntries("mini")));
    expect(await screen.findByText(/Importing mini/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(signal?.aborted).toBe(true);
    expect(screen.queryByText(/Importing mini/)).toBeNull();
    expect(projectFiles()).toHaveLength(0);
  });

  it("says why nothing can be imported when this browser's files cannot be opened", async () => {
    // The reason went to agents only. A person saw two disabled buttons and nothing else.
    mockOpenFailure = new Error("blocked");
    renderPage({ runJob: inPlace });

    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent("This browser's files could not be opened, so nothing can be imported");
    expect(alert).toHaveTextContent("The file store could not be opened.");
    expect(screen.getByRole("button", { name: "Choose a file" })).toBeDisabled();
  });

  it("answers a drop with that reason, where the drop did nothing at all", async () => {
    mockOpenFailure = new Error("blocked");
    renderPage({ runJob: inPlace });
    await screen.findByRole("alert");

    act(() => {
      fireEvent.drop(screen.getByRole("region", { name: "Choose a project" }), { dataTransfer: { items: [], files: [zip("mini.zip", miniZipEntries("mini"))] } });
    });

    // One alert, with the reason and a way back; not two saying the same thing.
    const alerts = await screen.findAllByRole("alert");
    expect(alerts).toHaveLength(1);
    expect(alerts[0]).toHaveTextContent("This browser's files could not be opened, so nothing can be imported");
    expect(within(alerts[0]!).getByRole("button", { name: "Try another" })).toBeInTheDocument();
  });

  it("ignores a drop while an import is running", async () => {
    let jobs = 0;
    const hanging = () => {
      jobs += 1;
      return new Promise<ImportResult>(() => {});
    };
    const { container } = renderPage({ fs, runJob: hanging });
    await userEvent.upload(fileInput(container), zip("mini.zip", miniZipEntries("mini")));
    expect(await screen.findByText(/Importing mini/)).toBeInTheDocument();

    await act(async () => {
      fireEvent.drop(screen.getByRole("region", { name: "Choose a project" }), { dataTransfer: { items: [], files: [zip("other.zip", miniZipEntries("other"))] } });
    });

    expect(screen.getByText(/Importing mini/)).toBeInTheDocument();
    expect(jobs).toBe(1);
  });

  it("ends the import that is running when another is started", async () => {
    const signals: AbortSignal[] = [];
    const hanging = (_job: ImportJob, options: { signal: AbortSignal }) => {
      signals.push(options.signal);
      return new Promise<ImportResult>(() => {});
    };
    const { container } = renderPage({ fs, runJob: hanging });
    await userEvent.upload(fileInput(container), zip("mini.zip", miniZipEntries("mini")));
    await screen.findByText(/Importing mini/);

    // Not through the buttons, which are disabled meanwhile: an agent's call, or a picker left open.
    fireEvent.change(fileInput(container), { target: { files: [zip("again.zip", miniZipEntries("mini"))] } });
    await waitFor(() => expect(signals).toHaveLength(2));

    expect(signals[0]!.aborted).toBe(true);
    expect(signals[1]!.aborted).toBe(false);
  });

  it("empties the picker after each choice, so the same file can be chosen again", async () => {
    // A picker that still holds a file fires no change when the same file is picked again:
    // after a failed import, choosing the corrected file under the same name did nothing.
    const { container } = renderPage({ fs, runJob: inPlace });

    await userEvent.upload(fileInput(container), zip("docs.zip", { "README.md": strToU8("# none") }));
    await screen.findByRole("alert");

    expect(fileInput(container).value).toBe("");
    expect(fileInput(container).files).toHaveLength(0);
  });

  /*
   * A dropped folder arrives as one unreadable file. The page saw that it was a folder and
   * said to choose it with the button, although it reads folders and the entries were there.
   */
  it("imports a project folder that is dropped, as the folder picker would", async () => {
    renderPage({ fs, runJob: inPlace });
    const files = Object.fromEntries(miniKicadFiles().map((name) => [name, readMini(name)!]));
    const folder = fakeFolder("KiCAD", { ...files, "README.md": "# Board", gerbers: { "mini.gbr": "G04*" } });

    await act(async () => {
      fireEvent.drop(screen.getByRole("region", { name: "Choose a project" }), { dataTransfer: droppedFolder(folder) });
    });

    await waitFor(() => expect(projectFiles()).toHaveLength(1));
    expect(projectFiles()[0]).toMatchObject({ path: "/KiCad Projects/Mini fixture.kicad.json", origin: "user" });
    await waitFor(() => expect(toasts()).toHaveLength(1));
    // Only the KiCad files were opened: the gerber and the README were passed over.
    expect(folder.opened.map((path) => path.slice(path.lastIndexOf("/") + 1)).sort()).toEqual(miniKicadFiles().sort());
    expect(screen.queryByText(/use Choose a folder/)).toBeNull();
  });

  it("says when a dropped folder holds no project, by the folder's name", async () => {
    renderPage({ fs, runJob: inPlace });

    await act(async () => {
      fireEvent.drop(screen.getByRole("region", { name: "Choose a project" }), { dataTransfer: droppedFolder(fakeFolder("docs", { "README.md": "none" })) });
    });

    expect(await screen.findByRole("alert")).toHaveTextContent("No KiCad project (.kicad_pro) in docs.");
    expect(projectFiles()).toHaveLength(0);
  });

  it("asks which project to import when a dropped folder holds several", async () => {
    renderPage({ fs, runJob: inPlace });
    const project = { "mini.kicad_pro": readMini("mini.kicad_pro")!, "mini.kicad_sch": readMini("mini.kicad_sch")!, "sub.kicad_sch": readMini("sub.kicad_sch")! };

    await act(async () => {
      fireEvent.drop(screen.getByRole("region", { name: "Choose a project" }), { dataTransfer: droppedFolder(fakeFolder("boards", { one: project, two: project })) });
    });

    expect(await screen.findByText("boards holds several KiCad projects. Which one?")).toBeInTheDocument();
  });

  it("does not look into a folder dropped while an import is running", async () => {
    const { container } = renderPage({ fs, runJob: () => new Promise<ImportResult>(() => {}) });
    await userEvent.upload(fileInput(container), zip("mini.zip", miniZipEntries("mini")));
    expect(await screen.findByText(/Importing mini/)).toBeInTheDocument();
    const folder = fakeFolder("other", { "other.kicad_pro": "{}" });

    await act(async () => {
      fireEvent.drop(screen.getByRole("region", { name: "Choose a project" }), { dataTransfer: droppedFolder(folder) });
    });

    expect(folder.reads).toBe(0);
    expect(screen.getByText(/Importing mini/)).toBeInTheDocument();
  });
});
