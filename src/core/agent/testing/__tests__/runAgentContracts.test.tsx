import { screen } from "@testing-library/react";
import { useState } from "react";
import { useAgentTools } from "@/core/agent/hooks/useAgentTools";
import { s } from "@/core/agent/lib/schema";
import { defineAgentTool } from "@/core/agent/lib/types";
import { runAgentContracts, type AgentContractCases } from "@/core/agent/testing/runAgentContracts";

/**
 * The runner, proved on a small page: a list an agent can read, add to and
 * clear. Its generated tests are the assertions; what the page shows is what
 * the declined case compares.
 */

const listItems = defineAgentTool({
  name: "demo_list_items",
  title: "List items",
  description: "List the items.",
  inputSchema: s.object({}),
  effect: "read",
});

const addItem = defineAgentTool({
  name: "demo_add_item",
  title: "Add an item",
  description: "Add an item to the end of the list.",
  inputSchema: s.object({ text: s.string({ minLength: 1 }) }, { required: ["text"] }),
  effect: "edit",
});

const clearItems = defineAgentTool({
  name: "demo_clear_items",
  title: "Clear the list",
  description: "Remove every item.",
  inputSchema: s.object({}),
  effect: "destructive",
  confirm: () => ({ title: "Clear the list?", message: "Every item is lost." }),
});

const SPECS = [listItems, addItem, clearItems] as const;

function DemoPage() {
  const [items, setItems] = useState<string[]>([]);
  useAgentTools(SPECS, {
    demo_list_items: () => items,
    demo_add_item: ({ text }) => {
      setItems([...items, text]);
      return { count: items.length + 1 };
    },
    demo_clear_items: { run: () => setItems([]), needsConfirm: () => items.length > 0 },
  });
  return <ul>{items.map((item) => <li key={item}>{item}</li>)}</ul>;
}

runAgentContracts({
  surface: "/demo",
  specs: SPECS,
  render: () => <DemoPage />,
  snapshot: () => screen.queryAllByRole("listitem").map((item) => item.textContent),
  cases: {
    demo_list_items: [
      {
        name: "lists what was added, in order",
        input: {},
        arrange: async ({ call }) => {
          await call("demo_add_item", { text: "a" });
          await call("demo_add_item", { text: "b" });
        },
        assert: (result) => expect(result).toEqual({ ok: true, result: ["a", "b"] }),
      },
    ],
    demo_add_item: [
      {
        name: "adds the item and shows it",
        input: { text: "LD A,1" },
        assert: (result) => {
          expect(result).toEqual({ ok: true, result: { count: 1 } });
          expect(screen.getByText("LD A,1")).toBeInTheDocument();
        },
      },
      {
        name: "refuses empty text",
        input: { text: "" },
        assert: (result) => expect(result).toMatchObject({ ok: false, error: { code: "invalid-input" } }),
      },
    ],
    demo_clear_items: [
      {
        name: "empties the list once confirmed",
        input: {},
        arrange: async ({ call }) => {
          await call("demo_add_item", { text: "a" });
        },
        assert: () => expect(screen.queryAllByRole("listitem")).toHaveLength(0),
      },
    ],
  },
});

describe("AgentContractCases", () => {
  it("wants a case for every tool on the surface, at compile time", () => {
    // @ts-expect-error demo_clear_items has no cases
    const missing: AgentContractCases<typeof SPECS> = { demo_list_items: [], demo_add_item: [] };
    expect(missing).toBeDefined();
  });
});
