/**
 * The project store reads localStorage when its module is evaluated, so a corrupt record
 * used to throw before any component could render. Each case re-imports the module.
 */

import "@/tools/ide/testing/dom-setup";

const KEY = "retro-asm-ide:projects";

const KEPT = `${KEY}-corrupt`;

let errors: jest.SpyInstance;
beforeEach(() => {
  localStorage.clear();
  errors = jest.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => errors.mockRestore());

async function freshStore() {
  jest.resetModules();
  const quiet = jest.spyOn(console, "warn").mockImplementation(() => {});
  try {
    return (await import("@/tools/ide/store/project-store")).useProjectStore;
  } finally {
    quiet.mockRestore();
  }
}

/** The error toasts raised by the same load of the modules as the store just imported. */
async function errorToasts(): Promise<string[]> {
  const { useToastStore } = await import("@/tools/ide/store/toast-store");
  return useToastStore
    .getState()
    .toasts.filter((toast) => toast.type === "error")
    .map((toast) => toast.message);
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

  it("says nothing when every project could be read", async () => {
    localStorage.setItem(KEY, JSON.stringify([VALID]));
    await freshStore();

    expect(await errorToasts()).toEqual([]);
    expect(localStorage.getItem(KEPT)).toBeNull();
  });

  it.each([
    ["unparseable", "{not json"],
    ["not a list", JSON.stringify({ projects: [VALID] })],
  ])("starts empty when the stored value is %s, keeps it, and says so", async (_, raw) => {
    localStorage.setItem(KEY, raw);

    expect((await freshStore()).getState().projects).toEqual([]);
    expect(localStorage.getItem(KEPT)).toBe(raw);
    expect(await errorToasts()).toEqual(["Your saved projects could not be read and were set aside."]);
  });

  it("loads the projects it can read when one of them is damaged", async () => {
    // The list was checked as a whole. One bad entry made all of it "no
    // projects", with only a console warning, and the next save wrote an empty
    // list over every project the user had.
    const second = { ...VALID, id: "p2", name: "Second" };
    const raw = JSON.stringify([VALID, { id: 1, files: "main.asm" }, second]);
    localStorage.setItem(KEY, raw);

    const store = await freshStore();

    expect(store.getState().projects).toEqual([VALID, second]);
    expect(localStorage.getItem(KEPT)).toBe(raw);
    expect(await errorToasts()).toEqual(["1 saved project could not be read and was set aside."]);
    expect(errors).toHaveBeenCalled();
  });

  it("counts the damaged projects in what it tells the user", async () => {
    localStorage.setItem(KEY, JSON.stringify([{ nope: true }, VALID, null, "x"]));

    await freshStore();

    expect(await errorToasts()).toEqual(["3 saved projects could not be read and were set aside."]);
  });

  it("says it once, however often the list is read before the next save", async () => {
    localStorage.setItem(KEY, JSON.stringify([VALID, { nope: true }]));
    await freshStore();
    const { readJsonList } = await import("@/tools/ide/lib/persistence");
    const { reportDiscarded } = await import("@/tools/ide/lib/storage-report");
    const { isProject } = await import("@/tools/ide/store/project-store");

    reportDiscarded(readJsonList(KEY, isProject), "saved project", "saved projects");

    expect(await errorToasts()).toHaveLength(1);
  });

  it("still holds the damaged project after the next save rewrites the list", async () => {
    const damaged = { ...VALID, id: "lost", files: "main.asm" };
    const raw = JSON.stringify([VALID, damaged]);
    localStorage.setItem(KEY, raw);
    const store = await freshStore();

    store.getState().createProject("New", "trs80-model1");

    expect(JSON.parse(localStorage.getItem(KEY)!).map((project: { name: string }) => project.name)).toEqual(["Demo", "New"]);
    expect(localStorage.getItem(KEPT)).toBe(raw);
  });
});

/*
 * A new project read the clock twice, once for "created" and once for
 * "updated", so a project nobody had touched could say it was changed a
 * millisecond after it was made.
 */
describe("a new project", () => {
  it("is stamped once: created and updated at the same moment, though the clock moves on", async () => {
    const useProjectStore = await freshStore();
    let tick = 1_700_000_000_000;
    const clock = jest.spyOn(Date, "now").mockImplementation(() => (tick += 7));
    try {
      useProjectStore.getState().createProject("Demo", "trs80-model1");
    } finally {
      clock.mockRestore();
    }

    const [project] = useProjectStore.getState().projects;
    expect(project.name).toBe("Demo");
    expect(project.updatedAt).toBe(project.createdAt);
    expect(project.createdAt).toBeGreaterThan(1_700_000_000_000);
  });
});
