/** @jest-environment node */
import { announceSkippedSuite } from "@/core/lib/testing/skippedSuite";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { buildBundle } from "@/tools/schematics/lib/kicad/bundle/buildBundle";
import { prepareBundleInput } from "@/tools/schematics/lib/kicad/bundle/prepareBundleInput";
import { HOSTED_DATA_DIR, readProjects, sourceDir } from "@/tools/schematics/lib/pinnedProjects";
import { runImport } from "@/tools/schematics/worker/runImport";

const MINI = path.join(process.cwd(), "test-fixtures/schematics/kicad/mini");

/** The KiCad files of a folder, keyed as a zip holding it under `prefix/` would key them. */
function textsOf(dir: string, prefix: string): Record<string, string> {
  const texts: Record<string, string> = {};
  const walk = (at: string, rel: string) => {
    for (const entry of readdirSync(at, { withFileTypes: true })) {
      const full = path.join(at, entry.name);
      const key = `${rel}/${entry.name}`;
      if (entry.isDirectory()) walk(full, key);
      else if (/\.kicad_(pro|sch|pcb|wks)$/.test(entry.name)) texts[key] = readFileSync(full, "utf8");
    }
  };
  walk(dir, prefix);
  return texts;
}

describe("runImport", () => {
  it("gives the bundle the Node importer gives, byte for byte", async () => {
    const inWorker = await runImport({ texts: textsOf(MINI, "mini"), project: "mini/mini.kicad_pro", sourceName: "mini" });
    const onDisk = await buildBundle(
      prepareBundleInput(
        { names: readdirSync(MINI), read: (file) => (existsSync(path.join(MINI, file)) ? readFileSync(path.join(MINI, file), "utf8") : undefined) },
        { source: { kind: "directory", name: "mini" } },
      ),
    );
    expect(inWorker.files).toEqual(Object.fromEntries(onDisk.files));
    expect(inWorker.entry).toEqual(onDisk.entry);
    expect(inWorker.report).toEqual(onDisk.report);
    expect(inWorker.entry).toMatchObject({ id: "mini", name: "mini", source: { kind: "directory", name: "mini" } });
  });

  it("imports the project asked for when the files hold several", async () => {
    const texts = { ...textsOf(MINI, "a"), "b/other.kicad_pro": readFileSync(path.join(MINI, "mini.kicad_pro"), "utf8") };
    const result = await runImport({ texts, project: "a/mini.kicad_pro", sourceName: "boards.zip" });
    expect(result.entry.name).toBe("mini");
    await expect(runImport({ texts, project: "c/none.kicad_pro", sourceName: "boards.zip" })).rejects.toThrow("c/none.kicad_pro is not among the files that were read.");
  });

  it("imports either of two projects that share a folder", async () => {
    // Both were offered, and both failed: the folder was asked for its one project and has two.
    const mini = textsOf(MINI, "p");
    const texts = { ...mini, "p/second.kicad_pro": mini["p/mini.kicad_pro"]!, "p/second.kicad_sch": mini["p/mini.kicad_sch"]! };

    expect((await runImport({ texts, project: "p/mini.kicad_pro", sourceName: "boards.zip" })).entry.name).toBe("mini");
    expect((await runImport({ texts, project: "p/second.kicad_pro", sourceName: "boards.zip" })).entry).toMatchObject({ id: "second", name: "second" });
  });

  it("explains itself on a page without the hashing an import needs", async () => {
    const original = Object.getOwnPropertyDescriptor(globalThis, "crypto")!;
    Object.defineProperty(globalThis, "crypto", { value: {}, configurable: true });
    try {
      await expect(runImport({ texts: textsOf(MINI, "mini"), project: "mini/mini.kicad_pro", sourceName: "mini" })).rejects.toThrow(/secure \(https\) pages/);
    } finally {
      Object.defineProperty(globalThis, "crypto", original);
    }
  });
});

/**
 * A real board, when its sources are in the cache (npm run schematics:fetch): imported the way
 * the browser does, every file but project.json must equal the committed bundle's. project.json
 * differs only in the id and the source, which the browser takes from the file name and the
 * zip or folder where the CLI takes them from the manifest.
 */
const XRX_ID = "trs80-model-i-xrx-iii";
/** From the manifest, so the suite follows the board when its pin moves rather than looking for the old commit. */
const XRX = { id: XRX_ID, dir: path.join(process.cwd(), sourceDir(readProjects().find((project) => project.id === XRX_ID)!)) };
const cached = existsSync(XRX.dir);

describe("importing a hosted board in the browser", () => {
  it("is possible only with the board's sources cached", () => {
    if (!cached) announceSkippedSuite("The XRX-III browser import", `${XRX.dir} is missing (npm run schematics:fetch)`);
    expect(typeof cached).toBe("boolean");
  });

  (cached ? it : it.skip)(
    "matches the committed bundle",
    async () => {
      const result = await runImport({ texts: textsOf(XRX.dir, "KiCAD"), project: "KiCAD/XRX_Mod.kicad_pro", sourceName: "TRS-80-Model-I-XRX-III-main.zip" });
      const committed = path.join(process.cwd(), HOSTED_DATA_DIR, XRX.id, "generated");
      const committedFiles: string[] = [];
      const walk = (at: string, rel: string) => {
        for (const entry of readdirSync(at, { withFileTypes: true })) {
          if (entry.isDirectory()) walk(path.join(at, entry.name), `${rel}${entry.name}/`);
          else committedFiles.push(`${rel}${entry.name}`);
        }
      };
      walk(committed, "");
      expect(Object.keys(result.files).sort()).toEqual(committedFiles.sort());
      for (const file of committedFiles.filter((name) => name !== "project.json")) {
        expect({ file, text: result.files[file] }).toEqual({ file, text: readFileSync(path.join(committed, file), "utf8") });
      }
      const ours = JSON.parse(result.files["project.json"]!) as Record<string, unknown>;
      const theirs = JSON.parse(readFileSync(path.join(committed, "project.json"), "utf8")) as Record<string, unknown>;
      expect({ ...ours, id: theirs.id, source: theirs.source }).toEqual(theirs);
    },
    120_000,
  );
});
