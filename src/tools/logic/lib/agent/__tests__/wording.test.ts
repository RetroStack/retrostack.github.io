/*
 * The site writes "catalog": the owner chose US spelling for its copy, and
 * what an agent is told about a tool is copy too.
 */
import { AGENT_SURFACES as DEVICES } from "@/tools/logic/lib/agent/devices/specs";
import { AGENT_SURFACES as LOGIC } from "@/tools/logic/lib/agent/logic/specs";

const specs = [...Object.values(DEVICES), ...Object.values(LOGIC)].flat();

describe("what the Logic Simulator's agent tools say", () => {
  it("are found", () => {
    expect(specs.length).toBeGreaterThan(10);
  });

  it("spells catalog the site's way, in every title, description and parameter", () => {
    const british = specs.filter((spec) => /catalogue/i.test(JSON.stringify([spec.title, spec.description, spec.inputSchema])));
    expect(british.map((spec) => spec.name)).toEqual([]);
  });
});
