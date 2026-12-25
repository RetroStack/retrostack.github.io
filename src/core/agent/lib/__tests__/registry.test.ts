import {
  AgentRegistry,
  AgentToolError,
  MAX_RESULT_CHARS,
  normalisePath,
  waitFor,
  type AgentConfirmRequest,
  type AgentToolHandler,
  type ConfirmHandler,
} from "@/core/agent/lib/registry";
import { navigateAfterCall } from "@/core/agent/lib/navigation";
import { s } from "@/core/agent/lib/schema";
import { defineAgentTool, type AgentToolInput } from "@/core/agent/lib/types";
import { VfsError } from "@/core/vfs/lib/errors";

const append = defineAgentTool({
  name: "test_append",
  title: "Append",
  description: "Append a value to the list.",
  inputSchema: s.object({ value: s.integer(), delayMs: s.integer({ minimum: 0 }) }, { required: ["value"] }),
  effect: "edit",
});

const clear = defineAgentTool({
  name: "test_clear",
  title: "Clear",
  description: "Clear the list.",
  inputSchema: s.object({ reason: s.string() }),
  effect: "destructive",
  confirm: ({ reason }) => ({ title: "Clear the list?", message: reason ?? "Every value is lost.", confirmLabel: "Clear" }),
});

const run = defineAgentTool({
  name: "test_run",
  title: "Run",
  description: "Run something.",
  inputSchema: s.object({}),
  effect: "read",
});

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** A page with a list: the state every test below acts on. */
function setup(options: { confirm?: ConfirmHandler; callTimeoutMs?: number; confirmTimeoutMs?: number; abandonedSettleMs?: number } = {}) {
  const list: number[] = [];
  const asked: AgentConfirmRequest[] = [];
  const confirm: ConfirmHandler =
    options.confirm ??
    (async (request) => {
      asked.push(request);
      return true;
    });
  const registry = new AgentRegistry({
    confirm,
    callTimeoutMs: options.callTimeoutMs,
    confirmTimeoutMs: options.confirmTimeoutMs,
    abandonedSettleMs: options.abandonedSettleMs,
  });
  const appendHandler: AgentToolHandler<AgentToolInput<typeof append>> = {
    spec: append,
    async execute({ value, delayMs }) {
      const seen = [...list];
      if (delayMs) await sleep(delayMs);
      list.push(value);
      return { seen, list: [...list] };
    },
  };
  const clearHandler: AgentToolHandler<AgentToolInput<typeof clear>> = {
    spec: clear,
    execute() {
      list.length = 0;
      return { cleared: true };
    },
    needsConfirm: () => list.length > 0,
  };
  registry.register(appendHandler);
  registry.register(clearHandler);
  return { registry, list, asked };
}

describe("AgentRegistry calls", () => {
  it("runs a call and returns its JSON result", async () => {
    const { registry, list } = setup();
    await expect(registry.call("test_append", { value: 1 }, { caller: "browser" })).resolves.toEqual({
      ok: true,
      result: { seen: [], list: [1] },
    });
    expect(list).toEqual([1]);
  });

  it("refuses a tool the page does not have", async () => {
    const { registry } = setup();
    await expect(registry.call("test_missing", {}, { caller: "browser" })).resolves.toEqual({
      ok: false,
      error: { code: "unknown-tool", message: 'No tool named "test_missing" on this page.' },
    });
  });

  it("refuses invalid input without running or waiting for the queue", async () => {
    const { registry, list } = setup();
    const slow = registry.call("test_append", { value: 1, delayMs: 50 }, { caller: "browser" });
    const invalid = await registry.call("test_append", { value: "two" }, { caller: "browser" });
    expect(invalid).toEqual({ ok: false, error: { code: "invalid-input", message: "/value: expected an integer, got string" } });
    expect(list).toEqual([]);
    await slow;
    expect(list).toEqual([1]);
  });

  it("treats a missing input as no arguments", async () => {
    const registry = new AgentRegistry({ confirm: async () => true });
    registry.register({ spec: run, execute: () => "done" });
    await expect(registry.call("test_run", undefined, { caller: "assistant" })).resolves.toEqual({ ok: true, result: "done" });
  });
});

describe("AgentRegistry queue", () => {
  it("runs calls one at a time in arrival order, each seeing the state the previous one left", async () => {
    const { registry, list } = setup();
    const results = await Promise.all([
      registry.call("test_append", { value: 1, delayMs: 30 }, { caller: "browser" }),
      registry.call("test_append", { value: 2 }, { caller: "assistant" }),
      registry.call("test_append", { value: 3, delayMs: 10 }, { caller: "browser" }),
    ]);
    expect(list).toEqual([1, 2, 3]);
    expect(results.map((r) => r.ok && (r.result as { seen: number[] }).seen)).toEqual([[], [1], [1, 2]]);
  });

  it("keeps going after a call fails", async () => {
    const { registry, list } = setup();
    registry.register({
      spec: run,
      execute: () => {
        throw new Error("boom");
      },
    });
    const [failed, next] = await Promise.all([
      registry.call("test_run", {}, { caller: "browser" }),
      registry.call("test_append", { value: 7 }, { caller: "browser" }),
    ]);
    expect(failed).toEqual({ ok: false, error: { code: "failed", message: "boom" } });
    expect(next.ok).toBe(true);
    expect(list).toEqual([7]);
  });

  it("reports busy while a call runs or waits, and tells subscribers", async () => {
    const { registry } = setup();
    const seen: boolean[] = [];
    registry.subscribe(() => seen.push(registry.isBusy()));
    const call = registry.call("test_append", { value: 1, delayMs: 10 }, { caller: "browser" });
    expect(registry.isBusy()).toBe(true);
    await call;
    expect(registry.isBusy()).toBe(false);
    expect(seen).toEqual([true, false]);
  });

  it("abandons a call that runs over the timeout and moves on", async () => {
    const { registry, list } = setup({ callTimeoutMs: 30, abandonedSettleMs: 60 });
    let signal: AbortSignal | undefined;
    registry.register({
      spec: run,
      execute: (_input: unknown, ctx) => {
        signal = ctx.signal;
        return new Promise(() => {});
      },
    });
    const [stuck, next] = await Promise.all([
      registry.call("test_run", {}, { caller: "browser" }),
      registry.call("test_append", { value: 1 }, { caller: "browser" }),
    ]);
    expect(stuck).toEqual({ ok: false, error: { code: "timeout", message: "The call ran over 0.03 s and was abandoned." } });
    expect(signal?.aborted).toBe(true);
    expect(next.ok).toBe(true);
    expect(list).toEqual([1]);
  });
});

describe("AgentRegistry, a binding that is still running after its call was given up", () => {
  // Giving up a call - a timeout, a cancel - answers the caller at once, but
  // cannot stop the binding: it runs on. The next call used to start beside
  // it, two bindings changing one page at the same time.
  function slow(registry: AgentRegistry, settleAfterMs: number, log: string[]) {
    registry.register({
      spec: run,
      execute: async () => {
        log.push("slow started");
        await sleep(settleAfterMs);
        log.push("slow settled");
      },
    });
  }
  const after = defineAgentTool({ name: "test_after", title: "After", description: "Run after the slow one.", inputSchema: s.object({}), effect: "read" });
  const logging = (registry: AgentRegistry, log: string[]) => registry.register({ spec: after, execute: () => void log.push("next started") });

  it("answers the caller at once, and holds the next call until the binding has settled", async () => {
    const { registry } = setup({ callTimeoutMs: 20 });
    const log: string[] = [];
    slow(registry, 150, log);
    logging(registry, log);

    const stuck = registry.call("test_run", {}, { caller: "browser" }).then((result) => {
      log.push(`slow answered ${result.ok ? "ok" : result.error.code}`);
    });
    const next = registry.call("test_after", {}, { caller: "browser" });
    await Promise.all([stuck, next]);

    expect(log).toEqual(["slow started", "slow answered timeout", "slow settled", "next started"]);
  });

  it("does the same for a call the caller cancelled", async () => {
    const { registry } = setup();
    const log: string[] = [];
    slow(registry, 120, log);
    logging(registry, log);
    const cancel = new AbortController();

    const stuck = registry.call("test_run", {}, { caller: "browser", signal: cancel.signal });
    const next = registry.call("test_after", {}, { caller: "browser" });
    await sleep(10);
    cancel.abort();
    await expect(stuck).resolves.toMatchObject({ ok: false, error: { code: "aborted" } });
    expect(log).toEqual(["slow started"]);
    await next;

    expect(log).toEqual(["slow started", "slow settled", "next started"]);
  });

  it("does not wait for ever: a binding that never settles holds the queue for a moment only", async () => {
    const { registry } = setup({ callTimeoutMs: 20, abandonedSettleMs: 80 });
    const log: string[] = [];
    registry.register({ spec: run, execute: () => new Promise(() => {}) });
    logging(registry, log);
    const started = Date.now();

    await Promise.all([registry.call("test_run", {}, { caller: "browser" }), registry.call("test_after", {}, { caller: "browser" })]);

    expect(log).toEqual(["next started"]);
    const waited = Date.now() - started;
    expect(waited).toBeGreaterThanOrEqual(90);
    expect(waited).toBeLessThan(1500);
  });

  it("does not hold the queue after a call that finished in its own time", async () => {
    const { registry } = setup({ abandonedSettleMs: 5000 });
    const started = Date.now();

    await registry.call("test_append", { value: 1 }, { caller: "browser" });
    await registry.call("test_append", { value: 2 }, { caller: "browser" });

    expect(Date.now() - started).toBeLessThan(1000);
  });

  describe("and ends by opening another page", () => {
    function navigating(registry: AgentRegistry, push: (href: string) => void) {
      registry.register({
        spec: run,
        execute: async () => {
          await sleep(60);
          return navigateAfterCall(push, "/tools/somewhere/", { id: "new" });
        },
      });
    }

    it("does not open it: the caller was told the call was given up", async () => {
      // The navigation is scheduled when the binding returns, which is after
      // the caller heard "aborted". It went ahead and left the page anyway.
      const { registry } = setup();
      const push = jest.fn();
      navigating(registry, push);
      const cancel = new AbortController();

      const call = registry.call("test_run", {}, { caller: "browser", signal: cancel.signal });
      await sleep(10);
      cancel.abort();
      await expect(call).resolves.toMatchObject({ ok: false, error: { code: "aborted" } });
      await sleep(150);

      expect(push).not.toHaveBeenCalled();
    });

    it("opens it when the call ran to its end", async () => {
      const { registry } = setup();
      const push = jest.fn();
      navigating(registry, push);

      await expect(registry.call("test_run", {}, { caller: "browser" })).resolves.toEqual({ ok: true, result: { id: "new", navigatingTo: "/tools/somewhere/" } });
      await sleep(20);

      expect(push).toHaveBeenCalledTimes(1);
      expect(push).toHaveBeenCalledWith("/tools/somewhere/");
    });
  });
});

describe("AgentRegistry cancellation", () => {
  it("does not run a call cancelled while it waited", async () => {
    const { registry, list } = setup();
    const controller = new AbortController();
    const first = registry.call("test_append", { value: 1, delayMs: 20 }, { caller: "browser" });
    const second = registry.call("test_append", { value: 2 }, { caller: "browser", signal: controller.signal });
    controller.abort();
    await first;
    await expect(second).resolves.toEqual({ ok: false, error: { code: "aborted", message: "The call was cancelled before it ran." } });
    expect(list).toEqual([1]);
  });

  it("returns at once when a running call is cancelled, with the binding's signal aborted", async () => {
    const registry = new AgentRegistry({ confirm: async () => true });
    let signal: AbortSignal | undefined;
    registry.register({
      spec: run,
      execute: (_input: unknown, ctx) => {
        signal = ctx.signal;
        return ctx.waitFor(() => false, { timeoutMs: 10_000 });
      },
    });
    const controller = new AbortController();
    const call = registry.call("test_run", {}, { caller: "assistant", signal: controller.signal });
    await sleep(5);
    controller.abort();
    await expect(call).resolves.toEqual({ ok: false, error: { code: "aborted", message: "The call was cancelled." } });
    expect(signal?.aborted).toBe(true);
  });

  it("aborts a running call when its page unregisters the tool", async () => {
    const registry = new AgentRegistry({ confirm: async () => true });
    const unregister = registry.register({ spec: run, execute: (_input: unknown, ctx) => ctx.waitFor(() => false, { timeoutMs: 10_000 }) });
    const call = registry.call("test_run", {}, { caller: "browser" });
    await sleep(5);
    unregister();
    await expect(call).resolves.toEqual({ ok: false, error: { code: "aborted", message: "The page closed during the call." } });
    expect(registry.has("test_run")).toBe(false);
  });

  it("does not run a queued call whose tool went away before its turn", async () => {
    const { registry, list } = setup();
    const ran = jest.fn();
    const unregister = registry.register({ spec: run, execute: ran });
    const first = registry.call("test_append", { value: 1, delayMs: 20 }, { caller: "browser" });
    const second = registry.call("test_run", {}, { caller: "browser" });
    unregister();
    await first;
    await expect(second).resolves.toEqual({ ok: false, error: { code: "aborted", message: "The page changed before the call ran." } });
    expect(ran).not.toHaveBeenCalled();
    expect(list).toEqual([1]);
  });
});

describe("AgentRegistry confirmation", () => {
  it("asks before a destructive call, naming the caller and the tool", async () => {
    const { registry, list, asked } = setup();
    await registry.call("test_append", { value: 1 }, { caller: "browser" });
    await expect(registry.call("test_clear", { reason: "Start over" }, { caller: "assistant" })).resolves.toEqual({
      ok: true,
      result: { cleared: true },
    });
    expect(asked).toHaveLength(1);
    expect(asked[0]).toMatchObject({
      caller: "assistant",
      tool: { name: "test_clear", title: "Clear" },
      confirmation: { title: "Clear the list?", message: "Start over", confirmLabel: "Clear" },
    });
    expect(list).toEqual([]);
  });

  it("changes nothing when the user declines", async () => {
    const { registry, list } = setup({ confirm: async () => false });
    await registry.call("test_append", { value: 1 }, { caller: "browser" });
    await expect(registry.call("test_clear", {}, { caller: "browser" })).resolves.toEqual({
      ok: false,
      error: { code: "declined", message: "The user did not confirm, so nothing changed." },
    });
    expect(list).toEqual([1]);
  });

  it("decides whether to ask at the call's turn, after the calls before it", async () => {
    const { registry, list, asked } = setup();
    // The list is empty when the clear arrives, but not when its turn comes.
    const [, cleared] = await Promise.all([
      registry.call("test_append", { value: 1, delayMs: 10 }, { caller: "browser" }),
      registry.call("test_clear", {}, { caller: "browser" }),
    ]);
    expect(cleared.ok).toBe(true);
    expect(asked).toHaveLength(1);
    expect(list).toEqual([]);
  });

  it("skips the question when the binding says nothing would be lost", async () => {
    const { registry, asked } = setup();
    await expect(registry.call("test_clear", {}, { caller: "browser" })).resolves.toEqual({ ok: true, result: { cleared: true } });
    expect(asked).toEqual([]);
  });

  it("takes an unanswered question as a refusal, and tells the dialog to close", async () => {
    let request: AgentConfirmRequest | undefined;
    const { registry, list } = setup({
      confirmTimeoutMs: 20,
      confirm: (r) => {
        request = r;
        return new Promise(() => {});
      },
    });
    await registry.call("test_append", { value: 1 }, { caller: "browser" });
    await expect(registry.call("test_clear", {}, { caller: "browser" })).resolves.toMatchObject({ ok: false, error: { code: "declined" } });
    expect(request?.signal.aborted).toBe(true);
    expect(list).toEqual([1]);
  });

  it("reports a call cancelled during its question as cancelled, and closes the dialog", async () => {
    let request: AgentConfirmRequest | undefined;
    const { registry, list } = setup({
      confirm: (r) => {
        request = r;
        return new Promise(() => {});
      },
    });
    await registry.call("test_append", { value: 1 }, { caller: "browser" });
    const controller = new AbortController();
    const call = registry.call("test_clear", {}, { caller: "browser", signal: controller.signal });
    await sleep(5);
    controller.abort();
    await expect(call).resolves.toEqual({ ok: false, error: { code: "aborted", message: "The call was cancelled." } });
    expect(request?.signal.aborted).toBe(true);
    expect(list).toEqual([1]);
  });

  it("does not count a confirmation that arrives after the question expired", async () => {
    let answer: ((value: boolean) => void) | undefined;
    const { registry, list } = setup({ confirmTimeoutMs: 10, confirm: () => new Promise((resolve) => (answer = resolve)) });
    await registry.call("test_append", { value: 1 }, { caller: "browser" });
    const call = registry.call("test_clear", {}, { caller: "browser" });
    await sleep(30);
    answer?.(true);
    await expect(call).resolves.toMatchObject({ ok: false, error: { code: "declined" } });
    expect(list).toEqual([1]);
  });
});

describe("AgentRegistry readiness", () => {
  /** A page that loads its list a moment after its tools appear, as a library reading storage does. */
  function loadingPage() {
    const page = { loaded: false, list: [] as number[] };
    const asked: AgentConfirmRequest[] = [];
    const registry = new AgentRegistry({
      confirm: async (request) => {
        asked.push(request);
        return true;
      },
    });
    registry.register<AgentToolInput<typeof clear>>({
      spec: clear,
      execute: () => ({ cleared: page.list.splice(0).length }),
      needsConfirm: () => page.list.length > 0,
      ready: () => page.loaded,
    });
    const load = () => {
      page.list.push(1, 2, 3);
      page.loaded = true;
    };
    return { registry, page, asked, load };
  }

  it("holds a call until its page has loaded, then asks and runs it on what loaded", async () => {
    const { registry, asked, load } = loadingPage();
    const call = registry.call("test_clear", {}, { caller: "browser" });
    await sleep(40);
    // Asked before the load, the binding would see nothing to lose and skip the question.
    expect(asked).toEqual([]);
    load();
    await expect(call).resolves.toEqual({ ok: true, result: { cleared: 3 } });
    expect(asked).toHaveLength(1);
  });

  it("asks the handler's question when it has one, and the spec's otherwise", async () => {
    const { registry, asked, load, page } = loadingPage();
    load();
    await registry.call("test_clear", {}, { caller: "browser" });
    expect(asked[0]!.confirmation.title).toBe("Clear the list?");

    const named = new AgentRegistry({
      confirm: async (request) => {
        asked.push(request);
        return true;
      },
    });
    named.register<AgentToolInput<typeof clear>>({
      spec: clear,
      execute: () => ({ cleared: page.list.splice(0).length }),
      confirmation: () => ({ title: `Clear ${page.list.join(", ")}?`, message: "Those values are lost." }),
    });
    page.list.push(4, 5);
    await named.call("test_clear", {}, { caller: "browser" });
    expect(asked[1]!.confirmation).toEqual({ title: "Clear 4, 5?", message: "Those values are lost." });
  });

  it("runs at once when the page is already loaded", async () => {
    const { registry, load } = loadingPage();
    load();
    await expect(registry.call("test_clear", {}, { caller: "browser" })).resolves.toEqual({ ok: true, result: { cleared: 3 } });
  });

  it("stops waiting when the call is cancelled", async () => {
    const { registry, page } = loadingPage();
    const controller = new AbortController();
    const call = registry.call("test_clear", {}, { caller: "browser", signal: controller.signal });
    await sleep(20);
    controller.abort();
    await expect(call).resolves.toMatchObject({ ok: false, error: { code: "aborted" } });
    expect(page.list).toEqual([]);
  });
});

describe("AgentRegistry leave guards", () => {
  const leave = defineAgentTool({
    name: "test_leave",
    title: "Leave",
    description: "Open another page.",
    inputSchema: s.object({}),
    effect: "navigate",
  });
  const unsaved = { title: "Leave without saving?", message: "This song has changes that have not been saved.", confirmLabel: "Leave" };

  function guarded(answer: boolean) {
    const asked: AgentConfirmRequest[] = [];
    const registry = new AgentRegistry({
      confirm: async (request) => {
        asked.push(request);
        return answer;
      },
    });
    const left: string[] = [];
    registry.register({ spec: leave, execute: () => left.push("left") });
    return { registry, asked, left };
  }

  it("asks before a call leaves a page with unsaved work, and leaves once the user agrees", async () => {
    const { registry, asked, left } = guarded(true);
    registry.guardLeave(unsaved);
    await expect(registry.call("test_leave", {}, { caller: "browser" })).resolves.toMatchObject({ ok: true });
    expect(asked.map((request) => request.confirmation)).toEqual([unsaved]);
    expect(left).toEqual(["left"]);
  });

  it("stays when the user declines", async () => {
    const { registry, left } = guarded(false);
    registry.guardLeave(unsaved);
    await expect(registry.call("test_leave", {}, { caller: "browser" })).resolves.toMatchObject({ ok: false, error: { code: "declined" } });
    expect(left).toEqual([]);
  });

  it("leaves without asking once the work is saved", async () => {
    const { registry, asked, left } = guarded(false);
    const release = registry.guardLeave(unsaved);
    release();
    await registry.call("test_leave", {}, { caller: "browser" });
    expect(asked).toEqual([]);
    expect(left).toEqual(["left"]);
  });

  it("does not ask before calls that stay on the page", async () => {
    const { registry, list, asked } = setup();
    registry.guardLeave(unsaved);
    await registry.call("test_append", { value: 1 }, { caller: "browser" });
    expect(asked).toEqual([]);
    expect(list).toEqual([1]);
  });
});

describe("AgentRegistry results", () => {
  function returning(value: () => unknown) {
    const registry = new AgentRegistry({ confirm: async () => true });
    registry.register({ spec: run, execute: value });
    return registry.call("test_run", {}, { caller: "browser" });
  }

  it("returns null for a call with nothing to say", async () => {
    await expect(returning(() => undefined)).resolves.toEqual({ ok: true, result: null });
  });

  it("returns results as JSON would carry them", async () => {
    await expect(returning(() => ({ at: new Date(0), skip: undefined, list: [1, undefined] }))).resolves.toEqual({
      ok: true,
      result: { at: "1970-01-01T00:00:00.000Z", list: [1, null] },
    });
  });

  /*
   * A binding that throws something nobody meant it to (a TypeError, a bug)
   * was turned into the agent's result and left at that: its message reached
   * the agent, and its stack reached nobody. A refusal a tool makes on purpose
   * is an answer, and is not logged.
   */
  describe("what a call's failure leaves in the console", () => {
    let logged: jest.SpyInstance;
    beforeEach(() => {
      logged = jest.spyOn(console, "error").mockImplementation(() => {});
    });
    afterEach(() => logged.mockRestore());

    it("logs an exception nobody meant, with the tool's name and the error itself, and answers as before", async () => {
      const bug = new TypeError("Cannot read properties of undefined (reading 'tracks')");

      await expect(
        returning(() => {
          throw bug;
        }),
      ).resolves.toEqual({ ok: false, error: { code: "failed", message: "Cannot read properties of undefined (reading 'tracks')" } });

      expect(logged).toHaveBeenCalledTimes(1);
      expect(logged).toHaveBeenCalledWith('[agent] the tool "test_run" threw:', bug);
    });

    it("logs a rejection nobody meant the same way", async () => {
      const bug = new RangeError("Invalid array length");

      await returning(() => Promise.reject(bug));

      expect(logged).toHaveBeenCalledWith('[agent] the tool "test_run" threw:', bug);
    });

    it("logs nothing for a refusal the tool made on purpose, or for a file the filesystem refused", async () => {
      await returning(() => {
        throw new AgentToolError("conflict", "Nothing is open.");
      });
      await returning(() => Promise.reject(new VfsError("LOCKED", "The file is locked.")));

      expect(logged).not.toHaveBeenCalled();
    });

    // `?debug=agent`, for following what an agent did on a page: off unless the address asks.
    it("traces each call as it ends when the address asks for it, and not otherwise", async () => {
      const traced = jest.spyOn(console, "debug").mockImplementation(() => {});

      await returning(() => "done");
      expect(traced).not.toHaveBeenCalled();

      window.history.replaceState(null, "", "/?debug=agent");
      await returning(() => "done");
      await returning(() => {
        throw new AgentToolError("conflict", "Nothing is open.");
      });
      window.history.replaceState(null, "", "/");

      expect(traced.mock.calls.map(([line]) => String(line).replace(/\d+ ms$/, "N ms"))).toEqual([
        "[agent] test_run (read, browser): ok in N ms",
        "[agent] test_run (read, browser): conflict in N ms",
      ]);
      traced.mockRestore();
    });

    it("logs a result JSON cannot carry, since that is the tool's bug too", async () => {
      await returning(() => ({ big: BigInt(1) }));

      expect(logged).toHaveBeenCalledWith('[agent] the tool "test_run" returned a value that is not JSON:', expect.any(TypeError));
    });
  });

  it("fails a result JSON cannot carry", async () => {
    const quiet = jest.spyOn(console, "error").mockImplementation(() => {});
    const cyclic: Record<string, unknown> = {};
    cyclic.self = cyclic;
    await expect(returning(() => cyclic)).resolves.toMatchObject({ ok: false, error: { code: "failed" } });
    await expect(returning(() => ({ big: BigInt(1) }))).resolves.toMatchObject({ ok: false, error: { code: "failed" } });
    quiet.mockRestore();
  });

  it("fails a result too big to hand back, saying how to get less", async () => {
    await expect(returning(() => "x".repeat(MAX_RESULT_CHARS))).resolves.toEqual({
      ok: false,
      error: { code: "too-large", message: `The result is ${MAX_RESULT_CHARS + 2} characters, over ${MAX_RESULT_CHARS}. Ask for less, or page through it.` },
    });
  });

  it("passes a binding's own error code through", async () => {
    await expect(
      returning(() => {
        throw new AgentToolError("needs-user-gesture", "Click Start audio first.");
      }),
    ).resolves.toEqual({ ok: false, error: { code: "needs-user-gesture", message: "Click Start audio first." } });
  });

  it("puts Files refusals in the agent's vocabulary", async () => {
    await expect(returning(() => Promise.reject(new VfsError("NOT_FOUND", "No file at /a.")))).resolves.toEqual({
      ok: false,
      error: { code: "not-found", message: "No file at /a." },
    });
    await expect(returning(() => Promise.reject(new VfsError("LOCKED", "It is locked.")))).resolves.toMatchObject({ error: { code: "conflict" } });
    await expect(returning(() => Promise.reject(new VfsError("INVALID_NAME", "Bad name.")))).resolves.toMatchObject({
      error: { code: "invalid-input" },
    });
    await expect(returning(() => Promise.reject(new VfsError("IO", "Disk.")))).resolves.toMatchObject({ error: { code: "failed" } });
  });

  it("tells an agent what to do about a lock, and keeps the path it is on", async () => {
    await expect(returning(() => Promise.reject(new VfsError("LOCKED", '"/ROMs/boot.bin" is locked.', "/ROMs/boot.bin")))).resolves.toEqual({
      ok: false,
      error: { code: "conflict", message: '"/ROMs/boot.bin" is locked. Unlock it in Files to change it.' },
    });
  });

  it("keeps the id an agent asked for in the answer that it is not there", async () => {
    await expect(returning(() => Promise.reject(new VfsError("NOT_FOUND", 'No file with id "abc".', "abc")))).resolves.toEqual({
      ok: false,
      error: { code: "not-found", message: 'No file with id "abc".' },
    });
  });

  it("says a full store in the site's words, not the browser's, and still as a write that did not land", async () => {
    const full = new VfsError("QUOTA_EXCEEDED", "The quota has been exceeded.", undefined, new DOMException("The quota has been exceeded.", "QuotaExceededError"));

    await expect(returning(() => Promise.reject(full))).resolves.toEqual({
      ok: false,
      error: { code: "failed", message: "Browser storage is full. Free some space, then try again." },
    });
  });
});

describe("AgentRegistry registration", () => {
  it("lists tools in registration order and refuses a second tool with the same name", () => {
    const { registry } = setup();
    expect(registry.list().map((spec) => spec.name)).toEqual(["test_append", "test_clear"]);
    expect(() => registry.register({ spec: append, execute: () => null })).toThrow('Agent tool "test_append" is already registered');
  });

  it("only removes the registration it returned", () => {
    const registry = new AgentRegistry({ confirm: async () => true });
    const first = registry.register({ spec: run, execute: () => 1 });
    first();
    registry.register({ spec: run, execute: () => 2 });
    first();
    expect(registry.has("test_run")).toBe(true);
  });

  it("bumps its version on every change", () => {
    const registry = new AgentRegistry({ confirm: async () => true });
    const before = registry.getVersion();
    registry.register({ spec: run, execute: () => 1 })();
    expect(registry.getVersion()).toBe(before + 2);
  });
});

describe("AgentRegistry surfaces", () => {
  it("is ready for a path once a page reports it, whatever the trailing slash or query", () => {
    const registry = new AgentRegistry({ confirm: async () => true });
    const withdraw = registry.markSurface("/tools/gal/", true);
    expect(registry.isReady("/tools/gal")).toBe(true);
    expect(registry.isReady("/tools/gal/?file=1")).toBe(true);
    withdraw();
    withdraw();
    expect(registry.isReady("/tools/gal")).toBe(false);
  });

  it("is not ready while any group of the page's tools is still loading", () => {
    const registry = new AgentRegistry({ confirm: async () => true });
    registry.markSurface("/tools/chiptune-studio/edit", true);
    const loading = registry.markSurface("/tools/chiptune-studio/edit", false);
    expect(registry.isReady("/tools/chiptune-studio/edit")).toBe(false);
    loading();
    registry.markSurface("/tools/chiptune-studio/edit", true);
    expect(registry.isReady("/tools/chiptune-studio/edit")).toBe(true);
  });

  it("is not ready when the only report is loading", () => {
    const registry = new AgentRegistry({ confirm: async () => true });
    registry.markSurface("/tools/ide", false);
    expect(registry.isReady("/tools/ide")).toBe(false);
  });

  it("stays ready while any of a page's ready reports remain", () => {
    const registry = new AgentRegistry({ confirm: async () => true });
    const first = registry.markSurface("/tools/ide", true);
    const second = registry.markSurface("/tools/ide", true);
    first();
    expect(registry.isReady("/tools/ide")).toBe(true);
    second();
    expect(registry.isReady("/tools/ide")).toBe(false);
  });

  it("waits for a page to become ready, or gives up", async () => {
    const registry = new AgentRegistry({ confirm: async () => true });
    const waiting = registry.whenReady("/tools/logic", { timeoutMs: 1_000 });
    setTimeout(() => registry.markSurface("/tools/logic/", true), 10);
    await expect(waiting).resolves.toBe(true);
    await expect(registry.whenReady("/tools/disk", { timeoutMs: 20 })).resolves.toBe(false);
  });
});

describe("normalisePath", () => {
  it("drops the trailing slash, query and hash but keeps the root", () => {
    expect(normalisePath("/tools/ide/")).toBe("/tools/ide");
    expect(normalisePath("/tools/ide/?a=1#b")).toBe("/tools/ide");
    expect(normalisePath("/")).toBe("/");
  });
});

describe("waitFor", () => {
  it("resolves once the predicate holds", async () => {
    let done = false;
    setTimeout(() => (done = true), 20);
    await expect(waitFor(() => done, new AbortController().signal)).resolves.toBeUndefined();
  });

  it("names what it was waiting for when it times out", async () => {
    await expect(waitFor(() => false, new AbortController().signal, { timeoutMs: 20, what: "the song to load" })).rejects.toEqual(
      new AgentToolError("timeout", "Timed out after 20 ms waiting for the song to load."),
    );
  });

  it("stops at once when aborted", async () => {
    const controller = new AbortController();
    const waiting = waitFor(() => false, controller.signal, { timeoutMs: 10_000 });
    controller.abort();
    await expect(waiting).rejects.toMatchObject({ code: "aborted" });
    await expect(waitFor(() => true, controller.signal)).rejects.toMatchObject({ code: "aborted" });
  });
});
