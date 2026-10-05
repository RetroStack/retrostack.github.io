/**
 * The Assembly IDE's agent tools, run against the real page and the real
 * emulator worker, in this thread, on an Altair 8800: the one machine that
 * needs no ROM the repository does not ship. The Apple I cases supply theirs.
 */
import "./setup";
import { act } from "@testing-library/react";
import { runAgentContracts } from "@/core/agent/testing/runAgentContracts";
import { loadInProcessWorker } from "@/tools/ide/__tests__/helpers/in-process-emulator";
import { IDE_SPECS } from "@/tools/ide/lib/agent/ide/specs";
import { listSavedSources, loadNamedSource, loadRom, saveNamedSource } from "@/tools/ide/lib/persistence";
import { exportProjectAsZip } from "@/tools/ide/lib/project-export";
import { romUserKey } from "@/tools/ide/lib/rom-loader";
import { encodeShareUrl } from "@/tools/ide/lib/url-share";
import { useActionsStore } from "@/tools/ide/store/actions-store";
import { useDebuggerStore } from "@/tools/ide/store/debugger-store";
import { useEditorStore } from "@/tools/ide/store/editor-store";
import { useEmulatorStore } from "@/tools/ide/store/emulator-store";
import { useLayoutStore } from "@/tools/ide/store/layout-store";
import { usePrinterStore } from "@/tools/ide/store/printer-store";
import { useProjectStore } from "@/tools/ide/store/project-store";
import { Page } from "@/tools/ide/views/Page";

jest.mock("@/tools/ide/lib/use-emulator-worker", () => ({
  useEmulatorWorker: jest.requireActual("@/tools/ide/__tests__/helpers/in-process-emulator").useInProcessEmulatorWorker,
}));
jest.mock("@/tools/ide/components/layout/DockableLayout", () => ({ __esModule: true, default: () => null }));
jest.mock("@/layout/views/Header", () => ({ Header: () => null }));
jest.mock("@/layout/views/Footer", () => ({ Footer: () => null }));

const downloads: { blob: Blob; name: string }[] = [];
jest.mock("@/core/lib/download", () => ({
  triggerDownload: (blob: Blob, name: string) => downloads.push({ blob, name }),
}));

/** A project as Export Project writes it, and a share link, built once the page's globals exist. */
let archive = "";
let sharedLink = "";

jest.setTimeout(20_000);

beforeAll(async () => {
  await loadInProcessWorker();
  const zip = exportProjectAsZip({
    id: "x",
    name: "Blinker",
    machineId: "altair8800",
    files: [
      { name: "main.asm", content: "; main" },
      { name: "utils.asm", content: "; utils" },
    ],
    mainFile: "main.asm",
    createdAt: 1,
    updatedAt: 1,
  });
  archive = Buffer.from(await zip.arrayBuffer()).toString("base64");
  sharedLink = encodeShareUrl({ source: "; shared program", machineId: "altair8800", cpu: "i8080", syntax: "i8080-intel" });
});

beforeEach(() => {
  downloads.length = 0;
  localStorage.setItem("retro-asm-ide:settings", JSON.stringify({ cpu: "i8080", syntaxVariant: "i8080-intel", machineId: "altair8800" }));
});

/** MVI A,42H · STA 0100H · HLT: six bytes from 0000. */
const PROGRAM = ["    ORG 0000H", "START:", "    MVI A,42H", "    STA 0100H", "    HLT", ""].join("\n");
/** A program that never stops. */
const LOOP = ["    ORG 0000H", "LOOP:", "    JMP LOOP", ""].join("\n");

type Outcome = { ok: boolean; result?: unknown; error?: { code: string; message: string } };
const result = (outcome: Outcome) => outcome.result as Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any

const editor = () => useEditorStore.getState();
const emulator = () => useEmulatorStore.getState();

/** Put a program in the editor as typing does, and assemble it into the machine as Assemble does. */
const built = (source: string) => () => {
  editor().setSource(source);
  act(() => useActionsStore.getState().onAssemble?.());
  expect(editor().assemblyResult?.success).toBe(true);
};

/** The program built and stepped once, as Step does: A holds 42H. */
const steppedOnce = () => {
  built(PROGRAM)();
  act(() => useActionsStore.getState().onStep?.());
  expect(emulator().runState).toBe("paused");
};


runAgentContracts({
  surface: "/tools/ide",
  specs: IDE_SPECS,
  render: () => <Page />,
  snapshot: async () => ({
    source: editor().source,
    machine: editor().machineId,
    saved: listSavedSources().map((name) => [name, loadNamedSource(name)?.source]),
    projects: useProjectStore.getState().projects.map((p) => [p.name, p.files.map((f) => f.name)]),
    printer: usePrinterStore.getState().text,
    basicLog: editor().basicLog,
    layouts: useLayoutStore.getState().configs.map((c) => c.name),
    rom: await loadRom(romUserKey("apple1", "wozmon")),
  }),
  callTimeoutMs: 20_000,
  cases: {
    ide_get_state: [
      {
        name: "reports the loaded machine, the editor and the stopped CPU",
        input: {},
        assert: (outcome) => {
          expect(outcome.ok).toBe(true);
          const state = result(outcome);
          expect(state.machine).toMatchObject({ id: "altair8800", cpu: "i8080", loaded: true, display: "front-panel", hasBasic: false, missingRoms: [] });
          expect(state.editor).toMatchObject({ mode: "assembly", syntax: "i8080-intel" });
          expect(state.run.state).toBe("stopped");
          expect(state.build).toBeNull();
        },
      },
    ],

    ide_read_source: [
      {
        name: "reads the program with line numbers",
        input: { numbered: true },
        arrange: () => editor().setSource(PROGRAM),
        assert: (outcome) => {
          expect(result(outcome)).toMatchObject({ mode: "assembly", lines: 6, nextOffset: null });
          expect(result(outcome).text.split("\n").slice(0, 3)).toEqual(["1:     ORG 0000H", "2: START:", "3:     MVI A,42H"]);
        },
      },
      {
        name: "refuses BASIC on a machine without one",
        input: { mode: "basic" },
        assert: (outcome) => expect(outcome).toMatchObject({ ok: false, error: { code: "invalid-input" } }),
      },
    ],

    ide_write_source: [
      {
        name: "replaces a program the user wrote, once they confirm",
        input: { text: PROGRAM },
        arrange: () => editor().setSource("; my own program\n"),
        assert: (outcome) => {
          expect(result(outcome)).toEqual({ mode: "assembly", lines: 6 });
          expect(editor()).toMatchObject({ source: PROGRAM, dirty: true });
        },
      },
      {
        name: "inserts lines without asking, since nothing is lost",
        input: { text: "X", fromLine: 2, toLine: 1 },
        confirm: false,
        arrange: () => editor().setSource("A\nB\n"),
        assert: (outcome) => {
          expect(outcome.ok).toBe(true);
          expect(editor().source).toBe("A\nX\nB\n");
        },
      },
      {
        name: "replaces a range of lines",
        input: { text: "Z", fromLine: 2, toLine: 3 },
        arrange: () => editor().setSource("A\nB\nC"),
        assert: () => expect(editor().source).toBe("A\nZ"),
      },
      {
        name: "writes over the welcome text without asking",
        input: { text: "; mine" },
        confirm: false,
        assert: () => expect(editor().source).toBe("; mine"),
      },
      {
        name: "refuses a range outside the program",
        input: { text: "Z", fromLine: 9, toLine: 9 },
        confirm: false,
        arrange: () => editor().setSource("A\nB"),
        assert: (outcome) => {
          expect(outcome).toMatchObject({ ok: false, error: { code: "invalid-input" } });
          expect(editor().source).toBe("A\nB");
        },
      },
    ],

    ide_set_options: [
      {
        name: "sets the load address and auto-assemble",
        input: { loadAddress: "0x0200", autoAssemble: true },
        assert: (outcome) => {
          expect(result(outcome)).toMatchObject({ loadAddress: "0x0200", autoAssemble: true, mode: "assembly" });
          expect(editor()).toMatchObject({ loadAddress: "0x0200", autoAssemble: true });
        },
      },
      {
        name: "refuses another CPU's syntax",
        input: { syntax: "z80-zilog" },
        assert: (outcome) => {
          expect(outcome).toMatchObject({ ok: false, error: { code: "invalid-input" } });
          expect(editor().syntaxVariant).toBe("i8080-intel");
        },
      },
    ],

    ide_switch_machine: [
      {
        name: "switches and waits for the new machine, keeping the old one's program",
        input: { machine: "imsai8080" },
        arrange: () => editor().setSource("; altair program\n"),
        assert: (outcome) => {
          expect(result(outcome)).toMatchObject({ machine: "imsai8080", cpu: "i8080", missingRoms: [] });
          expect(emulator().loadedMachineId).toBe("imsai8080");
          expect(editor().machineId).toBe("imsai8080");
          expect(localStorage.getItem("retro-asm-ide:source:altair8800")).toContain("; altair program");
        },
      },
    ],

    ide_build: [
      {
        name: "assembles the program into the machine",
        input: {},
        arrange: () => editor().setSource(PROGRAM),
        assert: (outcome) => {
          expect(result(outcome)).toMatchObject({ mode: "assembly", ok: true, bytes: 6, errorCount: 0, runState: "stopped" });
          // The Memory panel's view, which the build refreshes, shows it loaded.
          expect([...useDebuggerStore.getState().memoryData!.subarray(0, 6)]).toEqual([0x3e, 0x42, 0x32, 0x00, 0x01, 0x76]);
        },
      },
      {
        name: "builds and runs",
        input: { run: true },
        arrange: () => editor().setSource(LOOP),
        assert: (outcome) => {
          expect(result(outcome)).toMatchObject({ ok: true, runState: "running" });
          expect(emulator().runState).toBe("running");
        },
      },
      {
        name: "reports the errors of a program that does not assemble",
        input: {},
        arrange: () => editor().setSource("    NOSUCH 1\n"),
        assert: (outcome) => {
          expect(result(outcome)).toMatchObject({ ok: false });
          expect(result(outcome).errors[0]).toMatchObject({ line: 1, severity: "error" });
        },
      },
    ],

    ide_get_build: [
      {
        name: "lists the symbols by address",
        input: { part: "symbols" },
        arrange: built(PROGRAM),
        assert: (outcome) => expect(result(outcome).text).toBe("0000 START"),
      },
      {
        name: "says to build first",
        input: { part: "errors" },
        assert: (outcome) => expect(outcome).toMatchObject({ ok: false, error: { code: "conflict" } }),
      },
    ],

    ide_export_file: [
      {
        name: "returns the assembled binary",
        input: { kind: "binary" },
        arrange: built(PROGRAM),
        assert: (outcome) => {
          expect(result(outcome)).toMatchObject({ name: "altair8800.bin", size: 6, downloaded: false });
          expect([...Buffer.from(result(outcome).base64, "base64")]).toEqual([0x3e, 0x42, 0x32, 0x00, 0x01, 0x76]);
        },
      },
      {
        name: "downloads the source",
        input: { kind: "source", download: true },
        arrange: () => editor().setSource(PROGRAM),
        assert: async () => {
          expect(downloads.map((d) => d.name)).toEqual(["altair8800.asm"]);
          expect(await downloads[0]!.blob.text()).toBe(PROGRAM);
        },
      },
      {
        name: "gives a share link that opens this program",
        input: { kind: "share_link" },
        arrange: () => editor().setSource("; shared"),
        assert: async (outcome, { call }) => {
          const url = result(outcome).url as string;
          expect(url).toContain("#share=");
          editor().setSource("; something else");
          await call("ide_open_share_link", { url });
          expect(editor().source).toBe("; shared");
        },
      },
      {
        name: "says when there is no display to capture",
        input: { kind: "screenshot" },
        assert: (outcome) => expect(outcome).toMatchObject({ ok: false, error: { code: "conflict" } }),
      },
    ],

    ide_get_reference: [
      {
        name: "lists the machines",
        input: { kind: "machines" },
        assert: (outcome) => {
          expect(result(outcome).current).toBe("altair8800");
          expect(result(outcome).machines).toEqual(expect.arrayContaining([{ id: "apple1", name: "Apple I", cpu: "m6502" }]));
        },
      },
      {
        name: "finds the CPU's instructions",
        input: { kind: "instructions", query: "MVI" },
        assert: (outcome) => {
          expect(result(outcome).cpu).toBe("i8080");
          expect(result(outcome).instructions.map((doc: { mnemonic: string }) => doc.mnemonic)).toContain("MVI");
        },
      },
      {
        name: "lists the saved programs and projects",
        input: { kind: "saved" },
        arrange: () => {
          saveNamedSource("demo", "; demo", "altair8800");
          useProjectStore.getState().createProject("Blinker", "altair8800");
        },
        assert: (outcome) => {
          expect(result(outcome).programs).toEqual(["demo"]);
          expect(result(outcome).projects).toEqual([{ name: "Blinker", machine: "altair8800", files: ["main.asm"], active: true }]);
        },
      },
    ],

    ide_load_example: [
      {
        name: "replaces the user's program with an example, once they confirm",
        input: { example: 0 },
        arrange: () => editor().setSource("; my own program\n"),
        assert: (outcome) => {
          expect(result(outcome)).toMatchObject({ mode: "assembly", example: 0, title: "Altair 8800 — LED Pattern" });
          expect(editor().source).toContain("Rotating LED Pattern");
        },
      },
      {
        name: "loads a tutorial step over the welcome text without asking",
        input: { tutorial: "hello-z80", step: 0 },
        confirm: false,
        assert: (outcome) => {
          expect(outcome.ok).toBe(true);
          expect(editor().source).toContain("START:  LD      A, 0x42");
        },
      },
    ],

    ide_manage_source: [
      {
        name: "saves over a saved program, once the user confirms",
        input: { op: "save", name: "demo" },
        arrange: () => {
          saveNamedSource("demo", "; old", "altair8800");
          editor().setSource("; new");
        },
        assert: (outcome) => {
          expect(result(outcome)).toEqual({ saved: "demo" });
          expect(loadNamedSource("demo")).toEqual({ source: "; new", machineId: "altair8800" });
          expect(editor()).toMatchObject({ fileName: "demo", dirty: false });
        },
      },
      {
        name: "opens a program saved for another machine, and that machine loads",
        input: { op: "open", name: "other" },
        confirm: false,
        arrange: () => {
          saveNamedSource("other", "; on the imsai", "imsai8080");
        },
        assert: (outcome) => {
          expect(result(outcome)).toEqual({ opened: "other", machine: "imsai8080" });
          expect(editor()).toMatchObject({ source: "; on the imsai", machineId: "imsai8080", fileName: "other" });
          expect(emulator().loadedMachineId).toBe("imsai8080");
        },
      },
      {
        name: "asks before opening over edits not saved yet, and leaves them when declined",
        input: { op: "open", name: "other" },
        confirm: false,
        arrange: () => {
          saveNamedSource("other", "; on the imsai", "imsai8080");
          editor().setBasicSource("10 PRINT 1");
          editor().setSource("; my edits");
        },
        assert: (outcome) => {
          expect(outcome).toMatchObject({ ok: false, error: { code: "declined" } });
          expect(editor()).toMatchObject({ source: "; my edits", machineId: "altair8800" });
        },
      },
      {
        name: "deletes a saved program",
        input: { op: "delete", name: "gone" },
        arrange: () => {
          saveNamedSource("gone", "; x", "altair8800");
        },
        assert: () => expect(listSavedSources()).toEqual([]),
      },
    ],

    ide_manage_project: [
      {
        name: "deletes a project, once the user confirms",
        input: { op: "delete", project: "Blinker" },
        arrange: () => {
          useProjectStore.getState().createProject("Blinker", "altair8800");
        },
        assert: (outcome) => {
          expect(result(outcome)).toEqual({ deleted: "Blinker" });
          expect(useProjectStore.getState().projects).toEqual([]);
        },
      },
      {
        name: "creates a project and selects it",
        input: { op: "create", project: "Blinker" },
        confirm: false,
        assert: () => {
          const projects = useProjectStore.getState();
          expect(projects.getActiveProject()?.name).toBe("Blinker");
        },
      },
      {
        name: "opens a project's file in the editor",
        input: { op: "open_file", project: "Blinker", file: "main.asm" },
        confirm: false,
        arrange: () => {
          useProjectStore.getState().createProject("Blinker", "altair8800");
        },
        assert: () => {
          expect(editor()).toMatchObject({ fileName: "main.asm" });
          expect(editor().source).toContain("; Blinker");
          expect(useProjectStore.getState().activeFileName).toBe("main.asm");
        },
      },
      {
        name: "refuses a name two projects share",
        input: { op: "delete", project: "Twin" },
        arrange: () => {
          useProjectStore.getState().createProject("Twin", "altair8800");
          useProjectStore.getState().createProject("Twin", "imsai8080");
        },
        assert: (outcome) => {
          expect(outcome).toMatchObject({ ok: false, error: { code: "conflict" } });
          expect(useProjectStore.getState().projects).toHaveLength(2);
        },
      },
      {
        name: "refuses to delete the main file",
        input: { op: "delete_file", project: "Blinker", file: "main.asm" },
        arrange: () => {
          useProjectStore.getState().createProject("Blinker", "altair8800");
        },
        assert: (outcome) => {
          expect(outcome).toMatchObject({ ok: false, error: { code: "conflict" } });
          expect(useProjectStore.getState().projects[0]!.files).toHaveLength(1);
        },
      },
    ],

    ide_import_project: [
      {
        name: "imports a project archive as Export Project writes it",
        input: { file: { name: "blinker.zip", get base64() { return archive; } } },
        assert: (outcome) => {
          expect(result(outcome)).toEqual({ imported: "Blinker", files: ["main.asm", "utils.asm"] });
          expect(useProjectStore.getState().getActiveProject()?.name).toBe("Blinker");
        },
      },
      {
        name: "refuses a file that is no project archive",
        input: { file: { name: "notes.zip", text: "not a zip" } },
        assert: (outcome) => {
          expect(outcome).toMatchObject({ ok: false, error: { code: "invalid-input" } });
          expect(useProjectStore.getState().projects).toEqual([]);
        },
      },
    ],

    ide_open_share_link: [
      {
        name: "opens a shared program over the user's, once they confirm",
        input: { get url() { return sharedLink; } },
        arrange: () => editor().setSource("; my own program\n"),
        assert: (outcome) => {
          expect(result(outcome)).toEqual({ machine: "altair8800", lines: 1 });
          expect(editor()).toMatchObject({ source: "; shared program", fileName: "shared" });
        },
      },
      {
        name: "refuses a link with no program in it",
        input: { url: "https://example.com/tools/ide" },
        confirm: false,
        assert: (outcome) => expect(outcome).toMatchObject({ ok: false, error: { code: "invalid-input" } }),
      },
    ],

    ide_control: [
      {
        name: "steps one instruction",
        input: { op: "step" },
        arrange: built(PROGRAM),
        assert: (outcome) => {
          expect(result(outcome)).toMatchObject({ runState: "paused", pc: "0002" });
          expect(emulator().cpuState).toMatchObject({ a: 0x42 });
        },
      },
      {
        name: "runs, and pauses",
        input: { op: "pause" },
        arrange: async (ctx) => {
          built(LOOP)();
          expect(await ctx.call("ide_control", { op: "run" })).toMatchObject({ ok: true, result: { runState: "running" } });
        },
        assert: (outcome) => {
          expect(result(outcome)).toMatchObject({ runState: "paused" });
          expect(emulator().runState).toBe("paused");
        },
      },
      {
        name: "power-cycles a stopped machine into running",
        input: { op: "power" },
        arrange: built(LOOP),
        assert: (outcome) => expect(result(outcome).runState).toBe("running"),
      },
      {
        name: "says reset needs a running machine",
        input: { op: "reset" },
        assert: (outcome) => expect(outcome).toMatchObject({ ok: false, error: { code: "conflict" } }),
      },
      {
        name: "says stepping a BASIC line needs BASIC",
        input: { op: "step_basic_line" },
        assert: (outcome) => expect(outcome).toMatchObject({ ok: false, error: { code: "conflict" } }),
      },
    ],

    ide_set_register: [
      {
        name: "sets a register and the CPU shows it",
        input: { register: "A", value: 0x99 },
        arrange: steppedOnce,
        assert: (outcome) => {
          expect(result(outcome)).toEqual({ register: "a", value: "0099" });
          expect(emulator().cpuState.a).toBe(0x99);
        },
      },
      {
        name: "refuses a register the CPU does not have",
        input: { register: "IX", value: 1 },
        arrange: steppedOnce,
        assert: (outcome) => expect(outcome).toMatchObject({ ok: false, error: { code: "not-found" } }),
      },
    ],

    ide_read_memory: [
      {
        name: "dumps memory with the inspector's values",
        input: { address: 0, length: 16, inspect: 0 },
        arrange: built(PROGRAM),
        assert: (outcome) => {
          expect(result(outcome).rows).toEqual([expect.stringMatching(/^0000: 3E 42 32 00 01 76 00/)]);
          expect(result(outcome).inspect[0]).toMatchObject({ label: "8-bit", unsigned: "62 (0x3E)" });
          expect(result(outcome).inspect[1]).toMatchObject({ label: "16-bit LE", unsigned: String(0x423e) });
        },
      },
    ],

    ide_write_memory: [
      {
        name: "writes bytes and reads them back",
        input: { address: 0x100, bytes: [1, 2, 3] },
        assert: (outcome) => expect(result(outcome)).toEqual({ address: "0100", written: 3, now: "01 02 03" }),
      },
    ],

    ide_search_memory: [
      {
        name: "finds a pattern",
        input: { pattern: [0xde, 0xad], from: 0 },
        arrange: async ({ call }) => {
          await call("ide_write_memory", { address: 0x200, bytes: [0xde, 0xad] });
        },
        assert: (outcome) => expect(result(outcome)).toEqual({ found: true, address: "0200" }),
      },
    ],

    ide_disassemble: [
      {
        name: "disassembles with the program's labels",
        input: { address: 0, count: 3 },
        arrange: built(PROGRAM),
        assert: (outcome) => {
          const lines = result(outcome).lines as string[];
          expect(lines).toHaveLength(3);
          expect(lines[0]).toMatch(/0000\s+3E 42\s+MVI\s+A,\s*42H?.*; START/i);
          expect(lines[2]).toMatch(/HLT/);
        },
      },
    ],

    ide_get_trace: [
      {
        name: "reads the execution log once logging is on",
        input: { view: "log" },
        arrange: async (ctx) => {
          // As Settings' Execution Logging does.
          act(() => useDebuggerStore.getState().setExecutionLogEnabled(true));
          steppedOnce();
          await ctx.call("ide_control", { op: "step" });
        },
        assert: (outcome) => {
          expect(result(outcome).note).toBeUndefined();
          expect((result(outcome).entries as string[]).join("\n")).toMatch(/MVI[\s\S]*STA/);
        },
      },
      {
        name: "says logging is off",
        input: { view: "profile" },
        assert: (outcome) => expect(result(outcome).note).toMatch(/logging is off/),
      },
    ],

    ide_get_debugger: [
      {
        name: "lists breakpoints, watches and the stack",
        input: { stackBytes: 4 },
        arrange: async ({ call }) => {
          await call("ide_edit_breakpoints", { op: "add", kind: "address", address: 2 });
          await call("ide_edit_watches", { op: "add", expression: "A" });
        },
        assert: (outcome) => {
          expect(result(outcome).breakpoints).toEqual([expect.objectContaining({ kind: "address", address: "0002", enabled: true })]);
          expect(result(outcome).watches).toEqual([expect.objectContaining({ expression: "A" })]);
          expect(result(outcome).stack).toHaveLength(4);
        },
      },
    ],

    ide_edit_breakpoints: [
      {
        name: "adds an address breakpoint the machine stops at",
        input: { op: "add", kind: "address", address: 2 },
        arrange: built(PROGRAM),
        assert: async (outcome, { call }) => {
          expect(result(outcome)).toMatchObject({ address: "0002", enabled: true });
          // Run reaches the breakpoint before its first frame is out.
          expect(await call("ide_control", { op: "run" })).toMatchObject({ ok: true, result: { runState: "paused", pc: "0002" } });
        },
      },
      {
        name: "disables one and sets its condition",
        input: { op: "disable", kind: "line", line: 3 },
        arrange: async ({ call }) => {
          await call("ide_edit_breakpoints", { op: "add", kind: "line", line: 3, condition: "A == 0" });
        },
        assert: (outcome) => {
          expect(result(outcome)).toMatchObject({ line: 3, enabled: false, condition: "A == 0" });
          expect(useDebuggerStore.getState().breakpoints[0]).toMatchObject({ line: 3, enabled: false });
        },
      },
      {
        name: "adds a watchpoint",
        input: { op: "add", kind: "watchpoint", address: 0x100, access: "readwrite" },
        assert: () => expect(useDebuggerStore.getState().watchpoints).toEqual([expect.objectContaining({ address: 0x100, type: "readwrite", enabled: true })]),
      },
      {
        name: "says what a breakpoint on nothing is missing",
        input: { op: "remove", kind: "address", address: 7 },
        assert: (outcome) => expect(outcome).toMatchObject({ ok: false, error: { code: "not-found" } }),
      },
    ],

    ide_edit_watches: [
      {
        name: "adds a watch and removes it",
        input: { op: "add", expression: "A" },
        assert: async (outcome, { call }) => {
          const [watch] = result(outcome).watches;
          expect(watch).toMatchObject({ expression: "A" });
          await call("ide_edit_watches", { op: "remove", id: watch.id });
          expect(useDebuggerStore.getState().watchExpressions).toEqual([]);
        },
      },
    ],

    ide_evaluate: [
      {
        name: "evaluates against the machine now",
        input: { expressions: ["A", "$0001", "w$0003", "QQ"] },
        arrange: steppedOnce,
        assert: (outcome) =>
          expect(result(outcome).values).toEqual([
            { expression: "A", value: "42" },
            { expression: "$0001", value: "42" },
            { expression: "w$0003", value: "0100" },
            { expression: "QQ", value: "??" },
          ]),
      },
    ],

  },
});
