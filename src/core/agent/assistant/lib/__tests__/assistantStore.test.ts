import type { AssistantEnvironment } from "@/core/agent/assistant/lib/assistantLoop";
import { createAssistantStore, type AssistantDeps } from "@/core/agent/assistant/lib/assistantStore";
import type { GpuReport } from "@/core/agent/assistant/lib/capabilities";
import { LlmError } from "@/core/agent/assistant/lib/llmError";
import { findModel } from "@/core/agent/assistant/lib/models";
import { scriptedModel, type ScriptEntry } from "@/core/agent/assistant/testing/scriptedModel";
import { s } from "@/core/agent/lib/schema";
import { defineAgentTool } from "@/core/agent/lib/types";
import { createMemoryStorage } from "@/core/lib/storage/interfaces";
import { CORE_STORAGE_KEY_ASSISTANT_DOWNLOADED, CORE_STORAGE_KEY_ASSISTANT_MODEL } from "@/core/lib/storage/keys";

const SMALL = findModel("qwen3-0.6b")!;
const F16 = SMALL.variants.f16.modelId;
const F32 = SMALL.variants.f32.modelId;

const listSongs = defineAgentTool({
  name: "chiptune_list_songs",
  title: "List songs",
  description: "List the songs in the library.",
  inputSchema: s.object({}),
  effect: "read",
});

interface Options {
  gpu?: GpuReport | null;
  /** Whether the browser has WebGPU at all, whatever its GPU. */
  webGpu?: boolean;
  headroom?: number | null;
  script?: ScriptEntry[];
  storage?: ReturnType<typeof createMemoryStorage>;
}

function setup({ gpu = { shaderF16: true, maxBufferBytes: 2 ** 30 }, webGpu = gpu !== null, headroom = 10e9, script = [], storage = createMemoryStorage() }: Options = {}) {
  const model = scriptedModel(script);
  const client = {
    load: jest.fn(async (modelId: string, options?: { onProgress?(progress: number, text: string): void; signal?: AbortSignal }) => {
      options?.onProgress?.(0.5, "Fetching param cache[1/2]");
      return { modelId };
    }),
    complete: jest.fn((request, options) => model.complete(request, options)) as unknown as AssistantDeps["client"]["complete"],
    cached: jest.fn(async (modelIds: string[]) => modelIds),
    delete: jest.fn(async (_modelId: string): Promise<null> => null),
  };
  const page: Omit<AssistantEnvironment, "complete"> = {
    tools: () => [listSongs],
    call: jest.fn(async () => ({ ok: true as const, result: { songs: ["Duet"] } })),
    route: () => "/tools/chiptune-studio",
    whenReady: async () => true,
  };
  const deps: AssistantDeps = { client, storage, probeGpu: jest.fn(async () => gpu), hasWebGpu: () => webGpu, storageHeadroom: jest.fn(async () => headroom), page };
  const store = createAssistantStore(deps);
  return { store, state: () => store.getState(), client, deps, storage };
}

async function ready(store: ReturnType<typeof setup>["store"]) {
  store.getState().chooseModel(SMALL.id);
  await store.getState().start();
}

describe("assistant store: consent", () => {
  it("starts nothing and downloads nothing until the user starts a model", async () => {
    const { state, client, deps } = setup();

    state().setOpen(true);
    state().chooseModel(SMALL.id);
    await state().probe();

    expect(client.load).not.toHaveBeenCalled();
    expect(client.cached).not.toHaveBeenCalled();
    expect(client.complete).not.toHaveBeenCalled();
    expect(client.delete).not.toHaveBeenCalled();
    expect(deps.storageHeadroom).not.toHaveBeenCalled();

    await state().start();
    expect(client.load).toHaveBeenCalledWith(F16, expect.anything());
  });

  it("will not download a model that does not fit, and says by how much", async () => {
    const { store, state, client } = setup({ headroom: 100e6 });
    await ready(store);

    expect(client.load).not.toHaveBeenCalled();
    expect(state().status).toEqual({
      kind: "error",
      code: "storage",
      message: "Qwen3 0.6B needs 388 MB of storage, and the browser allows this site 100 MB more.",
    });
  });

  it("lets the download try where the browser does not say how much room is left", async () => {
    const { store, client } = setup({ headroom: null });
    await ready(store);
    expect(client.load).toHaveBeenCalled();
  });

  it("never downloads again a model the browser has cleared", async () => {
    const storage = createMemoryStorage();
    storage.setItem(CORE_STORAGE_KEY_ASSISTANT_DOWNLOADED, JSON.stringify([F16]));
    const { store, state, client } = setup({ storage });
    client.cached.mockResolvedValueOnce([]);

    await ready(store);

    expect(client.load).not.toHaveBeenCalled();
    expect(state().status).toMatchObject({ kind: "error", code: "evicted" });
    expect(state().downloaded).toEqual([]);
  });
});

describe("assistant store: the model", () => {
  it("loads the 32-bit build where the GPU has no 16-bit shaders", async () => {
    const { store, client } = setup({ gpu: { shaderF16: false, maxBufferBytes: 2 ** 30 } });
    await ready(store);
    expect(client.load).toHaveBeenCalledWith(F32, expect.anything());
  });

  it("shows the download's progress, then remembers the model and its download across visits", async () => {
    const { store, state, client, storage } = setup();
    const seen: unknown[] = [];
    store.subscribe((next) => seen.push(next.status));

    await ready(store);

    expect(seen).toContainEqual({ kind: "loading", modelId: F16, progress: 0.5, text: "Fetching param cache[1/2]" });
    expect(state().status).toEqual({ kind: "ready", modelId: F16 });
    expect(client.cached).not.toHaveBeenCalled();

    const later = createAssistantStore({ ...setup().deps, storage });
    expect(later.getState()).toMatchObject({ modelId: SMALL.id, downloaded: [F16] });
    expect(storage.getItem(CORE_STORAGE_KEY_ASSISTANT_MODEL)).toBe(SMALL.id);
  });

  it("says there is no WebGPU rather than trying", async () => {
    const { store, state, client } = setup({ gpu: null });
    await ready(store);
    expect(client.load).not.toHaveBeenCalled();
    expect(state().status).toMatchObject({ kind: "error", code: "no-webgpu" });
    expect(state().noGpu).toBe("no-webgpu");
  });

  /*
   * A browser can have WebGPU and still give no adapter: the graphics driver
   * is on its blocklist, or hardware acceleration is turned off. That was
   * reported as "This browser has no WebGPU", which sends the reader looking
   * for another browser when this one would do with a setting changed.
   */
  it("tells a browser that has WebGPU but no usable GPU from one with no WebGPU", async () => {
    const { store, state, client } = setup({ gpu: null, webGpu: true });
    await ready(store);

    expect(client.load).not.toHaveBeenCalled();
    expect(state().noGpu).toBe("no-adapter");
    expect(state().status).toEqual({
      kind: "error",
      code: "no-webgpu",
      message: "This browser has WebGPU, but no usable GPU adapter was found. The assistant needs one to run a model.",
    });
  });

  it("has nothing to say about a missing GPU where there is one", async () => {
    const { store, state } = setup();
    await ready(store);
    expect(state().noGpu).toBeNull();
  });

  it("goes back to idle when the download is cancelled, and reports any other failure with its code", async () => {
    const { store, state, client } = setup();
    client.load.mockImplementationOnce(
      (_id, options) =>
        new Promise((_, reject) => options?.signal?.addEventListener("abort", () => reject(new LlmError("aborted", "Stopped.")))),
    );
    const loading = ready(store);
    await new Promise((resolve) => setTimeout(resolve, 0));
    state().cancelLoad();
    await loading;
    expect(state().status).toEqual({ kind: "idle" });

    client.load.mockRejectedValueOnce(new LlmError("network", "Failed to fetch"));
    await state().start();
    expect(state().status).toEqual({ kind: "error", code: "network", message: "Failed to fetch" });
  });

  it("deletes a model's downloaded builds and forgets them", async () => {
    const { store, state, client } = setup();
    await ready(store);

    await state().deleteModel(SMALL.id);

    expect(client.delete).toHaveBeenCalledWith(F16);
    expect(client.delete).not.toHaveBeenCalledWith(F32);
    expect(state().downloaded).toEqual([]);
    expect(state().status).toEqual({ kind: "idle" });
  });

  /*
   * Deleting is asked for with nobody waiting on the answer, and had no
   * catch: files the browser would not remove were an unhandled rejection,
   * and the picker went on as if nothing had been asked.
   */
  describe("a download that will not delete", () => {
    it("says so, with the reason, and keeps the model on the list of downloads", async () => {
      const logged = jest.spyOn(console, "error").mockImplementation(() => {});
      const { store, state, client } = setup();
      await ready(store);
      client.delete.mockRejectedValueOnce(new LlmError("failed", "The cache is locked by another tab"));

      await expect(state().deleteModel(SMALL.id)).resolves.toBeUndefined();

      expect(state().status).toEqual({
        kind: "error",
        code: "failed",
        message: "Qwen3 0.6B could not be deleted: The cache is locked by another tab",
      });
      // Still there as far as anyone knows, so it is still offered for deletion.
      expect(state().downloaded).toEqual([F16]);
      expect(logged).toHaveBeenCalledWith(expect.stringContaining("Qwen3 0.6B"), expect.any(LlmError));
      logged.mockRestore();
    });

    it("forgets the builds it did delete before the one that would not go", async () => {
      const logged = jest.spyOn(console, "error").mockImplementation(() => {});
      const storage = createMemoryStorage();
      storage.setItem(CORE_STORAGE_KEY_ASSISTANT_DOWNLOADED, JSON.stringify([F16, F32]));
      const { state, client } = setup({ storage });
      client.delete.mockResolvedValueOnce(null).mockRejectedValueOnce(new Error("QuotaExceededError"));

      await state().deleteModel(SMALL.id);

      expect(state().downloaded).toEqual([F32]);
      expect(state().status).toMatchObject({ kind: "error", code: "failed", message: "Qwen3 0.6B could not be deleted: QuotaExceededError" });
      logged.mockRestore();
    });
  });

  it("keeps a model it does not know off the list", () => {
    const storage = createMemoryStorage();
    storage.setItem(CORE_STORAGE_KEY_ASSISTANT_MODEL, "llama-3");
    const { state } = setup({ storage });
    state().chooseModel("llama-3");
    expect(state().modelId).not.toBe("llama-3");
  });
});

describe("assistant store: the conversation", () => {
  it("does nothing with a message before the model is ready", async () => {
    const { state, client } = setup();
    await state().send("Hello");
    expect(client.complete).not.toHaveBeenCalled();
    expect(state().items).toEqual([]);
  });

  it("shows the message, each call with its result, and the reply as it streams", async () => {
    const { store, state, deps } = setup({
      script: [{ route: "chiptune_list_songs" }, { arguments: {} }, { route: "reply" }, { reply: "You have Duet." }],
    });
    await ready(store);

    await state().send("  What songs do I have?  ");

    expect(deps.page.call).toHaveBeenCalledWith("chiptune_list_songs", {}, expect.any(AbortSignal));
    expect(state().items).toMatchObject([
      { kind: "user", text: "What songs do I have?" },
      { kind: "call", tool: "chiptune_list_songs", title: "List songs", input: {}, result: { ok: true, result: { songs: ["Duet"] } } },
      { kind: "reply", text: "You have Duet.", done: true },
    ]);
    expect(state().transcript.map((entry) => entry.kind)).toEqual(["user", "call", "reply"]);
    expect(state().step).toBeNull();
  });

  it("shows the reply without the narration it streamed", async () => {
    const { store, state } = setup({ script: [{ route: "reply" }, { reply: "Okay, let's see. The user said hi. Hello!" }] });
    await ready(store);

    await state().send("Hi");

    expect(state().items.at(-1)).toEqual(expect.objectContaining({ kind: "reply", text: "Hello!", done: true }));
  });

  it("stops a turn, and says so", async () => {
    const { store, state, deps } = setup({ script: [{ route: "chiptune_list_songs" }, { arguments: {} }] });
    (deps.page.call as jest.Mock).mockImplementationOnce(
      (_name: string, _input: unknown, signal: AbortSignal) =>
        new Promise((resolve) => signal.addEventListener("abort", () => resolve({ ok: false, error: { code: "aborted", message: "Cancelled." } }))),
    );
    await ready(store);

    const sending = state().send("List my songs");
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(state().step).not.toBeNull();
    state().stop();
    await sending;

    expect(state().items.at(-1)).toMatchObject({ kind: "notice", text: "Stopped." });
    expect(state().step).toBeNull();
  });

  it("offers to load the model again when it fails in the middle of a turn", async () => {
    const { store, state, client } = setup();
    await ready(store);
    (client.complete as jest.Mock).mockRejectedValueOnce(new LlmError("device-lost", "The GPU went away."));

    await state().send("Hello");

    expect(state().status).toEqual({ kind: "error", code: "device-lost", message: "The GPU went away." });
    expect(state().items.at(-1)).toMatchObject({ kind: "notice", tone: "error", text: "The GPU went away." });
  });

  it("starts a new conversation", async () => {
    const { store, state } = setup({ script: [{ route: "reply" }, { reply: "Hi." }] });
    await ready(store);
    await state().send("Hello");

    state().clear();

    expect(state().items).toEqual([]);
    expect(state().transcript).toEqual([]);
  });
});
