/** @jest-environment node */
import { buildBundle } from "@/tools/schematics/lib/kicad/bundle/buildBundle";
import { DEFAULT_DRAWING_SHEET } from "@/tools/schematics/lib/kicad/wks/defaultDrawingSheet";
import { loadProject } from "@/tools/schematics/lib/viewer/loadProject";
import { embeddedReader, hostedFileUrl, hostedReader } from "@/tools/schematics/lib/viewer/projectReader";
import { readMini } from "@/tools/schematics/testing/miniProject";

/** A fetch that answers from a table of URLs, recording what was asked for. */
function fakeFetch(answers: Record<string, { status: number; body?: unknown }>) {
  const requested: string[] = [];
  const impl = (async (input: RequestInfo | URL) => {
    const url = String(input);
    requested.push(url);
    const answer = answers[url] ?? { status: 404 };
    return { ok: answer.status >= 200 && answer.status < 300, status: answer.status, json: async () => answer.body } as Response;
  }) as typeof fetch;
  return { impl, requested };
}

const miniBundle = async (id = "mini") =>
  Object.fromEntries(
    (await buildBundle({ id, name: "mini", source: { kind: "directory", name: "mini" }, read: readMini, defaultDrawingSheet: DEFAULT_DRAWING_SHEET })).files,
  );

describe("hostedReader", () => {
  it("fetches bundle files from the project's generated/ folder", async () => {
    const { impl, requested } = fakeFetch({ "/data/schematics/trs80-model-i-g-e1/generated/project.json": { status: 200, body: { kind: "project" } } });
    await expect(hostedReader("trs80-model-i-g-e1", impl).bundle("project.json")).resolves.toEqual({ kind: "project" });
    expect(requested).toEqual(["/data/schematics/trs80-model-i-g-e1/generated/project.json"]);
  });

  it("fails loudly on a missing bundle file, which the project cannot open without", async () => {
    const { impl } = fakeFetch({});
    await expect(hostedReader("x", impl).bundle("netlist.json")).rejects.toThrow("Could not load netlist.json (HTTP 404)");
  });

  it("treats a missing annotations file as absent, but any other failure as a problem", async () => {
    const { impl } = fakeFetch({ "/data/schematics/x/annotations/broken.json": { status: 500 } });
    const annotations = hostedReader("x", impl).annotations!;
    await expect(annotations.read("index.json")).resolves.toBeUndefined();
    await expect(annotations.read("broken.json")).rejects.toThrow("HTTP 500");
  });

  it("locates annotation files such as pictures", () => {
    expect(hostedReader("x").annotations!.url("images/scope.png")).toBe("/data/schematics/x/annotations/images/scope.png");
    expect(hostedFileUrl("x", "generated", "sheets/cpu.json")).toBe("/data/schematics/x/generated/sheets/cpu.json");
  });
});

describe("embeddedReader", () => {
  it("serves the bundle kept in a project file", async () => {
    const reader = embeddedReader({ "project.json": '{"kind":"project"}' });
    await expect(reader.bundle("project.json")).resolves.toEqual({ kind: "project" });
    await expect(reader.bundle("board.json")).rejects.toThrow("the project file does not contain it");
    await expect(reader.bundle("constructor")).rejects.toThrow("does not contain it");
  });

  it("loads a whole project, with no annotations", async () => {
    const loaded = await loadProject(embeddedReader(await miniBundle()));
    expect([...loaded.sheets.keys()]).toEqual(["mini.kicad_sch", "sub.kicad_sch"]);
    expect(loaded.annotations.items).toEqual([]);
    expect(loaded.annotationsProblem).toBeUndefined();
  });

  it("never reaches for a hosted project's notes, even under a hosted project's id", async () => {
    const fetchSpy = jest.spyOn(globalThis, "fetch");
    try {
      const loaded = await loadProject(embeddedReader(await miniBundle("trs80-model-i-g-e1")));
      expect(loaded.project.id).toBe("trs80-model-i-g-e1");
      expect(loaded.reader.annotations).toBeUndefined();
      expect(fetchSpy).not.toHaveBeenCalled();
    } finally {
      fetchSpy.mockRestore();
    }
  });
});

describe("where a reader's project comes from", () => {
  it("is recorded, so a failure can say what to do about it", () => {
    expect(hostedReader("x").source).toBe("hosted");
    expect(embeddedReader({}).source).toBe("embedded");
  });
});
