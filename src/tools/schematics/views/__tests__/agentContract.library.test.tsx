/**
 * The KiCad project library's agent tools, run against the real page over a
 * real in-memory file system, seeded from the real hosted index.
 */
import { VfsError } from "@/core/vfs/lib/errors";
import { screen, waitFor } from "@testing-library/react";
import { type AgentResult } from "@/core/agent/lib/registry";
import { mountAgentSurface, resultOf, runAgentContracts } from "@/core/agent/testing/runAgentContracts";
import { closeSharedDatabase } from "@/core/lib/storage/database";
import { createMemoryFileSystem, setFileSystem } from "@/core/vfs/lib/instance";
import type { FileSystem } from "@/core/vfs/lib/FileSystem";
import { LIBRARY_SPECS } from "@/tools/schematics/lib/agent/specs";
import { buildBundle } from "@/tools/schematics/lib/kicad/bundle/buildBundle";
import { DEFAULT_DRAWING_SHEET } from "@/tools/schematics/lib/kicad/wks/defaultDrawingSheet";
import { PROJECTS_FOLDER, saveImportedProject } from "@/tools/schematics/lib/storage/projectFiles";
import { readMini } from "@/tools/schematics/testing/miniProject";
import { Page } from "@/tools/schematics/views/Page";
import { payloadToBytes } from "@/core/vfs/lib/blob";
import { readProjectFiles } from "@/tools/schematics/lib/import/readProjectFiles";
import { downloads, navigation } from "@/core/lib/__tests__/moduleMocks";
const { push } = navigation;

jest.setTimeout(30_000);

jest.mock("@/core/lib/download", () => jest.requireActual("@/core/lib/__tests__/moduleMocks").downloadModule());
const toasts: string[] = [];
jest.mock("@/core/components/toast/useToast", () => ({
  useToast: () => ({ success: (message: string) => toasts.push(message), error: (message: string) => toasts.push(`error: ${message}`) }),
}));
jest.mock("next/navigation", () => jest.requireActual("@/core/lib/__tests__/moduleMocks").navigationModule("/tools/schematics/"));
jest.mock("@/core/hooks/useFocusTrap", () => ({ useFocusTrap: () => ({ current: null }) }));
let hostedIndex: () => Promise<unknown>;
jest.mock("@/tools/schematics/lib/storage/hostedIndex", () => ({ loadHostedIndex: () => hostedIndex() }));

let fs: FileSystem;
/** The imported mini fixture's file id. */
let mini: string;

beforeEach(async () => {
  const { readProjectIndex } = jest.requireActual<typeof import("@/tools/schematics/lib/readProjectIndex")>("@/tools/schematics/lib/readProjectIndex");
  hostedIndex = async () => readProjectIndex();
  fs = await createMemoryFileSystem();
  setFileSystem(fs);
  toasts.length = 0;
  downloads.length = 0;
  push.mockReset();
  localStorage.clear();
  const bundle = await buildBundle({ id: "mini", name: "mini", source: { kind: "directory", name: "mini.zip" }, read: readMini, defaultDrawingSheet: DEFAULT_DRAWING_SHEET });
  mini = (await saveImportedProject(fs, bundle)).id;
});

afterEach(() => setFileSystem(null));

type Project = { id: string; name: string; origin: string; hasBoard: boolean; pinned: boolean };
const listed = (outcome: AgentResult, field: "projects" | "onScreen" = "projects") => (outcome.ok ? (outcome.result as Record<string, Project[]>)[field] : []);
const names = (outcome: AgentResult, field?: "projects" | "onScreen") => listed(outcome, field).map((project) => project.name);
/** The cards' headings, in the order shown. */
const cards = () =>
  screen
    .queryAllByRole("heading", { level: 3 })
    .filter((heading) => heading.closest(".card-retro"))
    .map((heading) => heading.textContent);

runAgentContracts({
  surface: "/tools/schematics",
  specs: LIBRARY_SPECS,
  render: () => <Page />,
  snapshot: () => fs.list(PROJECTS_FOLDER).nodes.map((node) => node.name),
  callTimeoutMs: 20_000,
  cases: {
    kicad_list_projects: [
      {
        name: "lists the hosted boards and the import, each with its origin and board",
        input: {},
        assert: (outcome) => {
          expect(outcome).toMatchObject({ ok: true, result: { total: 10, matched: 10, offset: 0 } });
          // A hosted board says what licence its repository gives it under; an import from a folder has none to say.
          expect(listed(outcome).find((project) => project.name === "TRS-80 Model I Rev G")).toMatchObject({ origin: "built-in", hasBoard: true, license: "MIT" });
          expect(listed(outcome).find((project) => project.id === mini)).toMatchObject({ name: "Mini fixture", origin: "imported", hasBoard: false, license: null });
        },
      },
      {
        name: "filters without changing what the page shows",
        input: { origin: ["imported"] },
        assert: (outcome) => {
          expect(names(outcome)).toEqual(["Mini fixture"]);
          expect(cards()).toHaveLength(10);
        },
      },
      {
        // The binding read clearFilters and the schema refused it: an agent could not list past the page's filters.
        name: "lists past the filters the page has set, and leaves them set",
        input: { clearFilters: true },
        arrange: async ({ call }) => {
          await call("kicad_set_library_view", { origin: ["imported"] });
          expect(cards()).toEqual(["Mini fixture"]);
        },
        assert: (outcome) => {
          expect(outcome).toMatchObject({ ok: true, result: { matched: 10 } });
          expect(cards()).toEqual(["Mini fixture"]);
        },
      },
      {
        name: "pages through the projects by nextOffset, to the end",
        input: { limit: 4 },
        assert: async (outcome, { call }) => {
          expect(outcome).toMatchObject({ ok: true, result: { matched: 10, offset: 0, nextOffset: 4 } });
          const second = await call("kicad_list_projects", { limit: 4, offset: 4 });
          expect(second).toMatchObject({ ok: true, result: { offset: 4, nextOffset: 8 } });
          const last = await call("kicad_list_projects", { limit: 4, offset: 8 });
          expect(last).toMatchObject({ ok: true, result: { offset: 8, nextOffset: null } });
          expect(new Set([...listed(outcome), ...listed(second), ...listed(last)].map((project) => project.id)).size).toBe(10);
        },
      },
      {
        name: "says what the origin and board filters can be set to, when asked",
        input: { filterValues: true, limit: 1 },
        assert: async (outcome, { call }) => {
          expect(outcome).toMatchObject({ ok: true, result: { filterValues: { origin: ["built-in", "imported"], board: ["with-pcb", "schematic-only"] } } });
          const plain = await call("kicad_list_projects", { limit: 1 });
          expect(plain.ok && plain.result).not.toHaveProperty("filterValues");
        },
      },
    ],
    kicad_set_library_view: [
      {
        name: "searches the page, as the search box does",
        input: { search: "XRX-III" },
        assert: (outcome) => {
          expect(outcome).toMatchObject({ ok: true, result: { matched: 1 } });
          expect(names(outcome, "onScreen")).toEqual(["XRX"]);
          expect(cards()).toEqual(["XRX"]);
        },
      },
      {
        name: "shows only the projects without a board, as the board filter does",
        input: { board: ["schematic-only"] },
        assert: (outcome) => {
          expect(names(outcome, "onScreen")).toContain("Mini fixture");
          expect(names(outcome, "onScreen")).not.toContain("TRS-80 Model I Rev G");
          expect(cards()).toEqual(names(outcome, "onScreen"));
        },
      },
    ],
    kicad_open_project: [
      {
        name: "opens a hosted board at its own address, after returning",
        input: { id: "TRS-80 Model I Rev G" },
        assert: (outcome) => {
          expect(outcome).toEqual({ ok: true, result: { navigatingTo: "/tools/schematics/trs80-model-i-g-e1/" } });
        },
      },
      {
        name: "opens an import by its file",
        input: { id: "mini fixture" },
        assert: (outcome) => expect(outcome).toEqual({ ok: true, result: { navigatingTo: `/tools/schematics/view/?file=${encodeURIComponent(mini)}` } }),
      },
      {
        name: "says so for a project that is not in the library",
        input: { id: "Model III" },
        assert: (outcome) => {
          expect(outcome).toMatchObject({ ok: false, error: { code: "not-found" } });
          expect(push).not.toHaveBeenCalled();
        },
      },
    ],
    kicad_download_project: [
      {
        name: "gives an import's project file, a page at a time, as the card's Download writes it",
        input: { id: "Mini fixture", limit: 2000 },
        assert: async (outcome) => {
          const { name, text, total, downloaded } = resultOf<{ name: string; text: string; total: number; downloaded: boolean }>(outcome);
          const whole = new TextDecoder().decode(payloadToBytes((await fs.readFileById(mini)).payload));
          expect(name).toBe("Mini fixture.kicad.json");
          expect(text).toBe(whole.slice(0, 2000));
          expect(total).toBe(whole.length);
          expect(downloaded).toBe(false);
          expect(downloads).toEqual([]);
        },
      },
      {
        name: "saves it through the browser when asked, and what is saved imports again",
        input: { id: "Mini fixture", download: true },
        assert: async (outcome) => {
          expect(outcome).toMatchObject({ ok: true, result: { name: "Mini fixture.kicad.json", downloaded: true } });
          expect(downloads).toHaveLength(1);
          const text = new TextDecoder().decode(await downloads[0]!.blob.arrayBuffer());
          expect(await readProjectFiles([new File([text], downloads[0]!.name)])).toMatchObject({ kind: "document", document: { bundle: { location: "embedded" } } });
        },
      },
      {
        name: "refuses a built-in board, whose file is a link to the site's own copy",
        input: { id: "TRS-80 Model I Rev G" },
        assert: (outcome) => {
          expect(outcome).toMatchObject({ ok: false, error: { code: "conflict", message: expect.stringContaining("is built in") } });
          expect(downloads).toEqual([]);
        },
      },
      {
        name: "asks which project, on the library's page",
        input: {},
        assert: (outcome) => expect(outcome).toMatchObject({ ok: false, error: { code: "invalid-input" } }),
      },
    ],
    kicad_rename_project: [
      {
        name: "renames an import's file, with the page's toast",
        input: { id: "Mini fixture", name: "Tiny" },
        assert: async (outcome) => {
          expect(outcome).toEqual({ ok: true, result: { id: mini, name: "Tiny" } });
          expect(fs.statById(mini)?.name).toBe("Tiny.kicad.json");
          expect(toasts).toEqual(['Renamed to "Tiny"']);
          expect(await screen.findByRole("heading", { name: "Tiny", level: 3 })).toBeInTheDocument();
        },
      },
      {
        name: "refuses a built-in board, whose card offers no Rename",
        input: { id: "TRS-80 Model I Rev G", name: "Mine" },
        assert: (outcome) => {
          expect(outcome).toMatchObject({ ok: false, error: { code: "conflict" } });
          expect(toasts).toEqual([]);
        },
      },
      {
        // The file system refuses a locked file: say which and where, in place of its error
        name: "refuses a project that is locked in Files, and says where to unlock it",
        input: { id: "Mini fixture", name: "Tiny" },
        arrange: async () => {
          await fs.setLocked(fs.statById(mini)!.path, true);
          await waitFor(() => expect(screen.getByRole("heading", { name: "Mini fixture", level: 3 })).toBeInTheDocument());
        },
        assert: (outcome) => {
          expect(outcome).toEqual({ ok: false, error: { code: "conflict", message: '"Mini fixture" is locked. Unlock it in Files first.' } });
          expect(fs.statById(mini)?.name).toBe("Mini fixture.kicad.json");
          expect(toasts).toEqual([]);
        },
      },
    ],
    kicad_pin_project: [
      {
        name: "pins a project, and the library lists it first",
        input: { id: "XRX", pinned: true },
        assert: async (outcome, { call }) => {
          expect(outcome).toMatchObject({ ok: true, result: { pinned: true } });
          expect(names(await call("kicad_list_projects", {}))[0]).toBe("XRX");
          expect(cards()[0]).toBe("XRX");
        },
      },
    ],
    kicad_delete_projects: [
      {
        name: "deletes an import once the user confirms, with the page's toast",
        input: { ids: ["Mini fixture"] },
        assert: (outcome) => {
          expect(outcome).toEqual({ ok: true, result: { deleted: [mini] } });
          expect(fs.statById(mini)).toBeNull();
          expect(toasts).toEqual(['Deleted "Mini fixture"']);
        },
      },
      {
        // The card's Delete says why it could not; the tool's failed with nothing on the page.
        name: "says on the page why a project could not be deleted, as the card's Delete does",
        input: { ids: ["Mini fixture"] },
        arrange: () => {
          jest.spyOn(fs, "remove").mockRejectedValueOnce(new VfsError("QUOTA_EXCEEDED", "quota"));
        },
        assert: (outcome) => {
          expect(outcome).toMatchObject({ ok: false });
          expect(fs.statById(mini)).not.toBeNull();
          expect(toasts).toEqual(['error: Could not delete "Mini fixture": Browser storage is full. Free some space, then try again.']);
        },
      },
      {
        name: "refuses a built-in board without asking, and deletes nothing",
        input: { ids: ["Mini fixture", "TRS-80 Model I Rev G"] },
        confirm: false,
        assert: (outcome) => {
          expect(outcome).toMatchObject({ ok: false, error: { code: "conflict" } });
          expect(fs.statById(mini)).not.toBeNull();
        },
      },
      {
        // It asked "Delete?" and failed after the answer
        name: "refuses a project that is locked in Files without asking, and deletes nothing",
        input: { ids: ["Mini fixture"] },
        confirm: false,
        arrange: async () => {
          await fs.setLocked(fs.statById(mini)!.path, true);
        },
        assert: (outcome) => {
          expect(outcome).toEqual({ ok: false, error: { code: "conflict", message: '"Mini fixture" is locked. Unlock it in Files first.' } });
          expect(fs.statById(mini)).not.toBeNull();
          expect(toasts).toEqual([]);
        },
      },
    ],
    kicad_go_to: [
      {
        name: "opens the import page, after returning",
        input: { page: "import" },
        assert: (outcome) => expect(outcome).toEqual({ ok: true, result: { navigatingTo: "/tools/schematics/import/" } }),
      },
    ],
  },
});

/** The library page with its agent tools, as it mounts; the cases above run once it has settled. */
async function mountLibrary() {
  const { ctx } = await mountAgentSurface(<Page />, { surface: "/tools/schematics", confirm: false, toastProvider: false });
  return ctx.call;
}

describe("the library's agent tools, when the page cannot read everything", () => {
  it("lists the imports when the hosted list cannot be fetched, with the page's notice", async () => {
    hostedIndex = () => Promise.reject(new Error("offline"));
    const call = await mountLibrary();
    expect(await call("kicad_list_projects", {})).toMatchObject({
      ok: true,
      result: { total: 1, projects: [{ name: "Mini fixture" }], hostedProblem: "The hosted projects could not be listed (offline). Projects you imported are still here." },
    });
  });

  /*
   * A browser with no IndexedDB used to fail every open of the file store,
   * and this page showed that failure. Such a browser is given a store for
   * the visit since, so the library reads: the hosted projects, seeded into
   * it, and nothing imported on an earlier visit.
   */
  it("reads the library in a browser with no storage for files, from the store kept for the visit", async () => {
    setFileSystem(null);
    const indexedDb = Object.getOwnPropertyDescriptor(globalThis, "indexedDB")!;
    // No storage at all, as in a browser that blocks site data.
    Object.defineProperty(globalThis, "indexedDB", { value: undefined, configurable: true });
    try {
      const call = await mountLibrary();

      const outcome = await call("kicad_list_projects", {});

      expect(outcome).toMatchObject({ ok: true });
      expect(listed(outcome).length).toBeGreaterThan(0);
      expect(listed(outcome).map((project) => project.origin)).toEqual(listed(outcome).map(() => "built-in"));
      // The import is in the store the suite set up, which this browser does not have.
      expect(names(outcome)).not.toContain("Mini fixture");
    } finally {
      Object.defineProperty(globalThis, "indexedDB", indexedDb);
    }
  });

  // The database is there and will not open: the user's files are in it, so no empty store stands in for it.
  it("says why when this browser's files cannot be opened", async () => {
    setFileSystem(null);
    closeSharedDatabase();
    const reason = "The operation is insecure.";
    const open = jest.spyOn(indexedDB, "open").mockImplementation(() => {
      throw new DOMException(reason, "SecurityError");
    });
    // The failed open is logged: that it is, is not what is checked here.
    const logged = jest.spyOn(console, "error").mockImplementation(() => {});
    try {
      const call = await mountLibrary();
      // The reason from the file store, shown as it is.
      expect(screen.getByText(reason)).toBeInTheDocument();
      expect(await call("kicad_list_projects", {})).toEqual({
        ok: false,
        error: { code: "unavailable", message: `The library could not be read: ${reason}` },
      });
      expect(await call("kicad_pin_project", { id: "XRX", pinned: true })).toMatchObject({ ok: false, error: { code: "unavailable" } });
    } finally {
      open.mockRestore();
      logged.mockRestore();
    }
  });
});
