import { AgentRegistry } from "@/core/agent/lib/registry";
import { s } from "@/core/agent/lib/schema";
import { defineAgentTool } from "@/core/agent/lib/types";
import { findModelContext, mirrorToWebMcp, type ModelContextLike, type WebMcpTool } from "@/core/agent/lib/webmcp";

/**
 * WebMCP as the 2 October 2026 draft describes it: a promise from
 * registerTool, a rejection for a duplicate name, removal by aborting the
 * registration's signal. It records what the page did so tests can check it.
 */
class FakeModelContext implements ModelContextLike {
  readonly tools = new Map<string, WebMcpTool>();
  readonly log: string[] = [];

  registerTool(tool: WebMcpTool, options: { signal?: AbortSignal } = {}): Promise<void> {
    if (this.tools.has(tool.name)) return Promise.reject(new DOMException(`Duplicate tool name "${tool.name}"`, "InvalidStateError"));
    this.tools.set(tool.name, tool);
    this.log.push(`+${tool.name}`);
    options.signal?.addEventListener("abort", () => {
      this.tools.delete(tool.name);
      this.log.push(`-${tool.name}`);
    });
    return Promise.resolve();
  }

  /** What an agent does: call a registered tool by name. */
  execute(name: string, input: unknown, signal?: AbortSignal): Promise<unknown> {
    const tool = this.tools.get(name);
    if (!tool) throw new Error(`no tool ${name}`);
    return tool.execute(input, { signal });
  }
}

const greet = defineAgentTool({
  name: "test_greet",
  title: "Greet",
  description: "Greet someone. Returns the greeting.",
  inputSchema: s.object({ who: s.string() }, { required: ["who"] }),
  effect: "read",
});

const wipe = defineAgentTool({
  name: "test_wipe",
  title: "Wipe",
  description: "Wipe everything.",
  inputSchema: s.object({}),
  effect: "destructive",
  confirm: () => ({ title: "Wipe?", message: "Everything goes." }),
});

function setup(confirm = async () => true) {
  const registry = new AgentRegistry({ confirm });
  const browser = new FakeModelContext();
  return { registry, browser };
}

describe("findModelContext", () => {
  it("prefers document.modelContext, as the draft and Chrome 150 on have it", () => {
    const fromDocument = new FakeModelContext();
    const fromNavigator = new FakeModelContext();
    expect(findModelContext({ document: { modelContext: fromDocument }, navigator: { modelContext: fromNavigator } })).toBe(fromDocument);
  });

  it("falls back to navigator.modelContext, as Chrome 149 has it", () => {
    const fromNavigator = new FakeModelContext();
    expect(findModelContext({ document: {}, navigator: { modelContext: fromNavigator } })).toBe(fromNavigator);
  });

  it("finds nothing in a browser without WebMCP, or with something else by that name", () => {
    expect(findModelContext({ document: {}, navigator: {} })).toBeNull();
    expect(findModelContext({ document: { modelContext: {} } })).toBeNull();
    expect(findModelContext()).toBeNull();
  });
});

describe("mirrorToWebMcp", () => {
  it("publishes each tool with its schema, title and hints", () => {
    const { registry, browser } = setup();
    registry.register({ spec: greet, execute: ({ who }: { who: string }) => `Hello ${who}` });
    registry.register({ spec: wipe, execute: () => null });
    mirrorToWebMcp(registry, browser);
    expect([...browser.tools.keys()]).toEqual(["test_greet", "test_wipe"]);
    const tool = browser.tools.get("test_greet");
    expect(tool).toMatchObject({
      name: "test_greet",
      title: "Greet",
      description: "Greet someone. Returns the greeting.",
      inputSchema: { type: "object", properties: { who: { type: "string" } }, required: ["who"], additionalProperties: false },
      annotations: { readOnlyHint: true },
    });
    expect(browser.tools.get("test_wipe")?.annotations).toEqual({ consequentialHint: true });
  });

  it("runs a call from the browser's agent through the registry", async () => {
    const { registry, browser } = setup();
    registry.register({ spec: greet, execute: ({ who }: { who: string }) => `Hello ${who}` });
    mirrorToWebMcp(registry, browser);
    await expect(browser.execute("test_greet", { who: "Ada" })).resolves.toEqual({ ok: true, result: "Hello Ada" });
    await expect(browser.execute("test_greet", {})).resolves.toEqual({
      ok: false,
      error: { code: "invalid-input", message: "/who: is required" },
    });
  });

  it("asks the user before a destructive call from the browser's agent, naming it as the caller", async () => {
    const confirm = jest.fn(async () => false);
    const { registry, browser } = setup(confirm);
    const execute = jest.fn();
    registry.register({ spec: wipe, execute });
    mirrorToWebMcp(registry, browser);
    await expect(browser.execute("test_wipe", {})).resolves.toMatchObject({ ok: false, error: { code: "declined" } });
    expect(confirm).toHaveBeenCalledWith(expect.objectContaining({ caller: "browser", tool: { name: "test_wipe", title: "Wipe" } }));
    expect(execute).not.toHaveBeenCalled();
  });

  it("passes the agent's cancellation on to the call", async () => {
    const { registry, browser } = setup();
    registry.register({ spec: greet, execute: (_input: unknown, ctx) => ctx.waitFor(() => false, { timeoutMs: 10_000 }) });
    mirrorToWebMcp(registry, browser);
    const controller = new AbortController();
    const call = browser.execute("test_greet", { who: "Ada" }, controller.signal);
    controller.abort();
    await expect(call).resolves.toMatchObject({ ok: false, error: { code: "aborted" } });
  });

  it("parses input an early build hands over as JSON text", async () => {
    const { registry, browser } = setup();
    registry.register({ spec: greet, execute: ({ who }: { who: string }) => `Hello ${who}` });
    mirrorToWebMcp(registry, browser);
    await expect(browser.execute("test_greet", '{"who":"Grace"}')).resolves.toEqual({ ok: true, result: "Hello Grace" });
    await expect(browser.execute("test_greet", "not json")).resolves.toMatchObject({ ok: false, error: { code: "invalid-input" } });
  });

  it("follows the registry as pages add and remove tools", () => {
    const { registry, browser } = setup();
    mirrorToWebMcp(registry, browser);
    const remove = registry.register({ spec: greet, execute: () => "hi" });
    expect(browser.tools.has("test_greet")).toBe(true);
    remove();
    expect(browser.tools.has("test_greet")).toBe(false);
    registry.register({ spec: greet, execute: () => "hi again" });
    expect(browser.log).toEqual(["+test_greet", "-test_greet", "+test_greet"]);
  });

  it("does not re-register tools when only the queue changes", async () => {
    const { registry, browser } = setup();
    registry.register({ spec: greet, execute: () => "hi" });
    mirrorToWebMcp(registry, browser);
    await browser.execute("test_greet", { who: "x" });
    expect(browser.log).toEqual(["+test_greet"]);
  });

  it("removes everything it published when stopped, and can start again", () => {
    const { registry, browser } = setup();
    registry.register({ spec: greet, execute: () => "hi" });
    registry.register({ spec: wipe, execute: () => null });
    const stop = mirrorToWebMcp(registry, browser);
    stop();
    expect(browser.tools.size).toBe(0);
    registry.register({ spec: defineAgentTool({ ...greet, name: "test_later" }), execute: () => null });
    expect(browser.tools.size).toBe(0);
    mirrorToWebMcp(registry, browser);
    expect([...browser.tools.keys()]).toEqual(["test_greet", "test_wipe", "test_later"]);
  });

  it("reports a refused registration and publishes the rest", async () => {
    const { registry, browser } = setup();
    await browser.registerTool({ name: "test_greet", description: "Someone else's", execute: async () => null });
    registry.register({ spec: greet, execute: () => "hi" });
    registry.register({ spec: wipe, execute: () => null });
    const onError = jest.fn();
    mirrorToWebMcp(registry, browser, { onError });
    await Promise.resolve();
    expect(onError).toHaveBeenCalledWith(expect.objectContaining({ name: "InvalidStateError" }), "test_greet");
    expect(browser.tools.has("test_wipe")).toBe(true);
  });

  it("survives a build that throws instead of rejecting", () => {
    const { registry } = setup();
    registry.register({ spec: greet, execute: () => "hi" });
    const onError = jest.fn();
    const throwing: ModelContextLike = {
      registerTool: () => {
        throw new TypeError("registerTool is not supported");
      },
    };
    expect(() => mirrorToWebMcp(registry, throwing, { onError })).not.toThrow();
    expect(onError).toHaveBeenCalledWith(expect.any(TypeError), "test_greet");
  });

  /*
   * With nobody listening the refusal went nowhere: the default was to do
   * nothing with it, and the one caller there is passes no listener. The tool
   * was simply not there for the browser's agent, and nothing said why.
   */
  it("warns of a refused registration, by the tool's name, when nobody is listening: one that rejects", async () => {
    const warn = jest.spyOn(console, "warn").mockImplementation(() => {});
    const { registry, browser } = setup();
    await browser.registerTool({ name: "test_greet", description: "Someone else's", execute: async () => null });
    registry.register({ spec: greet, execute: () => "hi" });

    mirrorToWebMcp(registry, browser);
    await Promise.resolve();
    await Promise.resolve();

    expect(warn).toHaveBeenCalledWith('[agent] the browser refused the WebMCP tool "test_greet":', expect.objectContaining({ name: "InvalidStateError" }));
    warn.mockRestore();
  });

  it("warns of a refused registration when nobody is listening: one that throws", () => {
    const warn = jest.spyOn(console, "warn").mockImplementation(() => {});
    const { registry } = setup();
    registry.register({ spec: greet, execute: () => "hi" });
    const throwing: ModelContextLike = {
      registerTool: () => {
        throw new TypeError("registerTool is not supported");
      },
    };

    mirrorToWebMcp(registry, throwing);

    expect(warn).toHaveBeenCalledWith('[agent] the browser refused the WebMCP tool "test_greet":', expect.any(TypeError));
    warn.mockRestore();
  });

  it("leaves the warning to a listener that was given", () => {
    const warn = jest.spyOn(console, "warn").mockImplementation(() => {});
    const { registry } = setup();
    registry.register({ spec: greet, execute: () => "hi" });
    const throwing: ModelContextLike = {
      registerTool: () => {
        throw new TypeError("registerTool is not supported");
      },
    };

    mirrorToWebMcp(registry, throwing, { onError: jest.fn() });

    expect(warn).not.toHaveBeenCalled();
    warn.mockRestore();
  });

  it("unregisters through a returned handle, as early previews had it", () => {
    const { registry } = setup();
    const unregister = jest.fn();
    const legacy: ModelContextLike = { registerTool: () => ({ unregister }) };
    const remove = registry.register({ spec: greet, execute: () => "hi" });
    mirrorToWebMcp(registry, legacy);
    remove();
    expect(unregister).toHaveBeenCalledTimes(1);
  });

  it("unregisters by name where a preview only offers unregisterTool", () => {
    const { registry } = setup();
    const unregisterTool = jest.fn();
    const legacy: ModelContextLike = { registerTool: () => undefined, unregisterTool };
    const remove = registry.register({ spec: greet, execute: () => "hi" });
    mirrorToWebMcp(registry, legacy);
    remove();
    expect(unregisterTool).toHaveBeenCalledWith("test_greet");
  });
});
