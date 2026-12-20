import { editorModelPath, type EditorBuffer } from "@/tools/ide/components/editor/model-path";

const buffer = (over: Partial<EditorBuffer> = {}): EditorBuffer => ({
  machineId: "trs80-model1",
  editorMode: "assembly",
  projectFile: null,
  ...over,
});

describe("editorModelPath", () => {
  it("gives a machine's assembly and BASIC programs a model each", () => {
    // One model for both meant undo after switching mode put the assembly
    // program into the BASIC buffer.
    expect(editorModelPath(buffer({ editorMode: "basic" }))).not.toBe(editorModelPath(buffer()));
  });

  it("gives each machine its own", () => {
    expect(editorModelPath(buffer({ machineId: "c64" }))).not.toBe(editorModelPath(buffer()));
    expect(editorModelPath(buffer({ machineId: "c64", editorMode: "basic" }))).not.toBe(
      editorModelPath(buffer({ editorMode: "basic" })),
    );
  });

  it("is the same path for the same buffer, so coming back finds its undo history", () => {
    expect(editorModelPath(buffer())).toBe(editorModelPath(buffer()));
  });

  it("gives each project file its own, apart from the machine's program", () => {
    const a = buffer({ projectFile: { projectId: "p1", name: "main.asm" } });
    const b = buffer({ projectFile: { projectId: "p1", name: "utils.asm" } });
    const sameNameElsewhere = buffer({ projectFile: { projectId: "p2", name: "main.asm" } });

    const paths = [buffer(), a, b, sameNameElsewhere].map(editorModelPath);
    expect(new Set(paths).size).toBe(4);
  });

  it("does not depend on the machine for a project file: the file is one buffer wherever it is open", () => {
    const file = { projectId: "p1", name: "main.asm" };
    expect(editorModelPath(buffer({ projectFile: file, machineId: "c64" }))).toBe(
      editorModelPath(buffer({ projectFile: file })),
    );
  });

  it("shows the machine's BASIC program in BASIC mode, whatever file the assembly buffer holds", () => {
    const file = { projectId: "p1", name: "main.asm" };
    expect(editorModelPath(buffer({ editorMode: "basic", projectFile: file }))).toBe(
      editorModelPath(buffer({ editorMode: "basic" })),
    );
  });

  it("keeps names with path characters from spelling another buffer's path", () => {
    const nested = buffer({ projectFile: { projectId: "p1", name: "lib/io.asm" } });
    const other = buffer({ projectFile: { projectId: "p1/lib", name: "io.asm" } });
    expect(editorModelPath(nested)).not.toBe(editorModelPath(other));
    // A machine could not be named into a project's space either.
    expect(editorModelPath(buffer({ machineId: "../project/p1", editorMode: "assembly" }))).toMatch(/^machine\//);
    expect(editorModelPath(buffer({ projectFile: { projectId: "p1", name: "a#b?.asm" } }))).not.toMatch(/[#?]/);
  });
});
