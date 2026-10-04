import { act, render } from "@testing-library/react";
import { AgentContext } from "@/core/agent/hooks/agentContext";
import { useAgentLeaveGuard } from "@/core/agent/hooks/useAgentLeaveGuard";
import { AgentRegistry, type AgentConfirmRequest } from "@/core/agent/lib/registry";
import { s } from "@/core/agent/lib/schema";
import { defineAgentTool } from "@/core/agent/lib/types";

const leave = defineAgentTool({
  name: "test_leave",
  title: "Leave",
  description: "Open another page.",
  inputSchema: s.object({}),
  effect: "navigate",
});

const unsaved = { title: "Leave without saving?", message: "This song has changes that have not been saved.", confirmLabel: "Leave" };

function Editor({ dirty }: { dirty: boolean }) {
  useAgentLeaveGuard(dirty, unsaved);
  return null;
}

function setup(dirty: boolean) {
  const asked: AgentConfirmRequest[] = [];
  const registry = new AgentRegistry({
    confirm: async (request) => {
      asked.push(request);
      return false;
    },
  });
  registry.register({ spec: leave, execute: () => "left" });
  const wrap = (node: React.ReactNode) => <AgentContext.Provider value={{ registry, pathname: "/tools/test" }}>{node}</AgentContext.Provider>;
  const view = render(wrap(<Editor dirty={dirty} />));
  const call = async () => {
    let result: unknown;
    await act(async () => {
      result = await registry.call("test_leave", {}, { caller: "assistant" });
    });
    return result;
  };
  return { asked, view, wrap, call };
}

describe("useAgentLeaveGuard", () => {
  it("asks before an agent leaves unsaved work, and stays when the user says no", async () => {
    const { asked, call } = setup(true);
    expect(await call()).toMatchObject({ ok: false, error: { code: "declined" } });
    expect(asked.map((request) => request.confirmation)).toEqual([unsaved]);
  });

  it("lets an agent leave once the work is saved", async () => {
    const { asked, view, wrap, call } = setup(true);
    view.rerender(wrap(<Editor dirty={false} />));
    expect(await call()).toEqual({ ok: true, result: "left" });
    expect(asked).toEqual([]);
  });

  it("stops guarding when the page goes", async () => {
    const { asked, view, call } = setup(true);
    view.unmount();
    expect(await call()).toEqual({ ok: true, result: "left" });
    expect(asked).toEqual([]);
  });
});
