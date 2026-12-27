/**
 * Build and load, without the page: what is assembled or compiled, what the
 * machine is sent and in which order, and what the user is told.
 *
 * The pipeline lived in the IDE's page, where the only way to run it was to
 * render the whole IDE. The worker here is two recording functions.
 */
import "@/tools/ide/testing/dom-setup";
import { buildAndLoad, type BuildWorker } from "../build-and-load";
import { useDebuggerStore } from "@/tools/ide/store/debugger-store";
import { useEditorStore } from "@/tools/ide/store/editor-store";
import { useProjectStore } from "@/tools/ide/store/project-store";
import { useToastStore } from "@/tools/ide/store/toast-store";
import type { MachineConfig } from "@/tools/ide/lib/types/machine-config";
import type { ProgramSegment } from "@/tools/ide/lib/types/assembler";

/** A worker that writes down what it was asked, in order. */
function recordingWorker() {
  const calls: string[] = [];
  const segments: ProgramSegment[][] = [];
  const commands: { type: string; [key: string]: unknown }[] = [];
  const worker: BuildWorker = {
    send: (command) => {
      calls.push(command.type);
      commands.push(command as { type: string });
    },
    loadSegments: (loaded) => {
      calls.push("loadSegments");
      segments.push(loaded);
    },
  };
  return { worker, calls, segments, commands };
}

const noMachine = () => null;
const toasts = () => useToastStore.getState().toasts.map((toast) => `${toast.type}: ${toast.message}`);

function assembly(source: string, loadAddress = "") {
  const editor = useEditorStore.getState();
  editor.setEditorMode("assembly");
  editor.setSource(source);
  editor.setLoadAddress(loadAddress);
  useToastStore.setState({ toasts: [] });
}

describe("a build nobody asked for", () => {
  // Auto-assemble builds a second after each edit. Every pause in typing a
  // line that was not finished yet raised an error toast that stayed.
  it("says nothing in a toast when it fails, and still fills the Problems panel", () => {
    assembly("THIS IS NOT AN INSTRUCTION\n");

    expect(buildAndLoad({ worker: recordingWorker().worker, machineConfig: noMachine }, false, { quiet: true })).toBe(false);

    expect(toasts()).toEqual([]);
    expect(useEditorStore.getState().errors.map((error) => error.severity)).toEqual(["error"]);
  });

  it("says nothing when it succeeds either, and loads the program all the same", () => {
    assembly(".ORG 0x4000\n  NOP\n");
    const { worker, calls } = recordingWorker();

    expect(buildAndLoad({ worker, machineConfig: noMachine }, false, { quiet: true })).toBe(true);

    expect(toasts()).toEqual([]);
    expect(calls).toEqual(["loadSegments", "readMemory", "refreshDebugInfo"]);
  });

  it("says nothing of a load address that is no address", () => {
    assembly("  NOP\n", "over there");

    expect(buildAndLoad({ worker: recordingWorker().worker, machineConfig: noMachine }, false, { quiet: true })).toBe(false);

    expect(toasts()).toEqual([]);
    expect(useEditorStore.getState().errors).toHaveLength(1);
  });
});

describe("building again", () => {
  it("shows the latest build's word in place of the one before", () => {
    const build = () => buildAndLoad({ worker: recordingWorker().worker, machineConfig: noMachine }, false);
    const fresh = (source: string) => {
      const editor = useEditorStore.getState();
      editor.setSource(source);
    };
    assembly("NOT ONE\nNOR THIS\n");
    build();
    fresh("NOT ONE\n");
    build();
    expect(toasts()).toEqual(["error: Assembly: 1 error"]);

    fresh("  NOP\n");
    build();
    expect(toasts()).toEqual(["success: Assembled (1 byte)"]);
  });
});

describe("building an assembly program", () => {
  it("loads each segment at its own address, then refreshes what the debugger shows", () => {
    assembly(".ORG 0x4000\n  NOP\n.ORG 0x4100\n  RET\n");
    const { worker, calls, segments } = recordingWorker();

    expect(buildAndLoad({ worker, machineConfig: noMachine }, false)).toBe(true);

    expect(calls).toEqual(["loadSegments", "readMemory", "refreshDebugInfo"]);
    expect(segments[0].map((segment) => [segment.address, [...segment.bytes]])).toEqual([
      [0x4000, [0x00]],
      [0x4100, [0xc9]],
    ]);
    const result = useEditorStore.getState().assemblyResult!;
    expect(result.success).toBe(true);
    expect(useEditorStore.getState().assembling).toBe(false);
    expect(toasts()).toEqual(["success: Assembled (2 bytes)"]);
  });

  it("resets the machine after the build and before the program goes in", () => {
    // The other order loaded the program and then cleared the memory it was in.
    assembly(".ORG 0x4000\n  NOP\n");
    const { worker, calls } = recordingWorker();

    expect(buildAndLoad({ worker, machineConfig: noMachine }, true)).toBe(true);

    expect(calls).toEqual(["reset", "loadSegments", "readMemory", "refreshDebugInfo"]);
  });

  it("sends the machine nothing, not even a reset, when the program does not assemble", () => {
    assembly("THIS IS NOT AN INSTRUCTION\n");
    const { worker, calls } = recordingWorker();

    expect(buildAndLoad({ worker, machineConfig: noMachine }, true)).toBe(false);

    expect(calls).toEqual([]);
    expect(useEditorStore.getState().assemblyResult!.success).toBe(false);
    expect(toasts()).toEqual(["error: Assembly: 1 error"]);
  });

  it("counts in words that fit the number: one byte, two errors", () => {
    assembly(".ORG 0x4000\n  NOP\n");
    buildAndLoad({ worker: recordingWorker().worker, machineConfig: noMachine }, false);
    expect(toasts()).toEqual(["success: Assembled (1 byte)"]);

    assembly("NOT ONE\nNOR THIS\n");
    buildAndLoad({ worker: recordingWorker().worker, machineConfig: noMachine }, false);
    expect(toasts()).toEqual(["error: Assembly: 2 errors"]);
  });

  it("says so when a program assembles to nothing, where it said nothing at all", () => {
    // Constants and comments only: a success with no bytes, so nothing is loaded.
    assembly("; nothing yet\nPORT: EQU 0x10\n");
    const { worker, calls } = recordingWorker();

    expect(buildAndLoad({ worker, machineConfig: noMachine }, true)).toBe(true);

    expect(calls).toEqual([]);
    expect(toasts()).toEqual(["info: Assembled, but the program has no bytes, so nothing was loaded."]);
  });

  it("moves every segment alike when the load address is not the origin, and says so as a warning", () => {
    assembly(".ORG 0x4000\n  NOP\n.ORG 0x4100\n  RET\n", "0x5000");
    const { worker, segments } = recordingWorker();

    expect(buildAndLoad({ worker, machineConfig: noMachine }, false)).toBe(true);

    expect(segments[0].map((segment) => segment.address)).toEqual([0x5000, 0x5100]);
    const warnings = useEditorStore.getState().assemblyResult!.errors.filter((error) => error.severity === "warning");
    expect(warnings).toHaveLength(1);
    expect(toasts().filter((toast) => toast.startsWith("info: "))).toEqual([`info: ${warnings[0].message}`]);
    expect(toasts()[0]).toMatch(/^success: Assembled \(\d+ bytes\), 1 warning$/);
  });

  it("stops at a load address that is not a number, before assembling anything", () => {
    assembly(".ORG 0x4000\n  NOP\n", "over there");
    const { worker, calls } = recordingWorker();

    expect(buildAndLoad({ worker, machineConfig: noMachine }, false)).toBe(false);

    expect(calls).toEqual([]);
    const result = useEditorStore.getState().assemblyResult!;
    expect(result.success).toBe(false);
    expect(result.errors).toHaveLength(1);
    expect(toasts()).toEqual([`error: ${result.errors[0].message}`]);
    // It never started, so the editor is not left saying it is assembling.
    expect(useEditorStore.getState().assembling).toBe(false);
  });

  it("re-resolves the breakpoints against the new build's lines", () => {
    assembly(".ORG 0x4000\n  NOP\n  RET\n");
    const resolveAddresses = jest.fn();
    useDebuggerStore.setState({ resolveAddresses });

    buildAndLoad({ worker: recordingWorker().worker, machineConfig: noMachine }, false);

    expect(resolveAddresses).toHaveBeenCalledTimes(1);
    const lines: Map<number, number> = resolveAddresses.mock.calls[0][0];
    expect([...lines.values()]).toEqual(expect.arrayContaining([0x4000, 0x4001]));
  });

  it("reads the source and the machine when it runs, not when its caller was made", () => {
    // An agent sets the source and builds in one tick. The page's callback was
    // made at the last render; a build that had closed over that render's
    // values would assemble the old program for the old machine.
    assembly("  NOP\n");
    let machine: MachineConfig | null = null;
    const target = { worker: recordingWorker().worker, machineConfig: () => machine };

    useEditorStore.getState().setSource(".ORG {$RAMSTART}\n  RET\n");
    machine = {
      id: "probe",
      clockSpeedHz: 1_000_000,
      components: [{ type: "generic-ram", id: "ram", config: { start: "4200h", size: 0x100 } }],
    } as unknown as MachineConfig;
    const { worker, segments } = recordingWorker();
    target.worker = worker;

    expect(buildAndLoad(target, false)).toBe(true);

    expect(segments[0].map((segment) => [segment.address, [...segment.bytes]])).toEqual([[0x4200, [0xc9]]]);
  });
});

describe("on a machine that says how much room it has for a program", () => {
  // The Apple I has 4K of RAM, and its file says a program has 0D00H bytes from
  // 0300H. Nothing read that: a program that ran past 0FFFH was loaded as far
  // as the RAM went, the rest written to nothing, and the build said "Assembled".
  const appleI = () => ({ id: "apple1", name: "Apple I", clockSpeedHz: 1_000_000, components: [], programLoad: { address: "0x0300", maxSize: "0x0D00" } }) as unknown as MachineConfig;
  const PAST = "The program runs to 0x1000, and the Apple I has room for one from 0x0300 to 0x0FFF. Nothing was loaded.";

  it("loads a program that ends on the last byte of it", () => {
    assembly(".ORG 0x0FFE\n  NOP\n  NOP\n");
    const { worker, segments } = recordingWorker();

    expect(buildAndLoad({ worker, machineConfig: appleI }, false)).toBe(true);

    expect(segments[0].map((segment) => [segment.address, segment.bytes.length])).toEqual([[0x0ffe, 2]]);
    expect(toasts()).toEqual(["success: Assembled (2 bytes)"]);
  });

  it("loads nothing of one that runs a byte past it, and says how far it runs and how far the room goes", () => {
    assembly(".ORG 0x0FFF\n  NOP\n  NOP\n");
    const { worker, calls } = recordingWorker();

    expect(buildAndLoad({ worker, machineConfig: appleI }, true)).toBe(false);

    // Not even the reset a Build & Run asks for: the machine is as it was.
    expect(calls).toEqual([]);
    expect(toasts()).toEqual([`error: ${PAST}`]);
    expect(useEditorStore.getState().errors).toEqual([{ message: PAST, line: 0, severity: "error" }]);
    expect(useEditorStore.getState().assemblyResult?.success).toBe(false);
  });

  it("judges the program where it is loaded, not where it was assembled for", () => {
    assembly(".ORG 0x4000\n  NOP\n  NOP\n", "0x0FFF");
    const { worker, calls } = recordingWorker();

    expect(buildAndLoad({ worker, machineConfig: appleI }, false)).toBe(false);

    expect(calls).toEqual([]);
    expect(useEditorStore.getState().errors.map((error) => error.message)).toContain(PAST);
  });

  it("judges each segment: one that begins in the room and runs out of it stops the load", () => {
    assembly(".ORG 0x0300\n  NOP\n.ORG 0x0FFF\n  NOP\n  NOP\n");
    const { worker, calls } = recordingWorker();

    expect(buildAndLoad({ worker, machineConfig: appleI }, false)).toBe(false);
    expect(calls).toEqual([]);
  });

  it("leaves a program put somewhere else to its author: the room is for a program at the machine's own address", () => {
    assembly(".ORG 0x2000\n  NOP\n");
    const { worker, segments } = recordingWorker();

    expect(buildAndLoad({ worker, machineConfig: appleI }, false)).toBe(true);
    expect(segments[0].map((segment) => segment.address)).toEqual([0x2000]);
  });

  it("says it in the Problems panel alone when nobody asked for the build", () => {
    assembly(".ORG 0x0FFF\n  NOP\n  NOP\n");

    expect(buildAndLoad({ worker: recordingWorker().worker, machineConfig: appleI }, false, { quiet: true })).toBe(false);

    expect(toasts()).toEqual([]);
    expect(useEditorStore.getState().errors.map((error) => error.message)).toEqual([PAST]);
  });

  it("holds a machine that names no such room to none", () => {
    assembly(".ORG 0x0FFF\n  NOP\n  NOP\n");
    const machine = () => ({ ...appleI(), programLoad: { address: "0x0300" } }) as unknown as MachineConfig;

    expect(buildAndLoad({ worker: recordingWorker().worker, machineConfig: machine }, false)).toBe(true);
  });
});

/*
 * INCLUDE is how a project's files become one program, and the build never
 * said where a file is to be found: every INCLUDE was an error, in a project
 * or out of one.
 */
describe("INCLUDE, in a project", () => {
  /** A project with these files beside its main file, and the main file in the editor. */
  function project(main: string, files: Record<string, string> = {}, name = "Blinker") {
    const projects = useProjectStore.getState();
    const id = projects.createProject(name, "trs80-model1");
    for (const [file, text] of Object.entries(files)) projects.addFile(id, file, text);
    const editor = useEditorStore.getState();
    editor.setEditorMode("assembly");
    editor.setLoadAddress("");
    editor.replaceSource(main, { fileName: "main.asm", projectFile: { projectId: id, name: "main.asm" } });
    useToastStore.setState({ toasts: [] });
    return id;
  }
  const built = () => {
    const { worker, segments } = recordingWorker();
    const ok = buildAndLoad({ worker, machineConfig: noMachine }, false);
    return { ok, bytes: segments[0]?.flatMap((segment) => [...segment.bytes]) ?? null };
  };
  const problems = () => useEditorStore.getState().errors.map((error) => `${error.line}: ${error.message}`);

  it("reads the file from the project the open file belongs to", () => {
    project('.ORG 0x4000\n  INCLUDE "utils.asm"\n  RET\n', { "utils.asm": "DELAY:\n  NOP\n  NOP\n" });

    expect(built()).toEqual({ ok: true, bytes: [0x00, 0x00, 0xc9] });
    expect(problems()).toEqual([]);
  });

  it("reads it from that project, not from another that has a file of the name", () => {
    project(".ORG 0x4000\n  NOP\n", { "utils.asm": "  HALT\n" }, "Other");
    project('.ORG 0x4000\n  INCLUDE "utils.asm"\n', { "utils.asm": "  RET\n" });

    expect(built()).toEqual({ ok: true, bytes: [0xc9] });
  });

  it("gives an included file the build's variables, as the main file has them", () => {
    project('  INCLUDE "origin.asm"\n  NOP\n', { "origin.asm": ".ORG {$ORG}\n" });
    useEditorStore.getState().setLoadAddress("0x5000");
    const { worker, segments } = recordingWorker();

    expect(buildAndLoad({ worker, machineConfig: noMachine }, false)).toBe(true);

    expect(segments[0].map((segment) => segment.address)).toEqual([0x5000]);
  });

  it("reads each file once in a build, however often it is included", () => {
    project('.ORG 0x4000\n  INCLUDE "utils.asm"\n  INCLUDE "utils.asm"\n  INCLUDE "utils.asm"\n', { "utils.asm": "  NOP\n" });
    const reads = jest.spyOn(useProjectStore.getState(), "getFileContent");

    expect(built()).toEqual({ ok: true, bytes: [0x00, 0x00, 0x00] });

    expect(reads.mock.calls.map((call) => call[1])).toEqual(["utils.asm"]);
    reads.mockRestore();
  });

  it("names a file the project does not have, on the line that asked for it", () => {
    project('.ORG 0x4000\n  INCLUDE "nope.asm"\n  RET\n');

    expect(built()).toEqual({ ok: false, bytes: null });
    expect(problems()).toEqual(["2: File not found: nope.asm"]);
  });

  it("is not read outside a project, and says what it needs", () => {
    assembly('.ORG 0x4000\n  INCLUDE "utils.asm"\n  RET\n');

    expect(built().ok).toBe(false);
    expect(problems()).toEqual(["2: INCLUDE was not read. It needs a file name in quotes, first on its line, and a project that holds the file."]);
  });
});

describe("building a BASIC program", () => {
  function basic(source: string) {
    const editor = useEditorStore.getState();
    editor.setEditorMode("basic");
    editor.setBasicSource(source);
    useToastStore.setState({ toasts: [] });
  }

  it("says nothing was built on a machine with no BASIC, and sends the machine nothing", () => {
    basic('10 PRINT "HI"\n');
    useEditorStore.setState({ basicDialect: null });
    const { worker, calls } = recordingWorker();

    expect(buildAndLoad({ worker, machineConfig: noMachine }, true)).toBe(false);

    expect(calls).toEqual([]);
    expect(toasts()).toEqual(["error: Nothing was built: this machine has no BASIC, or it is still loading."]);
    expect(useEditorStore.getState().assembling).toBe(false);
  });

  it("loads the compiled program without running it, after the reset when one was asked for", () => {
    basic('10 PRINT "HI"\n20 END\n');
    useEditorStore.setState({ basicDialect: "trs80-l2" });
    const { worker, calls, commands } = recordingWorker();

    expect(buildAndLoad({ worker, machineConfig: noMachine }, true)).toBe(true);

    expect(calls).toEqual(["reset", "loadBasicProgram", "readMemory", "refreshDebugInfo"]);
    const load = commands.find((command) => command.type === "loadBasicProgram")!;
    const compiled = useEditorStore.getState().basicCompileResult!;
    expect(load.autoRun).toBe(false);
    expect(load.address).toBe(compiled.loadAddress);
    expect(new Uint8Array(load.binary as ArrayBuffer).length).toBe(compiled.binary.length);
    expect(useDebuggerStore.getState().basicSourceMap).toBe(compiled.sourceMap);
    expect(compiled.binary.length).toBeGreaterThan(1);
    expect(toasts()).toEqual([`success: BASIC compiled (${compiled.binary.length} bytes)`]);
    expect(useEditorStore.getState().assembling).toBe(false);
  });

  it("counts the errors and loads nothing when the program does not compile", () => {
    basic("PRINT\n");
    useEditorStore.setState({ basicDialect: "trs80-l2" });
    const { worker, calls } = recordingWorker();

    expect(buildAndLoad({ worker, machineConfig: noMachine }, true)).toBe(false);

    expect(calls).toEqual([]);
    const errors = useEditorStore.getState().basicCompileResult!.errors.filter((error) => error.severity === "error");
    expect(errors.length).toBeGreaterThan(0);
    expect(toasts()).toEqual([`error: BASIC: ${errors.length} error${errors.length === 1 ? "" : "s"}`]);
  });
});
