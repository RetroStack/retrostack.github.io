import { chooseDefault, formatReport, summarise, type EvalMeta, type TaskResult } from "../evalReport";
import { mentionsNumber } from "../evalTasks";

const result = (model: string, task: string, passed: boolean, seconds = 10, run = 1): TaskResult => ({ model, task, run, passed, seconds, calls: 1 });

const meta: EvalMeta = {
  date: "2026-10-04",
  machine: "Test machine",
  gpu: "amd gcn-4",
  browser: "Chrome 154",
  webllm: "0.2.85",
  runs: 1,
  loadSeconds: { small: 12, large: 40 },
  loadErrors: {},
  cspViolations: [],
};

describe("the evaluation's verdict", () => {
  const results = [
    ...Array.from({ length: 10 }, (_, index) => result("small", `t${index}`, index < 7)),
    ...Array.from({ length: 10 }, (_, index) => result("large", `t${index}`, index < 9, 20)),
  ];

  it("counts each model's passes and its median turn", () => {
    expect(summarise(results)).toEqual([
      { model: "small", passed: 7, total: 10, rate: 0.7, medianSeconds: 10 },
      { model: "large", passed: 9, total: 10, rate: 0.9, medianSeconds: 20 },
    ]);
  });

  it("chooses the smallest model that completes 80% of its tasks, and none when none does", () => {
    expect(chooseDefault(summarise(results), ["small", "large"])).toBe("large");
    expect(chooseDefault(summarise(results.filter((entry) => entry.model === "small")), ["small", "large"])).toBeNull();
  });

  it("writes the verdict, each task's passes per model, and what did not finish", () => {
    const report = formatReport(meta, [...results, { ...result("small", "t9", false), run: 2, error: "timed out" }], ["small", "large"]);
    expect(report).toContain("| small | 7/11 | 64% | 10.0 s | 12 s |");
    expect(report).toContain("**Verdict:** large is the smallest model that completes at least 80% of its tasks.");
    expect(report).toContain("| t0 | 1/1 | 1/1 |");
    expect(report).toContain("- small, t9, run 2: timed out");
    expect(report).toContain("- **Content Security Policy violations:** none");
  });

  it("names a model that would not load, and why, and chooses among the rest", () => {
    const report = formatReport({ ...meta, loadErrors: { huge: "The GPU went away (device-lost)" } }, results, ["small", "huge", "large"]);
    expect(report).toContain("## Models that did not load\n\n- huge: The GPU went away (device-lost)");
    expect(report).toContain("**Verdict:** large is the smallest model");
  });
});

describe("mentionsNumber", () => {
  it("finds a number written as digits or as a word, and not inside another number", () => {
    expect(mentionsNumber("You have 3 songs.", 3)).toBe(true);
    expect(mentionsNumber("There are Three tracks.", 3)).toBe(true);
    expect(mentionsNumber("You have 13 songs.", 3)).toBe(false);
  });
});
