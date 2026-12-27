/**
 * The IDE's program tools: the source, the machine, the build, examples
 * and the reference.
 *
 * @module tools/ide/views/useIdeProgramAgentTools
 */

import { useRef } from "react";
import { useAgentTools } from "@/core/agent/hooks/useAgentTools";
import { pageText, readFileArgument } from "@/core/agent/lib/files";
import { AgentToolError, type JsonValue } from "@/core/agent/lib/registry";
import { getFileSystem } from "@/core/vfs/lib/instance";
import { IDE_PROGRAM_SPECS } from "@/tools/ide/lib/agent/ide/specs";
import { isAssemblySource, NotAnAssemblySource } from "@/tools/ide/lib/use-source-file";
import { getCpu } from "@/tools/ide/lib/cpu/registry";
import { switchEditorMode } from "@/tools/ide/lib/editor-mode";
import { examplesFor } from "@/tools/ide/lib/examples";
import { findInstructions, getInstructionDocs } from "@/tools/ide/lib/instruction-docs";
import { getMachineManifest } from "@/tools/ide/lib/machine-manifest";
import { listSavedSources } from "@/tools/ide/lib/persistence";
import { getEnabledPeripherals } from "@/tools/ide/lib/peripherals";
import { speechHeldBack } from "@/tools/ide/lib/speech-activation";
import { cpuName, TUTORIALS, tutorialCpuName, tutorialFits } from "@/tools/ide/lib/tutorials";
import { peripheralRegistry } from "@/tools/ide/lib/core/peripheral-registry";
import { useActionsStore } from "@/tools/ide/store/actions-store";
import { useDebuggerStore } from "@/tools/ide/store/debugger-store";
import { useEditorStore, type EditorMode } from "@/tools/ide/store/editor-store";
import { useEmulatorStore } from "@/tools/ide/store/emulator-store";
import { useMachineOptionsStore } from "@/tools/ide/store/machine-options-store";
import { useProjectStore } from "@/tools/ide/store/project-store";
import { openSourceText, openTutorialStep, programText, sourceModeOf, sourceTextOf } from "@/tools/ide/lib/programs";
import { actUntil, expectAnswer, hex, loadedMachine, machineLoaded, modeFor, type IdeAgentState } from "@/tools/ide/views/ideAgentState";
import { useLatest } from "@/core/hooks/useLatest";

const MAX_ERRORS = 20;

/** The last build, as Output reports it. */
export function buildSummary(): JsonValue {
  const editor = useEditorStore.getState();
  if (editor.editorMode === "basic") {
    const result = editor.basicCompileResult;
    if (!result) return null;
    return {
      mode: "basic",
      ok: result.success,
      bytes: result.binary.length,
      loadAddress: hex(result.loadAddress),
      // As for assembly below: a warning does not stop a build, and is not counted as what did.
      errorCount: result.errors.filter((e) => e.severity === "error").length,
      warningCount: result.errors.filter((e) => e.severity === "warning").length,
      errors: result.errors.slice(0, MAX_ERRORS).map((e) => ({ line: e.line, severity: e.severity, message: e.message })),
    };
  }
  const result = editor.assemblyResult;
  if (!result) return null;
  return {
    mode: "assembly",
    ok: result.success,
    bytes: result.binary.length,
    origin: hex(result.origin),
    segments: result.segments.map((segment) => ({ address: hex(segment.address), bytes: segment.bytes.length })),
    loadAddress: editor.loadAddress,
    symbols: result.symbols.size,
    // A warning does not stop a build, so it is not counted as what did: `ok` with an error count read as a contradiction.
    errorCount: result.errors.filter((e) => e.severity === "error").length,
    warningCount: result.errors.filter((e) => e.severity === "warning").length,
    errors: result.errors.slice(0, MAX_ERRORS).map((e) => ({ line: e.line, severity: e.severity, message: e.message })),
  };
}

/** The registers worth reporting: numbers, flags and short number lists. */
function registers(cpuState: Record<string, unknown>): Record<string, JsonValue> {
  const out: Record<string, JsonValue> = {};
  for (const [name, value] of Object.entries(cpuState)) {
    if (typeof value === "number" || typeof value === "boolean" || typeof value === "string") out[name] = value;
    else if (Array.isArray(value) && value.length <= 64 && value.every((v) => typeof v === "number")) out[name] = value as number[];
  }
  return out;
}

/** The program after writing `text` over all of it, or over lines fromLine to toLine. */
function writtenProgram(current: string, text: string, fromLine: number | undefined, toLine: number | undefined): string {
  if (fromLine === undefined && toLine === undefined) return text;
  if (fromLine === undefined || toLine === undefined) throw new AgentToolError("invalid-input", "Give fromLine and toLine together.");
  const lines = current.split("\n");
  if (fromLine > lines.length + 1 || toLine < fromLine - 1 || toLine > lines.length) {
    throw new AgentToolError("invalid-input", `Lines run from 1 to ${lines.length}; fromLine ${fromLine} to toLine ${toLine} is not a range in them.`);
  }
  lines.splice(fromLine - 1, toLine - fromLine + 1, ...text.split("\n"));
  return lines.join("\n");
}

const machineName = (state: IdeAgentState) => state.machineConfig?.name ?? useEditorStore.getState().machineId;

export function useIdeProgramAgentTools(state: IdeAgentState): void {
  const hydrated = useEditorStore((s) => s.hydrated);
  const latest = useLatest(state);
  const disposable = (mode: EditorMode) => latest.current.programs.disposable(mode, latest.current.machineConfig);
  /**
   * The file calls the user was asked about, by their input. A file is read
   * between the question and the write, and the program it replaces can
   * become somebody's in that time. A call that was not asked looks again
   * before it writes, and one this does not hold is taken as not asked.
   */
  const askedAbout = useRef(new WeakSet<object>());
  /**
   * The programs a source file may replace. With a name in the call, the one
   * that name says, which is the name it is opened under. Named only by its
   * Files path, either: its name is the stored file's, not the path's text,
   * and is not known until the file is read.
   */
  const mayReplace = (file: { name?: string }): EditorMode[] => (file.name !== undefined ? [sourceModeOf(file.name)] : ["assembly", "basic"]);

  useAgentTools(
    IDE_PROGRAM_SPECS,
    {
      ide_get_state: () => {
        const s = latest.current;
        const editor = useEditorStore.getState();
        const emulator = useEmulatorStore.getState();
        const config = s.machineConfig;
        return {
          machine: {
            id: editor.machineId,
            name: machineName(s),
            cpu: editor.cpu,
            loaded: emulator.loadedMachineId === editor.machineId && config?.id === editor.machineId,
            display: config?.display?.type ?? null,
            keyboard: config?.keyboard?.type ?? null,
            hasBasic: editor.basicDialect !== null,
            hasSerial: emulator.hasSerial,
            hasCassette: emulator.hasCassette,
            hasDisk: emulator.hasDisk,
            audio: emulator.audioState,
            missingRoms: s.romsAsked,
            addressSpaces: useDebuggerStore.getState().addressSpaces.map((space) => space.id),
          },
          editor: {
            mode: editor.editorMode,
            syntax: editor.syntaxVariant,
            syntaxes: getCpu(editor.cpu).syntaxProfiles.map((profile) => profile.variant),
            loadAddress: editor.loadAddress,
            autoAssemble: editor.autoAssemble,
            fileName: editor.fileName,
            // The file in Files the assembly program belongs to, as the strip under the toolbar shows it.
            file: s.sourceFile.node ? { path: s.sourceFile.node.path, unsaved: s.sourceFile.unsaved } : null,
            unsaved: editor.editorMode === "basic" ? editor.basicDirty : editor.dirty,
            lines: programText(editor.editorMode).split("\n").length,
          },
          run: { state: emulator.runState, pc: emulator.pc === null ? null : hex(emulator.pc), cycles: emulator.totalCycles, clockHz: emulator.effectiveClockHz },
          registers: registers(emulator.cpuState),
          build: buildSummary(),
        };
      },

      ide_read_source: ({ mode, numbered, offset, limit }) => {
        const m = modeFor(mode);
        const text = programText(m);
        const lines = text.split("\n");
        const shown = numbered ? lines.map((line, i) => `${i + 1}: ${line}`).join("\n") : text;
        return { mode: m, lines: lines.length, ...pageText(shown, { offset, limit }) };
      },

      ide_write_source: {
        run: async (input, ctx) => {
          const { text, file, mode, fromLine, toLine } = input;
          if ((text === undefined) === (file === undefined)) throw new AgentToolError("invalid-input", "Give the program as text or as a file, one of the two.");
          if (file !== undefined) {
            if (mode !== undefined || fromLine !== undefined || toLine !== undefined) {
              throw new AgentToolError("invalid-input", "A file is opened whole, in the buffer its name says: give no mode and no lines with it.");
            }
            // Only an assembly source in Files is taken as the program's file. Any other file is opened as a
            // program that belongs to none: taken as the file, a save would write a program into somebody's document.
            const inFiles = file.path !== undefined && file.base64 === undefined && file.text === undefined ? (await getFileSystem()).stat(file.path) : null;
            if (inFiles && isAssemblySource(inFiles)) {
              const read = await latest.current.sourceFile.read(inFiles.path).catch((error: unknown) => {
                if (error instanceof NotAnAssemblySource) throw new AgentToolError("invalid-input", error.message);
                throw error;
              });
              if (!askedAbout.current.has(input) && !disposable("assembly")) {
                throw new AgentToolError("conflict", `The program "${read.node.name}" would replace has changed since this call was checked. Call again, and the user is asked first.`);
              }
              // As the strip's Open: the assembly buffer, shown, with the file as the program's.
              ctx.commit(() => latest.current.sourceFile.take(read));
              latest.current.programs.wrote("assembly", read.text);
              return { mode: "assembly", lines: read.text.split("\n").length, opened: file.name ?? read.node.name, file: read.node.path };
            }
            const { name, bytes } = await readFileArgument(file);
            const source = sourceTextOf(name, bytes);
            if (!source.ok) throw new AgentToolError("invalid-input", source.reason);
            // Looked at again, now that the file is read and its name known: nothing awaits between this and the write.
            if (!askedAbout.current.has(input) && !disposable(sourceModeOf(name))) {
              throw new AgentToolError("conflict", `The program "${name}" would replace has changed since this call was checked. Call again, and the user is asked first.`);
            }
            // As Open File does: the buffer the name says, shown, under the file's name.
            const opened = ctx.commit(() => openSourceText(name, source.text));
            latest.current.programs.wrote(opened, source.text);
            return { mode: opened, lines: source.text.split("\n").length, opened: name, file: null };
          }
          if (text === undefined) throw new AgentToolError("invalid-input", "Give the program as text or as a file, one of the two.");
          const m = modeFor(mode);
          const next = writtenProgram(programText(m), text, fromLine, toLine);
          // An insertion is the one write that asks nothing over a program
          // somebody wrote. That program stays theirs, with the new lines in it.
          const staysTheirs = fromLine !== undefined && toLine === fromLine - 1 && !disposable(m);
          const editor = useEditorStore.getState();
          if (m === "basic") editor.setBasicSource(next);
          else editor.setSource(next);
          if (!staysTheirs) latest.current.programs.wrote(m, next);
          return { mode: m, lines: next.split("\n").length };
        },
        // An insertion loses nothing; neither does writing over a program no one wrote. A
        // call that would fail is not put to the user.
        needsConfirm: (input) => {
          const { text, file, mode, fromLine, toLine } = input;
          // A file replaces the whole of a program, where the call is one that will be made at all.
          if (file !== undefined) {
            if (text !== undefined || mode !== undefined || fromLine !== undefined || toLine !== undefined) return false;
            const ask = mayReplace(file).some((program) => !disposable(program));
            if (ask) askedAbout.current.add(input);
            return ask;
          }
          if (text === undefined) return false;
          if (fromLine !== undefined && toLine === fromLine - 1) return false;
          try {
            const m = modeFor(mode);
            writtenProgram(programText(m), text, fromLine, toLine);
            return !disposable(m);
          } catch {
            return false;
          }
        },
      },

      ide_set_options: ({ syntax, loadAddress, mode, autoAssemble }) => {
        const editor = useEditorStore.getState();
        if (syntax !== undefined) {
          const syntaxes = getCpu(editor.cpu).syntaxProfiles.map((profile) => profile.variant as string);
          if (!syntaxes.includes(syntax)) throw new AgentToolError("invalid-input", `The ${editor.cpu} takes ${syntaxes.join(", ")}, not ${syntax}.`);
          editor.setSyntaxVariant(syntax as typeof editor.syntaxVariant);
        }
        if (loadAddress !== undefined) editor.setLoadAddress(loadAddress);
        if (mode !== undefined) switchEditorMode(modeFor(mode));
        if (autoAssemble !== undefined) editor.setAutoAssemble(autoAssemble);
        const now = useEditorStore.getState();
        return { syntax: now.syntaxVariant, loadAddress: now.loadAddress, mode: now.editorMode, autoAssemble: now.autoAssemble };
      },

      ide_switch_machine: async ({ machine }, ctx) => {
        const entry = (await getMachineManifest()).find((m) => m.id === machine);
        if (!entry) throw new AgentToolError("not-found", `There is no machine ${machine}.`);
        const switched = ctx.commit(() => useEditorStore.getState().switchMachine(entry.id, entry.cpu, entry.defaultSyntax));
        if (!switched) throw new AgentToolError("conflict", "The current program could not be saved, so the machine was not switched.");
        await machineLoaded(ctx, () => latest.current.machineConfig);
        return { machine: entry.id, name: entry.label, cpu: entry.cpu, missingRoms: useEmulatorStore.getState().missingRoms };
      },

      ide_build: async ({ run }, ctx) => {
        modeFor(undefined);
        loadedMachine(latest.current);
        const actions = useActionsStore.getState();
        const go = run ? actions.onBuildAndRun : actions.onAssemble;
        if (!go) throw new AgentToolError("conflict", "The IDE is still starting; try again.");
        let summary: { ok?: boolean } | null = null;
        const build = () => {
          go();
          summary = buildSummary() as { ok?: boolean } | null;
        };
        // Build & Run starts only a program that built; Assemble starts nothing.
        if (run) {
          await actUntil(ctx, "running", "the machine to start", build).catch((error: unknown) => {
            if (summary?.ok) throw error;
          });
        } else build();
        const runState = useEmulatorStore.getState().runState;
        // Build & Run set it going: its speech, if it has a voice, may be waiting for a click.
        return { ...(summary ?? {}), runState, ...(run && runState === "running" ? speechHeldBack(useEditorStore.getState().machineId) : null) };
      },

      ide_get_build: ({ part, offset, limit }) => {
        const editor = useEditorStore.getState();
        const basic = editor.editorMode === "basic";
        const result = basic ? editor.basicCompileResult : editor.assemblyResult;
        if (!result) throw new AgentToolError("conflict", "Nothing has been built yet; run ide_build first.");
        let text: string;
        if (part === "errors") {
          text = result.errors.map((e) => `${e.line}${e.col ? `:${e.col}` : ""} ${e.severity}: ${e.message}`).join("\n");
        } else if (part === "listing") {
          if (basic || !editor.assemblyResult?.listing) throw new AgentToolError("not-found", "Only an assembly build has a listing.");
          text = editor.assemblyResult.listing;
        } else {
          if (basic || !editor.assemblyResult) throw new AgentToolError("not-found", "Only an assembly build has symbols.");
          text = [...editor.assemblyResult.symbols]
            .sort((a, b) => a[1] - b[1])
            .map(([label, address]) => `${hex(address)} ${label}`)
            .join("\n");
        }
        return { part, ...pageText(text, { offset, limit }) };
      },

      ide_get_reference: async ({ kind, query }) => {
        const s = latest.current;
        const editor = useEditorStore.getState();
        switch (kind) {
          case "machines":
            return { current: editor.machineId, machines: (await getMachineManifest()).map(({ id, label, cpu }) => ({ id, name: label, cpu })) };
          case "examples": {
            const config = loadedMachine(s);
            const examples = examplesFor(config, editor.editorMode);
            return {
              mode: editor.editorMode,
              examples: examples.map((example, index) => ({ index, title: example.title, description: example.description ?? "", lines: example.source.split("\n").length })),
            };
          }
          case "configuration": {
            const config = loadedMachine(s);
            const bank = config.display?.characterRomBank;
            const enabled = getEnabledPeripherals(config.id);
            return {
              peripherals: peripheralRegistry.getForMachine(config.id).map((p) => ({ id: p.id, name: p.name, category: p.category, enabled: enabled.has(p.id) })),
              roms: config.roms
                .filter((rom) => rom.alternatives?.length)
                .map((rom) => ({ component: rom.componentId, own: rom.description, alternatives: rom.alternatives!.map((alt, index) => ({ index, description: alt.description })) })),
              charRom: bank
                ? {
                    choice: useMachineOptionsStore.getState().charRom ?? { mode: "default" },
                    toggles: (bank.toggles ?? []).map((t) => ({ bit: t.bit, label: t.label })),
                    named: (bank.named ?? []).map((n) => ({ slot: n.slot, description: n.description })),
                  }
                : null,
              lowercaseMod: config.display?.type === "video-ram" ? s.lowercaseMod : null,
            };
          }
          case "saved": {
            const projects = useProjectStore.getState();
            return {
              programs: listSavedSources(),
              projects: projects.projects.map((p) => ({
                name: p.name,
                machine: p.machineId,
                files: p.files.map((f) => f.name),
                active: p.id === projects.activeProjectId,
              })),
            };
          }
          case "states": {
            const answer = expectAnswer(await s.worker.request({ type: "listStates" }), "stateList");
            return { slots: answer.slots };
          }
          case "tutorials":
            return {
              tutorials: TUTORIALS.map((t) => ({
                id: t.id,
                title: t.title,
                cpu: t.cpu,
                // The machine it is written on, and whether the one in use can load its code.
                machine: t.machine,
                fits: tutorialFits(t, editor.cpu),
                steps: t.steps.map((step, index) => ({ index, title: step.title, text: step.text, hasCode: step.code !== undefined })),
              })),
            };
          case "instructions": {
            const docs = getInstructionDocs(editor.cpu);
            const found = findInstructions(docs, query ?? "");
            return { cpu: editor.cpu, total: found.length, instructions: found.slice(0, 60).map((m) => docs[m]) };
          }
        }
      },

      ide_load_example: {
        run: ({ example, tutorial, step }) => {
          const editor = useEditorStore.getState();
          if (tutorial !== undefined) {
            const found = TUTORIALS.find((t) => t.id === tutorial);
            if (!found) throw new AgentToolError("not-found", `There is no tutorial ${tutorial}; ide_get_reference lists them.`);
            const code = found.steps[step ?? 0]?.code;
            if (code === undefined) throw new AgentToolError("not-found", `Step ${step ?? 0} of ${tutorial} has no code.`);
            // As the panel's button is: code for another processor does not assemble here.
            if (!tutorialFits(found, editor.cpu)) {
              const has = cpuName(editor.cpu);
              throw new AgentToolError(
                "conflict",
                `${tutorial} is written for the ${tutorialCpuName(found)}, and this machine has ${/^[AEIOU]/i.test(has) ? "an" : "a"} ${has}. ide_switch_machine to ${found.machine}, or another machine with that processor, first.`,
              );
            }
            openTutorialStep(code);
            latest.current.programs.wrote("assembly", code);
            return { mode: "assembly", tutorial, step: step ?? 0, lines: code.split("\n").length };
          }
          const mode = editor.editorMode;
          const examples = examplesFor(loadedMachine(latest.current), mode);
          const chosen = examples[example ?? 0];
          if (!chosen) throw new AgentToolError("not-found", examples.length ? `Examples run from 0 to ${examples.length - 1}.` : `This machine has no ${mode} examples.`);
          if (mode === "basic") editor.replaceBasicSource(chosen.source);
          else editor.replaceSource(chosen.source, { fileName: null });
          latest.current.programs.wrote(mode, chosen.source);
          return { mode, example: example ?? 0, title: chosen.title, lines: chosen.source.split("\n").length };
        },
        needsConfirm: ({ tutorial }) => {
          // A tutorial this machine cannot load is refused, and nothing is replaced: there is nothing to ask about.
          const found = tutorial === undefined ? undefined : TUTORIALS.find((t) => t.id === tutorial);
          if (found && !tutorialFits(found, useEditorStore.getState().cpu)) return false;
          return !disposable(tutorial !== undefined ? "assembly" : useEditorStore.getState().editorMode);
        },
      },

    },
    { ready: hydrated && state.machineConfig !== null },
  );
}
