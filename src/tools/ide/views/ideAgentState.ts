/**
 * What the IDE page gives its agent tools: the emulator session, the loaded
 * machine, the page's build, and the state the page itself holds. Everything
 * else the tools read from the stores, as the panels do.
 *
 * @module tools/ide/views/ideAgentState
 */

import { AgentToolError } from "@/core/agent/lib/registry";
import type { WorkerCommand, WorkerEvent } from "@/tools/ide/lib/core/emulator/worker/protocol";
import type { KeyboardHandler } from "@/tools/ide/lib/keyboard-handler";
import type { MachineConfig } from "@/tools/ide/lib/types/machine-config";
import type { WorkerRequest } from "@/tools/ide/lib/worker-requests";
import type { AgentBindingContext } from "@/core/agent/hooks/useAgentTools";
import type { EmulatorRunState } from "@/tools/ide/lib/types/emulator";
import { examplesFor } from "@/tools/ide/lib/examples";
import { TUTORIALS } from "@/tools/ide/lib/tutorials";
import { useEditorStore, WELCOME_BASIC_SOURCE, WELCOME_SOURCE, type EditorMode } from "@/tools/ide/store/editor-store";
import { useEmulatorStore } from "@/tools/ide/store/emulator-store";

export interface IdeAgentState {
  worker: {
    send(cmd: WorkerCommand): void;
    request(cmd: WorkerRequest, options?: { apply?: boolean }): Promise<WorkerEvent>;
    screen(): Uint8Array | null;
  };
  /** The loaded machine's config, once it has loaded. */
  machineConfig: MachineConfig | null;
  /** The machine's keyboard, as the page forwards keys to it. */
  keyboardHandler: KeyboardHandler | null;
  lowercaseMod: boolean;
  setLowercaseMod(on: boolean): void;
  /** The ROM components the ROM dialog is asking for. */
  romsAsked: string[];
  /** What the ROM dialog does with an uploaded ROM. */
  romUploaded(componentId: string, data: Uint8Array): void;
  /** What the Configuration panel does with a ROM it picks. */
  romChosen(componentId: string, data: Uint8Array): void;
  push(href: string): void;
  /** What the agent has written into the editor, which it may write over without asking. */
  programs: AgentPrograms;
}

/**
 * The programs the agent put in the editor. Writing over one of those, or
 * over one no user wrote (empty, the welcome text, an example or a tutorial
 * step), loses nothing, so it is not put to the user.
 */
export class AgentPrograms {
  private readonly written: Partial<Record<EditorMode, string>> = {};

  wrote(mode: EditorMode, text: string): void {
    this.written[mode] = text;
  }

  disposable(mode: EditorMode, config: MachineConfig | null): boolean {
    const text = programText(mode);
    if (text.trim() === "" || text === this.written[mode]) return true;
    if (text === (mode === "basic" ? WELCOME_BASIC_SOURCE : WELCOME_SOURCE)) return true;
    if (config && examplesFor(config, mode).some((example) => example.source === text)) return true;
    return mode === "assembly" && TUTORIALS.some((tutorial) => tutorial.steps.some((step) => step.code === text));
  }
}

/** The loaded machine, or why there is none yet. */
export function loadedMachine(state: IdeAgentState): MachineConfig {
  const config = state.machineConfig;
  if (!config || config.id !== useEditorStore.getState().machineId) throw new AgentToolError("conflict", "The machine is still loading; try again.");
  return config;
}

/** The program for a mode, as the editor holds it. */
export function programText(mode: EditorMode): string {
  const editor = useEditorStore.getState();
  return mode === "basic" ? editor.basicSource : editor.source;
}

/** The mode a call names, or the editor's, refusing BASIC on a machine without one. */
export function modeFor(mode: EditorMode | undefined): EditorMode {
  const editor = useEditorStore.getState();
  const chosen = mode ?? editor.editorMode;
  if (chosen === "basic" && !editor.basicDialect) throw new AgentToolError("invalid-input", "This machine has no BASIC.");
  return chosen;
}

/** A worker answer of one type, or the error the worker sent instead. */
export function expectAnswer<T extends WorkerEvent["type"]>(event: WorkerEvent, type: T): Extract<WorkerEvent, { type: T }> {
  if (event.type === type) return event as Extract<WorkerEvent, { type: T }>;
  if (event.type === "stateError") throw new AgentToolError("failed", event.message);
  throw new AgentToolError("failed", `The emulator answered ${event.type}, not ${type}.`);
}

export const hex = (value: number, digits = 4) => value.toString(16).toUpperCase().padStart(digits, "0");

/**
 * Do `act`, then wait until the machine has entered `state` since. Watching
 * the transitions rather than the state itself catches a run that stops again
 * at once, on a breakpoint or a HLT, before the wait first looks.
 */
export async function actUntil(ctx: AgentBindingContext, state: EmulatorRunState, what: string, act: () => void): Promise<void> {
  let reached = false;
  const unsubscribe = useEmulatorStore.subscribe((s, previous) => {
    if (s.runState === state && previous.runState !== state) reached = true;
  });
  try {
    ctx.commit(act);
    await ctx.waitFor(() => reached, { what, timeoutMs: 10_000 });
  } finally {
    unsubscribe();
  }
}

/** Wait until the machine the editor names has loaded, after a switch or an opened program. */
export async function machineLoaded(ctx: AgentBindingContext, config: () => MachineConfig | null): Promise<void> {
  const id = useEditorStore.getState().machineId;
  await ctx.waitFor(() => config()?.id === id && useEmulatorStore.getState().loadedMachineId === id, {
    what: "the machine to load",
    timeoutMs: 15_000,
  });
}
