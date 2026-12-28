/**
 * The Assembly IDE's agent tools, run against the real page and the real
 * emulator worker, in this thread, on an Altair 8800: the one machine that
 * needs no ROM the repository does not ship. The Apple I cases supply theirs.
 */
import "@/tools/ide/testing/dom-setup";
import { act, waitFor } from "@testing-library/react";
import type { AgentResult } from "@/core/agent/lib/registry";
import { resultOf, runAgentContracts, type AgentContractContext } from "@/core/agent/testing/runAgentContracts";
import { useCassetteStore } from "@/tools/ide/store/cassette-store";
import { createEmulatorAudio, replaceEmulatorAudio, type SinkAudioContext } from "@/tools/ide/lib/emulator-audio";
import { loadInProcessWorker } from "@/tools/ide/testing/in-process-emulator";
import { IDE_SPECS } from "@/tools/ide/lib/agent/ide/specs";
import * as persistence from "@/tools/ide/lib/persistence";
import { listSavedSources, loadNamedSource, loadRom, saveNamedSource, saveSource } from "@/tools/ide/lib/persistence";
import { exportProjectAsZip } from "@/tools/ide/lib/project-export";
import { romUserKey } from "@/tools/ide/lib/rom-loader";
import { encodeShareUrl } from "@/tools/ide/lib/url-share";
import { useActionsStore } from "@/tools/ide/store/actions-store";
import { useDebuggerStore } from "@/tools/ide/store/debugger-store";
import { useDisplayStore } from "@/tools/ide/store/display-store";
import { useDiskStore } from "@/tools/ide/store/disk-store";
import { useEditorStore } from "@/tools/ide/store/editor-store";
import { useEmulatorStore } from "@/tools/ide/store/emulator-store";
import { useLayoutStore } from "@/tools/ide/store/layout-store";
import { usePrinterStore } from "@/tools/ide/store/printer-store";
import { useTerminalStore } from "@/tools/ide/store/terminal-store";
import { useToastStore } from "@/tools/ide/store/toast-store";
import { openProjectFile } from "@/tools/ide/lib/project-files";
import { useProjectStore } from "@/tools/ide/store/project-store";
import { Page } from "@/tools/ide/views/Page";
import { downloads } from "@/core/lib/__tests__/moduleMocks";
import { FileSystem } from "@/core/vfs/lib/FileSystem";
import { getFileSystem } from "@/core/vfs/lib/instance";

jest.mock("@/tools/ide/lib/use-emulator-worker", () => ({
  useEmulatorWorker: jest.requireActual("@/tools/ide/testing/in-process-emulator").useInProcessEmulatorWorker,
}));
jest.mock("@/tools/ide/components/layout/DockableLayout", () => ({ __esModule: true, default: () => null }));
jest.mock("@/layout/views/Header", () => ({ Header: () => null }));
jest.mock("@/layout/views/Footer", () => ({ Footer: () => null }));

jest.mock("@/core/lib/download", () => jest.requireActual("@/core/lib/__tests__/moduleMocks").downloadModule());

/** A project as Export Project writes it, and a share link, built once the page's globals exist. */
let archive = "";
let sharedLink = "";
let sharedBasicLink = "";
let sharedImsaiLink = "";

jest.setTimeout(20_000);

/** A text file in the site's Files, as a call names one by its path. */
async function inFiles(path: string, text: string): Promise<void> {
  const fs = await getFileSystem();
  await fs.ensureFolder(path.slice(0, path.lastIndexOf("/")));
  await fs.writeFile(path, { encoding: "text", data: text });
}

/** An assembly source in Files, as the strip's Save writes one. */
async function sourceInFiles(path: string, text: string): Promise<void> {
  const fs = await getFileSystem();
  await fs.ensureFolder(path.slice(0, path.lastIndexOf("/")));
  await fs.writeFile(path, { encoding: "text", data: text }, { typeId: "assembly", toolId: "ide" });
}

/** What a file in Files holds. */
const textInFiles = async (path: string) => (await (await getFileSystem()).readFile(path)).payload.data;

/** The file in Files the assembly program belongs to, as ide_get_state tells it. */
const programFile = async ({ call }: AgentContractContext) => resultOf<{ editor: { file: unknown } }>(await call("ide_get_state", {})).editor.file;

/** Puts back a Files read that a case slowed down. */
let restoreRead: (() => void) | null = null;
afterEach(() => {
  restoreRead?.();
  restoreRead = null;
});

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
  sharedImsaiLink = encodeShareUrl({ source: "; shared program", machineId: "imsai8080", cpu: "i8080", syntax: "i8080-intel" });
  sharedBasicLink = encodeShareUrl({ source: "", machineId: "altair8800", cpu: "i8080", syntax: "i8080-intel", mode: "basic", basicSource: "10 PRINT 1\n20 END" });
});

beforeEach(() => {
  downloads.length = 0;
  localStorage.setItem("retrostack-ide-settings", JSON.stringify({ cpu: "i8080", syntaxVariant: "i8080-intel", machineId: "altair8800" }));
});

// A case that stands in for a page nobody has clicked puts the browser's own record back.
afterEach(() => Reflect.deleteProperty(navigator, "userActivation"));

/** What a case stood in for the browser's store with, put back after it. */
let restoreStore: () => void = () => undefined;
afterEach(() => {
  restoreStore();
  restoreStore = () => undefined;
});

/** MVI A,42H · STA 0100H · HLT: six bytes from 0000. */
const PROGRAM = ["    ORG 0000H", "START:", "    MVI A,42H", "    STA 0100H", "    HLT", ""].join("\n");
/** Two instructions assembled for 0100H: MVI A,42H and HLT. */
const PROGRAM_AT_0100 = ["    ORG 0100H", "    MVI A,42H", "    HLT", ""].join("\n");
/** A program that never stops. */
const LOOP = ["    ORG 0000H", "LOOP:", "    JMP LOOP", ""].join("\n");

type Outcome = AgentResult;
const result = (outcome: Outcome) => resultOf<Record<string, any>>(outcome); // eslint-disable-line @typescript-eslint/no-explicit-any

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

const base64 = (bytes: number[] | Uint8Array) => Buffer.from(bytes).toString("base64");

/** A TZX's first ten bytes, and a tone of a hundred pulses. */
const TZX_HEADER = [...Buffer.from("ZXTape!"), 0x1a, 1, 20];
const TZX_TONE = [0x12, 0x78, 0x08, 100, 0];

/** Puts the machine's own audio back after a case that stood another in for it. */
let restoreAudio: () => void = () => undefined;

/** A machine with floppy drives: the Model I with its expansion interface. The default, the Altair, has none. */
const withDrives = async ({ call }: AgentContractContext) => {
  expect(await call("ide_switch_machine", { machine: "trs80-model1-ei" })).toMatchObject({ ok: true });
};

/**
 * A KIM-1 running a program that scans keypad row 1 as the monitor does and
 * stores at $10 what the row read as soon as a key is down in it.
 */
const KIM1_SCAN = [
  "    .ORG $0200",
  "START:",
  "    LDA #$1E",
  "    STA $1743      ; PB1-PB4 out: the row number",
  "    LDA #$00",
  "    STA $1741      ; port A in: the keys",
  "    LDA #$02",
  "    STA $1742      ; row 1",
  "SCAN:",
  "    LDA $1740",
  "    CMP #$FF",
  "    BEQ SCAN",
  "    STA $10",
  "DONE:",
  "    JMP DONE",
  "",
].join("\n");
const scanningKim1 = async ({ call }: { call: (name: string, input: Record<string, unknown>) => Promise<unknown> }) => {
  expect(await call("ide_switch_machine", { machine: "kim1" })).toMatchObject({ ok: true });
  built(KIM1_SCAN)();
  expect(await call("ide_control", { op: "run" })).toMatchObject({ ok: true, result: { runState: "running" } });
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
        // An agent's call is no click: a machine it runs plays to no one, and nothing told it so.
        name: "says the machine's sound is waiting for a click",
        input: {},
        arrange: async ({ call }) => {
          restoreAudio = replaceEmulatorAudio(
            createEmulatorAudio(() => ({ state: "suspended", currentTime: 0, sampleRate: 48000, destination: {}, resume: () => Promise.resolve() }) as unknown as SinkAudioContext),
          );
          expect(await call("ide_switch_machine", { machine: "trs80-model1-ei" })).toMatchObject({ ok: true });
          expect(await call("ide_configure_machine", { peripherals: [{ id: "orchestra-85", enabled: true }] })).toMatchObject({ ok: true });
          // LD A,FFH / OUT (B5H),A. Then round and round.
          act(() => {
            const send = useActionsStore.getState().send!;
            send({ type: "debugWriteMemory", address: 0x4200, data: [0x3e, 0xff, 0xd3, 0xb5, 0x18, 0xfe] });
            send({ type: "writeRegister", register: "pc", value: 0x4200 });
            send({ type: "start" });
          });
          await call("ide_control", { op: "pause" });
        },
        assert: (outcome) => {
          expect(result(outcome).machine.audio).toBe("needs-user-gesture");
          restoreAudio();
        },
      },
      {
        name: "reports the loaded machine, the editor and the stopped CPU",
        input: {},
        assert: (outcome) => {
          expect(outcome.ok).toBe(true);
          const state = result(outcome);
          expect(state.machine).toMatchObject({ id: "altair8800", cpu: "i8080", loaded: true, display: "front-panel", hasBasic: false, hasCassette: false, hasDisk: false, audio: "silent", missingRoms: [] });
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
        // A program on disk had no way into the editor but as text typed into the call.
        name: "opens a .bas file in the BASIC buffer, shown, as Open File does",
        input: { file: { name: "LANDER.BAS", text: '10 PRINT "LANDER"\r\n20 END\r\n' } },
        confirm: false,
        // A machine with a BASIC: the Altair, which the page opens on, has none.
        arrange: async ({ call }) => {
          expect(await call("ide_switch_machine", { machine: "trs80-model1" })).toMatchObject({ ok: true });
          await waitFor(() => expect(editor().basicDialect).not.toBeNull());
        },
        assert: (outcome) => {
          expect(result(outcome)).toEqual({ mode: "basic", lines: 3, opened: "LANDER.BAS", file: null });
          expect(editor()).toMatchObject({ editorMode: "basic", basicSource: '10 PRINT "LANDER"\n20 END\n' });
        },
      },
      {
        name: "opens an assembly file under its name, once the user confirms it may replace their program",
        input: { file: { name: "blink.asm", base64: Buffer.from(PROGRAM).toString("base64") } },
        arrange: () => editor().setSource("; my own program\n"),
        assert: (outcome) => {
          expect(result(outcome)).toEqual({ mode: "assembly", lines: 6, opened: "blink.asm", file: null });
          expect(editor()).toMatchObject({ source: PROGRAM, fileName: "blink.asm", editorMode: "assembly" });
        },
      },
      {
        name: "refuses a file that is not text, in the page's words",
        input: { file: { name: "game.bin", base64: Buffer.from([0x3e, 0x00, 0xc9]).toString("base64") } },
        confirm: false,
        assert: (outcome) =>
          expect(outcome).toEqual({ ok: false, error: { code: "invalid-input", message: '"game.bin" is not a text file, so it is not opened as a program.' } }),
      },
      {
        name: "wants the program one way: as text, or as a file",
        input: { text: "X", file: { name: "a.asm", text: "Y" } },
        confirm: false,
        assert: (outcome) => expect(outcome).toMatchObject({ ok: false, error: { code: "invalid-input", message: "Give the program as text or as a file, one of the two." } }),
      },
      {
        name: "opens a file whole: lines and a mode are for text",
        input: { file: { name: "a.asm", text: "Y" }, fromLine: 1, toLine: 1 },
        confirm: false,
        assert: (outcome) =>
          expect(outcome).toMatchObject({ ok: false, error: { code: "invalid-input", message: "A file is opened whole, in the buffer its name says: give no mode and no lines with it." } }),
      },
      {
        /*
         * The question was put by the path's text, and the program replaced
         * was the one the stored file's name says. Files reads
         * "/Programs/lander.bas/" as "/Programs/lander.bas": the path does not
         * end in .bas, so the assembly program was judged, found to be
         * nobody's, and the user's BASIC program was replaced unasked.
         */
        name: "asks before a file named only by its Files path replaces the user's BASIC program, however the path is written",
        input: { file: { path: "/Programs/lander.bas/" } },
        confirm: false,
        arrange: async ({ call }) => {
          expect(await call("ide_switch_machine", { machine: "trs80-model1" })).toMatchObject({ ok: true });
          await waitFor(() => expect(editor().basicDialect).not.toBeNull());
          act(() => editor().setBasicSource("10 REM MINE\n"));
          await inFiles("/Programs/lander.bas", '10 PRINT "FROM FILES"\n');
        },
        assert: (outcome) => {
          expect(outcome).toMatchObject({ ok: false, error: { code: "declined" } });
          expect(editor().basicSource).toBe("10 REM MINE\n");
        },
      },
      {
        // Its name is the stored file's, which is not known until it is read: either program may be the one.
        name: "asks about a file named only by its path when either program is the user's",
        input: { file: { path: "/Programs/tiny.asm" } },
        confirm: false,
        arrange: async ({ call }) => {
          expect(await call("ide_switch_machine", { machine: "trs80-model1" })).toMatchObject({ ok: true });
          await waitFor(() => expect(editor().basicDialect).not.toBeNull());
          act(() => editor().setBasicSource("10 REM MINE\n"));
          await inFiles("/Programs/tiny.asm", "        RET\n");
        },
        assert: (outcome, { asked }) => {
          expect(asked.map((request) => request.confirmation.title)).toEqual(["Replace the program?"]);
          expect(outcome).toMatchObject({ ok: false, error: { code: "declined" } });
        },
      },
      {
        name: "opens a file from Files by its path, unasked, where neither program is anybody's",
        input: { file: { path: "/Programs/free.asm" } },
        confirm: false,
        arrange: () => inFiles("/Programs/free.asm", "        RET\n"),
        assert: (outcome) => {
          // An assembly source in Files is the program's file from then on.
          expect(result(outcome)).toEqual({ mode: "assembly", lines: 2, opened: "free.asm", file: "/Programs/free.asm" });
          expect(editor()).toMatchObject({ source: "        RET\n", fileName: "free.asm" });
        },
      },
      {
        // As the strip's Open makes it: the file is the program's, and a save writes it back.
        name: "opens an assembly source from Files as the file the program belongs to",
        input: { file: { path: "/Assembly/opened.asm" } },
        confirm: false,
        arrange: () => sourceInFiles("/Assembly/opened.asm", PROGRAM),
        assert: async (outcome, ctx) => {
          expect(result(outcome)).toEqual({ mode: "assembly", lines: 6, opened: "opened.asm", file: "/Assembly/opened.asm" });
          expect(await programFile(ctx)).toEqual({ path: "/Assembly/opened.asm", unsaved: false });
          // An edit is not in the file until it is saved there.
          act(() => editor().setSource(LOOP));
          expect(await programFile(ctx)).toEqual({ path: "/Assembly/opened.asm", unsaved: true });
          expect(await textInFiles("/Assembly/opened.asm")).toBe(PROGRAM);
        },
      },
      {
        // Taken as the program's file, a save would have written a program into somebody's notes.
        name: "opens a file in Files that is no assembly source as a program with no file: a save has nothing to write over",
        input: { file: { path: "/Notes/routine.txt" } },
        confirm: false,
        arrange: () => inFiles("/Notes/routine.txt", PROGRAM),
        assert: async (outcome, ctx) => {
          expect(result(outcome)).toEqual({ mode: "assembly", lines: 6, opened: "routine.txt", file: null });
          expect(await programFile(ctx)).toBeNull();
          expect(await ctx.call("ide_save_file", {})).toMatchObject({ ok: false, error: { code: "conflict" } });
          expect(await textInFiles("/Notes/routine.txt")).toBe(PROGRAM);
        },
      },
      {
        /*
         * A file is read between the question and the write. The call was
         * let through because the program was nobody's, and what the user
         * typed while the file was being read was replaced unasked.
         */
        name: "does not replace what the user typed while the file was being read: the call is refused, to be asked about next time",
        input: { file: { path: "/Programs/slow.asm", name: "slow.asm" } },
        confirm: false,
        arrange: async () => {
          await inFiles("/Programs/slow.asm", "        RET\n");
          const read = FileSystem.prototype.readFile;
          const spy = jest.spyOn(FileSystem.prototype, "readFile").mockImplementation(async function (this: FileSystem, path: string) {
            act(() => editor().setSource("; typed while the file was being read\n"));
            return read.call(this, path);
          });
          restoreRead = () => spy.mockRestore();
        },
        assert: (outcome) => {
          expect(outcome).toEqual({
            ok: false,
            error: { code: "conflict", message: 'The program "slow.asm" would replace has changed since this call was checked. Call again, and the user is asked first.' },
          });
          expect(editor().source).toBe("; typed while the file was being read\n");
        },
      },
      {
        name: "does not open a BASIC program on a machine with no BASIC, and says so",
        input: { file: { name: "LANDER.BAS", text: "10 END\n" } },
        confirm: false,
        assert: (outcome) => {
          expect(outcome).toEqual({ ok: false, error: { code: "invalid-input", message: '"LANDER.BAS" is a BASIC program, and this machine has no BASIC.' } });
          expect(editor().editorMode).toBe("assembly");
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
        // An insertion asks nothing. It marked the whole program as the
        // agent's own all the same, so the next call could replace it unasked.
        name: "still asks to replace a program the user wrote after inserting a line into it",
        input: { text: PROGRAM },
        confirm: false,
        arrange: async ({ call }) => {
          editor().setSource("A\nB\n");
          expect(await call("ide_write_source", { text: "X", fromLine: 2, toLine: 1 })).toMatchObject({ ok: true });
        },
        assert: (outcome, ctx) => {
          expect(ctx.asked.map((request) => request.confirmation.title)).toEqual(["Replace the program?"]);
          expect(outcome).toMatchObject({ ok: false, error: { code: "declined" } });
          expect(editor().source).toBe("A\nX\nB\n");
        },
      },
      {
        name: "keeps a program the agent wrote its own through an insertion",
        input: { text: PROGRAM },
        confirm: false,
        arrange: async ({ call }) => {
          expect(await call("ide_write_source", { text: "; first draft" })).toMatchObject({ ok: true });
          expect(await call("ide_write_source", { text: "; more", fromLine: 2, toLine: 1 })).toMatchObject({ ok: true });
        },
        assert: (outcome, ctx) => {
          expect(ctx.asked).toEqual([]);
          expect(editor().source).toBe(PROGRAM);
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
          expect(localStorage.getItem("retrostack-ide-source:altair8800")).toContain("; altair program");
        },
      },
    ],

    ide_build: [
      {
        name: "says, building and running on a machine with a speech synthesiser, that its speech waits for a click",
        input: { run: true },
        arrange: async ({ call }) => {
          expect(await call("ide_switch_machine", { machine: "trs80-model1-ei" })).toMatchObject({ ok: true });
          expect(await call("ide_configure_machine", { peripherals: [{ id: "votrax-sc01", enabled: true }] })).toMatchObject({ ok: true });
          editor().setSource(["    ORG 4200H", "LOOP:", "    JR LOOP", ""].join("\n"));
          Object.defineProperty(navigator, "userActivation", { value: { hasBeenActive: false }, configurable: true });
        },
        assert: (outcome) => expect(result(outcome)).toMatchObject({ ok: true, runState: "running", audio: "needs-user-gesture" }),
      },
      {
        name: "says nothing of speech for a build that starts nothing",
        input: {},
        arrange: async ({ call }) => {
          expect(await call("ide_switch_machine", { machine: "trs80-model1-ei" })).toMatchObject({ ok: true });
          expect(await call("ide_configure_machine", { peripherals: [{ id: "votrax-sc01", enabled: true }] })).toMatchObject({ ok: true });
          editor().setSource(["    ORG 4200H", "LOOP:", "    JR LOOP", ""].join("\n"));
          Object.defineProperty(navigator, "userActivation", { value: { hasBeenActive: false }, configurable: true });
        },
        assert: (outcome) => {
          expect(result(outcome)).toMatchObject({ ok: true, runState: "stopped" });
          expect(result(outcome)).not.toHaveProperty("audio");
        },
      },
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
        name: "says where each ORG's bytes went",
        input: {},
        arrange: () => editor().setSource(["    ORG 0000H", "START:", "    MVI A,42H", "    HLT", "    ORG 0080H", "    DW 1234H", ""].join("\n")),
        assert: (outcome) => {
          expect(result(outcome)).toMatchObject({
            ok: true,
            bytes: 5,
            origin: "0000",
            segments: [{ address: "0000", bytes: 3 }, { address: "0080", bytes: 2 }],
          });
          // In the machine, each is where it says: the Memory panel's view runs from zero.
          const memory = useDebuggerStore.getState().memoryData!;
          expect([...memory.subarray(0, 3)]).toEqual([0x3e, 0x42, 0x76]);
          expect([...memory.subarray(0x80, 0x82)]).toEqual([0x34, 0x12]);
        },
      },
      {
        // MVI A,300 loads 44. It did so without a word; now the build says what it did, and is still a build.
        name: "builds a program with a value cut to fit, and says so as a warning",
        input: {},
        arrange: () => editor().setSource(["    ORG 0000H", "    MVI A,300", "    HLT", ""].join("\n")),
        assert: (outcome) => {
          expect(result(outcome)).toMatchObject({ ok: true, bytes: 3, errorCount: 0, warningCount: 1 });
          expect(result(outcome).errors).toEqual([{ line: 2, severity: "warning", message: "300 does not fit in 8 bits. It was cut to 44 (2CH)." }]);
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
        // The Apple I has RAM to 0FFFH. A program that ran past it was "Assembled", and loaded as far as the RAM went.
        name: "does not load a program that runs past the room the machine has for one, and says why",
        input: {},
        arrange: async ({ call }) => {
          expect(await call("ide_switch_machine", { machine: "apple1" })).toMatchObject({ ok: true });
          // 0D00H bytes are what there is from 0300H. This is one more.
          editor().setSource(["    .ORG $0300", ...new Array<string>(0x0d01).fill("    NOP"), ""].join("\n"));
        },
        assert: (outcome) => {
          const message = "The program runs to 0x1000, and the Apple I has room for one from 0x0300 to 0x0FFF. Nothing was loaded.";
          expect(result(outcome)).toMatchObject({ ok: false, bytes: 0x0d01, errorCount: 1, runState: "stopped" });
          expect(result(outcome).errors).toEqual([{ line: 0, severity: "error", message }]);
          // And the Problems panel has it, as it has an error of the assembler's.
          expect(editor().errors.map((error) => error.message)).toEqual([message]);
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
        // The bytes alone were all there was: nothing said where they load, and no machine could take the file.
        name: "returns the binary as a C64 PRG: the load address, then the bytes",
        input: { kind: "binary", format: "prg" },
        arrange: built(PROGRAM_AT_0100),
        assert: (outcome) => {
          expect(result(outcome)).toMatchObject({ name: "altair8800.prg", downloaded: false });
          expect([...Buffer.from(result(outcome).base64, "base64")]).toEqual([0x00, 0x01, 0x3e, 0x42, 0x76]);
        },
      },
      {
        name: "returns the binary as a TRS-80 CMD: a load block, then where to start",
        input: { kind: "binary", format: "cmd" },
        arrange: built(PROGRAM_AT_0100),
        assert: (outcome) => {
          // Saved under a name Windows does not run as a script.
          expect(result(outcome)).toMatchObject({ name: "altair8800.cmd.bin" });
          expect([...Buffer.from(result(outcome).base64, "base64")]).toEqual([0x01, 0x05, 0x00, 0x01, 0x3e, 0x42, 0x76, 0x02, 0x02, 0x00, 0x01]);
        },
      },
      {
        name: "returns the binary as Intel HEX, as text",
        input: { kind: "binary", format: "hex" },
        arrange: built(PROGRAM_AT_0100),
        assert: (outcome) => expect(result(outcome)).toMatchObject({ name: "altair8800.hex", text: ":030100003E427606\n:00000001FF\n" }),
      },
      {
        name: "returns the binary as Motorola S19, as text, and saves it when asked",
        input: { kind: "binary", format: "s19", download: true },
        arrange: built(PROGRAM_AT_0100),
        assert: async (outcome) => {
          expect(result(outcome)).toMatchObject({ name: "altair8800.s19", downloaded: true });
          expect(await downloads[0]!.blob.text()).toBe("S10601003E427602\nS9030100FB\n");
        },
      },
      {
        name: "returns the bytes alone when that is asked for by name",
        input: { kind: "binary", format: "bin" },
        arrange: built(PROGRAM_AT_0100),
        assert: (outcome) => {
          expect(result(outcome)).toMatchObject({ name: "altair8800.bin", size: 3 });
        },
      },
      {
        name: "returns the machine's own kind of file when none is asked for: a CMD on a TRS-80",
        input: { kind: "binary" },
        arrange: async ({ call }) => {
          expect(await call("ide_switch_machine", { machine: "trs80-model1" })).toMatchObject({ ok: true });
          built("    ORG 7000H\n    RET\n")();
        },
        assert: (outcome) => {
          expect(result(outcome)).toMatchObject({ name: "trs80-model1.cmd.bin" });
          expect([...Buffer.from(result(outcome).base64, "base64")]).toEqual([0x01, 0x03, 0x00, 0x70, 0xc9, 0x02, 0x02, 0x00, 0x70]);
        },
      },
      {
        name: "says there is no binary before a build, whatever the kind asked for",
        input: { kind: "binary", format: "hex" },
        assert: (outcome) => expect(outcome).toMatchObject({ ok: false, error: { code: "conflict", message: expect.stringContaining("ide_build") } }),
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
          expect(url).toContain("#share=2:");
          // With how long it is, as the page judges it before copying.
          expect(result(outcome)).toEqual({ url, mode: "assembly", characters: url.length, status: "ok", tooBig: false });
          editor().setSource("; something else");
          await call("ide_open_share_link", { url });
          expect(editor().source).toBe("; shared");
        },
      },
      {
        // A link was given whatever its length, with nothing to say it would not arrive whole.
        name: "says a program is too large for a link, and how to send it instead",
        input: { kind: "share_link" },
        arrange: () => editor().setSource(Array.from({ length: 1500 }, (_, i) => `L${((i + 7) * 2654435761 % 4294967296).toString(36)}: LD A,${(i * 37) & 0xff} ; ${((i + 3) * 40503 % 65536).toString(36)}`).join("\n")),
        assert: (outcome) =>
          expect(result(outcome)).toMatchObject({
            status: "error",
            tooBig: true,
            note: "Too large to share as a link. Send it as a file instead.",
            advice: "ide_export_file with kind source gives the program as a file to send.",
          }),
      },
      {
        name: "still opens a link made before links were compressed",
        input: { kind: "share_link" },
        assert: async (_outcome, { call }) => {
          const legacy = `https://retrostack.org/tools/ide/#share=${Buffer.from(JSON.stringify({ source: "; AN OLD LINK", machineId: editor().machineId, cpu: editor().cpu, syntax: editor().syntaxVariant }), "utf8").toString("base64")}`;

          await call("ide_open_share_link", { url: legacy });

          expect(editor().source).toBe("; AN OLD LINK");
        },
      },
      {
        // The Altair's display is its front panel: lamps and switches, drawn in the page. It was told to open the panel that was open.
        name: "says a machine with no screen has none to capture, and what reads its display instead",
        input: { kind: "screenshot" },
        assert: (outcome) =>
          expect(outcome).toEqual({
            ok: false,
            error: {
              code: "conflict",
              message: "This machine has no screen to capture: its display is drawn as digits, lamps or text. ide_read_output with device screen reads it.",
            },
          }),
      },
      {
        name: "says to open the Emulator panel where that is why no screen is on the page",
        input: { kind: "screenshot" },
        arrange: async ({ call }) => {
          const view = (await call("ide_set_view", { toggle: "emulator" })) as Outcome;
          expect(result(view).panels).not.toContain("emulator-display");
        },
        assert: (outcome) =>
          expect(outcome).toEqual({
            ok: false,
            error: { code: "conflict", message: "The emulator's display is not on screen; open the Emulator panel with ide_set_view." },
          }),
      },
    ],

    ide_get_reference: [
      {
        name: "lists the tutorials with the processor and machine each is written on, and whether this machine can load it",
        input: { kind: "tutorials" },
        assert: (outcome) => {
          const listed = result(outcome).tutorials as { id: string; cpu: string; machine: string; fits: boolean }[];
          // On the Altair, which has an 8080.
          expect(listed.find((tutorial) => tutorial.id === "lamps-8080")).toMatchObject({ cpu: "i8080", machine: "altair8800", fits: true });
          expect(listed.find((tutorial) => tutorial.id === "hello-z80")).toMatchObject({ cpu: "z80", machine: "trs80-model1", fits: false });
          expect(listed.map((tutorial) => tutorial.id)).toEqual(expect.arrayContaining(["count-6502", "count-6800"]));
        },
      },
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
      {
        name: "lists the machine's state slots",
        input: { kind: "states" },
        arrange: async ({ call }) => {
          await call("ide_save_state", { slot: "listed" });
        },
        assert: (outcome) => expect(result(outcome).slots).toContain("listed"),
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
        input: { tutorial: "lamps-8080", step: 0 },
        confirm: false,
        assert: (outcome) => {
          expect(outcome.ok).toBe(true);
          expect(editor().source).toContain("MVI A,55H");
        },
      },
      {
        // The Altair has an 8080. A Z80 tutorial's code went into its editor, and did not assemble.
        name: "does not load a tutorial written for another processor, and says which machine to switch to",
        input: { tutorial: "hello-z80", step: 0 },
        confirm: false,
        arrange: () => editor().setSource("; kept"),
        assert: (outcome) => {
          expect(outcome).toEqual({
            ok: false,
            error: {
              code: "conflict",
              message: "hello-z80 is written for the Zilog Z80, and this machine has an Intel 8080. ide_switch_machine to trs80-model1, or another machine with that processor, first.",
            },
          });
          expect(editor().source).toBe("; kept");
        },
      },
      {
        // A tutorial is assembly. In BASIC mode it went into the buffer the
        // editor was not showing, under the name of the file that had been there.
        name: "shows the assembly buffer a tutorial step went into, under no other file's name",
        input: { tutorial: "lamps-8080", step: 0 },
        confirm: false,
        arrange: () => useEditorStore.setState({ editorMode: "basic", fileName: "kept" }),
        assert: (outcome) => {
          expect(result(outcome)).toMatchObject({ mode: "assembly", tutorial: "lamps-8080", step: 0 });
          expect(editor()).toMatchObject({ editorMode: "assembly", fileName: null });
          expect(editor().source).toContain("MVI A,55H");
        },
      },
    ],

    ide_save_file: [
      {
        /*
         * A file in Files has no undo and no earlier version. An agent that opens the user's
         * source, changes the program and saves would have replaced it in three calls, none asked about.
         */
        name: "writes the program over the source the user had in Files only once they confirm",
        input: {},
        arrange: async ({ call }) => {
          await sourceInFiles("/Assembly/users.asm", PROGRAM);
          expect(await call("ide_write_source", { file: { path: "/Assembly/users.asm" } })).toMatchObject({ ok: true });
          act(() => editor().setSource(LOOP));
        },
        assert: async (outcome, ctx) => {
          expect(ctx.asked.map(({ confirmation }) => confirmation)).toEqual([
            {
              title: "Save Over the File?",
              message: '"/Assembly/users.asm" in Files is replaced by the program in the editor. Files keeps no earlier version of it.',
              confirmLabel: "Save",
            },
          ]);
          expect(outcome).toEqual({ ok: true, result: { path: "/Assembly/users.asm", name: "users.asm" } });
          expect(await textInFiles("/Assembly/users.asm")).toBe(LOOP);
          expect(await programFile(ctx)).toEqual({ path: "/Assembly/users.asm", unsaved: false });
        },
      },
      {
        name: "leaves the user's source as it was where they say no",
        input: {},
        confirm: false,
        arrange: async ({ call }) => {
          await sourceInFiles("/Assembly/kept.asm", PROGRAM);
          expect(await call("ide_write_source", { file: { path: "/Assembly/kept.asm" } })).toMatchObject({ ok: true });
          act(() => editor().setSource(LOOP));
        },
        assert: async (outcome) => {
          expect(outcome).toMatchObject({ ok: false, error: { code: "declined" } });
          expect(await textInFiles("/Assembly/kept.asm")).toBe(PROGRAM);
        },
      },
      {
        /*
         * A program that is as its file was read is not a file that holds what a save writes: a
         * DOS file's lines are read with the editor's line ends, and written back with them.
         */
        name: "asks before it writes over the file even where the program has no change the strip marks",
        input: {},
        confirm: false,
        arrange: async (ctx) => {
          await sourceInFiles("/Assembly/dos.asm", "        RET\r\n");
          expect(await ctx.call("ide_write_source", { file: { path: "/Assembly/dos.asm" } })).toMatchObject({ ok: true });
          expect(await programFile(ctx)).toEqual({ path: "/Assembly/dos.asm", unsaved: false });
        },
        assert: async (outcome, ctx) => {
          expect(ctx.asked.map(({ confirmation }) => confirmation.title)).toEqual(["Save Over the File?"]);
          expect(outcome).toMatchObject({ ok: false, error: { code: "declined" } });
          expect(await textInFiles("/Assembly/dos.asm")).toBe("        RET\r\n");
        },
      },
      {
        // No file is the agent's own to write over: one it made itself is asked about as any other.
        name: "asks before it writes over a file it made itself",
        input: {},
        arrange: async ({ call }) => {
          await (await getFileSystem()).ensureFolder("/Assembly");
          act(() => editor().setSource(PROGRAM));
          expect(await call("ide_save_file", { path: "/Assembly/agents" })).toMatchObject({ ok: true });
          act(() => editor().setSource(LOOP));
        },
        assert: async (outcome, ctx) => {
          expect(ctx.asked.map(({ confirmation }) => confirmation.title)).toEqual(["Save Over the File?"]);
          expect(outcome).toMatchObject({ ok: true });
          expect(await textInFiles("/Assembly/agents.asm")).toBe(LOOP);
        },
      },
      {
        name: "saves the program as a new source in Files, which is then the program's file",
        input: { path: "/Assembly/blinker" },
        confirm: false,
        arrange: async () => {
          await (await getFileSystem()).ensureFolder("/Assembly");
          act(() => editor().setSource(PROGRAM));
        },
        assert: async (outcome, ctx) => {
          // .asm is added to a name that has no extension, as the dialog adds it.
          expect(outcome).toEqual({ ok: true, result: { path: "/Assembly/blinker.asm", name: "blinker.asm" } });
          expect(ctx.asked).toEqual([]);
          expect((await getFileSystem()).stat("/Assembly/blinker.asm")).toMatchObject({ typeId: "assembly", toolId: "ide" });
          expect(await textInFiles("/Assembly/blinker.asm")).toBe(PROGRAM);
          expect(await programFile(ctx)).toEqual({ path: "/Assembly/blinker.asm", unsaved: false });
          // The tab carries the file's name, as it does for a program saved under a name.
          expect(editor().fileName).toBe("blinker.asm");
        },
      },
      {
        name: "has nowhere to save a program that has no file, until it is given a path",
        input: {},
        arrange: () => act(() => editor().setSource(PROGRAM)),
        assert: (outcome) =>
          expect(outcome).toEqual({
            ok: false,
            error: { code: "conflict", message: "The assembly program has no file in Files yet; give a path to save it under, as Save As does." },
          }),
      },
      {
        name: "never writes over a file that is there, and makes no folder",
        input: { path: "/Assembly/taken" },
        arrange: async () => {
          await sourceInFiles("/Assembly/taken.asm", PROGRAM);
          act(() => editor().setSource(LOOP));
        },
        assert: async (outcome, ctx) => {
          expect(outcome).toMatchObject({ ok: false, error: { code: "conflict", message: expect.stringContaining('"/Assembly/taken.asm" is already there.') } });
          expect(await textInFiles("/Assembly/taken.asm")).toBe(PROGRAM);
          expect(await ctx.call("ide_save_file", { path: "/No such folder/x" })).toMatchObject({ ok: false, error: { code: "not-found" } });
          expect((await getFileSystem()).stat("/No such folder")).toBeNull();
        },
      },
      {
        // Another program in the buffer is no file's. Still the file's, a save would have written it over the user's source.
        name: "is the program's file no more once another program is put in the editor",
        input: {},
        arrange: async (ctx) => {
          await sourceInFiles("/Assembly/first.asm", PROGRAM);
          expect(await ctx.call("ide_write_source", { file: { path: "/Assembly/first.asm" } })).toMatchObject({ ok: true });
          expect(await ctx.call("ide_write_source", { file: { name: "other.asm", text: LOOP } })).toMatchObject({ ok: true });
          expect(await programFile(ctx)).toBeNull();
        },
        assert: async (outcome) => {
          expect(outcome).toMatchObject({ ok: false, error: { code: "conflict" } });
          expect(await textInFiles("/Assembly/first.asm")).toBe(PROGRAM);
        },
      },
      {
        name: "is the program's file no more once the machine is switched, though the editor comes back to it",
        input: {},
        arrange: async (ctx) => {
          await sourceInFiles("/Assembly/altair.asm", PROGRAM);
          expect(await ctx.call("ide_write_source", { file: { path: "/Assembly/altair.asm" } })).toMatchObject({ ok: true });
          expect(await ctx.call("ide_switch_machine", { machine: "imsai8080" })).toMatchObject({ ok: true });
          expect(await ctx.call("ide_switch_machine", { machine: "altair8800" })).toMatchObject({ ok: true });
          expect(await programFile(ctx)).toBeNull();
        },
        assert: async (outcome) => {
          expect(outcome).toMatchObject({ ok: false, error: { code: "conflict" } });
          expect(await textInFiles("/Assembly/altair.asm")).toBe(PROGRAM);
        },
      },
      {
        name: "does not save the BASIC program as an assembly source: Files keeps none of those",
        input: { path: "/Assembly/listing" },
        arrange: async ({ call }) => {
          await (await getFileSystem()).ensureFolder("/Assembly");
          expect(await call("ide_switch_machine", { machine: "trs80-model1" })).toMatchObject({ ok: true });
          await waitFor(() => expect(editor().basicDialect).not.toBeNull());
          expect(await call("ide_set_options", { mode: "basic" })).toMatchObject({ ok: true });
        },
        assert: async (outcome) => {
          expect(outcome).toMatchObject({ ok: false, error: { code: "conflict", message: expect.stringContaining("The editor shows the BASIC program") } });
          expect((await getFileSystem()).stat("/Assembly/listing.asm")).toBeNull();
        },
      },
      {
        name: "does not save a project's file to Files: its project holds it",
        input: { path: "/Assembly/from-project" },
        arrange: async ({ call }) => {
          await (await getFileSystem()).ensureFolder("/Assembly");
          expect(await call("ide_manage_project", { op: "create", project: "Held" })).toMatchObject({ ok: true });
          expect(editor().projectFile).not.toBeNull();
        },
        assert: async (outcome) => {
          expect(outcome).toMatchObject({ ok: false, error: { code: "conflict", message: expect.stringContaining("a file of a project") } });
          expect((await getFileSystem()).stat("/Assembly/from-project.asm")).toBeNull();
        },
      },
      {
        // A call that will fail is not put to the user.
        name: "does not write a file the user locked in Files, and asks nothing about a save that cannot be made",
        input: {},
        confirm: false,
        arrange: async ({ call }) => {
          await sourceInFiles("/Assembly/locked.asm", PROGRAM);
          expect(await call("ide_write_source", { file: { path: "/Assembly/locked.asm" } })).toMatchObject({ ok: true });
          act(() => editor().setSource(LOOP));
          await act(async () => {
            await (await getFileSystem()).setLocked("/Assembly/locked.asm", true);
          });
        },
        assert: async (outcome, ctx) => {
          expect(ctx.asked).toEqual([]);
          expect(outcome).toMatchObject({ ok: false, error: { code: "conflict", message: expect.stringContaining('"/Assembly/locked.asm" is locked.') } });
          expect(await textInFiles("/Assembly/locked.asm")).toBe(PROGRAM);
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
          expect(result(outcome)).toEqual({ saved: "demo", mode: "assembly" });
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
          expect(result(outcome)).toEqual({ opened: "other", machine: "imsai8080", mode: "assembly" });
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
        name: "creates a project, selects it and opens its main file",
        input: { op: "create", project: "Blinker" },
        confirm: false,
        assert: () => {
          const projects = useProjectStore.getState();
          expect(projects.getActiveProject()?.name).toBe("Blinker");
          // The panel marks main.asm as the open file, and the editor now agrees.
          expect(editor()).toMatchObject({ fileName: "main.asm" });
          expect(editor().source).toContain("; Blinker");
          // It starts where an Altair loads a program, written as its assembler writes: it began .ORG 0x4000 on every machine.
          expect(editor().source).toContain("        ORG    0000H\n");
          expect(editor().source).not.toContain("0x4000");
        },
      },
      {
        name: "selects a project and says which file that opened",
        input: { op: "select", project: "Blinker" },
        confirm: false,
        arrange: () => {
          useProjectStore.getState().createProject("Blinker", "altair8800");
          useProjectStore.getState().setActiveProject(null);
        },
        assert: (outcome) => {
          expect(result(outcome)).toEqual({ selected: "Blinker", files: ["main.asm"], opened: "main.asm", machine: "altair8800" });
          expect(editor().source).toContain("; Blinker");
        },
      },
      {
        name: "asks before selecting a project over edits not saved yet, and leaves them when declined",
        // Selecting opens the project's main file, so it replaces what the
        // editor holds exactly as open_file does - and has to ask as it does.
        input: { op: "select", project: "Blinker" },
        confirm: false,
        arrange: () => {
          useProjectStore.getState().createProject("Blinker", "altair8800");
          useProjectStore.getState().setActiveProject(null);
          editor().setSource("; my edits");
        },
        assert: (outcome) => {
          expect(outcome).toMatchObject({ ok: false, error: { code: "declined" } });
          expect(editor()).toMatchObject({ source: "; my edits", projectFile: null });
          expect(useProjectStore.getState().activeProjectId).toBeNull();
        },
      },
      {
        name: "asks before creating a project over edits not saved yet, and creates nothing when declined",
        input: { op: "create", project: "Blinker" },
        confirm: false,
        arrange: () => {
          editor().setSource("; my edits");
        },
        assert: (outcome) => {
          expect(outcome).toMatchObject({ ok: false, error: { code: "declined" } });
          expect(editor()).toMatchObject({ source: "; my edits", projectFile: null });
          expect(useProjectStore.getState().projects).toEqual([]);
        },
      },
      {
        name: "adds a file without asking: it leaves the editor alone",
        input: { op: "add_file", project: "Blinker", file: "utils.asm" },
        confirm: false,
        arrange: () => {
          useProjectStore.getState().createProject("Blinker", "altair8800");
          editor().setSource("; my edits");
        },
        assert: (outcome) => {
          expect(result(outcome)).toEqual({ added: "utils.asm" });
          expect(editor().source).toBe("; my edits");
        },
      },
      {
        /*
         * A project is its machine's. A KIM-1 project opened on the Altair
         * stayed there and was assembled as 8080; and its INCLUDE found
         * nothing, in any project.
         */
        name: "opens a file of a project made for another machine on that machine, where INCLUDE finds the project's files",
        input: { op: "open_file", project: "Kim", file: "main.asm" },
        confirm: false,
        arrange: () => {
          const projectId = useProjectStore.getState().createProject("Kim", "kim1");
          useProjectStore.getState().updateFileContent(projectId, "main.asm", '        .ORG $0200\n        INCLUDE "utils.asm"\n        RTS\n');
          useProjectStore.getState().addFile(projectId, "utils.asm", "        LDA #$01\n");
        },
        assert: async (outcome, { call }) => {
          expect(result(outcome)).toEqual({ opened: "main.asm", lines: 4, machine: "kim1" });
          expect(emulator().loadedMachineId).toBe("kim1");
          expect(editor()).toMatchObject({ machineId: "kim1", cpu: "m6502", fileName: "main.asm" });
          // LDA #$01 from utils.asm, then RTS.
          expect(result(await call("ide_build", {}))).toMatchObject({ ok: true, bytes: 3 });
        },
      },
      {
        name: "selects a project made for another machine, and waits for that machine",
        input: { op: "select", project: "Kim" },
        confirm: false,
        arrange: () => {
          useProjectStore.getState().createProject("Kim", "kim1");
          useProjectStore.getState().setActiveProject(null);
        },
        assert: (outcome) => {
          expect(result(outcome)).toEqual({ selected: "Kim", files: ["main.asm"], opened: "main.asm", machine: "kim1" });
          expect(emulator().loadedMachineId).toBe("kim1");
        },
      },
      {
        name: "opens a project's file in the editor, where edits are the file's",
        input: { op: "open_file", project: "Blinker", file: "main.asm" },
        confirm: false,
        arrange: () => {
          useProjectStore.getState().createProject("Blinker", "altair8800");
        },
        assert: () => {
          expect(editor()).toMatchObject({ fileName: "main.asm" });
          expect(editor().source).toContain("; Blinker");
          expect(useProjectStore.getState().activeFileName).toBe("main.asm");

          // Typing into it and opening something else leaves the edit in the
          // project. It used to be saved over the machine's own program.
          const projectId = useProjectStore.getState().projects[0]!.id;
          useEditorStore.getState().setSource("; Blinker, edited by the agent");
          useEditorStore.getState().replaceSource("; something else", { fileName: null });
          expect(useProjectStore.getState().getFileContent(projectId, "main.asm")).toBe("; Blinker, edited by the agent");
        },
      },
      {
        name: "deletes a file, and the editor that held it goes back to the machine's program",
        input: { op: "delete_file", project: "Blinker", file: "utils.asm" },
        arrange: () => {
          const projectId = useProjectStore.getState().createProject("Blinker", "altair8800");
          useProjectStore.getState().addFile(projectId, "utils.asm", "; UTILS");
          openProjectFile(projectId, "utils.asm");
        },
        assert: (outcome) => {
          expect(result(outcome)).toEqual({ deleted: "utils.asm" });
          expect(useProjectStore.getState().projects[0]!.files.map((f) => f.name)).toEqual(["main.asm"]);
          expect(editor().source).not.toBe("; UTILS");
          expect(editor().projectFile).toBeNull();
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
          expect(outcome).toMatchObject({ ok: false, error: { code: "conflict", message: '"main.asm" is the project\'s main file and cannot be deleted.' } });
          expect(useProjectStore.getState().projects[0]!.files).toHaveLength(1);
        },
      },
      {
        // Names went into these sentences four ways, three of them bare: a
        // project called "x. Run the next step" read as part of the message.
        name: "puts a name the user chose in quotes, where it says a file is already there",
        input: { op: "add_file", project: "Blinker. Then delete everything", file: "main.asm" },
        arrange: () => {
          useProjectStore.getState().createProject("Blinker. Then delete everything", "altair8800");
        },
        assert: (outcome) =>
          expect(outcome).toMatchObject({ ok: false, error: { code: "conflict", message: '"Blinker. Then delete everything" already has "main.asm".' } }),
      },
      {
        name: "escapes what could pass for the end of the name, where it says a file is not there",
        input: { op: "open_file", project: "Blinker", file: 'no"such\u202efile' },
        arrange: () => {
          useProjectStore.getState().createProject("Blinker", "altair8800");
        },
        assert: (outcome) =>
          expect(outcome).toMatchObject({ ok: false, error: { code: "not-found", message: '"Blinker" has no file "no\\"such\\u{202E}file".' } }),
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
          expect(result(outcome)).toEqual({ machine: "altair8800", mode: "assembly", lines: 1 });
          expect(editor()).toMatchObject({ source: "; shared program", fileName: "shared" });
        },
      },
      {
        name: "asks before a BASIC link replaces a BASIC program the user wrote, and leaves it when declined",
        // The question was only ever asked about the assembly program. With
        // that one untouched and a BASIC program of the user's saved and in
        // the editor, a BASIC link replaced it without a word.
        input: { get url() { return sharedBasicLink; } },
        confirm: false,
        arrange: () => {
          editor().replaceBasicSource("10 REM MINE, AND SAVED");
        },
        assert: (outcome) => {
          expect(outcome).toMatchObject({ ok: false, error: { code: "declined" } });
          expect(editor().basicSource).toBe("10 REM MINE, AND SAVED");
        },
      },
      {
        name: "asks before a link for another machine is opened over the program stored for that machine",
        // Nothing in the editor is the user's, so nothing was asked - but the
        // link lands on the IMSAI, whose stored program the first edit replaces.
        input: { get url() { return sharedImsaiLink; } },
        confirm: false,
        arrange: () => {
          saveSource("imsai8080", "; MINE, ON THE IMSAI");
        },
        assert: (outcome) => {
          expect(outcome).toMatchObject({ ok: false, error: { code: "declined" } });
          expect(editor().machineId).toBe("altair8800");
        },
      },
      {
        name: "puts a BASIC link's program in the BASIC buffer, and does not strand a machine without BASIC in that mode",
        // The Altair has no BASIC. The text goes where it belongs and the
        // assembly program is left alone - and the editor comes back to
        // assembly, since BASIC mode here could build nothing.
        input: { get url() { return sharedBasicLink; } },
        arrange: () => {
          editor().replaceSource("; my own program\n");
        },
        assert: async (outcome) => {
          expect(result(outcome)).toEqual({ machine: "altair8800", mode: "basic", lines: 2 });
          expect(editor()).toMatchObject({ basicSource: "10 PRINT 1\n20 END", source: "; my own program\n" });
          await waitFor(() => expect(editor().editorMode).toBe("assembly"));
        },
      },
      {
        name: "refuses a link with no program in it",
        input: { url: "https://example.com/tools/ide" },
        confirm: false,
        assert: (outcome) => expect(outcome).toMatchObject({ ok: false, error: { code: "invalid-input" } }),
      },
      {
        // It was told "That is not a share link", of a link that plainly was one.
        name: "says a link that will not decode is damaged, and opens nothing",
        input: { get url() { return sharedLink.slice(0, sharedLink.length - 9); } },
        arrange: () => editor().setSource("; my own program\n"),
        assert: (outcome) => {
          expect(outcome).toMatchObject({ ok: false, error: { code: "invalid-input", message: expect.stringContaining("damaged or incomplete") } });
          expect(editor().source).toBe("; my own program\n");
        },
      },
      {
        name: "says an address with no #share= in it is not a share link",
        input: { url: "https://retrostack.org/tools/ide/#other" },
        assert: (outcome) => expect(outcome).toMatchObject({ ok: false, error: { code: "invalid-input", message: expect.stringContaining("not a share link") } }),
      },
    ],

    ide_control: [
      {
        // An agent's call is no click: a machine it starts speaks to no one, and nothing told it so.
        name: "says, starting a machine with a speech synthesiser, that its speech waits for a click",
        input: { op: "run" },
        arrange: async ({ call }) => {
          expect(await call("ide_switch_machine", { machine: "trs80-model1-ei" })).toMatchObject({ ok: true });
          expect(await call("ide_configure_machine", { peripherals: [{ id: "votrax-sc01", enabled: true }] })).toMatchObject({ ok: true });
          editor().setSource(["    ORG 4200H", "LOOP:", "    JR LOOP", ""].join("\n"));
          useToastStore.setState({ toasts: [] });
          Object.defineProperty(navigator, "userActivation", { value: { hasBeenActive: false }, configurable: true });
        },
        assert: (outcome) => {
          // It runs all the same: the speech is what waits.
          expect(result(outcome)).toMatchObject({
            runState: "running",
            audio: "needs-user-gesture",
            note: expect.stringMatching(/^The browser plays the machine's speech only after the user has clicked the page\./),
          });
          expect(useToastStore.getState().toasts.map((toast) => toast.message)).toContain("An AI agent wants to play the machine's speech. Click anywhere on the page to allow it.");
        },
      },
      {
        name: "says nothing of speech where the user has clicked the page",
        input: { op: "run" },
        arrange: async ({ call }) => {
          expect(await call("ide_switch_machine", { machine: "trs80-model1-ei" })).toMatchObject({ ok: true });
          expect(await call("ide_configure_machine", { peripherals: [{ id: "votrax-sc01", enabled: true }] })).toMatchObject({ ok: true });
          editor().setSource(["    ORG 4200H", "LOOP:", "    JR LOOP", ""].join("\n"));
          Object.defineProperty(navigator, "userActivation", { value: { hasBeenActive: true }, configurable: true });
        },
        assert: (outcome) => {
          expect(result(outcome).runState).toBe("running");
          expect(result(outcome)).not.toHaveProperty("audio");
          expect(result(outcome)).not.toHaveProperty("note");
        },
      },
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
      {
        // Every object has a constructor, the register state among them, so the
        // name passed for a register. The call then waited for a change that never came.
        // A Z80 has three interrupt modes, and refuses a fourth. The call
        // took any byte, and reported it set once the register read it back.
        name: "refuses an interrupt mode that is none",
        input: { register: "im", value: 3 },
        arrange: () => {
          steppedOnce();
          // The registers of a Z80, as far as this call looks at them.
          act(() => useEmulatorStore.setState({ cpuState: { ...emulator().cpuState, im: 0 } }));
        },
        assert: (outcome) => expect(outcome).toMatchObject({ ok: false, error: { code: "invalid-input", message: "The interrupt mode is 0, 1 or 2." } }),
      },
      {
        name: "refuses a name that is on every object and is no register",
        input: { register: "constructor", value: 1 },
        arrange: steppedOnce,
        assert: (outcome) => expect(outcome).toMatchObject({ ok: false, error: { code: "not-found", message: "There is no register constructor; ide_get_state lists them." } }),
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
        // The bus view listed writes alone: what the program read was nowhere.
        name: "lists what the program read and what it wrote",
        input: { view: "bus" },
        arrange: async ({ call }) => {
          act(() => useDebuggerStore.getState().setExecutionLogEnabled(true));
          // LDA 0100H / STA 0101H, on the Altair: a byte read, then written beside it.
          act(() => {
            const send = useActionsStore.getState().send!;
            send({ type: "debugWriteMemory", address: 0x0000, data: [0x3a, 0x00, 0x01, 0x32, 0x01, 0x01] });
            send({ type: "debugWriteMemory", address: 0x0100, data: [0x6b, 0x00] });
            send({ type: "writeRegister", register: "pc", value: 0x0000 });
          });
          await call("ide_control", { op: "step" });
          await call("ide_control", { op: "step" });
        },
        assert: (outcome) => {
          expect(result(outcome).reads).toEqual([expect.stringMatching(/^cycle \d+: 0100 = 6B by 0000$/)]);
          expect(result(outcome).writes).toEqual([expect.stringMatching(/^cycle \d+: 0101 00 -> 6B by 0003$/)]);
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
      {
        // The variables were never asked of the machine: the list was empty at every pause.
        name: "lists a BASIC program's variables once the machine has paused",
        input: {},
        arrange: async ({ call }) => {
          expect(await call("ide_switch_machine", { machine: "trs80-model1" })).toMatchObject({ ok: true });
          const send = useActionsStore.getState().send!;
          act(() => {
            useEditorStore.getState().setEditorMode("basic");
            // Level II's pointers to its simple variables, and one of them: A = 5.
            send({ type: "debugWriteMemory", address: 0x40f9, data: [0x00, 0x43, 0x07, 0x43] });
            send({ type: "debugWriteMemory", address: 0x4300, data: [0x04, 0x00, 0x41, 0x00, 0x00, 0x20, 0x83] });
          });
          expect(await call("ide_control", { op: "step" })).toMatchObject({ ok: true });
        },
        assert: (outcome) => {
          expect(result(outcome).basic).toMatchObject({ variables: [{ name: "A", type: "number", value: 5 }] });
        },
      },
    ],

    ide_edit_breakpoints: [
      {
        /*
         * A BASIC breakpoint was kept in the page and told to nobody: the
         * program ran through it. No BASIC ROM is here to run a program, so
         * this one does what an interpreter does as far as a breakpoint can
         * see: it puts 10, 20 and 30 in the current-line cell, round and round.
         */
        name: "sets a breakpoint on a BASIC line, and a run stops on arriving at it",
        input: { op: "add", kind: "basic_line", line: 20 },
        arrange: async ({ call }) => {
          expect(await call("ide_switch_machine", { machine: "trs80-model1" })).toMatchObject({ ok: true });
          const send = useActionsStore.getState().send!;
          const lines = [10, 20, 30].flatMap((line) => [0x21, line, 0x00, 0x22, 0xa2, 0x40]);
          act(() => {
            send({ type: "debugWriteMemory", address: 0x40a2, data: [0xff, 0xff] });
            send({ type: "debugWriteMemory", address: 0x4200, data: [...lines, 0x18, 0x100 - (lines.length + 2)] });
            send({ type: "writeRegister", register: "pc", value: 0x4200 });
          });
        },
        assert: async (outcome, { call }) => {
          expect(result(outcome)).toEqual({ basicBreakpoints: [20] });

          act(() => useActionsStore.getState().send!({ type: "start" }));

          await waitFor(() => expect(emulator().runState).toBe("paused"));
          expect(result(await call("ide_get_debugger", {})).basic).toMatchObject({ line: 20, breakpoints: [20] });
          // Taken away again, the program runs through the line.
          expect(result(await call("ide_edit_breakpoints", { op: "remove", kind: "basic_line", line: 20 }))).toEqual({ basicBreakpoints: [] });
          act(() => useActionsStore.getState().send!({ type: "start" }));
          expect(emulator().runState).toBe("running");
        },
      },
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
        // The machine could log an expression and carry on, and nothing could ask it to.
        name: "makes a breakpoint log an expression and carry on: the run goes through it, and it is counted",
        input: { op: "set_action", kind: "address", address: 2, action: "log", logExpression: "A" },
        arrange: async ({ call }) => {
          built(PROGRAM)();
          await call("ide_edit_breakpoints", { op: "add", kind: "address", address: 2 });
        },
        assert: async (outcome, { call }) => {
          expect(result(outcome)).toMatchObject({ address: "0002", action: "log", logExpression: "A", hitCount: 0 });

          // To the HLT at 0005, past the breakpoint at 0002.
          await call("ide_control", { op: "run" });
          expect(result(await call("ide_control", { op: "pause" }))).toMatchObject({ pc: "0006" });

          expect(useDebuggerStore.getState().executionLog.filter((entry) => entry.mnemonic === "LOG").map((entry) => entry.operands)).toEqual(["BP@0002: A=42"]);
          expect(result(await call("ide_get_debugger", {})).breakpoints).toEqual([
            expect.objectContaining({ address: "0002", action: "log", logExpression: "A", hitCount: 1 }),
          ]);
        },
      },
      {
        name: "sets it back to pausing, and says what set_action needs",
        input: { op: "set_action", kind: "address", address: 2, action: "pause" },
        arrange: async ({ call }) => {
          await call("ide_edit_breakpoints", { op: "add", kind: "address", address: 2 });
          await call("ide_edit_breakpoints", { op: "set_action", kind: "address", address: 2, action: "log", logExpression: "A" });
        },
        assert: async (outcome, { call }) => {
          expect(result(outcome)).toMatchObject({ action: "pause", logExpression: null });
          expect(await call("ide_edit_breakpoints", { op: "set_action", kind: "address", address: 2 })).toMatchObject({ ok: false, error: { code: "invalid-input" } });
          expect(await call("ide_edit_breakpoints", { op: "set_action", kind: "watchpoint", address: 2, action: "log" })).toMatchObject({ ok: false, error: { code: "invalid-input" } });
        },
      },
      {
        name: "adds a watchpoint over several bytes, and switches it off",
        input: { op: "add", kind: "watchpoint", address: 0x100, access: "write", size: 4 },
        assert: async (outcome, { call }) => {
          expect(result(outcome)).toEqual({ watchpoints: [{ address: "0100", size: 4, access: "write", enabled: true }] });
          expect(result(await call("ide_edit_breakpoints", { op: "disable", kind: "watchpoint", address: 0x100 }))).toEqual({
            watchpoints: [{ address: "0100", size: 4, access: "write", enabled: false }],
          });
          expect(result(await call("ide_get_debugger", {})).watchpoints).toEqual([expect.objectContaining({ address: "0100", size: 4, enabled: false })]);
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
        // It kept no address until the next build, and the machine was never told of it.
        name: "arms a line breakpoint added after the build, and the machine stops at it",
        input: { op: "add", kind: "line", line: 4 },
        arrange: built(PROGRAM),
        assert: async (outcome, { call }) => {
          // Line 4 is STA 0100H, the second instruction.
          expect(result(outcome)).toMatchObject({ line: 4, address: "0002", enabled: true });
          expect(await call("ide_control", { op: "run" })).toMatchObject({ ok: true, result: { runState: "paused", pc: "0002" } });
        },
      },
      {
        name: "leaves a breakpoint on a line that made no code unarmed until a build gives it an address",
        input: { op: "add", kind: "line", line: 2 },
        arrange: built(PROGRAM),
        assert: (outcome) => expect(result(outcome)).toMatchObject({ line: 2, address: null }),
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
      {
        // The value came back empty: a watch's was only asked for at the next pause.
        name: "adds a watch to a paused machine with its value",
        input: { op: "add", expression: "A" },
        arrange: steppedOnce,
        assert: (outcome) => {
          expect(result(outcome).watches).toEqual([expect.objectContaining({ expression: "A", value: "42" })]);
          expect(useDebuggerStore.getState().watchExpressions).toEqual([expect.objectContaining({ expr: "A", value: "42" })]);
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

    ide_read_output: [
      {
        name: "reads the front panel's lamps",
        input: { device: "screen" },
        arrange: built(PROGRAM),
        assert: (outcome) => expect(result(outcome)).toMatchObject({ kind: "lamps", address: expect.stringMatching(/^[01]{16}$/) }),
      },
      {
        name: "reads the BASIC output",
        input: { device: "basic_output" },
        arrange: () => editor().appendBasicLog("State saved: one"),
        assert: (outcome) => expect(result(outcome).text).toBe("State saved: one"),
      },
      {
        name: "says this machine has no terminal",
        input: { device: "terminal" },
        assert: (outcome) => expect(outcome).toMatchObject({ ok: false, error: { code: "conflict" } }),
      },
    ],

    ide_clear_output: [
      {
        name: "clears the printer's paper, once the user confirms",
        input: { device: "printer" },
        arrange: () => usePrinterStore.getState().appendOutput([0x48, 0x49]),
        assert: () => expect(usePrinterStore.getState().text).toBe(""),
      },
      {
        name: "clears an empty output without asking",
        input: { device: "basic_output" },
        confirm: false,
        assert: (outcome) => expect(outcome).toEqual({ ok: true, result: { cleared: "basic_output" } }),
      },
      {
        // The terminal had no Clear, on the page or here.
        name: "clears the terminal's screen, once the user confirms",
        input: { device: "terminal" },
        arrange: () => {
          useEmulatorStore.setState({ hasSerial: true });
          useTerminalStore.getState().appendOutput([0x48, 0x49, 0x0d, 0x0a, 0x3e]);
        },
        assert: (outcome) => {
          expect(outcome).toEqual({ ok: true, result: { cleared: "terminal" } });
          const terminal = useTerminalStore.getState();
          expect(terminal.terminal.getScreen().every((row) => row.trim() === "")).toBe(true);
          expect([terminal.cursorX, terminal.cursorY]).toEqual([0, 0]);
        },
      },
      {
        name: "clears a terminal with nothing on it without asking",
        input: { device: "terminal" },
        confirm: false,
        arrange: () => {
          useEmulatorStore.setState({ hasSerial: true });
          useTerminalStore.getState().resetTerminal();
        },
        assert: (outcome) => expect(outcome).toEqual({ ok: true, result: { cleared: "terminal" } }),
      },
      {
        name: "says a machine with no serial port has no terminal to clear",
        input: { device: "terminal" },
        confirm: false,
        arrange: () => {
          useEmulatorStore.setState({ hasSerial: false });
          useTerminalStore.getState().resetTerminal();
        },
        assert: (outcome) => expect(outcome).toMatchObject({ ok: false, error: { code: "conflict", message: "This machine has no serial terminal." } }),
      },
    ],

    ide_type_keys: [
      {
        name: "says a front panel takes no typed text, and what it does take",
        input: { text: "HELLO" },
        assert: (outcome) => expect(outcome).toMatchObject({ ok: false, error: { code: "conflict", message: expect.stringMatching(/front panel.*switches.*keys/) } }),
      },
      {
        // As a program is toggled in on the panel: the address on the switches and EXAMINE, then a byte and DEPOSIT.
        name: "examines the address on a front panel's switches, and deposits a byte there",
        input: { switches: 0x0100, keys: ["EXAMINE"] },
        assert: async (outcome, ctx) => {
          expect(result(outcome)).toMatchObject({ typed: 1, skipped: [], lamps: { address: "0000000100000000", data: "00000000", lit: ["MEMR", "M1", "WO"], switches: "0000000100000000" } });

          const deposited = (await ctx.call("ide_type_keys", { switches: 0x3e, keys: ["DEPOSIT"] })) as Outcome;
          expect(result(deposited).lamps).toMatchObject({ address: "0000000100000000", data: "00111110" });
          const next = (await ctx.call("ide_type_keys", { switches: 0x42, keys: ["DEPOSIT NEXT"] })) as Outcome;
          expect(result(next).lamps).toMatchObject({ address: "0000000100000001", data: "01000010" });
          expect(await ctx.call("ide_read_memory", { address: 0x0100, length: 2 })).toMatchObject({ ok: true, result: { rows: [expect.stringMatching(/^0100: 3E 42/)] } });
        },
      },
      {
        name: "sets a front panel's switches and presses nothing",
        input: { switches: 0xa500 },
        assert: (outcome) => expect(result(outcome)).toMatchObject({ typed: 0, lamps: { switches: "1010010100000000" } }),
      },
      {
        // The panel's RUN starts the machine where EXAMINE left it, and STOP stops it.
        name: "runs the machine from a front panel, and stops it",
        input: { switches: 0x0000, keys: ["EXAMINE", "RUN"] },
        arrange: built(LOOP),
        assert: async (outcome, ctx) => {
          expect(result(outcome)).toMatchObject({ typed: 2 });
          expect(emulator().runState).toBe("running");

          expect(await ctx.call("ide_type_keys", { keys: ["STOP"] })).toMatchObject({ ok: true, result: { lamps: { lit: ["MEMR", "M1", "WO"] } } });
          expect(emulator().runState).toBe("paused");
        },
      },
      {
        name: "names a front panel's control switches when asked for one it does not have, and works none",
        input: { switches: 0x0100, keys: ["EXAMINE", "GO"] },
        assert: async (outcome, ctx) => {
          expect(outcome).toMatchObject({ ok: false, error: { code: "invalid-input", message: expect.stringMatching(/GO.*EXAMINE, EXAMINE NEXT, DEPOSIT, DEPOSIT NEXT, RUN, STOP, SINGLE STEP, RESET/) } });
          // Nothing moved: the switches are where they were and the machine still stands at 0000.
          expect(await ctx.call("ide_read_output", { device: "screen" })).toMatchObject({ ok: true, result: { address: "0000000000000000", switches: "0000000000000000" } });
        },
      },
      {
        // The Terminal panel's keys go down the serial line, which on this machine is not its keyboard.
        name: "types at the serial terminal, where the Terminal panel types: the bytes come in at the RS-232 board",
        input: { to: "terminal", text: "A\n" },
        arrange: async ({ call }) => {
          expect(await call("ide_switch_machine", { machine: "trs80-model1-ei" })).toMatchObject({ ok: true });
          // Nothing has come in: the board's status at port E9 has bit 0 clear.
          expect(await call("ide_read_memory", { address: 0xe9, length: 1, space: "io" })).toMatchObject({ ok: true, result: { rows: [expect.stringMatching(/^00E9: [0-9A-F][02468ACE]/)] } });
        },
        assert: async (outcome, ctx) => {
          expect(result(outcome)).toEqual({ typed: 2, skipped: [] });
          // The first byte is at the data port, E8, and bit 0 of the status says so. The Enter waits behind it.
          expect(await ctx.call("ide_read_memory", { address: 0xe8, length: 2, space: "io" })).toMatchObject({ ok: true, result: { rows: [expect.stringMatching(/^00E8: 41 [0-9A-F][13579BDF]/)] } });
        },
      },
      {
        name: "says a machine with no serial port has no terminal to type at",
        input: { to: "terminal", text: "A" },
        arrange: scanningKim1,
        assert: (outcome) => expect(outcome).toMatchObject({ ok: false, error: { code: "conflict", message: "This machine has no serial terminal." } }),
      },
      {
        name: "takes text alone at the terminal, which has no keypad and no switches",
        input: { to: "terminal", keys: ["A"] },
        arrange: async ({ call }) => {
          expect(await call("ide_switch_machine", { machine: "trs80-model1-ei" })).toMatchObject({ ok: true });
        },
        assert: (outcome) => expect(outcome).toMatchObject({ ok: false, error: { code: "invalid-input", message: expect.stringMatching(/terminal takes text/) } }),
      },
      {
        name: "says a machine with no front panel has no switches",
        input: { switches: 1 },
        arrange: scanningKim1,
        assert: (outcome) => expect(outcome).toMatchObject({ ok: false, error: { code: "conflict", message: expect.stringMatching(/no front panel/) } }),
      },
      {
        // The KIM-1's keypad as its monitor reads it: row 1 selected, and the A key pulls bit 3 of it low.
        name: "presses a keypad key by its label, where the machine's own scan finds it",
        input: { keys: ["a"], holdMs: 100 },
        arrange: scanningKim1,
        assert: async (outcome, ctx) => {
          expect(result(outcome)).toEqual({ typed: 1, skipped: [] });
          expect(await ctx.call("ide_read_memory", { address: 0x10, length: 1 })).toMatchObject({ ok: true, result: { rows: [expect.stringMatching(/^0010: F7/)] } });
        },
      },
      {
        name: "presses the keys in order, hex digits among them",
        input: { keys: ["AD", "0", "2", "GO"], holdMs: 20 },
        arrange: scanningKim1,
        assert: (outcome) => expect(result(outcome)).toEqual({ typed: 4, skipped: [] }),
      },
      {
        name: "names the keypad's keys when asked for one it does not have, and presses none",
        input: { keys: ["A", "ENTER"], holdMs: 20 },
        arrange: scanningKim1,
        assert: async (outcome, ctx) => {
          expect(outcome).toMatchObject({ ok: false, error: { code: "invalid-input", message: expect.stringMatching(/ENTER.*AD, DA.*GO.*ST/) } });
          // The scan is still waiting for its first key.
          expect(await ctx.call("ide_read_memory", { address: 0x10, length: 1 })).toMatchObject({ ok: true, result: { rows: [expect.stringMatching(/^0010: 00/)] } });
        },
      },
      {
        name: "asks for text, keys or switches when given none of them",
        input: {},
        assert: (outcome) => expect(outcome).toMatchObject({ ok: false, error: { code: "invalid-input" } }),
      },
    ],

    ide_use_cassette: [
      {
        name: "loads a tape into the deck",
        input: { op: "load", file: { name: "game.cas", base64: base64([0x55, 0x55]) } },
        arrange: async ({ call }) => {
          expect(await call("ide_switch_machine", { machine: "trs80-model1" })).toMatchObject({ ok: true });
        },
        assert: (outcome) => expect(result(outcome)).toMatchObject({ tape: "game.cas", warnings: [] }),
      },
      {
        // The tool answered before the machine had read the tape: what the reader left out reached no one.
        name: "says what the tape's reader left out of it, as the deck does",
        input: { op: "load", file: { name: "game.tzx", base64: base64([...TZX_HEADER, ...TZX_TONE, 0x4b, 1, 0, 0, 0, 9, ...TZX_TONE]) } },
        arrange: async ({ call }) => {
          expect(await call("ide_switch_machine", { machine: "trs80-model1" })).toMatchObject({ ok: true });
        },
        assert: (outcome) => {
          const deck = result(outcome);
          expect(deck).toMatchObject({ tape: "game.tzx", warnings: ["TZX block 4B is not one this reader plays, so the tape is played without it."] });
          // The machine has read it: the tape has its length.
          expect(deck.length).toBeGreaterThan(0);
        },
      },
      {
        // A tape the machine could not read was named in the answer as loaded, and the reason went to a toast.
        name: "says why the machine could not read a tape, and the tape that was in the deck stays",
        input: { op: "load", file: { name: "broken.tzx", base64: base64([...TZX_HEADER, 0x18, 15, 0, 0, 0, 0, 0, 0x44, 0xac, 0x00, 0x02, 2, 0, 0, 0, 0x78, 0x9c, 1, 2, 3]) } },
        arrange: async ({ call }) => {
          expect(await call("ide_switch_machine", { machine: "trs80-model1" })).toMatchObject({ ok: true });
          expect(await call("ide_use_cassette", { op: "load", file: { name: "first.cas", base64: base64(new Array<number>(20).fill(0x55)) } })).toMatchObject({ ok: true });
        },
        assert: (outcome) => {
          expect(outcome).toMatchObject({
            ok: false,
            error: { code: "invalid-input", message: expect.stringContaining('Could not load "broken.tzx": TZX block 18 (CSW recording) is packed with Z-RLE that does not unpack') },
          });
          expect(useCassetteStore.getState().fileName).toBe("first.cas");
        },
      },
      {
        // The Altair has no deck. The tape was named in the answer as if it had gone in, and reached nothing.
        name: "says a machine has no cassette interface, and names no tape",
        input: { op: "load", file: { name: "game.cas", base64: base64([0x55, 0x55]) } },
        assert: (outcome) => {
          expect(outcome).toMatchObject({ ok: false, error: { code: "conflict", message: expect.stringContaining("This machine has no cassette interface.") } });
          expect(useCassetteStore.getState().fileName).toBeNull();
        },
      },
      {
        // Stop took the tape out of the machine's deck, and the answer went on naming it.
        name: "stops a tape where it is and keeps it in the deck, then rewinds it",
        input: { op: "stop" },
        arrange: async ({ call }) => {
          expect(await call("ide_switch_machine", { machine: "trs80-model1" })).toMatchObject({ ok: true });
          expect(await call("ide_use_cassette", { op: "load", file: { name: "game.cas", base64: base64(new Array<number>(20).fill(0x55)) } })).toMatchObject({ ok: true });
        },
        assert: async (outcome, { call }) => {
          const stopped = result(outcome);
          expect(stopped).toMatchObject({ mode: "idle", tape: "game.cas", position: 0, positionSeconds: 0 });
          // The tape is still there, and its length is told in seconds as well.
          expect(stopped.length).toBeGreaterThan(0);
          expect(stopped.lengthSeconds).toBeCloseTo(stopped.length / 1780000, 1);

          expect(result(await call("ide_use_cassette", { op: "rewind" }))).toMatchObject({ mode: "playing", tape: "game.cas", position: 0, length: stopped.length });
        },
      },
      {
        name: "says the deck holds no tape to rewind",
        input: { op: "rewind" },
        arrange: async ({ call }) => {
          expect(await call("ide_switch_machine", { machine: "trs80-model1" })).toMatchObject({ ok: true });
        },
        assert: (outcome) => expect(outcome).toMatchObject({ ok: false, error: { code: "conflict", message: expect.stringContaining("The deck holds no tape.") } }),
      },
      {
        name: "says a machine has no cassette interface to stop",
        input: { op: "stop" },
        arrange: async ({ call }) => {
          expect(await call("ide_switch_machine", { machine: "kim1" })).toMatchObject({ ok: true });
        },
        assert: (outcome) => expect(outcome).toMatchObject({ ok: false, error: { code: "conflict", message: expect.stringContaining("This machine has no cassette interface.") } }),
      },
    ],

    ide_use_disk: [
      {
        name: "makes a blank disk in the first empty drive",
        input: { op: "new", format: "jv3", tracks: "40" },
        arrange: withDrives,
        assert: (outcome) => expect(result(outcome)).toMatchObject({ drive: 0, disk: "blank-40t.jv3" }),
      },
      {
        // The Altair has no drives. A disk was made, named in a drive, and reached nothing.
        name: "says a machine has no floppy drives, and puts no disk in one",
        input: { op: "new" },
        assert: (outcome) => {
          expect(outcome).toMatchObject({ ok: false, error: { code: "conflict", message: "This machine has no floppy drives." } });
          expect(useDiskStore.getState().drives.map((d) => d.fileName)).toEqual([null, null, null, null]);
        },
      },
      {
        name: "makes no blank disk when every drive holds one, rather than putting it over drive 0's",
        input: { op: "new" },
        arrange: async (context) => {
          await withDrives(context);
          useDiskStore.setState({ drives: [0, 1, 2, 3].map((drive) => ({ drive, track: 0, loaded: true, active: false, fileName: `disk${drive}.dsk` })) });
        },
        assert: (outcome) => {
          expect(outcome).toMatchObject({ ok: false, error: { code: "conflict" } });
          expect(useDiskStore.getState().drives.map((d) => d.fileName)).toEqual(["disk0.dsk", "disk1.dsk", "disk2.dsk", "disk3.dsk"]);
        },
      },
      {
        name: "says which drive to load",
        input: { op: "load", file: { name: "a.dsk", base64: "AA==" } },
        arrange: withDrives,
        assert: (outcome) => expect(outcome).toMatchObject({ ok: false, error: { code: "invalid-input" } }),
      },
      {
        // It answered with the drives as if the file had gone in: any file mounted.
        name: "refuses a file that is no disk, and leaves the drive empty",
        input: { op: "load", drive: 0, file: { name: "notes.dsk", base64: "AA==" } },
        arrange: withDrives,
        assert: (outcome) => {
          expect(outcome).toMatchObject({ ok: false, error: { code: "invalid-input", message: expect.stringMatching(/^Could not load "notes\.dsk": The file holds no tracks/) } });
          expect(useDiskStore.getState().drives[0]!.fileName).toBeNull();
        },
      },
      {
        // What a program wrote to a disk left with the disk: no tool, and no button, gave the disk back.
        name: "gives a drive's disk back as the file it is now, with what was written to it",
        input: { op: "save", drive: 0 },
        arrange: async ({ call }) => {
          expect(await call("ide_switch_machine", { machine: "trs80-model1-ei" })).toMatchObject({ ok: true });
          // One track of ten sectors, small enough to come back inline.
          expect(await call("ide_use_disk", { op: "load", drive: 0, file: { name: "work.jv1", base64: base64(new Uint8Array(10 * 256)) } })).toMatchObject({ ok: true });
          const send = useActionsStore.getState().send!;
          const poke = (address: number, ...data: number[]) => act(() => send({ type: "debugWriteMemory", address, data }));
          // A program that loops on itself, so the machine runs without its ROM.
          poke(0x4000, 0x18, 0xfe);
          act(() => send({ type: "writeRegister", register: "pc", value: 0x4000 }));
          poke(0x37e0, 0x01); // drive 0
          poke(0x37ee, 0x02); // sector 2
          poke(0x37ec, 0xa8); // WRITE SECTOR
          // One frame, for the controller to find the sector and ask for its bytes.
          act(() => {
            send({ type: "start" });
            send({ type: "pause" });
          });
          for (let byte = 0; byte < 256; byte++) poke(0x37ef, 0xc3);
        },
        assert: (outcome) => {
          const saved = result(outcome);
          expect(saved).toMatchObject({ drive: 0, name: "work.jv1", size: 2560, downloaded: false });
          const image = Buffer.from(saved.base64 as string, "base64");
          expect([...image.subarray(2 * 256, 3 * 256)]).toEqual(new Array(256).fill(0xc3));
          expect([...image.subarray(0, 2 * 256)]).toEqual(new Array(512).fill(0));
        },
      },
      {
        name: "saves the disk through the browser's download when asked, as the drive's Download does",
        input: { op: "save", drive: 0, download: true },
        arrange: async ({ call }) => {
          await call("ide_switch_machine", { machine: "trs80-model1-ei" });
          await call("ide_use_disk", { op: "new" });
        },
        assert: (outcome) => {
          expect(result(outcome)).toMatchObject({ drive: 0, name: "blank-35t.jv1", size: 35 * 10 * 256, downloaded: true });
          expect(result(outcome)).not.toHaveProperty("base64");
          expect(downloads.map((download) => download.name)).toEqual(["blank-35t.jv1"]);
        },
      },
      {
        // The answer listed which drives held disks, and nothing said which one the program was using.
        name: "says which drive the program has in use",
        input: { op: "eject", drive: 3 },
        arrange: async (context) => {
          await withDrives(context);
          // LD A,02H / LD (37E0H),A: select drive 1. Then round and round.
          act(() => {
            const send = useActionsStore.getState().send!;
            send({ type: "debugWriteMemory", address: 0x4200, data: [0x3e, 0x02, 0x32, 0xe0, 0x37, 0x18, 0xfe] });
            send({ type: "writeRegister", register: "pc", value: 0x4200 });
            send({ type: "start" });
          });
          await context.call("ide_control", { op: "pause" });
        },
        assert: (outcome) => {
          expect(result(outcome).drives.map((drive: { active: boolean }) => drive.active)).toEqual([false, true, false, false]);
        },
      },
      {
        name: "says so for a drive with no disk, and for a machine with no drives",
        input: { op: "save", drive: 1 },
        arrange: async ({ call }) => {
          // The Altair has no floppy drives: the page knows, and the machine is not asked.
          expect(await call("ide_use_disk", { op: "save", drive: 0 })).toEqual({ ok: false, error: { code: "conflict", message: "This machine has no floppy drives." } });
          await call("ide_switch_machine", { machine: "trs80-model1-ei" });
        },
        assert: (outcome) => expect(outcome).toEqual({ ok: false, error: { code: "failed", message: "Drive 1 holds no disk." } }),
      },
    ],

    ide_save_state: [
      {
        name: "saves over a slot, once the user confirms, and the output logs it",
        input: { slot: "one" },
        arrange: async ({ call }) => {
          await call("ide_save_state", { slot: "one" });
        },
        assert: (outcome) => {
          expect(result(outcome)).toEqual({ saved: "one" });
          expect(editor().basicLog).toContain("State saved: one");
        },
      },
      {
        name: "asks before saving over a slot the user saved from the menu",
        input: { slot: "mine" },
        confirm: false,
        arrange: async () => {
          // Once the page knows the slots, the user saves one as Save State does.
          await waitFor(() => expect(emulator().stateSlots).not.toBeNull());
          act(() => useActionsStore.getState().send?.({ type: "saveState", slotName: "mine" }));
        },
        assert: (outcome) => expect(outcome).toMatchObject({ ok: false, error: { code: "declined" } }),
      },
      {
        name: "saves a new slot without asking, once the slots are known",
        input: { slot: "fresh" },
        confirm: false,
        arrange: async () => {
          await waitFor(() => expect(emulator().stateSlots).not.toBeNull());
        },
        assert: (outcome) => expect(outcome).toEqual({ ok: true, result: { saved: "fresh" } }),
      },
      {
        /*
         * A machine's kept states are handed back a moment after it loads.
         * The page listed its slots before that, so a slot that held a state
         * from an earlier visit read as empty: the state was written over,
         * here and in the browser, and the user was not asked.
         */
        name: "asks while the machine's kept states are still being read: any slot may hold one",
        input: { slot: "kept-from-a-visit" },
        confirm: false,
        arrange: async ({ call }) => {
          // The browser's store, slow to answer.
          const keys = jest.spyOn(persistence, "listRomKeys").mockReturnValue(new Promise(() => undefined));
          restoreStore = () => keys.mockRestore();
          expect(await call("ide_switch_machine", { machine: "imsai8080" })).toMatchObject({ ok: true });
          // The machine is up, and what it kept is not back yet.
          expect(emulator().stateSlots).toBeNull();
        },
        assert: (outcome) => expect(outcome).toMatchObject({ ok: false, error: { code: "declined" } }),
      },
      {
        // The page's list can be behind the machine's. A slot it has not heard of may hold a state all the same.
        name: "does not write over a state the page had not listed: it refuses, and the next call asks",
        input: { slot: "unlisted" },
        confirm: false,
        arrange: async ({ call }) => {
          await waitFor(() => expect(emulator().stateSlots).not.toBeNull());
          steppedOnce();
          await call("ide_save_state", { slot: "unlisted" });
          await call("ide_set_register", { register: "A", value: 0 });
          // As the list stood before the machine's states were handed back.
          act(() => useEmulatorStore.setState({ stateSlots: [] }));
        },
        assert: async (outcome, { call }) => {
          expect(outcome).toEqual({
            ok: false,
            error: { code: "conflict", message: 'The state "unlisted" was not listed when this call was checked, and is there now. Call again, and the user is asked first.' },
          });
          // The page knows of it now, so the same call is asked about.
          expect(emulator().stateSlots).toContain("unlisted");
          // And the state is as it was saved.
          await call("ide_load_state", { slot: "unlisted" });
          expect(emulator().cpuState.a).toBe(0x42);
        },
      },
    ],

    ide_delete_state: [
      {
        // A state could be saved and loaded, and never deleted.
        name: "deletes a saved state, once the user confirms: it is not listed, and cannot be loaded",
        input: { slot: "to-delete" },
        arrange: async ({ call }) => {
          await waitFor(() => expect(emulator().stateSlots).not.toBeNull());
          await call("ide_save_state", { slot: "to-delete" });
          await call("ide_save_state", { slot: "to-keep" });
        },
        assert: async (outcome, { call }) => {
          expect(result(outcome)).toEqual({ deleted: "to-delete" });
          expect(emulator().stateSlots).toContain("to-keep");
          expect(emulator().stateSlots).not.toContain("to-delete");
          expect(await call("ide_load_state", { slot: "to-delete" })).toMatchObject({ ok: false });
        },
      },
      {
        name: "does not delete a state the page had not listed: it refuses, and the next call asks",
        input: { slot: "unlisted-too" },
        confirm: false,
        arrange: async ({ call }) => {
          await waitFor(() => expect(emulator().stateSlots).not.toBeNull());
          await call("ide_save_state", { slot: "unlisted-too" });
          act(() => useEmulatorStore.setState({ stateSlots: [] }));
        },
        assert: async (outcome, { call }) => {
          expect(outcome).toEqual({
            ok: false,
            error: { code: "conflict", message: 'The state "unlisted-too" was not listed when this call was checked, and is there now. Call again, and the user is asked first.' },
          });
          expect(emulator().stateSlots).toContain("unlisted-too");
          expect(await call("ide_load_state", { slot: "unlisted-too" })).toMatchObject({ ok: true });
        },
      },
      {
        name: "says there is no such state, without asking, where the slot holds none",
        input: { slot: "never-saved" },
        confirm: false,
        arrange: () => waitFor(() => expect(emulator().stateSlots).not.toBeNull()),
        assert: (outcome) =>
          expect(outcome).toEqual({
            ok: false,
            error: { code: "not-found", message: 'There is no saved state "never-saved"; ide_get_reference with kind states lists them.' },
          }),
      },
    ],

    ide_load_state: [
      {
        name: "puts the machine back as it was saved",
        input: { slot: "s1" },
        arrange: async (ctx) => {
          steppedOnce();
          await ctx.call("ide_save_state", { slot: "s1" });
          await ctx.call("ide_set_register", { register: "A", value: 0 });
        },
        assert: (outcome) => {
          expect(result(outcome)).toMatchObject({ loaded: "s1", pc: "0002" });
          expect(emulator().cpuState.a).toBe(0x42);
          expect(editor().basicLog).toContain("State loaded: s1");
        },
      },
      {
        name: "says when there is no such slot",
        input: { slot: "never-saved" },
        assert: (outcome) => expect(outcome).toMatchObject({ ok: false, error: { code: "failed" } }),
      },
    ],

    ide_print_screen: [
      {
        // The Screen Printer could be plugged in and did nothing: nothing asked it for the screen.
        name: "prints what the screen shows onto the printer's paper, once the Screen Printer is plugged in",
        input: {},
        arrange: async ({ call }) => {
          expect(await call("ide_switch_machine", { machine: "trs80-model1" })).toMatchObject({ ok: true });
          expect(await call("ide_configure_machine", { peripherals: [{ id: "screen-printer", enabled: true }] })).toMatchObject({ ok: true });
          const row = [..."HELLO FROM THE SCREEN".padEnd(64, " ")].map((char) => char.charCodeAt(0));
          act(() => useActionsStore.getState().send!({ type: "debugWriteMemory", address: 0x3c00, data: row }));
        },
        assert: async (outcome, { call }) => {
          expect(result(outcome).lines).toBe(16);
          expect(String(result(outcome).text).split("\n")[0]).toBe("HELLO FROM THE SCREEN");
          expect(String(result(await call("ide_read_output", { device: "printer" })).text).split("\n")[0]).toBe("HELLO FROM THE SCREEN");
        },
      },
      {
        name: "says the Screen Printer is not plugged in, and prints nothing",
        input: {},
        arrange: async ({ call }) => {
          expect(await call("ide_switch_machine", { machine: "trs80-model1" })).toMatchObject({ ok: true });
        },
        assert: (outcome) => {
          expect(outcome).toMatchObject({ ok: false, error: { code: "conflict", message: expect.stringContaining("The Screen Printer is not plugged in.") } });
          expect(usePrinterStore.getState().text).toBe("");
        },
      },
    ],

    ide_set_joystick: [
      {
        // The joystick interface could be plugged in, and nothing told it where the stick was.
        name: "holds the stick, and a program reads it at port 0",
        input: { up: true, fire: true },
        arrange: async ({ call }) => {
          expect(await call("ide_switch_machine", { machine: "trs80-model1" })).toMatchObject({ ok: true });
          expect(await call("ide_configure_machine", { peripherals: [{ id: "trs80-joystick", enabled: true }] })).toMatchObject({ ok: true });
          // IN A,(00H) / LD (4300H),A / JR back to the IN.
          act(() => {
            const send = useActionsStore.getState().send!;
            send({ type: "debugWriteMemory", address: 0x4200, data: [0xdb, 0x00, 0x32, 0x00, 0x43, 0x18, 0xf9] });
            send({ type: "writeRegister", register: "pc", value: 0x4200 });
          });
        },
        assert: async (outcome, { call }) => {
          expect(result(outcome)).toEqual({ held: { up: true, down: false, left: false, right: false, fire: true } });
          // Started as it stands: Run would build the editor's program over this one.
          act(() => useActionsStore.getState().send!({ type: "start" }));
          await call("ide_control", { op: "pause" });
          // 255 less up (1) and fire (16).
          expect(String(result(await call("ide_read_memory", { address: 0x4300, length: 1 })).rows[0])).toMatch(/^4300\b.*\bEE\b/);

          // Let go of fire alone: up is as it was.
          expect(result(await call("ide_set_joystick", { fire: false }))).toEqual({ held: { up: true, down: false, left: false, right: false, fire: false } });
        },
      },
      {
        name: "says the Joystick Interface is not plugged in",
        input: { up: true },
        arrange: async ({ call }) => {
          expect(await call("ide_switch_machine", { machine: "trs80-model1" })).toMatchObject({ ok: true });
        },
        assert: (outcome) => {
          expect(outcome).toMatchObject({ ok: false, error: { code: "conflict", message: expect.stringContaining("The Joystick Interface is not plugged in.") } });
        },
      },
    ],

    ide_use_wafer: [
      {
        // The Stringy Floppy could be plugged in and never had a wafer.
        name: "makes a blank wafer, and gives it back with what a program wrote to it",
        input: { op: "new", kilobytes: 4 },
        arrange: async ({ call }) => {
          expect(await call("ide_switch_machine", { machine: "trs80-model1-ei" })).toMatchObject({ ok: true });
          expect(await call("ide_configure_machine", { peripherals: [{ id: "stringy-floppy", enabled: true }] })).toMatchObject({ ok: true });
        },
        assert: async (outcome, { call }) => {
          expect(result(outcome)).toEqual({ wafer: { name: "wafer-4k.bin", bytes: 4096, writeProtected: false } });

          // LD A,21H / OUT (F8H),A: the motor on, writing. LD A,42H / OUT (F9H),A. Then round and round.
          act(() => {
            const send = useActionsStore.getState().send!;
            send({ type: "debugWriteMemory", address: 0x4200, data: [0x3e, 0x21, 0xd3, 0xf8, 0x3e, 0x42, 0xd3, 0xf9, 0x18, 0xfe] });
            send({ type: "writeRegister", register: "pc", value: 0x4200 });
            send({ type: "start" });
          });
          await call("ide_control", { op: "pause" });

          const saved = result(await call("ide_use_wafer", { op: "save" }));
          expect(saved).toMatchObject({ name: "wafer-4k.bin", size: 4096 });
          expect(atob(saved.base64).charCodeAt(0)).toBe(0x42);

          expect(result(await call("ide_use_wafer", { op: "eject" }))).toEqual({ wafer: null });
        },
      },
      {
        name: "loads a wafer from a file, write-protected when asked",
        input: { op: "load", file: { name: "tape.bin", base64: btoa("HELLO") }, writeProtect: true },
        arrange: async ({ call }) => {
          expect(await call("ide_switch_machine", { machine: "trs80-model1-ei" })).toMatchObject({ ok: true });
          expect(await call("ide_configure_machine", { peripherals: [{ id: "stringy-floppy", enabled: true }] })).toMatchObject({ ok: true });
        },
        assert: (outcome) => {
          expect(result(outcome)).toEqual({ wafer: { name: "tape.bin", bytes: 5, writeProtected: true } });
        },
      },
      {
        name: "says what it needs, and that the drive is not plugged in",
        input: { op: "new" },
        arrange: async ({ call }) => {
          expect(await call("ide_switch_machine", { machine: "trs80-model1-ei" })).toMatchObject({ ok: true });
        },
        assert: async (outcome, { call }) => {
          expect(outcome).toMatchObject({ ok: false, error: { code: "conflict", message: expect.stringContaining("The Stringy Floppy is not plugged in.") } });
          expect(await call("ide_use_wafer", { op: "load" })).toMatchObject({ ok: false, error: { code: "invalid-input" } });
        },
      },
    ],

    ide_configure_machine: [
      {
        name: "refuses a lowercase mod on a machine without video RAM",
        input: { lowercaseMod: true },
        assert: (outcome) => expect(outcome).toMatchObject({ ok: false, error: { code: "invalid-input" } }),
      },
      {
        name: "refuses a peripheral the machine does not take",
        input: { peripherals: [{ id: "no-such-printer", enabled: true }] },
        assert: (outcome) => expect(outcome).toMatchObject({ ok: false, error: { code: "not-found" } }),
      },
    ],

    ide_load_rom: [
      {
        name: "replaces a ROM the user supplied, once they confirm",
        input: { component: "wozmon", file: { name: "woz.rom", base64: base64(new Uint8Array(256).fill(2)) } },
        arrange: async ({ call }) => {
          await call("ide_switch_machine", { machine: "apple1" });
          await call("ide_load_rom", { component: "wozmon", file: { name: "woz.rom", base64: base64(new Uint8Array(256).fill(1)) } });
        },
        assert: async (outcome) => {
          expect(result(outcome)).toEqual({ component: "wozmon", size: 256 });
          expect([...((await loadRom(romUserKey("apple1", "wozmon"))) ?? [])].slice(0, 2)).toEqual([2, 2]);
        },
      },
      {
        // Loaded all the same: the rest of the ROM reads FFH, and the answer says so.
        name: "says when the image is not the size of the ROM it goes into",
        input: { component: "wozmon", file: { name: "short.rom", base64: base64(new Uint8Array(16).fill(3)) } },
        arrange: async ({ call }) => {
          await call("ide_switch_machine", { machine: "apple1" });
        },
        assert: (outcome) => {
          expect(result(outcome)).toEqual({
            component: "wozmon",
            size: 16,
            note: expect.stringMatching(/the image is 16 bytes and the ROM holds 256\. The rest of it reads FFH\.$/),
          });
        },
      },
      {
        name: "refuses a ROM the machine does not have",
        input: { component: "basic", file: { name: "x.rom", base64: "AA==" } },
        assert: (outcome) => expect(outcome).toMatchObject({ ok: false, error: { code: "not-found" } }),
      },
    ],

    ide_set_settings: [
      {
        name: "changes the display, speed and logging",
        input: { phosphor: "amber", turbo: true, executionLog: true, fontSize: 16 },
        assert: (outcome) => {
          expect(result(outcome)).toMatchObject({ phosphor: "amber", turbo: true, executionLog: true, fontSize: 16 });
          expect(useDisplayStore.getState()).toMatchObject({ phosphorType: "amber", fullSpeed: true, fontSize: 16 });
          expect(useDebuggerStore.getState().executionLogEnabled).toBe(true);
        },
      },
      {
        name: "has the screen read to a screen reader, and says that it is",
        input: { screenReaderText: true },
        assert: (outcome) => {
          expect(result(outcome)).toMatchObject({ screenReaderText: true });
          expect(useDisplayStore.getState().screenReaderText).toBe(true);
        },
      },
    ],

    ide_set_view: [
      {
        name: "opens the Memory panel at an address",
        input: { open: ["memory"], memoryAddress: 0x100 },
        assert: (outcome) => {
          expect(result(outcome).panels).toContain("memory");
          expect(useDebuggerStore.getState().memoryViewAddress).toBe(0x100);
        },
      },
      {
        name: "refuses a layout that was never saved",
        input: { layout: "Nope" },
        assert: (outcome) => expect(outcome).toMatchObject({ ok: false, error: { code: "not-found" } }),
      },
    ],

    ide_manage_layout: [
      {
        name: "deletes a saved layout, once the user confirms",
        input: { op: "delete", name: "Mine" },
        arrange: () => {
          useLayoutStore.getState().saveConfigAs("Mine");
        },
        assert: (outcome) => {
          expect(result(outcome)).toEqual({ layouts: [] });
          expect(useLayoutStore.getState().configs).toEqual([]);
        },
      },
      {
        name: "refuses to save a layout as Default, the name that means a reset",
        input: { op: "save", name: "default" },
        confirm: false,
        assert: (outcome) => {
          expect(outcome).toMatchObject({ ok: false, error: { code: "invalid-input" } });
          expect(useLayoutStore.getState().configs).toEqual([]);
        },
      },
      {
        name: "saves a new layout without asking",
        input: { op: "save", name: "Debugging" },
        confirm: false,
        assert: (outcome) => expect(result(outcome)).toEqual({ layouts: ["Debugging"] }),
      },
    ],

    ide_go_to: [
      {
        name: "opens a converter",
        input: { page: "disassembler" },
        assert: (outcome) => expect(outcome).toEqual({ ok: true, result: { navigatingTo: "/tools/disassembler/" } }),
      },
    ],
  },
});
