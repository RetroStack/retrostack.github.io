/**
 * The project store reads localStorage when its module is evaluated, so a corrupt record
 * used to throw before any component could render. Each case re-imports the module.
 */

import "./setup";

const KEY = "retro-asm-ide:projects";

async function freshStore() {
  jest.resetModules();
  const quiet = jest.spyOn(console, "warn").mockImplementation(() => {});
  try {
    return (await import("@/tools/ide/store/project-store")).useProjectStore;
  } finally {
    quiet.mockRestore();
  }
}

const VALID = {
  id: "p1",
  name: "Demo",
  machineId: "trs80-model1",
  files: [{ name: "main.asm", content: "NOP" }],
  mainFile: "main.asm",
  createdAt: 1,
  updatedAt: 2,
};

describe("project storage", () => {
  it("loads a well-formed project list", async () => {
    localStorage.setItem(KEY, JSON.stringify([VALID]));
    expect((await freshStore()).getState().projects).toEqual([VALID]);
  });

  it.each([
    ["unparseable", "{not json"],
    ["not a list", JSON.stringify({ projects: [VALID] })],
    ["a list of the wrong shape", JSON.stringify([{ id: 1, files: "main.asm" }])],
  ])("starts empty when the stored value is %s", async (_, raw) => {
    localStorage.setItem(KEY, raw);
    expect((await freshStore()).getState().projects).toEqual([]);
  });
});
