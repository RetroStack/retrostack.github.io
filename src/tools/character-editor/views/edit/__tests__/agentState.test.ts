import { AgentToolError } from "@/core/agent/lib/registry";
import { openSet, type EditAgentState } from "../agentState";

describe("openSet", () => {
  it("answers conflict when no set is open: the page is not in a state for it", () => {
    // It said not-found, which is for a thing the call named and that does
    // not exist. The call named nothing; the page has nothing open.
    let thrown: unknown;
    try {
      openSet({ characterSet: null } as unknown as EditAgentState);
    } catch (error) {
      thrown = error;
    }

    expect(thrown).toBeInstanceOf(AgentToolError);
    expect(thrown).toMatchObject({ code: "conflict", message: "No character set is open." });
  });
});
