/**
 * The KiCad import page's agent tools, run against the real page over an
 * in-memory file system, with each project built by the import the worker
 * runs, here in place.
 */
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { act, screen, waitFor } from "@testing-library/react";
import { strToU8, zipSync } from "fflate";
import type { AgentResult } from "@/core/agent/lib/registry";
import { runAgentContracts } from "@/core/agent/testing/runAgentContracts";
import { createMemoryFileSystem } from "@/core/vfs/lib/instance";
import type { FileSystem } from "@/core/vfs/lib/FileSystem";
import { IMPORT_SPECS } from "@/tools/schematics/lib/agent/specs";
import { readProjectIndex } from "@/tools/schematics/lib/readProjectIndex";
import type { LoadHostedIndex } from "@/tools/schematics/lib/storage/hostedIndex";
import { hostedProjectDocument } from "@/tools/schematics/lib/storage/projectDocument";
import { PROJECT_TYPE_ID } from "@/tools/schematics/lib/storage/projectFiles";
import { Page } from "@/tools/schematics/views/import/Page";
import { runImport } from "@/tools/schematics/worker/runImport";
import type { ImportJob, ImportResult } from "@/tools/schematics/worker/protocol";

jest.setTimeout(30_000);

jest.mock("@/tools/schematics/worker/importWorkerFactory", () => ({
  createImportWorker: () => {
    throw new Error("these tests run the import in place");
  },
}));
const push = jest.fn();
jest.mock("next/navigation", () => ({ useRouter: () => ({ push, replace: jest.fn(), prefetch: jest.fn() }), useSearchParams: () => new URLSearchParams() }));
jest.mock("@/layout/views/Header", () => ({ Header: () => null }));
jest.mock("@/layout/views/Footer", () => ({ Footer: () => null }));

const MINI = path.join(process.cwd(), "test-fixtures/schematics/kicad/mini");
const miniFiles = readdirSync(MINI).filter((name) => /\.kicad_(pro|sch)$/.test(name));
const miniEntries = (prefix: string) => Object.fromEntries(miniFiles.map((name) => [`${prefix}/${name}`, new Uint8Array(readFileSync(path.join(MINI, name)))]));
/** A zip as an agent hands it over: base64, with its name. */
const zip = (name: string, entries: Record<string, Uint8Array>) => ({ name, base64: Buffer.from(zipSync(entries)).toString("base64") });

const inPlace = (job: ImportJob): Promise<ImportResult> => runImport(job);
/** The import as it runs, with nothing to report: the mini fixture itself notes that it has no board. */
const clean = async (job: ImportJob): Promise<ImportResult> => {
  const result = await runImport(job);
  return { ...result, report: { ...result.report, warnings: [], hierarchy: [], crossref: [], skipped: {} } };
};
/** An import that runs until it is cancelled, as the worker does. */
const hanging = (_job: ImportJob, { signal }: { signal: AbortSignal }) =>
  new Promise<ImportResult>((_resolve, reject) => signal.addEventListener("abort", () => reject(new DOMException("The import was cancelled.", "AbortError"))));

let fs: FileSystem;
/** How the page's imports run; a case changes it in its arrangement. */
let job: (job: ImportJob, options: { signal: AbortSignal }) => Promise<ImportResult>;
/** The projects the site hosts: its committed list, unless a case's arrangement takes one away. */
let hosted: LoadHostedIndex;

beforeEach(async () => {
  fs = await createMemoryFileSystem();
  job = clean;
  hosted = async () => readProjectIndex();
  push.mockReset();
});

const projectFiles = () => fs.search({ typeIds: [PROJECT_TYPE_ID] }).nodes;
const resultOf = (outcome: AgentResult) => (outcome.ok ? outcome.result : undefined) as Record<string, unknown>;
const opened = (id: string) => `/tools/schematics/view/?file=${encodeURIComponent(id)}`;

runAgentContracts({
  surface: "/tools/schematics/import",
  specs: IMPORT_SPECS,
  render: () => <Page fs={fs} runJob={(...args) => job(...args)} loadHostedIndex={() => hosted()} />,
  snapshot: () => projectFiles().map((node) => node.path),
  callTimeoutMs: 20_000,
  cases: {
    kicad_import_project: [
      {
        name: "imports a zipped project into the projects folder, and opens it after returning when there is nothing to report",
        input: { file: zip("mini-main.zip", miniEntries("mini-main")) },
        assert: async (outcome) => {
          const [saved] = projectFiles();
          expect(saved).toMatchObject({ path: "/KiCad Projects/Mini fixture.kicad.json", origin: "user" });
          expect(outcome).toEqual({
            ok: true,
            result: { name: "Mini fixture.kicad.json", folder: "/KiCad Projects", notes: [], navigatingTo: opened(saved!.id) },
          });
          // The page's own open waits for the call: the project opens once, after it.
          await waitFor(() => expect(push).toHaveBeenCalledWith(opened(saved!.id)));
          expect(push).toHaveBeenCalledTimes(1);
        },
      },
      {
        name: "returns what the import noted, and stays on the page to show it",
        input: { file: zip("mini.zip", Object.fromEntries(Object.entries(miniEntries("mini")).filter(([name]) => !name.endsWith("sub.kicad_sch")))) },
        arrange: () => {
          job = inPlace;
        },
        assert: (outcome) => {
          const { notes, navigatingTo } = resultOf(outcome) as { notes: string[]; navigatingTo?: string };
          expect(notes).toContain("mini.kicad_pcb not found; the project has no board view");
          expect(notes.some((note) => note.includes("sub.kicad_sch"))).toBe(true);
          expect(navigatingTo).toBeUndefined();
          expect(screen.getByText(/The import noted:/)).toBeInTheDocument();
          expect(projectFiles()).toHaveLength(1);
        },
      },
      {
        name: "lists the projects to choose from when the zip holds several, and imports the one chosen next",
        input: { file: zip("boards.zip", { ...miniEntries("one"), ...miniEntries("two") }) },
        assert: async (outcome, { call }) => {
          expect(outcome).toEqual({
            ok: true,
            result: {
              choose: [
                { name: "mini", path: "one/mini.kicad_pro" },
                { name: "mini", path: "two/mini.kicad_pro" },
              ],
              note: "boards.zip holds several projects; call again with project to choose one.",
            },
          });
          expect(screen.getByText("boards.zip holds several KiCad projects. Which one?")).toBeInTheDocument();
          expect(projectFiles()).toHaveLength(0);
          // Both are named mini, so only a path tells them apart.
          expect(await call("kicad_import_project", { project: "mini" })).toMatchObject({ ok: false, error: { code: "invalid-input" } });
          expect(await call("kicad_import_project", { project: "two/mini.kicad_pro" })).toMatchObject({ ok: true, result: { name: "Mini fixture.kicad.json" } });
          expect(projectFiles()).toHaveLength(1);
        },
      },
      {
        name: "chooses the project in the same call, given its path",
        input: { file: zip("boards.zip", { ...miniEntries("one"), ...miniEntries("two") }), project: "one/mini.kicad_pro" },
        assert: (outcome) => {
          expect(outcome).toMatchObject({ ok: true, result: { name: "Mini fixture.kicad.json", notes: [] } });
          expect(projectFiles()).toHaveLength(1);
        },
      },
      {
        name: "reads a folder's files with their paths, as Choose a folder does",
        input: { files: miniFiles.map((name) => ({ relativePath: `mini/${name}`, text: readFileSync(path.join(MINI, name), "utf8") })) },
        assert: (outcome) => {
          expect(outcome).toMatchObject({ ok: true, result: { name: "Mini fixture.kicad.json" } });
          expect(projectFiles().map((node) => node.name)).toEqual(["Mini fixture.kicad.json"]);
        },
      },
      {
        name: "points a file that only links to a hosted board at the board, saving nothing",
        input: { file: { name: "Rev G.kicad.json", text: JSON.stringify(hostedProjectDocument("trs80-model-i-g-e1")) } },
        assert: (outcome) => {
          expect(outcome).toMatchObject({ ok: true, result: { linked: "trs80-model-i-g-e1" } });
          expect(screen.getByText(/links to a project the site hosts/)).toBeInTheDocument();
          expect(projectFiles()).toHaveLength(0);
        },
      },
      {
        name: "says so when the file links to a hosted board the site no longer has, where it pointed at a page that is not there",
        input: { file: { name: "Rev G.kicad.json", text: JSON.stringify(hostedProjectDocument("trs80-model-i-g-e1")) } },
        arrange: () => {
          hosted = async () => {
            const index = readProjectIndex();
            return { ...index, projects: index.projects.filter((project) => project.id !== "trs80-model-i-g-e1") };
          };
        },
        assert: (outcome) => {
          expect(outcome).toEqual({ ok: false, error: { code: "failed", message: "This file links to a hosted project the site no longer has." } });
          expect(screen.getByRole("alert")).toHaveTextContent("This file links to a hosted project the site no longer has.");
          expect(projectFiles()).toHaveLength(0);
        },
      },
      {
        name: "says what went wrong, as the page does",
        input: { file: zip("docs.zip", { "README.md": strToU8("# none") }) },
        assert: (outcome) => {
          expect(outcome).toEqual({ ok: false, error: { code: "failed", message: "No KiCad project (.kicad_pro) in docs.zip." } });
          expect(screen.getByRole("alert")).toHaveTextContent("No KiCad project (.kicad_pro) in docs.zip.");
        },
      },
      {
        name: "is cancelled with its call, as Cancel does, saving nothing; the next call imports",
        input: { file: zip("mini.zip", miniEntries("mini")) },
        arrange: async ({ registry }) => {
          job = hanging;
          const controller = new AbortController();
          let pending!: Promise<AgentResult>;
          act(() => {
            pending = registry.call("kicad_import_project", { file: zip("mini.zip", miniEntries("mini")) }, { caller: "assistant", signal: controller.signal });
          });
          expect(await screen.findByText(/Importing mini/)).toBeInTheDocument();
          act(() => controller.abort());
          expect(await pending).toMatchObject({ ok: false, error: { code: "aborted" } });
          expect(screen.queryByText(/Importing mini/)).toBeNull();
          expect(projectFiles()).toHaveLength(0);
          job = clean;
        },
        assert: (outcome) => {
          expect(outcome).toMatchObject({ ok: true, result: { name: "Mini fixture.kicad.json" } });
          expect(projectFiles()).toHaveLength(1);
        },
      },
      {
        name: "refuses a call that gives nothing to import",
        input: {},
        assert: (outcome) => expect(outcome).toMatchObject({ ok: false, error: { code: "invalid-input" } }),
      },
      {
        // Rule 5 caps what a call may hand over as a file at 16 MB. The
        // folder form took 2,000 texts of any length each.
        name: "refuses a folder's files that together are over the size a call may hand over",
        input: { files: [{ relativePath: "big/big.kicad_pro", text: "{}" }, { relativePath: "big/big.kicad_sch", text: "x".repeat(17 * 1024 * 1024) }] },
        assert: (outcome) => {
          expect(outcome).toMatchObject({ ok: false, error: { code: "too-large", message: "The files are over 16 MB together." } });
          expect(projectFiles()).toEqual([]);
        },
      },
    ],
    kicad_go_to: [
      {
        name: "opens the library, after returning",
        input: { page: "library" },
        assert: (outcome) => expect(outcome).toEqual({ ok: true, result: { navigatingTo: "/tools/schematics/" } }),
      },
    ],
  },
});
