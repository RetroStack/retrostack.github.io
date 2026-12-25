/** @jest-environment node */
/*
 * Two ways the evaluation misreported itself. `--runs x` became NaN, so every
 * model "ran" zero times and the report was empty; a task id that does not
 * exist was dropped without a word. And a check that crashed was a plain
 * FAIL, which reads as the model getting the task wrong.
 */
import { evalPlan, settleCheck } from "../evalRun";

const KNOWN = ["open_tool", "draw_glyph", "play_song"];

describe("evalPlan", () => {
  it("takes the models, the number of runs and the tasks asked for", () => {
    expect(evalPlan({ models: "small,large", runs: "2", tasks: "draw_glyph,open_tool" }, KNOWN)).toEqual({
      models: ["small", "large"],
      runs: 2,
      tasks: ["draw_glyph", "open_tool"],
    });
  });

  it("runs every task when none is named", () => {
    expect(evalPlan({ models: "small", runs: "3" }, KNOWN).tasks).toBeUndefined();
  });

  it.each(["x", "0", "-1", "1.5", ""])("refuses --runs %p, and says what it takes", (runs) => {
    expect(() => evalPlan({ models: "small", runs }, KNOWN)).toThrow(`--runs takes a whole number of 1 or more, not "${runs}".`);
  });

  it("refuses a task that does not exist, and lists the ones that do", () => {
    expect(() => evalPlan({ models: "small", runs: "1", tasks: "draw_glyph,draw_glyf,nope" }, KNOWN)).toThrow(
      'Unknown tasks: draw_glyf, nope. --tasks takes: open_tool, draw_glyph, play_song.',
    );
  });

  it("refuses an empty list of models", () => {
    expect(() => evalPlan({ models: ",", runs: "1" }, KNOWN)).toThrow("--models takes at least one model id.");
  });
});

describe("settleCheck", () => {
  it("passes on what the check found", async () => {
    expect(await settleCheck(() => true)).toEqual({ passed: true });
    expect(await settleCheck(async () => false)).toEqual({ passed: false });
  });

  it("says that a check threw, and with what, where it was a plain failure", async () => {
    expect(
      await settleCheck(() => {
        throw new TypeError("Cannot read properties of undefined (reading 'pixels')");
      }),
    ).toEqual({ passed: false, error: "check threw: Cannot read properties of undefined (reading 'pixels')" });
  });

  it("says the same of a check that fails later, by its first line", async () => {
    expect(await settleCheck(async () => Promise.reject(new Error("locator.textContent: Timeout 30000ms exceeded.\nCall log:\n  - waiting")))).toEqual({
      passed: false,
      error: "check threw: locator.textContent: Timeout 30000ms exceeded.",
    });
  });
});
