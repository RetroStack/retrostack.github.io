/**
 * Character sets fetched from a source beside the bundled ones.
 *
 * The pipeline has always been there: a list of sources, a fetch of each, and
 * the seeding of what comes back. The list was empty, its one example was a
 * URL on another site, and the site's content policy (`connect-src 'self'`)
 * refuses every such fetch. So a source is a file of this site's own, and
 * this is the proof that one seeds.
 */
import { createMemoryFileSystem } from "@/core/vfs/lib/instance";
import { externalCharsetSources } from "@/tools/character-editor/lib/data/externalSources";
import { CHARACTER_SETS_FOLDER } from "../keys";
import { seedCharacterSets } from "../seedCharacterSets";
import { VfsCharacterSetStorage } from "../vfsCharacterSetStorage";

/** One 8x8 set of two characters, as a source file lists it. */
const LISTED = [
  {
    id: "local-test-set",
    name: "Local Test Set",
    description: "Two characters",
    source: "RetroStack",
    width: 8,
    height: 8,
    length: 2,
    manufacturer: "Acme",
    system: "Model T",
    chip: "",
    locale: "English",
    bitDirection: "msb",
    bitPadding: "right",
    data: [
      [0xff, 0, 0, 0, 0, 0, 0, 0],
      [0, 0, 0, 0, 0, 0, 0, 0x81],
    ],
  },
];

describe("character sets from a source of the site's own", () => {
  const realFetch = globalThis.fetch;
  let warn: jest.SpyInstance;

  beforeEach(() => {
    warn = jest.spyOn(console, "warn").mockImplementation(() => {});
  });
  afterEach(() => {
    externalCharsetSources.length = 0;
    globalThis.fetch = realFetch;
    warn.mockRestore();
  });

  const namesIn = async (fs: Awaited<ReturnType<typeof createMemoryFileSystem>>) => fs.list(CHARACTER_SETS_FOLDER).nodes.map((node) => node.name);

  it("lists none as shipped, and every one it lists is a path on this site", () => {
    // `connect-src 'self'`: a URL on another origin is refused before it is sent.
    for (const source of externalCharsetSources) expect(source.url).toMatch(/^\/(?!\/)/);
    expect(externalCharsetSources).toEqual([]);
  });

  it("seeds the sets a same-origin source lists, beside the bundled ones", async () => {
    externalCharsetSources.push({ id: "local", name: "Local sets", url: "/data/charsets/local.json", enabled: true });
    const fetched: string[] = [];
    globalThis.fetch = jest.fn(async (url: RequestInfo | URL) => {
      fetched.push(String(url));
      return { ok: true, status: 200, json: async () => LISTED } as Response;
    });
    const fs = await createMemoryFileSystem();

    const report = await seedCharacterSets(fs);

    expect(fetched).toEqual(["/data/charsets/local.json"]);
    const names = await namesIn(fs);
    expect(names).toContain("Local Test Set.chr");
    // Beside the bundled sets, not in place of them.
    expect(names.length).toBeGreaterThan(50);
    expect(report.blocked).toEqual([]);
    const file = await fs.readFile(`${CHARACTER_SETS_FOLDER}/Local Test Set.chr`);
    expect(file.node).toMatchObject({ builtinKey: "local-test-set" });
    expect([...(file.payload.data as Uint8Array)]).toEqual([0xff, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0x81]);
    // And the library lists it as it lists a bundled set: provided content, not the user's to change.
    const listed = (await new VfsCharacterSetStorage(fs).getAll()).find((set) => set.metadata.name === "Local Test Set");
    expect(listed?.metadata).toMatchObject({ isBuiltIn: true, manufacturer: "Acme", system: "Model T" });
    expect(listed?.config).toMatchObject({ width: 8, height: 8 });
  });

  it("seeds the bundled sets all the same when a source cannot be fetched, or is switched off", async () => {
    externalCharsetSources.push(
      { id: "gone", name: "Gone", url: "/data/charsets/gone.json", enabled: true },
      { id: "off", name: "Off", url: "/data/charsets/off.json", enabled: false },
    );
    const fetched: string[] = [];
    globalThis.fetch = jest.fn(async (url: RequestInfo | URL) => {
      fetched.push(String(url));
      throw new TypeError("Failed to fetch");
    });
    const fs = await createMemoryFileSystem();

    await seedCharacterSets(fs);

    expect(fetched).toEqual(["/data/charsets/gone.json"]);
    expect((await namesIn(fs)).length).toBeGreaterThan(50);
    expect((await namesIn(fs)).some((name) => name.startsWith("Local Test Set"))).toBe(false);
  });
});
