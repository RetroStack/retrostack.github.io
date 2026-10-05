import { act, render, screen } from "@testing-library/react";
import { useLayoutEffect, useRef, useState } from "react";
import { AgentContext } from "@/core/agent/hooks/agentContext";
import { useAgentTools } from "@/core/agent/hooks/useAgentTools";
import { AgentRegistry, type AgentConfirmRequest } from "@/core/agent/lib/registry";
import { s } from "@/core/agent/lib/schema";
import { defineAgentTool } from "@/core/agent/lib/types";

const append = defineAgentTool({
  name: "test_append",
  title: "Append",
  description: "Append a value to the list.",
  inputSchema: s.object({ value: s.integer() }, { required: ["value"] }),
  effect: "edit",
});

const read = defineAgentTool({
  name: "test_read",
  title: "Read",
  description: "Read the list and the open document.",
  inputSchema: s.object({}),
  effect: "read",
});

const load = defineAgentTool({
  name: "test_load",
  title: "Load",
  description: "Open a document.",
  inputSchema: s.object({ id: s.string() }, { required: ["id"] }),
  effect: "edit",
});

const wipe = defineAgentTool({
  name: "test_wipe",
  title: "Wipe",
  description: "Empty the list.",
  inputSchema: s.object({}),
  effect: "destructive",
  confirm: () => ({ title: "Empty the list?", message: "Its values are lost." }),
});

const SPECS = [append, read, load, wipe] as const;
const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** A page whose bindings close over render state, as most pages' handlers do. */
function ListPage({ enabled = true, ready = true }: { enabled?: boolean; ready?: boolean }) {
  const [list, setList] = useState<number[]>([]);
  const [doc, setDoc] = useState<string | null>(null);
  const docRef = useRef(doc);
  useLayoutEffect(() => {
    docRef.current = doc;
  });
  useAgentTools(
    SPECS,
    {
      test_append: ({ value }) => {
        const next = [...list, value];
        setList(next);
        return next;
      },
      test_read: () => ({ list, doc }),
      test_load: async ({ id }, ctx) => {
        await sleep(5);
        ctx.commit(() => setDoc(id));
        await ctx.waitFor(() => docRef.current === id, { what: "the document to open" });
        return id;
      },
      test_wipe: {
        run: () => setList([]),
        needsConfirm: () => list.length > 0,
        confirmation: () => ({ title: `Wipe ${list.join(", ")}?`, message: "They are gone for good." }),
      },
    },
    { enabled, ready },
  );
  return (
    <p data-testid="list">
      {list.join(",")}|{doc}
    </p>
  );
}

function setup(ui = <ListPage />) {
  const confirm = jest.fn(async (request: AgentConfirmRequest) => request.tool.name === "test_wipe");
  const registry = new AgentRegistry({ confirm });
  const wrap = (node: React.ReactNode) => <AgentContext.Provider value={{ registry, pathname: "/tools/test/" }}>{node}</AgentContext.Provider>;
  const view = render(wrap(ui));
  const call = (name: string, input: unknown = {}) => registry.call(name, input, { caller: "assistant" });
  return { registry, confirm, view, wrap, call };
}

describe("useAgentTools", () => {
  it("applies calls made back to back in order, each seeing the state the one before it left", async () => {
    const { call } = setup();
    let results: unknown[] = [];
    await act(async () => {
      results = await Promise.all([call("test_append", { value: 1 }), call("test_append", { value: 2 }), call("test_read")]);
    });
    expect(results).toEqual([
      { ok: true, result: [1] },
      { ok: true, result: [1, 2] },
      { ok: true, result: { list: [1, 2], doc: null } },
    ]);
    expect(screen.getByTestId("list").textContent).toBe("1,2|");
  });

  it("has a call's changes on screen by the time it returns", async () => {
    const { call } = setup();
    await act(async () => {
      await call("test_append", { value: 7 });
      expect(screen.getByTestId("list").textContent).toBe("7|");
    });
  });

  it("lets an async binding commit, wait for the page, and the next call see it", async () => {
    const { call } = setup();
    let results: unknown[] = [];
    await act(async () => {
      results = await Promise.all([call("test_load", { id: "font-1" }), call("test_read")]);
    });
    expect(results).toEqual([
      { ok: true, result: "font-1" },
      { ok: true, result: { list: [], doc: "font-1" } },
    ]);
  });

  it("fails a call whose binding throws, keeping what it changed first, so bindings check before they change", async () => {
    const registry = new AgentRegistry({ confirm: async () => true });
    function Throwing() {
      const [n, setN] = useState(0);
      useAgentTools([append] as const, {
        test_append: () => {
          setN(n + 1);
          throw new Error("No room");
        },
      });
      return <p data-testid="n">{n}</p>;
    }
    render(
      <AgentContext.Provider value={{ registry, pathname: "/tools/test" }}>
        <Throwing />
      </AgentContext.Provider>,
    );
    let result: unknown;
    await act(async () => {
      result = await registry.call("test_append", { value: 1 }, { caller: "browser" });
    });
    expect(result).toEqual({ ok: false, error: { code: "failed", message: "No room" } });
    expect(screen.getByTestId("n").textContent).toBe("1");
  });

  it("asks the binding whether a destructive call would lose anything now", async () => {
    const { confirm, call } = setup();
    await act(async () => {
      await call("test_wipe");
    });
    expect(confirm).not.toHaveBeenCalled();
    await act(async () => {
      await call("test_append", { value: 1 });
      await call("test_wipe");
    });
    expect(confirm).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId("list").textContent).toBe("|");
  });

  it("asks the binding's question, which can name what the page holds", async () => {
    const { confirm, call } = setup();
    await act(async () => {
      await call("test_append", { value: 7 });
      await call("test_wipe");
    });
    expect(confirm.mock.calls[0]![0].confirmation).toEqual({ title: "Wipe 7?", message: "They are gone for good." });
  });

  it("registers its tools only while enabled, and removes them when the page goes", () => {
    const { registry, view, wrap } = setup(<ListPage enabled={false} />);
    expect(registry.list()).toEqual([]);
    view.rerender(wrap(<ListPage enabled />));
    expect(registry.list().map((spec) => spec.name)).toEqual(["test_append", "test_read", "test_load", "test_wipe"]);
    view.unmount();
    expect(registry.list()).toEqual([]);
  });

  it("does not re-register when the page re-renders", async () => {
    const { registry, call } = setup();
    const removed: string[] = [];
    const register = registry.register.bind(registry);
    jest.spyOn(registry, "register").mockImplementation((handler) => {
      const remove = register(handler);
      return () => {
        removed.push(handler.spec.name);
        remove();
      };
    });
    await act(async () => {
      await call("test_append", { value: 1 });
      await call("test_append", { value: 2 });
    });
    expect(removed).toEqual([]);
  });

  it("reports its page loading until it says ready, and withdraws on unmount", () => {
    const { registry, view, wrap } = setup(<ListPage ready={false} />);
    expect(registry.has("test_read")).toBe(true);
    expect(registry.isReady("/tools/test")).toBe(false);
    view.rerender(wrap(<ListPage ready />));
    expect(registry.isReady("/tools/test")).toBe(true);
    view.unmount();
    expect(registry.isReady("/tools/test")).toBe(false);
  });

  it("holds a call made while its page is loading, and runs it on the page that loaded", async () => {
    const { view, wrap, call } = setup(<ListPage ready={false} />);
    let result: unknown;
    await act(async () => {
      void call("test_read").then((value) => (result = value));
      await sleep(40);
    });
    expect(result).toBeUndefined();
    act(() => view.rerender(wrap(<ListPage ready />)));
    await act(async () => {
      await sleep(40);
    });
    expect(result).toEqual({ ok: true, result: { list: [], doc: null } });
  });

  it("does nothing outside an agent host", () => {
    expect(() => render(<ListPage />)).not.toThrow();
  });

  it("types each binding's input from its spec, and refuses a missing binding at compile time", () => {
    function Typed() {
      useAgentTools([append, read] as const, {
        test_append: ({ value }) => value.toFixed(0),
        test_read: () => null,
      });
      // @ts-expect-error test_read has no binding
      useAgentTools([append, read] as const, { test_append: () => null });
      useAgentTools([append] as const, {
        test_append: () => null,
        // @ts-expect-error no spec named test_other
        test_other: () => null,
      });
      return null;
    }
    expect(Typed).toBeDefined();
  });
});
