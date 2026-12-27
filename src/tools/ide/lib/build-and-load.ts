/**
 * Build and load: assemble or compile what the editor holds and put it in the
 * machine. The Assemble button, Run, Build & Run and the agent's build tool all
 * come through here.
 */
import { assemble } from "@/tools/ide/lib/assembler-service";
import { lineAddresses } from "@/tools/ide/lib/breakpoint-lines";
import { relocateSegments } from "@/tools/ide/lib/core/assembler/segments";
import { compileBasic } from "@/tools/ide/lib/core/basic/basic-compiler";
import { getDialect } from "@/tools/ide/lib/core/basic/dialects";
import type { EmulatorSession } from "@/tools/ide/lib/emulator-session";
import { loadedElsewhere, notALoadAddress, pastProgramRoom, resolveLoadAddress } from "@/tools/ide/lib/load-address";
import { buildMacroVars, expandMacros } from "@/tools/ide/lib/macro-expand";
import type { AssemblerResult } from "@/tools/ide/lib/types/assembler";
import type { MachineConfig } from "@/tools/ide/lib/types/machine-config";
import { useDebuggerStore } from "@/tools/ide/store/debugger-store";
import { useEditorStore } from "@/tools/ide/store/editor-store";
import { useProjectStore } from "@/tools/ide/store/project-store";
import { formatCount } from "@/core/lib/utils/formatting";
import { useToastStore, type ToastType } from "@/tools/ide/store/toast-store";

/** What a build needs of the emulator: commands sent, and a program's segments loaded. */
export type BuildWorker = Pick<EmulatorSession, "send" | "loadSegments">;

export interface BuildTarget {
  worker: BuildWorker;
  /** The loaded machine, asked for when the build runs: it may have changed since the caller was made. */
  machineConfig: () => MachineConfig | null;
}

/**
 * Assemble (or compile) the current buffer and push the result into the worker.
 *
 * `resetFirst` resets the machine AFTER a successful build and BEFORE the program is
 * loaded. Order matters: machine.reset() clears RAM, so Build & Run used to load the
 * program and then immediately erase it, starting the CPU on an empty machine. Doing it
 * here rather than in the caller also means a failed build resets nothing.
 *
 * Returns whether the build succeeded, so callers can decide whether to start.
 *
 * Everything it builds from is read when it runs, not when its caller was created: the
 * source, syntax and load address from the editor store and the machine through
 * `target.machineConfig`. A build called straight after the source or machine changed -
 * in the same tick, as an agent does - would otherwise assemble what the last render saw.
 */
export function buildAndLoad(target: BuildTarget, resetFirst: boolean, { quiet = false }: { quiet?: boolean } = {}): boolean {
  /**
   * The build's word, in a toast: the latest build's in place of the one
   * before, and none at all from a build nobody asked for. Auto-assemble
   * builds a second after each edit, and every pause in a line not yet
   * finished left an error toast that stayed. The Problems panel has the
   * result either way.
   */
  const say = (message: string, type: ToastType, key = "build") => {
    if (!quiet) useToastStore.getState().addToast(message, type, { key });
  };
  const editorState = useEditorStore.getState();
  const { source, syntaxVariant } = editorState;

  if (editorState.editorMode === "basic") {
    // --- BASIC compilation path ---
    editorState.setAssembling(true);
    const dialect = editorState.basicDialect ? getDialect(editorState.basicDialect) : undefined;
    if (!dialect) {
      editorState.setAssembling(false);
      // Reached in the moment between a machine switch and its config
      // arriving, or on a machine with no BASIC. It used to return in silence.
      say("Nothing was built: this machine has no BASIC, or it is still loading.", "error");
      return false;
    }
    const result = compileBasic(editorState.basicSource, dialect.id);
    editorState.setBasicCompileResult(result);
    editorState.setAssembling(false);

    if (!result.success) {
      say(`BASIC: ${formatCount(result.errors.filter((e) => e.severity === "error").length, "error")}`, "error");
    } else if (result.binary.length === 0) {
      // A success with nothing in it loads nothing. It used to say nothing too.
      say("BASIC compiled, but the program is empty, so nothing was loaded.", "info");
    }

    if (result.success && result.binary.length > 0) {
      say(`BASIC compiled (${formatCount(result.binary.length, "byte")})`, "success");
      // Store BASIC source map for debugging
      useDebuggerStore.getState().setBasicSourceMap(result.sourceMap);

      if (resetFirst) target.worker.send({ type: "reset" });
      target.worker.send({
        type: "loadBasicProgram",
        binary: result.binary.buffer as ArrayBuffer,
        address: result.loadAddress,
        patches: result.systemPatches,
        autoRun: false,
      });

      // Refresh debug panels
      const dbg = useDebuggerStore.getState();
      target.worker.send({
        type: "readMemory",
        address: dbg.memoryViewAddress,
        length: dbg.memoryViewSize,
        space: dbg.activeAddressSpace,
      });
      target.worker.send({ type: "refreshDebugInfo" });
    }
    return result.success;
  } else {
    // --- Assembly compilation path ---
    // A load address that is not a number stops the build. It used to be
    // dropped without a word, and the program went in at its origin - or,
    // for one that began with digits, at whatever those digits were.
    if (resolveLoadAddress(editorState.loadAddress, 0) === null) {
      const message = notALoadAddress(editorState.loadAddress);
      editorState.setAssemblyResult({
        success: false,
        binary: new Uint8Array(0),
        origin: 0,
        segments: [],
        sourceMap: [],
        symbols: new Map(),
        errors: [{ message, line: 0, severity: "error" }],
        cpu: editorState.cpu,
      });
      say(message, "error");
      return false;
    }
    editorState.setAssembling(true);
    const vars = buildMacroVars(editorState.loadAddress, target.machineConfig());
    const expandedSource = expandMacros(source, vars);
    // INCLUDE reads from the project the open file belongs to, with the build's
    // variables in what it reads. Outside a project there is nowhere to read from.
    // A file is read once in a build, however often it is included.
    const { projectFile } = editorState;
    const read = new Map<string, string | null>();
    const included = (name: string): string | null => {
      let text = read.get(name);
      if (text === undefined) {
        const stored = useProjectStore.getState().getFileContent(projectFile!.projectId, name);
        text = stored === null ? null : expandMacros(stored, vars);
        read.set(name, text);
      }
      return text;
    };
    const assembled = assemble(expandedSource, syntaxVariant, projectFile ? { fileResolver: included } : undefined);
    const effectiveAddress = resolveLoadAddress(editorState.loadAddress, assembled.origin) ?? assembled.origin;
    // Loaded anywhere but at its origin, the program is moved whole and nothing
    // inside it is. That is a warning of the build: in Problems, and in what an
    // agent reads of it, as well as said once here.
    const elsewhere =
      assembled.success && assembled.binary.length > 0 && effectiveAddress !== assembled.origin
        ? loadedElsewhere(assembled.origin, effectiveAddress)
        : null;
    // Each segment at its own address. A load address other than the origin moves them all alike.
    const segments = relocateSegments(assembled.segments, assembled.origin, effectiveAddress);
    // A program that runs past the room the machine has for one is not loaded:
    // what lay past it was written to nothing, or into the chips that are
    // there, and the build said "Assembled". It is an error of the build.
    const past = assembled.success && assembled.binary.length > 0 ? pastProgramRoom(segments, target.machineConfig()) : null;
    const said: AssemblerResult["errors"] = [
      ...(elsewhere ? [{ message: elsewhere, line: 0, severity: "warning" as const }] : []),
      ...(past ? [{ message: past, line: 0, severity: "error" as const }] : []),
    ];
    const result: AssemblerResult = said.length > 0 ? { ...assembled, success: assembled.success && !past, errors: [...assembled.errors, ...said] } : assembled;
    editorState.setAssemblyResult(result);

    if (past) {
      say(past, "error");
    } else if (!result.success) {
      // Errors only: the count used to take the warnings in with them.
      say(`Assembly: ${formatCount(result.errors.filter((e) => e.severity === "error").length, "error")}`, "error");
    } else if (result.binary.length === 0) {
      // Constants and comments only: a success with no bytes, and nothing to load. It used to say nothing.
      say("Assembled, but the program has no bytes, so nothing was loaded.", "info");
    }

    if (result.success && result.binary.length > 0) {
      // A warning is something that assembled, and not as written: say there are some, the Problems panel has them.
      const warnings = result.errors.filter((e) => e.severity === "warning").length;
      say(`Assembled (${formatCount(result.binary.length, "byte")})${warnings > 0 ? `, ${formatCount(warnings, "warning")}` : ""}`, "success");
      // Beside the build's word, not in its place.
      if (elsewhere) say(elsewhere, "info", "build-elsewhere");
      if (resetFirst) target.worker.send({ type: "reset" });
      target.worker.loadSegments(segments);

      // Refresh memory panel and disassembly to reflect newly loaded program
      const dbg = useDebuggerStore.getState();
      target.worker.send({
        type: "readMemory",
        address: dbg.memoryViewAddress,
        length: dbg.memoryViewSize,
        space: dbg.activeAddressSpace,
      });
      target.worker.send({ type: "refreshDebugInfo" });

      // Re-resolve breakpoint addresses from the new sourceMap
      useDebuggerStore.getState().resolveAddresses(lineAddresses(result.sourceMap));
    }
    return result.success;
  }
}
