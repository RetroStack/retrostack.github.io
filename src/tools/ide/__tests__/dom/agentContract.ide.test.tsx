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
import { romUserKey } from "@/tools/ide/lib/rom-loader";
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

jest.setTimeout(20_000);

beforeAll(loadInProcessWorker);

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

  },
});
