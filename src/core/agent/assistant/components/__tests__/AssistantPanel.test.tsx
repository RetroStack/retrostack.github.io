import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { AssistantLauncher } from "@/core/agent/assistant/components/AssistantLauncher";
import { formatModelSize } from "@/core/agent/assistant/components/ModelPicker";
import { AssistantPanel } from "@/core/agent/assistant/components/AssistantPanel";
import { AssistantContext } from "@/core/agent/assistant/hooks/assistantContext";
import type { AssistantEnvironment } from "@/core/agent/assistant/lib/assistantLoop";
import { createAssistantStore, type AssistantDeps } from "@/core/agent/assistant/lib/assistantStore";
import type { GpuReport } from "@/core/agent/assistant/lib/capabilities";
import { LlmError } from "@/core/agent/assistant/lib/llmError";
import { DEFAULT_MODEL_ID, findModel } from "@/core/agent/assistant/lib/models";
import { scriptedModel, type ScriptEntry } from "@/core/agent/assistant/testing/scriptedModel";
import type { AgentResult } from "@/core/agent/lib/registry";
import { s } from "@/core/agent/lib/schema";
import { defineAgentTool } from "@/core/agent/lib/types";
import { createMemoryStorage } from "@/core/lib/storage/interfaces";
import { CORE_STORAGE_KEY_ASSISTANT_UNDER_WEBDRIVER, CORE_STORAGE_KEY_OWNER_MODE } from "@/core/lib/storage/keys";

const listSongs = defineAgentTool({
  name: "chiptune_list_songs",
  title: "List songs",
  description: "List the songs in the library.",
  inputSchema: s.object({}),
  effect: "read",
});

const DEFAULT = findModel(DEFAULT_MODEL_ID)!;

interface Options {
  gpu?: GpuReport | null;
  /** Whether the browser has WebGPU at all, whatever its GPU. */
  webGpu?: boolean;
  script?: ScriptEntry[];
  owner?: boolean;
}

function setup({ gpu = { shaderF16: true, maxBufferBytes: 2 ** 30 }, webGpu = gpu !== null, script = [], owner = true }: Options = {}) {
  if (owner) localStorage.setItem(CORE_STORAGE_KEY_OWNER_MODE, "true");
  const model = scriptedModel(script);
  const client = {
    load: jest.fn(async (modelId: string) => ({ modelId })),
    complete: jest.fn((request, options) => model.complete(request, options)) as unknown as AssistantDeps["client"]["complete"],
    cached: jest.fn(async (modelIds: string[]) => modelIds),
    delete: jest.fn(async () => null),
  };
  const page: Omit<AssistantEnvironment, "complete"> = {
    tools: () => [listSongs],
    call: jest.fn(async (): Promise<AgentResult> => ({ ok: true, result: { songs: ["Duet"] } })),
    route: () => "/tools/chiptune-studio",
    whenReady: async () => true,
  };
  const store = createAssistantStore({ client, storage: createMemoryStorage(), probeGpu: async () => gpu, hasWebGpu: () => webGpu, storageHeadroom: async () => null, page });
  render(
    <AssistantContext.Provider value={store}>
      <AssistantLauncher />
      <AssistantPanel />
    </AssistantContext.Provider>,
  );
  return { store, client, page };
}

const openPanel = () => fireEvent.click(screen.getByRole("button", { name: "Assistant" }));

async function startModel() {
  openPanel();
  fireEvent.click(await screen.findByRole("button", { name: "Download and start" }));
  return screen.findByRole("textbox", { name: "Message the assistant" });
}

beforeEach(() => {
  Object.defineProperty(navigator, "gpu", { value: {}, configurable: true });
});

afterEach(() => {
  localStorage.clear();
  Reflect.deleteProperty(navigator, "gpu");
  Reflect.deleteProperty(navigator, "webdriver");
});

describe("who is offered the assistant", () => {
  it("is offered in owner mode, in a browser with WebGPU", () => {
    setup();
    expect(screen.getByRole("button", { name: "Assistant" })).toBeInTheDocument();
  });

  it("is not offered outside owner mode while the evaluation has not passed", () => {
    setup({ owner: false });
    expect(screen.queryByRole("button", { name: "Assistant" })).toBeNull();
  });

  it("is not offered without WebGPU", () => {
    Reflect.deleteProperty(navigator, "gpu");
    setup();
    expect(screen.queryByRole("button", { name: "Assistant" })).toBeNull();
  });

  it("is not offered to an automated browser, unless a test asks for it", () => {
    Object.defineProperty(navigator, "webdriver", { value: true, configurable: true });
    setup();
    expect(screen.queryByRole("button", { name: "Assistant" })).toBeNull();
    cleanup();

    localStorage.setItem(CORE_STORAGE_KEY_ASSISTANT_UNDER_WEBDRIVER, "true");
    setup();
    expect(screen.getByRole("button", { name: "Assistant" })).toBeInTheDocument();
  });
});

describe("the model picker", () => {
  it("names what the download costs, and downloads nothing until asked", async () => {
    const { client } = setup();
    openPanel();

    const variant = DEFAULT.variants.f16;
    expect(await screen.findByText(`${formatModelSize(variant.downloadBytes)} from huggingface.co and raw.githubusercontent.com`)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Apache-2.0" })).toHaveAttribute("href", DEFAULT.card);
    expect(client.load).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: "Download and start" }));
    await waitFor(() => expect(client.load).toHaveBeenCalledWith(variant.modelId, expect.anything()));
  });

  it("shows the download's progress, and cancels it", async () => {
    const { client, store } = setup();
    client.load.mockImplementationOnce(
      (_id: string, options?: { onProgress?(progress: number, text: string): void; signal?: AbortSignal }) =>
        new Promise((_, reject) => {
          options?.onProgress?.(0.4, "Fetching param cache[4/10]");
          options?.signal?.addEventListener("abort", () => reject(new LlmError("aborted", "Stopped.")));
        }),
    );
    openPanel();
    fireEvent.click(await screen.findByRole("button", { name: "Download and start" }));

    expect(await screen.findByRole("progressbar", { name: "Loading the model" })).toHaveAttribute("aria-valuenow", "40");
    expect(screen.getByText("Fetching param cache[4/10]")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    await waitFor(() => expect(store.getState().status).toEqual({ kind: "idle" }));
    expect(screen.getByRole("button", { name: "Download and start" })).toBeInTheDocument();
  });

  it("explains a failed download, and what to do about it", async () => {
    const { client } = setup();
    client.load.mockRejectedValueOnce(new LlmError("network", "Failed to fetch."));
    openPanel();
    fireEvent.click(await screen.findByRole("button", { name: "Download and start" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Failed to fetch. Check the connection and try again.");
  });

  it("says so when the browser has no GPU to give", async () => {
    setup({ gpu: null });
    openPanel();
    expect(await screen.findByText(/this browser offers no GPU to it/)).toBeInTheDocument();
    // No WebGPU at all: another browser is the way on.
    expect(screen.getByText(/Chrome and Edge do on most computers/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Download and start" })).toBeNull();
  });

  // This browser would do: it has WebGPU. Sending its reader to another one was the wrong advice.
  it("points at the graphics driver and the browser's settings where there is WebGPU but no usable GPU", async () => {
    setup({ gpu: null, webGpu: true });
    openPanel();

    const said = await screen.findByText(/this browser offers no GPU to it/);
    expect(said).toHaveTextContent("It has WebGPU, but found no graphics adapter it can use");
    expect(said).toHaveTextContent("hardware acceleration");
    expect(said).not.toHaveTextContent("Chrome and Edge do on most computers");
    expect(screen.queryByRole("button", { name: "Download and start" })).toBeNull();
  });
});

describe("the conversation", () => {
  /*
   * Enter chooses a candidate while a word is being composed with an input
   * method. Taken as "send", it sent the message half-written.
   */
  it("does not send on the Enter that chooses a candidate while text is being composed", async () => {
    const { client } = setup();
    openPanel();
    fireEvent.click(await screen.findByRole("button", { name: "Download and start" }));
    const input = await screen.findByRole("textbox", { name: "Message the assistant" });
    fireEvent.change(input, { target: { value: "こんにち" } });

    // As Chrome and Firefox report it, and as Safari does.
    fireEvent.keyDown(input, { key: "Enter", isComposing: true });
    fireEvent.keyDown(input, { key: "Enter", keyCode: 229 });

    expect(client.complete).not.toHaveBeenCalled();
    expect(input).toHaveValue("こんにち");

    // The next Enter is the reader's own.
    fireEvent.keyDown(input, { key: "Enter" });
    await waitFor(() => expect(client.complete).toHaveBeenCalledTimes(1));
  });

  it("shows the message, the tool the assistant used, and its reply", async () => {
    const { page } = setup({ script: [{ route: "chiptune_list_songs" }, { arguments: {} }, { route: "reply" }, { reply: "You have Duet." }] });
    const input = await startModel();

    fireEvent.change(input, { target: { value: "What songs do I have?" } });
    fireEvent.keyDown(input, { key: "Enter" });

    expect(await screen.findByText("You have Duet.")).toBeInTheDocument();
    expect(screen.getByText("What songs do I have?")).toBeInTheDocument();
    expect(screen.getByText("List songs")).toBeInTheDocument();
    expect(page.call).toHaveBeenCalledWith("chiptune_list_songs", {}, expect.any(AbortSignal));
    expect(input).toHaveValue("");
  });

  it("offers Stop while it works, and says it stopped", async () => {
    const { page } = setup({ script: [{ route: "chiptune_list_songs" }, { arguments: {} }] });
    (page.call as jest.Mock).mockImplementationOnce(
      (_name: string, _input: unknown, signal: AbortSignal) =>
        new Promise((resolve) => signal.addEventListener("abort", () => resolve({ ok: false, error: { code: "aborted", message: "Cancelled." } }))),
    );
    const input = await startModel();
    fireEvent.change(input, { target: { value: "List my songs" } });
    fireEvent.click(screen.getByRole("button", { name: "Send" }));

    fireEvent.click(await screen.findByRole("button", { name: "Stop" }));

    expect(await screen.findByText("Stopped.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Send" })).toBeInTheDocument();
  });

  it("lets the user change model and come back to the conversation", async () => {
    setup();
    await startModel();

    fireEvent.click(screen.getByRole("button", { name: "Change model" }));
    expect(screen.getByRole("button", { name: "Start" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Back to the conversation" }));

    expect(screen.getByRole("textbox", { name: "Message the assistant" })).toBeInTheDocument();
  });

  it("starts a new conversation from the header", async () => {
    setup({ script: [{ route: "reply" }, { reply: "Hello." }] });
    const input = await startModel();
    fireEvent.change(input, { target: { value: "Hi" } });
    fireEvent.keyDown(input, { key: "Enter" });
    await screen.findByText("Hello.");

    await act(async () => fireEvent.click(screen.getByRole("button", { name: "New conversation" })));

    expect(screen.queryByText("Hello.")).toBeNull();
  });
});
