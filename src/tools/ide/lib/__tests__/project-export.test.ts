/**
 * Project export/import round trip, and what import refuses.
 *
 * The hand-rolled reader this replaced accepted STORE entries only — a normal deflated
 * archive imported as "valid manifest, zero files" — and nothing in the UI called either
 * direction, so the README's "export/import projects" was fiction.
 */
import "@/tools/ide/testing/dom-setup";
import { strToU8, zipSync } from "fflate";
import { stubGlobal, unstubAllGlobals } from "@/tools/ide/testing/stub-global";
import {
  exportProjectAsZip,
  importProjectFromZip,
  MANIFEST_VERSION,
} from "@/tools/ide/lib/project-export";
import { exportActiveProject, importProjectArchive, projectArchiveName } from "@/tools/ide/lib/project-transfer";
import { useProjectStore, type Project } from "@/tools/ide/store/project-store";
import { useToastStore } from "@/tools/ide/store/toast-store";

const PROJECT: Project = {
  id: "p1",
  name: "Demo Project",
  machineId: "trs80-model1",
  files: [
    { name: "main.asm", content: "        .ORG 0x4000\nSTART:  JP START\n" },
    { name: "lib/util.asm", content: "; utilities — ünïcödé\n" },
  ],
  mainFile: "main.asm",
  createdAt: 1700000000000,
  updatedAt: 1700000001000,
};

async function bytesOf(blob: Blob): Promise<Uint8Array> {
  return new Uint8Array(await blob.arrayBuffer());
}

function archive(entries: Record<string, string>, level: 0 | 9 = 0): Uint8Array {
  return zipSync(Object.fromEntries(Object.entries(entries).map(([k, v]) => [k, strToU8(v)])), { level });
}

const manifest = (over: Record<string, unknown> = {}) =>
  JSON.stringify({ version: MANIFEST_VERSION, name: "X", machineId: "trs80-model1", mainFile: "main.asm", createdAt: 1, ...over });

describe("export → import", () => {
  it("round-trips every file, the main file and the identity", async () => {
    const result = importProjectFromZip(await bytesOf(exportProjectAsZip(PROJECT)));
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.manifest).toEqual({
      version: MANIFEST_VERSION,
      name: PROJECT.name,
      machineId: PROJECT.machineId,
      mainFile: PROJECT.mainFile,
      createdAt: PROJECT.createdAt,
    });
    expect(result.files).toEqual(PROJECT.files);
  });

  it("reads a deflated archive written by another tool", () => {
    const result = importProjectFromZip(archive({ "project.json": manifest(), "main.asm": "NOP" }, 9));
    expect(result).toMatchObject({ ok: true, files: [{ name: "main.asm", content: "NOP" }] });
  });

  it("treats a manifest written before versions were stamped as version 1", () => {
    const result = importProjectFromZip(archive({ "project.json": manifest({ version: undefined }), "main.asm": "NOP" }));
    expect(result).toMatchObject({ ok: true, manifest: { version: 1 } });
  });
});

describe("import refuses", () => {
  it.each([
    ["a file that is not a ZIP", new Uint8Array([1, 2, 3]), /not a zip/i],
    ["an archive without a manifest", archive({ "main.asm": "NOP" }), /project\.json/],
    ["a manifest that is not JSON", archive({ "project.json": "{nope", "main.asm": "NOP" }), /valid JSON/],
    ["a manifest of the wrong shape", archive({ "project.json": '"x"', "main.asm": "NOP" }), /not a project manifest/],
    ["a newer manifest version", archive({ "project.json": manifest({ version: 2 }), "main.asm": "NOP" }), /version 2/],
    ["a machine this build does not ship", archive({ "project.json": manifest({ machineId: "ghost" }), "main.asm": "NOP" }), /"ghost"/],
    ["an archive missing its main file", archive({ "project.json": manifest({ mainFile: "gone.asm" }), "main.asm": "NOP" }), /"gone\.asm"/],
  ])("%s", (_, bytes, message) => {
    const result = importProjectFromZip(bytes);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toMatch(message);
  });
});

describe("import limits", () => {
  // A project is a handful of source files. An archive was inflated whole,
  // whatever it held, before its manifest was even looked for.
  it("refuses an archive with a file larger than a source file is", () => {
    const bytes = zipSync({ "project.json": strToU8(manifest()), "main.asm": new Uint8Array(9 * 1024 * 1024) }, { level: 9 });

    const result = importProjectFromZip(bytes);

    expect(result).toEqual({ ok: false, error: "The archive is too large to import: main.asm unpacks to more than 8 MB." });
  });

  it("refuses an archive with more files than a project has", () => {
    const files = Object.fromEntries(Array.from({ length: 2001 }, (_, index) => [`f${index}.asm`, strToU8("NOP")]));

    const result = importProjectFromZip(zipSync({ "project.json": strToU8(manifest()), ...files }));

    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toMatch(/too large to import: The archive holds more than 2,000 files/);
  });

  it("still imports a project of ordinary size, packed or stored", () => {
    for (const level of [0, 9] as const) {
      const result = importProjectFromZip(archive({ "project.json": manifest(), "main.asm": "NOP\n".repeat(50_000), "lib/io.asm": "; io" }, level));
      expect(result.ok && result.files.map((file) => file.name).sort()).toEqual(["lib/io.asm", "main.asm"]);
    }
  });
});

describe("the store side", () => {
  it("imports every file as-is and makes the project active on its main file", () => {
    const id = useProjectStore.getState().importProject(
      { name: PROJECT.name, machineId: PROJECT.machineId, mainFile: "lib/util.asm", createdAt: 5 },
      PROJECT.files,
    );
    const s = useProjectStore.getState();
    // createProject + addFile would have pre-seeded main.asm and then refused to overwrite it.
    expect(s.projects.find((p) => p.id === id)).toMatchObject({ files: PROJECT.files, mainFile: "lib/util.asm", createdAt: 5 });
    expect(s).toMatchObject({ activeProjectId: id, activeFileName: "lib/util.asm" });
  });
});

describe("the user-facing actions", () => {
  it("exports the active project through the download helper", () => {
    // triggerDownload revokes the object URL on a timer; flush it before the stub goes.
    jest.useFakeTimers();
    const click = jest.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
    stubGlobal("URL", { ...URL, createObjectURL: jest.fn(() => "blob:p"), revokeObjectURL: jest.fn() });
    try {
      expect(exportActiveProject()).toBe(false); // nothing selected
      const id = useProjectStore.getState().importProject(PROJECT, PROJECT.files);
      useProjectStore.getState().setActiveProject(id);
      expect(exportActiveProject()).toBe(true);
      expect(click).toHaveBeenCalledTimes(1);
      jest.runAllTimers();
      expect(URL.revokeObjectURL).toHaveBeenCalledWith("blob:p");
    } finally {
      click.mockRestore();
      unstubAllGlobals();
      jest.useRealTimers();
    }
  });

  it("imports a picked archive into the store and reports the outcome", async () => {
    const good = new File([exportProjectAsZip(PROJECT)], "demo.zip");
    expect(await importProjectArchive(good)).toBe(true);
    expect(useProjectStore.getState().getActiveProject()?.name).toBe(PROJECT.name);

    const bad = new File([new Uint8Array([1, 2, 3])], "bad.zip");
    expect(await importProjectArchive(bad)).toBe(false);
    expect(useToastStore.getState().toasts.at(-1)).toMatchObject({ type: "error", message: expect.stringMatching(/Import failed/) });
  });

  it("says a file that cannot be read could not be read, and imports nothing", async () => {
    // Removed between the pick and the read, or on a drive that went away: the
    // read rejected, nothing caught it, and the page said nothing.
    const gone = new File([], "gone.zip");
    Object.defineProperty(gone, "arrayBuffer", { value: () => Promise.reject(new DOMException("The file could not be found.", "NotFoundError")) });
    const before = useProjectStore.getState().projects.length;

    await expect(importProjectArchive(gone)).resolves.toBe(false);

    expect(useProjectStore.getState().projects).toHaveLength(before);
    expect(useToastStore.getState().toasts.at(-1)).toMatchObject({ type: "error", message: 'Could not read "gone.zip": The file could not be found.' });
  });
});

/*
 * The archive was named by putting an underscore for every run of anything
 * else: a project with no name was saved as ".zip", a hidden file with no
 * name, and one named in another script as "_.zip".
 */
describe("the name a project's archive is saved under", () => {
  it("is the project's name as a file name takes it", () => {
    expect(projectArchiveName({ name: "Blink" })).toBe("Blink.zip");
    expect(projectArchiveName({ name: "ROM v2.1" })).toBe("ROM-v2.1.zip");
    expect(projectArchiveName({ name: "boot/loader: final?" })).toBe("bootloader-final.zip");
  });

  it("is project.zip where nothing of the name is left", () => {
    expect(projectArchiveName({ name: "" })).toBe("project.zip");
    expect(projectArchiveName({ name: "   " })).toBe("project.zip");
    expect(projectArchiveName({ name: "日本語" })).toBe("project.zip");
  });
});
