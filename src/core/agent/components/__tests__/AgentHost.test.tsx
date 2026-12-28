import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { useState, type ReactNode } from "react";
import { AssistantLauncher } from "@/core/agent/assistant/components/AssistantLauncher";
import type { AssistantDeps } from "@/core/agent/assistant/lib/assistantStore";
import { scriptedModel } from "@/core/agent/assistant/testing/scriptedModel";
import { AgentHost } from "@/core/agent/components/AgentHost";
import { ARM_DELAY_MS } from "@/core/agent/components/AgentConfirmDialog";
import { useAgentLeaveGuard } from "@/core/agent/hooks/useAgentLeaveGuard";
import { useAgentTools } from "@/core/agent/hooks/useAgentTools";
import { s } from "@/core/agent/lib/schema";
import { sitePages } from "@/core/agent/lib/siteTools";
import { defineAgentTool } from "@/core/agent/lib/types";
import type { WebMcpTool } from "@/core/agent/lib/webmcp";
import { ToastProvider } from "@/core/components/toast/ToastProvider";
import { CORE_STORAGE_KEY_OWNER_MODE } from "@/core/lib/storage/keys";
import { BUILD_ID } from "@/core/lib/support/issueUrl";
import { getScreensaverSnapshot, resetScreensaverStoreForTests } from "@/core/screensaver/lib/store";

// The host builds the assistant's client, whose factory Jest cannot compile; nothing here starts its worker.
jest.mock("@/core/agent/assistant/worker/llmWorkerFactory", () => ({ createLlmWorker: jest.fn() }));

let mockPathname = "/tools/test/";
const mockPush = jest.fn();
jest.mock("next/navigation", () => ({
  usePathname: () => mockPathname,
  useRouter: () => ({ push: mockPush }),
}));

/** The browser's WebMCP, as the draft has it; the host finds it on the document. */
class FakeModelContext {
  readonly tools = new Map<string, WebMcpTool>();
  registerTool(tool: WebMcpTool, options: { signal?: AbortSignal } = {}) {
    this.tools.set(tool.name, tool);
    options.signal?.addEventListener("abort", () => this.tools.delete(tool.name));
    return Promise.resolve();
  }
  call(name: string, input: unknown = {}, signal?: AbortSignal) {
    const tool = this.tools.get(name);
    if (!tool) throw new Error(`no tool ${name}`);
    return tool.execute(input, { signal }) as Promise<{ ok: boolean; result?: unknown; error?: { code: string } }>;
  }
}

const discard = defineAgentTool({
  name: "test_discard",
  title: "Discard the draft",
  description: "Discard the draft.",
  inputSchema: s.object({}),
  effect: "destructive",
  confirm: () => ({ title: "Discard the draft?", message: "Its text is lost.", confirmLabel: "Discard" }),
});

function DraftPage() {
  const [draft, setDraft] = useState("hello");
  useAgentTools([discard] as const, { test_discard: () => setDraft("") });
  return <p data-testid="draft">{draft}</p>;
}

let browser: FakeModelContext;

type CallResult = Awaited<ReturnType<FakeModelContext["call"]>>;

/** Start a call as an agent would, inside act so React sees the updates it causes. */
function start(name: string, input: unknown = {}, signal?: AbortSignal): Promise<CallResult> {
  let call!: Promise<CallResult>;
  act(() => {
    call = browser.call(name, input, signal);
  });
  return call;
}

/**
 * Wait for a call to finish. Through waitFor rather than an async act: a
 * navigating call waits for the re-render the route change causes, which an
 * enclosing act would hold back until the call finished.
 */
async function settle(call: Promise<CallResult>): Promise<CallResult> {
  let result: CallResult | undefined;
  void call.then((value) => (result = value));
  await waitFor(() => expect(result).toBeDefined(), { timeout: 10_000 });
  return result as CallResult;
}

function renderHost(page: ReactNode = <DraftPage />, llmClient?: AssistantDeps["client"]) {
  const tree = () => (
    <ToastProvider>
      <AgentHost llmClient={llmClient}>{page}</AgentHost>
    </ToastProvider>
  );
  const view = render(tree());
  mockPush.mockImplementation((route: string) => {
    mockPathname = route;
    setTimeout(() => view.rerender(tree()), 0);
  });
  return view;
}

beforeEach(() => {
  mockPathname = "/tools/test/";
  mockPush.mockReset();
  resetScreensaverStoreForTests();
  browser = new FakeModelContext();
  Object.defineProperty(document, "modelContext", { value: browser, configurable: true });
});

afterEach(() => {
  Reflect.deleteProperty(document, "modelContext");
});

describe("AgentHost", () => {
  it("publishes the site tools and the page's tools to the browser's WebMCP", () => {
    renderHost();
    expect([...browser.tools.keys()].sort()).toEqual(["site_get_diagnostics", "site_list_tools", "site_navigate", "test_discard"]);
  });

  it("does without WebMCP in a browser that has none", () => {
    Reflect.deleteProperty(document, "modelContext");
    expect(() => renderHost()).not.toThrow();
  });

  it("lists the site's pages and where the agent is", async () => {
    renderHost();
    await expect(settle(start("site_list_tools"))).resolves.toEqual({
      ok: true,
      result: { currentRoute: "/tools/test", pages: sitePages() },
    });
  });

  // What About This Browser shows, for an agent: the same gathering, and what a missing thing costs.
  it("reports the build, the page and what this browser can do", async () => {
    renderHost();

    const call = await settle(start("site_get_diagnostics"));

    expect(call).toMatchObject({
      ok: true,
      result: {
        build: BUILD_ID,
        page: `${window.location.origin}${window.location.pathname}`,
        browser: navigator.userAgent,
        // The fake browser agent of this suite is a WebMCP; jsdom has no WebGPU.
        webmcp: true,
        webgpu: false,
        files: "not-open",
        notes: ["The on-device assistant needs WebGPU, which this browser does not have, so it is not offered here.", "This browser has no service workers, so the site cannot work offline here."],
      },
    });
  });

  it("opens a tool page and returns once its tools are registered", async () => {
    function Arriving() {
      const [ready, setReady] = useState(false);
      useAgentTools([discard] as const, { test_discard: () => null }, { ready });
      return (
        <button type="button" onClick={() => setReady(true)}>
          loaded
        </button>
      );
    }
    renderHost(<Arriving />);
    let settled = false;
    const call = start("site_navigate", { route: "/tools/gal" }).then((result) => {
      settled = true;
      return result;
    });
    await waitFor(() => expect(mockPush).toHaveBeenCalledWith("/tools/gal"));
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 50));
    });
    expect(settled).toBe(false);
    fireEvent.click(screen.getByText("loaded"));
    await expect(settle(call)).resolves.toEqual({
      ok: true,
      result: { route: "/tools/gal", ready: true, tools: ["test_discard", "site_list_tools", "site_navigate", "site_get_diagnostics"] },
    });
  });

  it("opens a page without tools of its own as soon as the route changes", async () => {
    renderHost(<p>Systems</p>);
    await expect(settle(start("site_navigate", { route: "/systems" }))).resolves.toMatchObject({ ok: true, result: { route: "/systems", ready: true } });
    expect(mockPush).toHaveBeenCalledTimes(1);
  });

  it("does not navigate to the page it is already on", async () => {
    mockPathname = "/tools/gal/";
    renderHost(<p>GAL</p>);
    await settle(start("site_navigate", { route: "/systems" }));
    mockPush.mockClear();
    await settle(start("site_navigate", { route: "/systems" }));
    expect(mockPush).not.toHaveBeenCalled();
  });

  it("opens a page by the name the user calls it", async () => {
    renderHost(<p>Systems</p>);
    await expect(settle(start("site_navigate", { page: "Systems" }))).resolves.toMatchObject({ ok: true, result: { route: "/systems", ready: true } });
    expect(mockPush).toHaveBeenCalledWith("/systems");
  });

  it("refuses a call that names no page, or a page by both name and route", async () => {
    renderHost();
    for (const input of [{}, { page: "Systems", route: "/tools" }]) {
      await expect(settle(start("site_navigate", input))).resolves.toMatchObject({ ok: false, error: { code: "invalid-input" } });
    }
    expect(mockPush).not.toHaveBeenCalled();
  });

  it("refuses a route the site does not have", async () => {
    renderHost();
    await expect(settle(start("site_navigate", { route: "https://example.com" }))).resolves.toMatchObject({
      ok: false,
      error: { code: "invalid-input" },
    });
    expect(mockPush).not.toHaveBeenCalled();
  });
});

describe("AgentHost confirmations", () => {
  it("asks before a destructive call, naming the caller, with Cancel focused and Confirm armed only after a pause", async () => {
    renderHost();
    const call = start("test_discard");
    const dialog = await screen.findByRole("dialog", { name: "Discard the draft?" });
    expect(dialog).toHaveTextContent("An AI agent in your browser asks");
    expect(dialog).toHaveTextContent("Its text is lost.");
    // Above a tour or tool modal the page may have open, which would hide it.
    expect(dialog).toHaveClass("z-[2000]");
    await waitFor(() => expect(screen.getByRole("button", { name: "Cancel" })).toHaveFocus());
    const confirm = screen.getByRole("button", { name: "Discard" });
    expect(confirm).toBeDisabled();
    await waitFor(() => expect(confirm).toBeEnabled(), { timeout: ARM_DELAY_MS * 3 });
    fireEvent.click(confirm);
    await expect(settle(call)).resolves.toEqual({ ok: true, result: null });
    expect(screen.getByTestId("draft")).toHaveTextContent("");
    expect(await screen.findByText("Discard the draft: allowed")).toBeInTheDocument();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  describe("before a call leaves a page with unsaved work", () => {
    function UnsavedPage() {
      useAgentLeaveGuard(true, { title: "Leave without saving?", message: "This song has changes that have not been saved.", confirmLabel: "Leave" });
      return <DraftPage />;
    }

    it("asks in the page's words, and leaves once allowed without a toast: leaving is navigation", async () => {
      // It toasted "Open a page: allowed" over the page it had just opened.
      // Confirmed navigation gets no toast anywhere else on the site.
      renderHost(<UnsavedPage />);
      const call = start("site_navigate", { route: "/systems" });
      const dialog = await screen.findByRole("dialog", { name: "Leave without saving?" });
      expect(dialog).toHaveTextContent("This song has changes that have not been saved.");
      const leave = screen.getByRole("button", { name: "Leave" });
      await waitFor(() => expect(leave).toBeEnabled(), { timeout: ARM_DELAY_MS * 3 });
      fireEvent.click(leave);

      await expect(settle(call)).resolves.toMatchObject({ ok: true, result: { route: "/systems" } });
      expect(mockPush).toHaveBeenCalledWith("/systems");
      expect(screen.queryByText(/allowed/)).not.toBeInTheDocument();
    });

    it("still toasts once for a destructive call the user allowed on that page", async () => {
      renderHost(<UnsavedPage />);
      const call = start("test_discard");
      const confirm = await screen.findByRole("button", { name: "Discard" });
      await waitFor(() => expect(confirm).toBeEnabled(), { timeout: ARM_DELAY_MS * 3 });
      fireEvent.click(confirm);

      await expect(settle(call)).resolves.toEqual({ ok: true, result: null });
      expect(await screen.findAllByText("Discard the draft: allowed")).toHaveLength(1);
    });
  });

  it("changes nothing and shows no toast when the user cancels", async () => {
    renderHost();
    const call = start("test_discard");
    fireEvent.click(await screen.findByRole("button", { name: "Cancel" }));
    await expect(settle(call)).resolves.toMatchObject({ ok: false, error: { code: "declined" } });
    expect(screen.getByTestId("draft")).toHaveTextContent("hello");
    expect(screen.queryByText(/allowed/)).not.toBeInTheDocument();
  });

  it("declines on Escape", async () => {
    renderHost();
    const call = start("test_discard");
    fireEvent.keyDown(await screen.findByRole("dialog"), { key: "Escape" });
    await expect(settle(call)).resolves.toMatchObject({ ok: false, error: { code: "declined" } });
  });

  it("closes the question when the agent gives up on the call", async () => {
    renderHost();
    const controller = new AbortController();
    const call = start("test_discard", {}, controller.signal);
    await screen.findByRole("dialog");
    act(() => controller.abort());
    await expect(settle(call)).resolves.toMatchObject({ ok: false, error: { code: "aborted" } });
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(screen.getByTestId("draft")).toHaveTextContent("hello");
  });

  it("holds the screensaver off while a call waits for the user", async () => {
    renderHost();
    expect(getScreensaverSnapshot().inhibited).toBe(false);
    const call = start("test_discard");
    await screen.findByRole("dialog");
    expect(getScreensaverSnapshot().inhibited).toBe(true);
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    await settle(call);
    await waitFor(() => expect(getScreensaverSnapshot().inhibited).toBe(false));
  });
});

describe("AgentHost assistant", () => {
  const gpu = { requestAdapter: async () => ({ features: new Set(["shader-f16"]), limits: { maxBufferSize: 2 ** 30 } }) };

  beforeEach(() => {
    localStorage.setItem(CORE_STORAGE_KEY_OWNER_MODE, "true");
    Object.defineProperty(navigator, "gpu", { value: gpu, configurable: true });
  });

  afterEach(() => {
    localStorage.clear();
    Reflect.deleteProperty(navigator, "gpu");
  });

  it("runs the assistant's calls through the registry, so the user is asked as for any agent", async () => {
    const model = scriptedModel([{ route: "test_discard" }, { arguments: {} }, { route: "reply" }, { reply: "Discarded the draft." }]);
    const client = {
      load: jest.fn(async (modelId: string) => ({ modelId })),
      complete: model.complete as unknown as AssistantDeps["client"]["complete"],
      cached: jest.fn(async (modelIds: string[]) => modelIds),
      delete: jest.fn(async () => null),
    };
    renderHost(
      <>
        <AssistantLauncher />
        <DraftPage />
      </>,
      client,
    );

    fireEvent.click(screen.getByRole("button", { name: "Assistant" }));
    fireEvent.click(await screen.findByRole("button", { name: "Download and Start" }));
    const input = await screen.findByRole("textbox", { name: "Message the assistant" });
    fireEvent.change(input, { target: { value: "Throw the draft away" } });
    fireEvent.keyDown(input, { key: "Enter" });

    const question = await screen.findByRole("dialog", { name: "Discard the draft?" });
    expect(question).toHaveTextContent("The RetroStack assistant asks");
    expect(getScreensaverSnapshot().inhibited).toBe(true);
    const confirm = screen.getByRole("button", { name: "Discard" });
    await waitFor(() => expect(confirm).toBeEnabled(), { timeout: ARM_DELAY_MS * 3 });
    fireEvent.click(confirm);

    expect(await screen.findByText("Discarded the draft.")).toBeInTheDocument();
    expect(screen.getByTestId("draft")).toHaveTextContent("");
    await waitFor(() => expect(getScreensaverSnapshot().inhibited).toBe(false));
  });
});
