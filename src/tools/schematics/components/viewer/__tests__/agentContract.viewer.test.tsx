/**
 * The KiCad Viewer's agent tools, run against both viewer routes: a hosted
 * project at its own address, and an imported one opened by its file over a
 * real in-memory file system. The project is the mini fixture with a board
 * that differs from its schematic; the hosted one also keeps notes and a
 * capture. Only the canvases' controllers are stood in for, as jsdom cannot
 * draw; each records the zooms asked of it.
 */
import { screen, within } from "@testing-library/react";
import { mountAgentSurface, resultOf, runAgentContracts, type AgentContractContext } from "@/core/agent/testing/runAgentContracts";
import { createMemoryFileSystem, setFileSystem } from "@/core/vfs/lib/instance";
import { ProjectViewer } from "@/tools/schematics/components/viewer/ProjectViewer";
import { VIEWER_SPECS } from "@/tools/schematics/lib/agent/specs";
import type { Annotation } from "@/tools/schematics/lib/annotations/annotationTypes";
import { buildBundle, type ProjectBundle } from "@/tools/schematics/lib/kicad/bundle/buildBundle";
import { DEFAULT_DRAWING_SHEET } from "@/tools/schematics/lib/kicad/wks/defaultDrawingSheet";
import { captureJson, type CaptureFile } from "@/tools/schematics/lib/scope/captureTypes";
import { saveImportedProject } from "@/tools/schematics/lib/storage/projectFiles";
import type { ProjectReader } from "@/tools/schematics/lib/viewer/loadProject";
import { Page as HostedPage } from "@/tools/schematics/views/project/Page";
import { Page as FilePage } from "@/tools/schematics/views/view/Page";
import { miniSheetWithFlags, readMini } from "@/tools/schematics/testing/miniProject";
import { SPLIT_BOARD } from "@/tools/schematics/lib/viewer/__tests__/splitBoard";
import { readProjectFiles } from "@/tools/schematics/lib/import/readProjectFiles";
import { downloads } from "@/core/lib/__tests__/moduleMocks";

jest.setTimeout(30_000);

jest.mock("@/core/lib/download", () => jest.requireActual("@/core/lib/__tests__/moduleMocks").downloadModule());
jest.mock("@/layout/views/Header", () => ({ Header: () => null }));
const push = jest.fn();
let mockSearch = new URLSearchParams();
jest.mock("next/navigation", () => ({ useRouter: () => ({ push, replace: jest.fn(), prefetch: jest.fn() }), useSearchParams: () => mockSearch }));

/** Each canvas's controller by its view, with the zooms asked of it. */
const mockViews = new Map<string, { zoom: jest.Mock; fit: jest.Mock }>();
jest.mock("@/tools/schematics/lib/viewer/viewController", () => ({
  ViewController: jest.fn().mockImplementation((canvas: HTMLCanvasElement) => {
    const view = { zoom: jest.fn(), fit: jest.fn(), setScene: jest.fn(), setHighlight: jest.fn(), setOverlays: jest.fn(), setEvents: jest.fn(), dispose: jest.fn() };
    mockViews.set(canvas.getAttribute("aria-label")!.startsWith("Schematic") ? "schematic" : "board", view);
    return view;
  }),
  ViewRequests: jest.fn().mockImplementation(() => ({ update: jest.fn() })),
}));

let mockHosted: ProjectReader;
jest.mock("@/tools/schematics/lib/viewer/projectReader", () => ({
  ...jest.requireActual("@/tools/schematics/lib/viewer/projectReader"),
  hostedReader: () => mockHosted,
}));

const NOTES: Annotation[] = [
  { id: "clock", kind: "note", title: "Clock source", text: "Divided by six", date: "2026-09-26", anchors: [{ ref: "U1", pin: "5" }] },
  { id: "scope", kind: "image", title: "Scope screen", image: "images/scope.png", provenance: "measured", anchors: [{ net: "/D0" }] },
  {
    id: "d0",
    kind: "waveform",
    title: "D0 at J2",
    capture: "captures/d0.json",
    provenance: "synthetic",
    channels: [
      { name: "C1", anchor: { ref: "J2", pin: "1" } },
      { name: "C2", anchor: { ref: "Z99", pin: "1" } },
    ],
  },
];
const CAPTURE: CaptureFile = {
  formatVersion: 1,
  kind: "capture",
  start: -2e-8,
  sampleInterval: 1e-8,
  recordLength: 4,
  secondsPerDiv: 1e-6,
  channels: [{ name: "C1", unit: "V", voltsPerDiv: 2, samples: { kind: "raw", values: [0, 5, 0.25, 4.75] } }],
};

let bundle: ProjectBundle;

/** Where a hosted design comes from: a repository, at a commit, under a licence. */
const LICENSED_SOURCE = { kind: "git", repository: "example/mini-board", commit: "0123456789abcdef0123456789abcdef01234567", path: "KiCAD", license: "CERN-OHL-S-2.0" };
/** Read with the page serving the design from that repository. */
const HOSTED_LICENCE: Cases["kicad_get_project"] = [
  {
    name: "says what licence the design's repository gives it under, in its source and by itself",
    input: {},
    assert: (outcome) =>
      expect(outcome).toMatchObject({
        ok: true,
        result: { source: "example/mini-board @ 0123456789ab · KiCAD · CERN-OHL-S-2.0 license", license: "CERN-OHL-S-2.0" },
      }),
  },
];

beforeAll(async () => {
  bundle = await buildBundle({
    id: "mini",
    name: "mini",
    source: { kind: "directory", name: "mini" },
    // R2 is marked not to be fitted, which changes no net: an agent is told of the mark.
    read: (file) => (file === "mini.kicad_pcb" ? SPLIT_BOARD : file === "mini.kicad_sch" ? miniSheetWithFlags("076", { dnp: "yes" }) : readMini(file)),
    defaultDrawingSheet: DEFAULT_DRAWING_SHEET,
  });
  mockHosted = {
    bundle: async (file) => {
      const data = JSON.parse(bundle.files.get(file)!) as { source?: unknown };
      // The case about a licence opens the same design as a repository's, at a commit, under a licence.
      if (file === "project.json" && expect.getState().currentTestName?.includes("licence")) data.source = LICENSED_SOURCE;
      return data;
    },
    annotations: {
      read: async (file) => (file === "index.json" ? { formatVersion: 1, kind: "annotations", items: NOTES } : file === "captures/d0.json" ? CAPTURE : undefined),
      url: (file) => `/data/schematics/mini/annotations/${file}`,
    },
  };
}, 60_000);

beforeEach(() => {
  push.mockReset();
  mockViews.clear();
  downloads.length = 0;
});

afterEach(() => setFileSystem(null));

const inspector = () => screen.queryByRole("region", { name: "Net inspector" });
type Cases = Parameters<typeof runAgentContracts<typeof VIEWER_SPECS>>[0]["cases"];
type NoteCases = Cases["kicad_get_notes"];
type DownloadCases = Cases["kicad_download_project"];

/** Selects for a case's arrangement, as an agent would first. */
const selecting =
  (...items: string[]) =>
  async ({ call }: AgentContractContext) => {
    expect(await call("kicad_select_items", { items })).toMatchObject({ ok: true });
  };

/** The cases every viewer route shares; `linkPattern` is what each route's links look like. */
function sharedCases(linkPattern: RegExp): Omit<Cases, "kicad_get_notes" | "kicad_download_project"> {
  return {
    kicad_get_project: [
      {
        name: "reads the title, source, sheets and board, and the view as it opened, with its link",
        input: {},
        assert: (outcome) => {
          expect(outcome).toMatchObject({
            ok: true,
            result: {
              title: "Mini fixture",
              name: "mini",
              source: "mini",
              sheets: [{ sheet: "Root" }, { sheet: "/ChanA/" }, { sheet: "/ChanB/" }],
              board: { footprints: 4, layers: [{ name: "F.Cu", visible: true }, { name: "B.Cu", visible: true }] },
              view: { sheet: "Root", panes: { schematic: true, board: true }, boardSide: "front", selected: [] },
            },
          });
          expect(resultOf<{ view: { link: string } }>(outcome).view.link).toMatch(linkPattern);
          // A design that came from a folder records no licence, and none is made up for it.
          expect("license" in resultOf<object>(outcome)).toBe(false);
        },
      },
      {
        // The lines the inspector lists as Import notes: here, parts of the schematic the fixture's board has no footprint for.
        name: "has what the import found wrong, as the inspector's Import notes list it",
        input: {},
        assert: (outcome) => {
          const { importNotes } = resultOf<{ importNotes: string[] }>(outcome);
          expect(importNotes.length).toBeGreaterThan(0);
          for (const line of importNotes) expect(within(screen.getByText(`Import notes (${importNotes.length})`).closest("details")!).getByText(line)).toBeInTheDocument();
        },
      },
    ],
    kicad_find_items: [
      {
        name: "finds a pin as REF PIN, as the search box does, with the token that selects it",
        input: { query: "u1 5" },
        assert: (outcome) => expect(outcome).toMatchObject({ ok: true, result: { results: [{ kind: "pin", pin: "U1:5", net: "CLK", select: "pin:U1:5" }] } }),
      },
      {
        name: "lists parts by the start of their reference, to the limit",
        input: { query: "R1", limit: 2 },
        assert: (outcome) =>
          expect(resultOf<{ results: unknown[] }>(outcome).results).toEqual([
            { kind: "part", ref: "R10", value: "R", select: "ref:R10" },
            { kind: "part", ref: "R11", value: "R", select: "ref:R11" },
          ]),
      },
    ],
    kicad_select_items: [
      {
        name: "selects a net by name, as a click does, and the inspector lists it",
        input: { items: ["/D0"] },
        assert: async (outcome) => {
          expect(outcome).toMatchObject({ ok: true, result: { selected: [{ kind: "net", name: "/D0", select: "net:/D0", pins: 3, boardNames: ["/D0", "/D6"] }] } });
          expect(await screen.findByText("1 item selected")).toBeInTheDocument();
        },
      },
      {
        name: "adds a part to the selection, as Shift+click does",
        input: { items: ["U1"], mode: "add" },
        arrange: selecting("/D0"),
        assert: (outcome) => {
          expect(resultOf<{ selected: { select: string }[] }>(outcome).selected.map((item) => item.select)).toEqual(["net:/D0", "ref:U1"]);
          expect(screen.getByText("2 items selected")).toBeInTheDocument();
        },
      },
      {
        name: "selects a pin's net and opens the sheet the pin is on",
        input: { items: ["pin:R20:1"] },
        assert: (outcome) => expect(outcome).toMatchObject({ ok: true, result: { selected: [{ name: "/ChanB/IN" }], sheet: "/ChanB/" } }),
      },
      {
        name: "says of a selected part what its symbol flags: not to be fitted",
        input: { items: ["R2"] },
        assert: (outcome) => {
          expect(outcome).toMatchObject({ ok: true, result: { selected: [{ kind: "part", ref: "R2", flags: ["Do not populate"], warning: "The board has no footprint for this part." }] } });
          expect(within(inspector()!).getByText("Do not populate")).toBeInTheDocument();
        },
      },
      {
        name: "selects a part only the board has, and says so",
        input: { items: ["H1"] },
        assert: (outcome) => expect(outcome).toMatchObject({ ok: true, result: { selected: [{ kind: "part", ref: "H1", warning: "Only the board has this part; the schematic does not." }] } }),
      },
      {
        name: "refuses a name two nets share, selecting nothing",
        input: { items: ["CLK", "OUT"] },
        assert: (outcome) => {
          expect(outcome).toMatchObject({ ok: false, error: { code: "invalid-input", message: expect.stringContaining("net:/ChanA/OUT, net:/ChanB/OUT") } });
          expect(inspector()).toBeNull();
        },
      },
      {
        name: "clears the selection, as Esc does",
        input: { clear: true },
        arrange: selecting("/D0"),
        assert: (outcome) => {
          expect(outcome).toMatchObject({ ok: true, result: { selected: [] } });
          expect(inspector()).toBeNull();
        },
      },
    ],
    kicad_get_selection: [
      {
        name: "reads each selected item's summary and pins, marking the pin the board moved",
        input: {},
        arrange: selecting("/D0", "J2"),
        assert: (outcome) => {
          const { items } = resultOf<{ items: { select: string; rows: { pin: string; differs?: true }[]; warning?: string }[] }>(outcome);
          expect(items.map((item) => item.select)).toEqual(["net:/D0", "ref:J2"]);
          expect(items[0]!.rows.filter((row) => row.differs).map((row) => row.pin)).toEqual(["R21:1"]);
          expect(items[1]!.warning).toBe("The footprint has no pad for pin 4.");
        },
      },
      {
        name: "gives the tables as Copy copies them",
        input: { format: "tsv" },
        arrange: selecting("CLK"),
        assert: (outcome) => {
          const { text, nextOffset } = resultOf<{ text: string; nextOffset: number | null }>(outcome);
          expect(text.split("\n")[0]).toBe("Net\tRef\tUnit\tPin\tPin name\tType\tSheet\tPCB net");
          expect(text).toContain("CLK\tU1\tB\t5\t");
          expect(nextOffset).toBeNull();
        },
      },
      {
        name: "gives the printout as text",
        input: { format: "report" },
        arrange: selecting("CLK"),
        assert: (outcome) => expect(resultOf<{ text: string }>(outcome).text).toMatch(/^Mini fixture.*\nmini\n\nNet CLK · 3 pins · 3 sheets\n/),
      },
      {
        name: "refuses Copy with nothing selected, as the inspector offers none",
        input: { format: "tsv" },
        assert: (outcome) => expect(outcome).toMatchObject({ ok: false, error: { code: "conflict" } }),
      },
      {
        name: "says when nothing is selected",
        input: {},
        assert: (outcome) => expect(outcome).toMatchObject({ ok: true, result: { selected: 0, items: [], note: expect.stringContaining("kicad_select_items") } }),
      },
    ],
    kicad_set_view: [
      {
        name: "opens a sub-sheet by name, then goes up to its parent",
        input: { sheet: "up" },
        arrange: async ({ call }) => {
          expect(await call("kicad_set_view", { sheet: "chana" })).toMatchObject({ ok: true, result: { sheet: "/ChanA/" } });
          expect(screen.getByRole("navigation", { name: "Sheet path" })).toHaveTextContent("Root›ChanA");
        },
        assert: (outcome) => {
          expect(outcome).toMatchObject({ ok: true, result: { sheet: "Root" } });
          expect(screen.getByRole("navigation", { name: "Sheet path" })).toHaveTextContent(/^Root$/);
        },
      },
      {
        name: "closes the board view and the inspector, but never the last view",
        input: { panes: { board: false }, panels: { inspector: false } },
        assert: async (outcome, { call }) => {
          expect(outcome).toMatchObject({ ok: true, result: { panes: { schematic: true, board: false }, panels: { inspector: false } } });
          expect(screen.queryByRole("region", { name: "PCB" })).toBeNull();
          expect(await call("kicad_set_view", { panes: { schematic: false } })).toMatchObject({ ok: false, error: { code: "conflict" } });
          expect(screen.getByRole("region", { name: "Schematic" })).toBeInTheDocument();
        },
      },
      {
        name: "views the board from the back with a layer hidden, as View back and the layer list do",
        input: { boardSide: "back", hideLayers: ["F.Cu"] },
        assert: (outcome) => {
          expect(outcome).toMatchObject({ ok: true, result: { boardSide: "back", hiddenLayers: ["F.Cu"], link: expect.stringContaining("side=back") } });
          expect(screen.getByRole("region", { name: "PCB" })).toHaveTextContent("PCB · Back");
        },
      },
      {
        name: "shows a pin on its own sheet, as its inspector row does",
        input: { locate: "R20:1" },
        assert: (outcome) => expect(outcome).toMatchObject({ ok: true, result: { sheet: "/ChanB/" } }),
      },
      {
        name: "zooms each view as its buttons do, a view it opens included",
        input: { panes: { board: true }, zoom: { schematic: "in", board: "fit" } },
        arrange: async ({ call }) => {
          await call("kicad_set_view", { panes: { board: false } });
        },
        assert: () => {
          expect(mockViews.get("schematic")!.zoom.mock.calls).toEqual([[1]]);
          expect(mockViews.get("board")!.fit).toHaveBeenCalledTimes(1);
        },
      },
      {
        name: "refuses to zoom a closed view or hide a layer the board lacks, changing nothing",
        input: { boardSide: "back", hideLayers: ["X.Cu"] },
        arrange: async ({ call }) => {
          expect(await call("kicad_set_view", { panes: { board: false }, zoom: { board: "in" } })).toMatchObject({ ok: false, error: { code: "conflict" } });
          expect(screen.getByRole("region", { name: "PCB" })).toBeInTheDocument();
        },
        assert: (outcome) => {
          expect(outcome).toMatchObject({ ok: false, error: { code: "not-found" } });
          expect(screen.getByRole("region", { name: "PCB" })).toHaveTextContent("PCB · Front");
        },
      },
      {
        name: "colours parts by a diagnosis, as a harness link does: the legend counts them and the link carries them",
        input: { marks: [{ ref: "U1", state: "suspect" }, { ref: "R10", state: "suspect" }, { ref: "J1", state: "tested-good" }] },
        assert: (outcome) => {
          expect(outcome).toMatchObject({
            ok: true,
            result: { marks: { suspect: ["R10", "U1"], "tested-good": ["J1"] }, link: expect.stringContaining("mark=suspect%3AR10%2CU1&mark=tested-good%3AJ1") },
          });
          expect(screen.getByRole("region", { name: "Diagnosis" })).toHaveTextContent("Suspect2R10U1Tested good1");
        },
      },
      {
        name: "refuses a part the design lacks, or one named twice, and changes nothing",
        input: { boardSide: "back", marks: [{ ref: "Z99", state: "suspect" }] },
        arrange: async ({ call }) => {
          await call("kicad_set_view", { marks: [{ ref: "U1", state: "undecided" }] });
          expect(
            await call("kicad_set_view", {
              marks: [
                { ref: "U1", state: "suspect" },
                { ref: "U1", state: "by-eye" },
              ],
            }),
          ).toMatchObject({ ok: false, error: { code: "invalid-input" } });
        },
        assert: (outcome) => {
          expect(outcome).toMatchObject({ ok: false, error: { code: "not-found" } });
          expect(screen.getByRole("region", { name: "PCB" })).toHaveTextContent("PCB · Front");
          expect(screen.getByRole("region", { name: "Diagnosis" })).toHaveTextContent("Undecided1U1");
        },
      },
      {
        name: "clears every mark with an empty list, as the legend's Clear does",
        input: { marks: [] },
        arrange: async ({ call }) => {
          await call("kicad_set_view", { marks: [{ ref: "U1", state: "suspect" }] });
        },
        assert: (outcome) => {
          expect(outcome).toMatchObject({ ok: true });
          expect(outcome.ok && "marks" in (outcome.result as object)).toBe(false);
          expect(screen.queryByRole("region", { name: "Diagnosis" })).toBeNull();
        },
      },
    ],
    kicad_get_sheet: [
      {
        name: "reads the sheet on screen: its title block and sub-sheets",
        input: {},
        assert: (outcome) => expect(outcome).toMatchObject({ ok: true, result: { sheet: "Root", titleBlock: { title: "Mini fixture" }, sheets: ["/ChanA/", "/ChanB/"] } }),
      },
      {
        name: "reads another sheet by its path: its parent, parts and nets",
        input: { sheet: "/ChanB/" },
        assert: (outcome) => {
          const sheet = resultOf<{ parent: string; parts: { ref: string }[]; nets: string[] }>(outcome);
          expect(sheet.parent).toBe("Root");
          expect(sheet.parts.map((part) => part.ref)).toContain("R20");
          expect(sheet.nets).toContain("/ChanB/IN");
        },
      },
      {
        name: "names the sheets there are for one it does not have",
        input: { sheet: "Video" },
        assert: (outcome) => expect(outcome).toMatchObject({ ok: false, error: { code: "not-found", message: expect.stringContaining("Root, /ChanA/, /ChanB/") } }),
      },
    ],
    kicad_go_to: [
      {
        name: "opens the project library, after returning",
        input: { page: "library" },
        assert: (outcome) => expect(outcome).toEqual({ ok: true, result: { navigatingTo: "/tools/schematics/" } }),
      },
    ],
  };
}

const HOSTED_NOTES: NoteCases = [
  {
    name: "lists every note, picture and capture, with where each anchor lands",
    input: {},
    assert: (outcome) =>
      expect(outcome).toMatchObject({
        ok: true,
        result: {
          notes: [
            { id: "clock", kind: "note", text: "Divided by six", anchors: [{ anchor: "U1:5", net: "CLK", select: "pin:U1:5" }] },
            { id: "scope", kind: "picture", picture: "/data/schematics/mini/annotations/images/scope.png", anchors: [{ anchor: "/D0", select: "net:/D0" }] },
            { id: "d0", kind: "capture", anchors: [{ channel: "C1", net: "/D0" }, { channel: "C2", missing: "no pin Z99:1 in the schematic or on the board" }] },
          ],
        },
      }),
  },
  {
    name: "lists those on the selection, as the inspector shows them",
    input: { selected: true },
    arrange: selecting("/D0"),
    assert: (outcome) => expect(resultOf<{ notes: { id: string }[] }>(outcome).notes.map((note) => note.id)).toEqual(["scope", "d0"]),
  },
  {
    name: "reads a capture's timing and channels, as its scope screen shows them",
    input: { id: "d0" },
    assert: (outcome) =>
      expect(outcome).toMatchObject({ ok: true, result: { id: "d0", recordLength: 4, sampleInterval: 1e-8, channels: [{ name: "C1", unit: "V", samples: 4, min: 0, max: 5 }] } }),
  },
  {
    name: "reads a capture's samples as its file's text",
    input: { id: "d0", samples: true },
    assert: (outcome) => expect(outcome).toMatchObject({ ok: true, result: { id: "d0", text: captureJson(CAPTURE), nextOffset: null } }),
  },
  {
    name: "refuses samples of a note",
    input: { id: "clock", samples: true },
    assert: (outcome) => expect(outcome).toMatchObject({ ok: false, error: { code: "conflict" } }),
  },
];

const FILE_NOTES: NoteCases = [
  {
    name: "lists no notes for an imported project, which keeps none",
    input: {},
    assert: (outcome) => expect(outcome).toEqual({ ok: true, result: { notes: [] } }),
  },
  {
    name: "says so for a note it does not have",
    input: { id: "clock" },
    assert: (outcome) => expect(outcome).toMatchObject({ ok: false, error: { code: "not-found" } }),
  },
];

/* A board the site hosts has no file of its own to give out: its header has no Download, and the tool says why. */
const HOSTED_DOWNLOAD: DownloadCases = [
  {
    name: "refuses on a board the site hosts, which has no project file",
    input: {},
    assert: (outcome) => {
      expect(outcome).toMatchObject({ ok: false, error: { code: "conflict", message: expect.stringContaining("no project file") } });
      expect(screen.queryByRole("button", { name: "Download Project File" })).toBeNull();
      expect(downloads).toEqual([]);
    },
  },
];

const FILE_DOWNLOAD: DownloadCases = [
  {
    name: "gives the open project's file a page at a time, as the header's Download writes it",
    input: { limit: 1500 },
    assert: (outcome) => {
      const { name, text, total, downloaded } = resultOf<{ name: string; text: string; total: number; downloaded: boolean }>(outcome);
      expect(name).toBe("Mini fixture.kicad.json");
      expect(text).toHaveLength(1500);
      expect(total).toBeGreaterThan(1500);
      // Readable, as Files writes a file out: one member to a line.
      expect(text.startsWith("{\n")).toBe(true);
      expect(downloaded).toBe(false);
      expect(screen.getByRole("button", { name: "Download Project File" })).toBeInTheDocument();
    },
  },
  {
    name: "saves it through the browser when asked, and what is saved imports again",
    input: { download: true },
    assert: async (outcome) => {
      expect(outcome).toMatchObject({ ok: true, result: { name: "Mini fixture.kicad.json", downloaded: true } });
      expect(downloads).toHaveLength(1);
      const text = new TextDecoder().decode(await downloads[0]!.blob.arrayBuffer());
      expect(await readProjectFiles([new File([text], downloads[0]!.name)])).toMatchObject({ kind: "document", document: { bundle: { location: "embedded" } } });
    },
  },
  {
    name: "takes no id here: the open project is the one",
    input: { id: "Mini fixture" },
    assert: (outcome) => expect(outcome).toMatchObject({ ok: false, error: { code: "invalid-input" } }),
  },
];

describe("a hosted project", () => {
  beforeEach(() => {
    window.history.replaceState(null, "", "/tools/schematics/mini/");
  });

  runAgentContracts({
    surface: "/tools/schematics/[projectId]",
    specs: VIEWER_SPECS,
    render: () => <HostedPage projectId="mini" title="Mini fixture" />,
    snapshot: () => window.location.search,
    callTimeoutMs: 20_000,
    cases: ((): Cases => {
      const shared = sharedCases(/^http:\/\/localhost\/tools\/schematics\/mini\/$/);
      const [first, ...rest] = shared.kicad_get_project;
      return { ...shared, kicad_get_project: [first, ...rest, ...HOSTED_LICENCE], kicad_get_notes: HOSTED_NOTES, kicad_download_project: HOSTED_DOWNLOAD };
    })(),
  });
});

describe("an imported project opened by its file", () => {
  beforeEach(async () => {
    const fs = await createMemoryFileSystem();
    setFileSystem(fs);
    const node = await saveImportedProject(fs, bundle);
    mockSearch = new URLSearchParams(`file=${node.id}`);
    window.history.replaceState(null, "", `/tools/schematics/view/?file=${node.id}`);
  });

  runAgentContracts({
    surface: "/tools/schematics/view",
    specs: VIEWER_SPECS,
    render: () => <FilePage />,
    snapshot: () => window.location.search,
    callTimeoutMs: 20_000,
    cases: { ...sharedCases(/^http:\/\/localhost\/tools\/schematics\/view\/\?file=[^&]+$/), kicad_get_notes: FILE_NOTES, kicad_download_project: FILE_DOWNLOAD },
  });
});

describe("the viewer's agent tools before and without a project", () => {
  /** Mounts a viewer with its agent tools, without waiting for its project. */
  async function mount(ui: React.ReactElement) {
    const { ctx } = await mountAgentSurface(ui, { surface: "/tools/schematics/view", confirm: false, toastProvider: false, waitReady: false });
    return ctx;
  }

  it("registers its tools while the project loads, and a call waits for it", async () => {
    let release!: () => void;
    const loading = new Promise<void>((resolve) => (release = resolve));
    const reader: ProjectReader = { bundle: async (file) => (await loading, JSON.parse(bundle.files.get(file)!)) };
    const { registry, call } = await mount(<ProjectViewer reader={reader} name="mini" />);
    expect(registry.list().map((spec) => spec.name)).toContain("kicad_get_project");
    expect(registry.isReady("/tools/schematics/view")).toBe(false);
    const reading = call("kicad_get_project");
    release();
    expect(await reading).toMatchObject({ ok: true, result: { title: "Mini fixture" } });
  });

  it("says why a project cannot be opened", async () => {
    const { call } = await mount(<ProjectViewer reader={{ bundle: async () => ({ formatVersion: 0, kind: "project" }) }} name="Old board" />);
    expect(await call("kicad_get_project")).toMatchObject({ ok: false, error: { code: "unavailable", message: expect.stringContaining("Unsupported bundle format 0") } });
    expect(await call("kicad_go_to", { page: "library" })).toMatchObject({ ok: true });
  });

  it("says why a project file cannot be opened", async () => {
    setFileSystem(await createMemoryFileSystem());
    mockSearch = new URLSearchParams("file=gone");
    window.history.replaceState(null, "", "/tools/schematics/view/?file=gone");
    const { call } = await mount(<FilePage />);
    expect(await call("kicad_find_items", { query: "CLK" })).toMatchObject({ ok: false, error: { code: "unavailable", message: expect.stringContaining("not in this browser's files") } });
    expect(screen.getByRole("link", { name: "Back to the projects" })).toHaveAttribute("href", "/tools/schematics");
  });
});
