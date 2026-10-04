import { checkCoverage, type AgentCoverageMap } from "@/core/agent/lib/coverage";

type Modal = "export" | "tips" | "resize";

describe("checkCoverage", () => {
  it("accepts maps whose tools exist and whose exclusions say why", () => {
    const modals: AgentCoverageMap<Modal, "charrom_export" | "charrom_resize"> = {
      export: { tool: "charrom_export" },
      tips: { excluded: "Tips overlay; agents read tool descriptions instead" },
      resize: { tool: "charrom_resize", op: "crop" },
    };
    expect(checkCoverage({ modals }, new Set(["charrom_export", "charrom_resize"]))).toEqual([]);
  });

  it("reports a mapping to a tool no surface publishes", () => {
    expect(checkCoverage({ modals: { export: { tool: "charrom_export" } } }, new Set())).toEqual([
      { catalogue: "modals", key: "export", problem: 'maps to "charrom_export", which no surface publishes' },
    ]);
  });

  it("reports an exclusion that gives no real reason", () => {
    expect(checkCoverage({ modals: { tips: { excluded: "n/a" } } }, new Set())).toEqual([
      { catalogue: "modals", key: "tips", problem: 'excluded without a reason ("n/a")' },
    ]);
  });

  it("refuses, at compile time, a catalogue entry left unmapped", () => {
    // @ts-expect-error "resize" is not mapped
    const partial: AgentCoverageMap<Modal, string> = { export: { tool: "a_b" }, tips: { excluded: "Tips overlay, not a feature" } };
    expect(partial).toBeDefined();
  });
});
