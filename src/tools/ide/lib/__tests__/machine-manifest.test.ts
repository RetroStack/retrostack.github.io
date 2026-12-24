/**
 * The list of machines, when one of them cannot be loaded.
 *
 * Each machine's config is its own chunk of the build. After a deploy, or
 * offline, one can fail to load while the others are there.
 */
type Loaders = Record<string, () => Promise<{ default: unknown }>>;

const config = (id: string) => ({ id, name: id.toUpperCase(), cpu: "z80", cpuLabel: "Z80", defaultSyntax: "z80-zilog" });

/** The manifest module over a set of loaders of the test's own, fresh each time: it remembers what it loaded. */
function manifestOver(loaders: Loaders) {
  let manifest!: typeof import("@/tools/ide/lib/machine-manifest");
  jest.isolateModules(() => {
    jest.doMock("@/tools/ide/lib/machines", () => ({ __esModule: true, default: loaders }));
    manifest = jest.requireActual("@/tools/ide/lib/machine-manifest");
  });
  return manifest;
}

afterEach(() => {
  jest.dontMock("@/tools/ide/lib/machines");
  jest.restoreAllMocks();
});

describe("the machine manifest", () => {
  it("lists the machines that loaded when one did not, and says which that was", async () => {
    // One failed chunk rejected the whole list: the machine dropdown stayed empty.
    const said = jest.spyOn(console, "error").mockImplementation(() => undefined);
    const { getMachineManifest } = manifestOver({
      one: async () => ({ default: config("one") }),
      two: () => Promise.reject(new Error("Loading chunk 7 failed")),
      three: async () => ({ default: config("three") }),
    });

    expect((await getMachineManifest()).map((machine) => machine.id)).toEqual(["one", "three"]);
    expect(said.mock.calls.map((call) => call.join(" ")).join("\n")).toMatch(/two.*Loading chunk 7 failed/);
  });

  it("tries again for a machine that did not load, rather than keeping the short list", async () => {
    jest.spyOn(console, "error").mockImplementation(() => undefined);
    let online = false;
    const { getMachineManifest } = manifestOver({
      one: async () => ({ default: config("one") }),
      two: () => (online ? Promise.resolve({ default: config("two") }) : Promise.reject(new Error("offline"))),
    });

    expect((await getMachineManifest()).map((machine) => machine.id)).toEqual(["one"]);
    online = true;
    expect((await getMachineManifest()).map((machine) => machine.id)).toEqual(["one", "two"]);
  });

  it("loads the list once when every machine is there", async () => {
    const loads = { one: 0 };
    const { getMachineManifest } = manifestOver({ one: async () => ((loads.one += 1), { default: config("one") }) });

    await getMachineManifest();
    await getMachineManifest();

    expect(loads.one).toBe(1);
  });
});
