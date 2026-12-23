/**
 * The assistant's state, kept outside React so it outlives every page.
 *
 * `AgentHost` creates one per tab. Nothing here starts the model worker, let
 * alone downloads a model, before `start`: the user's click on Download or
 * Start. Opening the panel, choosing a model and asking about the GPU are all
 * local. Which builds this browser has downloaded is remembered here, so the
 * panel can say so without the worker. Before a remembered build loads, the
 * worker checks it is still there, so a cache the browser cleared is never
 * downloaded again unasked.
 *
 * @module core/agent/assistant/lib/assistantStore
 */

import { createStore, type StoreApi } from "zustand/vanilla";
import { MAX_CALLS, runTurn, type AssistantEnvironment, type TurnEvent, type TurnStep } from "@/core/agent/assistant/lib/assistantLoop";
import { checkStorage, type GpuReport } from "@/core/agent/assistant/lib/capabilities";
import type { LlmClient } from "@/core/agent/assistant/lib/llmClient";
import { LlmError } from "@/core/agent/assistant/lib/llmError";
import { DEFAULT_MODEL_ID, findModel, variantFor } from "@/core/agent/assistant/lib/models";
import type { TranscriptEntry } from "@/core/agent/assistant/lib/prompt";
import type { LlmErrorCode } from "@/core/agent/assistant/lib/protocol";
import type { AgentResult } from "@/core/agent/lib/registry";
import type { IKeyValueStorage } from "@/core/lib/storage/interfaces";
import { formatCount, formatFileSize } from "@/core/lib/utils/formatting";
import { CORE_STORAGE_KEY_ASSISTANT_DOWNLOADED, CORE_STORAGE_KEY_ASSISTANT_MODEL } from "@/core/lib/storage/keys";

export type ModelStatus =
  | { kind: "idle" }
  | { kind: "loading"; modelId: string; progress: number; text: string }
  | { kind: "ready"; modelId: string }
  /** `storage`: the download would not fit. `evicted`: the browser cleared a downloaded model. */
  | { kind: "error"; code: LlmErrorCode | "storage" | "evicted"; message: string };

/** What the panel shows of the conversation. */
export type ChatItem =
  | { id: number; kind: "user"; text: string }
  | { id: number; kind: "call"; tool: string; title: string; input: unknown; result?: AgentResult }
  | { id: number; kind: "reply"; text: string; done: boolean }
  | { id: number; kind: "notice"; tone: "info" | "error"; text: string };

export interface AssistantState {
  open: boolean;
  /** The GPU, once asked about: null where there is none. */
  gpu: GpuReport | null | "unknown";
  /**
   * Why there is no GPU, once that is known: the browser has no WebGPU, or it
   * has and found no adapter it can use. Null while there is a GPU or nobody
   * has asked.
   */
  noGpu: "no-webgpu" | "no-adapter" | null;
  /** The chosen model's id. */
  modelId: string;
  /** WebLLM ids of the builds this browser downloaded. */
  downloaded: readonly string[];
  status: ModelStatus;
  items: readonly ChatItem[];
  transcript: readonly TranscriptEntry[];
  /** The step a running turn is on, or null between turns. */
  step: TurnStep | null;
  setOpen(open: boolean): void;
  chooseModel(id: string): void;
  probe(): Promise<GpuReport | null>;
  /** Download the chosen model if needed, and load it. The user's consent. */
  start(): Promise<void>;
  cancelLoad(): void;
  /** Delete a model's downloaded builds. */
  deleteModel(id: string): Promise<void>;
  send(text: string): Promise<void>;
  stop(): void;
  /** Start a new conversation. */
  clear(): void;
}

export interface AssistantDeps {
  client: Pick<LlmClient, "load" | "complete" | "cached" | "delete">;
  storage: IKeyValueStorage;
  probeGpu(): Promise<GpuReport | null>;
  /** Whether the browser has WebGPU at all, whatever its GPU. */
  hasWebGpu(): boolean;
  storageHeadroom(): Promise<number | null>;
  /** The page around the assistant: its tools, its calls, its route and when it is ready. */
  page: Omit<AssistantEnvironment, "complete">;
}

/** A size in the "not enough storage" message: rounded up to a whole megabyte first, so "needs" never says less than it takes. */
const megabytes = (bytes: number) => formatFileSize(Math.ceil(bytes / 1e6) * 1e6, { base: 1000 });

function readDownloaded(storage: IKeyValueStorage): string[] {
  try {
    const value: unknown = JSON.parse(storage.getItem(CORE_STORAGE_KEY_ASSISTANT_DOWNLOADED) ?? "[]");
    return Array.isArray(value) ? value.filter((id): id is string => typeof id === "string") : [];
  } catch {
    return [];
  }
}

/** Remember a preference where the browser lets the site; where it does not, it lasts the visit. */
function persist(storage: IKeyValueStorage, key: string, value: string): void {
  try {
    storage.setItem(key, value);
  } catch {
    // Storage is blocked; the choice holds until the tab closes.
  }
}

export function createAssistantStore(deps: AssistantDeps): StoreApi<AssistantState> {
  const { client, storage } = deps;
  let nextId = 0;
  let loading: AbortController | null = null;
  let turn: AbortController | null = null;

  const storedModel = storage.getItem(CORE_STORAGE_KEY_ASSISTANT_MODEL);

  return createStore<AssistantState>((set, get) => {
    const setDownloaded = (downloaded: string[]) => {
      set({ downloaded });
      persist(storage, CORE_STORAGE_KEY_ASSISTANT_DOWNLOADED, JSON.stringify(downloaded));
    };
    const add = (item: ChatItem) => set({ items: [...get().items, item] });
    const update = (id: number, change: (item: ChatItem) => ChatItem) =>
      set({ items: get().items.map((item) => (item.id === id ? change(item) : item)) });

    const onEvent = (event: TurnEvent) => {
      const last = get().items.at(-1);
      switch (event.type) {
        case "thinking":
          set({ step: event.step });
          break;
        case "call":
          add({ id: nextId++, kind: "call", tool: event.tool, title: event.title, input: event.input });
          break;
        case "result": {
          const call = [...get().items].reverse().find((item) => item.kind === "call" && item.tool === event.tool && !item.result);
          if (call) update(call.id, (item) => ({ ...item, result: event.result }) as ChatItem);
          break;
        }
        case "capped":
          add({
            id: nextId++,
            kind: "notice",
            tone: "info",
            text: event.reason === "calls" ? `Stopped after ${formatCount(MAX_CALLS, "tool call")}.` : "Stopped calling tools: their results fill the model's memory.",
          });
          break;
        case "delta":
          if (last?.kind === "reply" && !last.done) update(last.id, (item) => ({ ...item, text: (item as { text: string }).text + event.text }) as ChatItem);
          else add({ id: nextId++, kind: "reply", text: event.text, done: false });
          break;
        case "reply":
          if (last?.kind === "reply" && !last.done) update(last.id, (item) => ({ ...item, text: event.text }) as ChatItem);
          else add({ id: nextId++, kind: "reply", text: event.text, done: false });
          break;
      }
    };

    return {
      open: false,
      gpu: "unknown",
      noGpu: null,
      modelId: storedModel && findModel(storedModel) ? storedModel : DEFAULT_MODEL_ID,
      downloaded: readDownloaded(storage),
      status: { kind: "idle" },
      items: [],
      transcript: [],
      step: null,

      setOpen: (open) => set({ open }),

      chooseModel: (id) => {
        if (!findModel(id) || get().status.kind === "loading") return;
        set({ modelId: id });
        persist(storage, CORE_STORAGE_KEY_ASSISTANT_MODEL, id);
      },

      probe: async () => {
        const known = get().gpu;
        if (known !== "unknown") return known;
        const gpu = await deps.probeGpu();
        set({ gpu, noGpu: gpu ? null : deps.hasWebGpu() ? "no-adapter" : "no-webgpu" });
        return gpu;
      },

      start: async () => {
        if (get().status.kind === "loading") return;
        const gpu = await get().probe();
        if (!gpu) {
          // Two different things to do about it: another browser, or this one with its GPU allowed.
          const message =
            get().noGpu === "no-adapter"
              ? "This browser has WebGPU, but no usable GPU adapter was found. The assistant needs one to run a model."
              : "This browser has no WebGPU, which the assistant needs to run a model.";
          set({ status: { kind: "error", code: "no-webgpu", message } });
          return;
        }
        const model = findModel(get().modelId);
        if (!model) return;
        const variant = variantFor(model, gpu.shaderF16);
        if (get().status.kind === "ready" && (get().status as { modelId: string }).modelId === variant.modelId) return;

        loading = new AbortController();
        const { signal } = loading;
        set({ status: { kind: "loading", modelId: variant.modelId, progress: 0, text: "Checking storage" } });
        try {
          if (get().downloaded.includes(variant.modelId)) {
            if (!(await client.cached([variant.modelId])).includes(variant.modelId)) {
              setDownloaded(get().downloaded.filter((id) => id !== variant.modelId));
              set({ status: { kind: "error", code: "evicted", message: `The browser has cleared ${model.label}. Download it again to use it.` } });
              return;
            }
          } else {
            const fit = checkStorage(variant, await deps.storageHeadroom());
            if (!fit.ok) {
              set({
                status: {
                  kind: "error",
                  code: "storage",
                  message: `${model.label} needs ${megabytes(fit.needBytes)} of storage, and the browser allows this site ${megabytes(fit.freeBytes)} more.`,
                },
              });
              return;
            }
          }
          await client.load(variant.modelId, {
            signal,
            onProgress: (progress, text) => set({ status: { kind: "loading", modelId: variant.modelId, progress, text } }),
          });
          if (!get().downloaded.includes(variant.modelId)) setDownloaded([...get().downloaded, variant.modelId]);
          set({ status: { kind: "ready", modelId: variant.modelId } });
        } catch (error) {
          const code = error instanceof LlmError ? error.code : "failed";
          set({ status: code === "aborted" ? { kind: "idle" } : { kind: "error", code, message: error instanceof Error ? error.message : String(error) } });
        } finally {
          loading = null;
        }
      },

      cancelLoad: () => loading?.abort(),

      deleteModel: async (id) => {
        const model = findModel(id);
        if (!model || get().step !== null || get().status.kind === "loading") return;
        const builds = [model.variants.f16.modelId, model.variants.f32.modelId].filter((modelId) => get().downloaded.includes(modelId));
        try {
          for (const modelId of builds) {
            await client.delete(modelId);
            setDownloaded(get().downloaded.filter((entry) => entry !== modelId));
          }
        } catch (error) {
          // The picker asks for this without waiting on it, so a refusal has to
          // be said here: it was an unhandled rejection and nothing on screen.
          // A build that did go is already off the list; the rest stay on it.
          console.error(`The assistant could not delete ${model.label}:`, error);
          const reason = error instanceof Error ? error.message : String(error);
          set({ status: { kind: "error", code: error instanceof LlmError ? error.code : "failed", message: `${model.label} could not be deleted: ${reason}` } });
          return;
        }
        const status = get().status;
        if (status.kind === "ready" && builds.includes(status.modelId)) set({ status: { kind: "idle" } });
      },

      send: async (text) => {
        const message = text.trim();
        if (!message || get().step !== null || get().status.kind !== "ready") return;
        turn = new AbortController();
        add({ id: nextId++, kind: "user", text: message });
        set({ step: "route" });

        const outcome = await runTurn(
          {
            ...deps.page,
            complete: async (request, options) => {
              try {
                return await client.complete(request, options);
              } catch (error) {
                // The model itself failed: the panel offers to load it again.
                if (error instanceof LlmError && error.code !== "aborted") set({ status: { kind: "error", code: error.code, message: error.message } });
                throw error;
              }
            },
          },
          get().transcript,
          message,
          { signal: turn.signal, onEvent },
        );

        set({
          transcript: outcome.transcript,
          step: null,
          items: get().items.map((item) => (item.kind === "reply" && !item.done ? { ...item, done: true } : item)),
        });
        if (outcome.ended?.reason === "stopped") add({ id: nextId++, kind: "notice", tone: "info", text: "Stopped." });
        if (outcome.ended?.reason === "failed") add({ id: nextId++, kind: "notice", tone: "error", text: outcome.ended.message });
        turn = null;
      },

      stop: () => turn?.abort(),

      clear: () => {
        if (get().step === null) set({ items: [], transcript: [] });
      },
    };
  });
}
