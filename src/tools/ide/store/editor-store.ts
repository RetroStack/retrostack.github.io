import { create } from "zustand";
import { isCpuType, type CpuType, type MachineConfig, type ProgramFormat } from "@/tools/ide/lib/types/machine-config";
import type { SyntaxVariant, AssemblerResult, AssemblerError } from "@/tools/ide/lib/types/assembler";
import type { BasicCompileResult, BasicError } from "@/tools/ide/lib/types/basic";
import { loadMachineConfig, getMachineIds } from "@/tools/ide/lib/machine-manifest";
import { registerAllCpus } from "@/tools/ide/lib/cpu/register-all";
import { getCpu, hasCpu } from "@/tools/ide/lib/cpu/registry";
import {
  loadSettings,
  loadSource,
  loadBasicSource,
  saveBasicSource,
  saveSource,
  type StoredSettings,
} from "@/tools/ide/lib/persistence";
import { STORAGE_OK, type StorageResult } from "@/core/lib/storage/storageErrors";
import { reportStorageFailure, storageFailureText } from "@/tools/ide/lib/storage-report";
import { type ShareData, DAMAGED_SHARE_LINK, readShareFromUrl } from "@/tools/ide/lib/url-share";
import { useProjectStore } from "@/tools/ide/store/project-store";
import { useToastStore } from "@/tools/ide/store/toast-store";
import { errorMessage } from "@/core/lib/errors";

export type EditorMode = "assembly" | "basic";

/** One file of one project. */
export interface ProjectFileRef {
  projectId: string;
  name: string;
}

/**
 * Store the assembly buffer where it belongs: in the project file it was
 * opened from, or as the machine's own program.
 *
 * The one place that decides, for the flush and for auto-save alike. Without
 * it a project file's edits were saved over the machine's program and never
 * reached the project.
 */
export function saveAssemblyBuffer(
  target: { machineId: string; projectFile: ProjectFileRef | null },
  source: string,
): StorageResult {
  return target.projectFile
    ? useProjectStore.getState().updateFileContent(target.projectFile.projectId, target.projectFile.name, source)
    : saveSource(target.machineId, source);
}

/** What a machine with nothing saved starts with: nothing a user wrote. */
export const WELCOME_SOURCE = "; Welcome to Retro Assembly IDE\n\n";
export const WELCOME_BASIC_SOURCE = '10 REM Welcome to BASIC\n20 PRINT "HELLO WORLD"\n30 END\n';
const DEFAULT_MACHINE = "trs80-model1";

interface EditorState {
  // Assembly editor state
  source: string;
  cpu: CpuType;
  /** The kind of file the loaded machine's programs are: what a built one is downloaded as unless another is asked for. */
  programFormat: ProgramFormat;
  syntaxVariant: SyntaxVariant;
  machineId: string;
  /** BASIC dialect of the bound machine config; null when it has none or is not bound yet */
  basicDialect: string | null;
  assemblyResult: AssemblerResult | null;
  errors: AssemblerError[];
  assembling: boolean;
  dirty: boolean;
  fileName: string | null;
  /**
   * The project file the assembly buffer holds. Null when it is the machine's
   * own program, which is what every way of loading something else makes it.
   */
  projectFile: ProjectFileRef | null;
  /**
   * How many times another program has been put in the assembly buffer: by a
   * machine, an example, a file, a link or a project. Typing does not count.
   * What belongs to the program in the buffer, such as the file in Files it
   * was opened from, belongs to it only while this stays as it was.
   */
  sourcesReplaced: number;
  loadAddress: string;

  /**
   * False until hydrate() has read persisted state. Nothing may write to storage while
   * this is false — that guarantee, not effect ordering, is what stops the auto-save
   * effects from overwriting the user's stored settings with defaults on mount.
   */
  hydrated: boolean;

  // Editor preferences
  autoAssemble: boolean;

  // BASIC editor state
  editorMode: EditorMode;
  basicSource: string;
  basicCompileResult: BasicCompileResult | null;
  basicErrors: BasicError[];
  basicDirty: boolean;
  basicLog: string[];

  // Document lifecycle
  hydrate: () => void;
  /**
   * Write whatever of the two buffers has not been written yet, each under
   * the machine it belongs to. Everything that replaces a buffer or leaves a
   * machine calls this first: auto-save trails typing by half a second, and a
   * replacement cancels the write it was about to make.
   */
  flushOutgoing: () => StorageResult;
  /** Take what the editor needs from the loaded machine config; the page calls it per load. */
  bindToMachineConfig: (config: MachineConfig) => void;
  switchMachine: (id: string, cpu: CpuType, syntax: SyntaxVariant) => boolean;
  /**
   * Put a program in the assembly buffer. With `machineId`, on that machine:
   * the editor arrives there first, as it does for a saved program, where the
   * build has such a machine.
   */
  replaceSource: (source: string, opts?: { fileName?: string | null; projectFile?: ProjectFileRef | null; machineId?: string }) => void;
  /** The file the editor held is gone: show the machine's own program again. Writes nothing. */
  closeProjectFile: () => void;
  replaceBasicSource: (source: string) => void;
  /**
   * Open a saved program in the buffer for its mode, and make that the mode.
   * False, with a toast, when the file names a machine this build does not ship.
   */
  openNamedSource: (name: string, source: string, machineId: string, mode?: EditorMode) => boolean;
  applyShare: (data: ShareData) => boolean;
  /**
   * Read a `#share=` payload out of the address bar and apply it.
   *
   * Split out of `hydrate` so it can also run on `hashchange`. Pasting a share
   * link into a tab that already had the IDE open did nothing at all: `hydrate`
   * runs once and returns early on `hydrated`, and nothing listened for the hash
   * changing. A new tab worked, which is what made it look like the feature was
   * fine.
   */
  applyShareFromUrl: () => boolean;
  markSaved: () => void;
  markBasicSaved: () => void;

  // Assembly actions
  setSource: (source: string) => void;
  setSyntaxVariant: (variant: SyntaxVariant) => void;
  setMachineId: (id: string) => void;
  setAssemblyResult: (result: AssemblerResult) => void;
  setAssembling: (assembling: boolean) => void;
  setLoadAddress: (address: string) => void;
  setDefaultLoadAddress: (address: string) => void;
  setFileName: (name: string | null) => void;
  saveFile: (name: string) => void;
  loadFile: (name: string, source: string) => void;
  loadExample: (machineId: string) => void;

  // BASIC actions
  setAutoAssemble: (enabled: boolean) => void;
  setEditorMode: (mode: EditorMode) => void;
  setBasicSource: (source: string) => void;
  setBasicCompileResult: (result: BasicCompileResult) => void;
  appendBasicLog: (msg: string) => void;
  clearBasicLog: () => void;
}

/** Stored ids come from localStorage and share URLs; neither is trustworthy. */
function isKnownMachine(id: unknown): id is string {
  return typeof id === "string" && getMachineIds().includes(id);
}

function validSettings(s: StoredSettings | null): StoredSettings | null {
  if (!s || !isKnownMachine(s.machineId)) return null;
  return s;
}

/** Is `syntax` one of `cpu`'s syntax profiles? Read from the CPU definitions, not a list. */
function isSyntaxFor(cpu: CpuType, syntax: unknown): syntax is SyntaxVariant {
  registerAllCpus(); // idempotent; hydrate() may run before any component registered them
  return (
    typeof syntax === "string" &&
    hasCpu(cpu) &&
    getCpu(cpu).syntaxProfiles.some((p) => p.variant === syntax)
  );
}

/**
 * A stored or shared (cpu, syntax) pair, if it is self-consistent. Whether the cpu is the
 * machine's is settled by bindToMachineConfig once the config — async — has loaded.
 */
function validPair(cpu: unknown, syntax: unknown): { cpu: CpuType; syntaxVariant: SyntaxVariant } | null {
  return isCpuType(cpu) && isSyntaxFor(cpu, syntax) ? { cpu, syntaxVariant: syntax } : null;
}

/**
 * The BASIC buffer a machine starts with: its own stored program, or the
 * welcome text. Never the previous machine's - that program would then be
 * saved under this machine's key by the first edit.
 */
function basicFor(machineId: string): Pick<EditorState, "basicSource" | "basicDirty" | "basicCompileResult" | "basicErrors"> {
  return {
    basicSource: loadBasicSource(machineId) ?? WELCOME_BASIC_SOURCE,
    basicDirty: false,
    basicCompileResult: null,
    basicErrors: [],
  };
}

/**
 * The state for the machine a saved program or a share link is for.
 *
 * Staying on the same machine changes nothing here - in particular not the
 * BASIC dialect, which only a machine change binds again. Arriving at one
 * brings that machine's own two programs: whichever of them the opened
 * program then replaces, the other is never the previous machine's.
 */
function arriveAt(machineId: string, s: EditorState): Partial<EditorState> {
  // Before hydrate nothing stored has been read, so a link the page opens on
  // arrives at its machine even when that is the default one.
  if (machineId === s.machineId && s.hydrated) return {};
  return {
    machineId,
    basicDialect: null,
    source: loadSource(machineId) ?? WELCOME_SOURCE,
    fileName: null,
    projectFile: null,
    dirty: false,
    assemblyResult: null,
    errors: [],
    ...basicFor(machineId),
  };
}

/** A program put in the buffer for its mode. Only the assembly buffer carries a name. */
function openedIn(mode: EditorMode, text: string, name: string): Partial<EditorState> {
  return mode === "basic"
    ? { basicSource: text, basicDirty: false, basicCompileResult: null, basicErrors: [] }
    : { source: text, fileName: name, projectFile: null, dirty: false, assemblyResult: null, errors: [] };
}

/** Load the first example for a machine and install it, if the user has not moved on. */
function loadExampleInto(
  machineId: string,
  set: (partial: Partial<EditorState>) => void,
  get: () => EditorState,
): void {
  void loadMachineConfig(machineId)
    .then((config) => {
      const example = config?.examples?.[0];
      if (!example) return;
      // The user may have switched again while this resolved.
      if (get().machineId !== machineId) return;
      const source = Array.isArray(example.source)
        ? example.source.join("\n")
        : example.source;
      reportStorageFailure(get().flushOutgoing(), "the current program");
      set({ source, dirty: false, assemblyResult: null, errors: [], fileName: null, projectFile: null });
    })
    .catch((e) => {
      // The editor keeps whatever placeholder switchMachine already set.
      useToastStore.getState().addToast(`Could not load the example for ${machineId}: ${errorMessage(e)}`, "error");
    });
}

type Write = (write: Partial<EditorState> | ((s: EditorState) => Partial<EditorState>)) => void;

/**
 * Every write of the assembly buffer but typing puts another program in it,
 * and is counted here, in the one place they all pass. A way of replacing the
 * buffer added later is counted without being told to.
 */
const countingReplacements =
  (put: Write, get: () => EditorState): Write =>
  (write) =>
    put(typeof write !== "function" && "source" in write ? { ...write, sourcesReplaced: get().sourcesReplaced + 1 } : write);

/** The store's state and actions. `set` counts a replaced program; `put` is the store's own write, for typing. */
const editorState = (set: Write, put: Write, get: () => EditorState): EditorState => ({
  source: WELCOME_SOURCE,
  cpu: "z80",
  programFormat: "bin",
  syntaxVariant: "z80-zilog",
  machineId: DEFAULT_MACHINE,
  basicDialect: null,
  assemblyResult: null,
  errors: [],
  assembling: false,
  dirty: false,
  fileName: null,
  projectFile: null,
  sourcesReplaced: 0,
  loadAddress: "0x4000",

  hydrated: false,

  autoAssemble: false,

  editorMode: "assembly",
  basicSource: WELCOME_BASIC_SOURCE,
  basicCompileResult: null,
  basicErrors: [],
  basicDirty: false,
  basicLog: [],

  // --- Document lifecycle -------------------------------------------------

  hydrate: () => {
    if (get().hydrated) return;

    if (get().applyShareFromUrl()) {
      set({ hydrated: true });
      return;
    }

    const settings = validSettings(loadSettings());
    if (!settings) {
      set({ hydrated: true });
      return;
    }

    const stored = loadSource(settings.machineId);
    const storedBasic = loadBasicSource(settings.machineId);

    // One set(): never render a frame where machineId is new and source is still old.
    set({
      ...(validPair(settings.cpu, settings.syntaxVariant) ?? {}),
      machineId: settings.machineId,
      basicDialect: null,
      source: stored ?? WELCOME_SOURCE,
      ...(storedBasic !== null ? { basicSource: storedBasic } : {}),
      dirty: false,
      basicDirty: false,
      assemblyResult: null,
      errors: [],
      hydrated: true,
    });
  },

  flushOutgoing: () => {
    const s = get();
    // Nothing may be written before hydrate() has read what is stored.
    if (!s.hydrated) return STORAGE_OK;
    if (s.dirty) {
      const result = saveAssemblyBuffer(s, s.source);
      if (!result.ok) return result;
      set({ dirty: false });
    }
    if (s.basicDirty) {
      const result = saveBasicSource(s.machineId, s.basicSource);
      if (!result.ok) return result;
      set({ basicDirty: false });
    }
    return STORAGE_OK;
  },

  /**
   * The single owner of the buffer↔machine binding: flush the outgoing documents, then
   * load the incoming ones, in one synchronous step. Returns false if the switch was
   * abandoned because an outgoing program could not be saved.
   */
  switchMachine: (id, cpu, syntax) => {
    const s = get();
    if (s.machineId === id) {
      set({ cpu, syntaxVariant: syntax });
      return true;
    }

    // 1. Flush, both buffers. Synchronous, so there is no window in which the debounce
    //    could write an outgoing program under the incoming machine's key.
    const flushed = get().flushOutgoing();
    if (!flushed.ok) {
      // Never trade a write failure for silent loss — stay put and say so: in
      // one toast, and each time, since each is the answer to a switch that
      // was asked for. Two said it between them, the reason only the first time.
      useToastStore.getState().addToast(storageFailureText(flushed, "the current program", { so: "the machine was not switched" }), "error");
      return false;
    }

    // 2. Load the target's own documents.
    const stored = loadSource(id);

    set({
      machineId: id,
      basicDialect: null,
      cpu,
      syntaxVariant: syntax,
      source: stored ?? WELCOME_SOURCE,
      ...basicFor(id),
      dirty: false,
      assemblyResult: null,
      errors: [],
      fileName: null,
      projectFile: null,
    });

    // 3. Nothing stored for this machine — fall back to its first example. Deliberately
    //    not the outgoing buffer: carrying that across is the cross-contamination this
    //    method exists to remove.
    if (stored === null) loadExampleInto(id, set, get);

    return true;
  },

  replaceSource: (source, opts) => {
    // What was typed into the buffer being replaced is written first. If that
    // fails it is reported, and the replacement the user asked for still happens.
    reportStorageFailure(get().flushOutgoing(), "the current program");
    set({
      ...(isKnownMachine(opts?.machineId) ? arriveAt(opts.machineId, get()) : {}),
      source,
      dirty: false,
      assemblyResult: null,
      errors: [],
      ...(opts && "fileName" in opts ? { fileName: opts.fileName ?? null } : {}),
      // Whatever replaces the buffer, it is a project file only if the caller says which.
      projectFile: opts?.projectFile ?? null,
    });
  },

  closeProjectFile: () => {
    const s = get();
    if (!s.projectFile) return;
    set({
      source: loadSource(s.machineId) ?? WELCOME_SOURCE,
      fileName: null,
      projectFile: null,
      dirty: false,
      assemblyResult: null,
      errors: [],
    });
  },

  replaceBasicSource: (source) => {
    reportStorageFailure(get().flushOutgoing(), "your BASIC program");
    set({ basicSource: source, basicDirty: false, basicCompileResult: null, basicErrors: [] });
  },

  openNamedSource: (name, source, machineId, mode = "assembly") => {
    if (!isKnownMachine(machineId)) {
      useToastStore
        .getState()
        .addToast(`"${name}" was saved for a machine this build does not have ("${machineId}").`, "error");
      return false;
    }
    reportStorageFailure(get().flushOutgoing(), "the current program");
    set({ ...arriveAt(machineId, get()), ...openedIn(mode, source, name), editorMode: mode });
    return true;
  },

  applyShareFromUrl: () => {
    const reading = readShareFromUrl();
    if (reading.kind === "none") return false;
    if (reading.kind === "damaged") {
      // Said, and the hash left where it is, as for a link to an unknown
      // machine below: it is what there is to look at, mend or ask for again.
      // Unsaid, the page opened on the program from before as if no link had
      // been followed.
      useToastStore.getState().addToast(`${DAMAGED_SHARE_LINK} Your program is unchanged.`, "error");
      return false;
    }

    const applied = get().applyShare(reading.data);

    // Clear the hash only once the payload has actually been taken. This used to
    // run first, so a link naming an unknown machine reported the error and then
    // erased the evidence — the user could not read the link, correct it or
    // share it on, and a refresh silently did nothing.
    if (applied) {
      window.history.replaceState(null, "", window.location.pathname);
    }
    return applied;
  },

  applyShare: (data) => {
    if (!isKnownMachine(data.machineId)) {
      useToastStore
        .getState()
        .addToast(`Shared link names an unknown machine ("${data.machineId}").`, "error");
      return false;
    }
    reportStorageFailure(get().flushOutgoing(), "the current program");
    const basic = data.mode === "basic" && data.basicSource !== undefined;
    set({
      ...arriveAt(data.machineId, get()),
      ...(basic ? openedIn("basic", data.basicSource ?? "", "shared") : openedIn("assembly", data.source, "shared")),
      ...(basic ? {} : (validPair(data.cpu, data.syntax) ?? {})),
      editorMode: basic ? "basic" : "assembly",
    });
    useToastStore
      .getState()
      .addToast("Loaded the shared program. Editing it will replace the program you had for this machine.", "info");
    return true;
  },

  markSaved: () => set({ dirty: false }),
  markBasicSaved: () => set({ basicDirty: false }),

  // --- Assembly actions ---------------------------------------------------

  /** The only setter that marks the buffer dirty. Its sole caller is the editor's onChange. */
  // Typing: the program is the one that was there, edited. Not counted as another.
  setSource: (source) => put({ source, dirty: true }),
  setSyntaxVariant: (variant) => set({ syntaxVariant: variant }),
  setMachineId: (id) => set({ machineId: id, basicDialect: null }),

  bindToMachineConfig: (config) => {
    // The config import is async; one for a machine the editor has already left loses.
    if (get().machineId !== config.id) return;
    const { cpu, syntaxVariant } = get();
    // The machine's cpu is not negotiable; the syntax variant is, within that cpu's profiles.
    const keepSyntax = cpu === config.cpu && isSyntaxFor(config.cpu, syntaxVariant);
    set({
      basicDialect: config.basicDialect ?? null,
      cpu: config.cpu,
      syntaxVariant: keepSyntax ? syntaxVariant : config.defaultSyntax,
    });
  },
  // Deliberately does NOT clear `dirty`. It used to, which cancelled the pending
  // auto-save timer (the effect early-returns when !dirty and its cleanup clears the
  // timer), so edits made shortly before an assemble were never written.
  setAssemblyResult: (result) =>
    set({ assemblyResult: result, errors: result.errors, assembling: false }),
  setAssembling: (assembling) => set({ assembling }),
  setLoadAddress: (address) => set({ loadAddress: address }),
  setDefaultLoadAddress: (address) => set({ loadAddress: address }),
  setFileName: (name) => set({ fileName: name }),
  /**
   * The program was stored under a name. That is a copy: the buffer is written
   * where it belongs as well, since clearing `dirty` alone cancelled the
   * auto-save that was about to do it. A project file keeps its own name.
   */
  saveFile: (name) => {
    reportStorageFailure(get().flushOutgoing(), "your program");
    if (!get().projectFile) set({ fileName: name });
  },
  loadFile: (name, source) => get().replaceSource(source, { fileName: name }),
  loadExample: (machineId) => loadExampleInto(machineId, set, get),

  // --- BASIC actions ------------------------------------------------------

  setAutoAssemble: (autoAssemble) => set({ autoAssemble }),
  setEditorMode: (mode) => set({ editorMode: mode }),
  setBasicSource: (source) => set({ basicSource: source, basicDirty: true }),
  setBasicCompileResult: (result) =>
    set({ basicCompileResult: result, basicErrors: result.errors }),
  appendBasicLog: (msg) => set((s) => ({ basicLog: [...s.basicLog.slice(-999), msg] })),
  clearBasicLog: () => set({ basicLog: [] }),
});

export const useEditorStore = create<EditorState>((put, get) => editorState(countingReplacements(put, get), put, get));
