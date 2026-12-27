/**
 * The count of the programs put in the assembly buffer.
 *
 * What belongs to the program in the buffer, such as the file in Files it was
 * opened from, belongs to it only until another program is put there. The
 * buffer is replaced from a dozen places: the toolbar, the panels, a link, a
 * machine switch, an agent's tools. They all end in the store, so the store
 * is what counts them. Typing is not one of them: the program is the one that
 * was there, edited.
 */
import "@/tools/ide/testing/dom-setup";
import { saveSource } from "@/tools/ide/lib/persistence";
import { useEditorStore } from "@/tools/ide/store/editor-store";
import { useProjectStore } from "@/tools/ide/store/project-store";

const editor = () => useEditorStore.getState();
const count = () => editor().sourcesReplaced;

/** The count after `act`, less the count before it. */
function counted(act: () => void): number {
  const before = count();
  act();
  return count() - before;
}

beforeEach(() => editor().hydrate());

describe("sourcesReplaced", () => {
  it("does not count typing, whoever types", () => {
    expect(
      counted(() => {
        editor().setSource("; one");
        editor().setSource("; one\n; two");
      }),
    ).toBe(0);
    expect(editor().source).toBe("; one\n; two");
  });

  it("counts a program put in the buffer, even the same text again", () => {
    expect(counted(() => editor().replaceSource("; a file", { fileName: "a.asm" }))).toBe(1);
    expect(counted(() => editor().replaceSource("; a file", { fileName: "a.asm" }))).toBe(1);
    expect(counted(() => editor().loadFile("b.asm", "; b"))).toBe(1);
  });

  it("counts a saved program and a shared one opened in the assembly buffer", () => {
    expect(counted(() => editor().openNamedSource("blinker", "; blinker", editor().machineId))).toBe(1);
    expect(counted(() => editor().applyShare({ source: "; shared", machineId: editor().machineId, cpu: editor().cpu, syntax: editor().syntaxVariant }))).toBe(1);
  });

  it("counts the program a machine brings with it, and not a change of CPU options on the same machine", () => {
    saveSource("altair8800", "; the Altair's own");
    expect(counted(() => editor().switchMachine("altair8800", "i8080", "i8080-intel"))).toBe(1);
    expect(editor().source).toBe("; the Altair's own");
    expect(counted(() => editor().switchMachine("altair8800", "i8080", "i8080-intel"))).toBe(0);
  });

  it("counts a project's file opened, and the machine's own program shown again when that file is closed", () => {
    const id = useProjectStore.getState().createProject("Demo", editor().machineId);
    expect(counted(() => editor().replaceSource("; main", { fileName: "main.asm", projectFile: { projectId: id, name: "main.asm" } }))).toBe(1);
    expect(counted(() => editor().closeProjectFile())).toBe(1);
  });

  it("leaves the assembly program alone when it is the BASIC program that is replaced", () => {
    expect(
      counted(() => {
        editor().replaceBasicSource("10 PRINT 1");
        editor().setBasicSource("10 PRINT 2");
        editor().openNamedSource("hello", "10 PRINT 3", editor().machineId, "basic");
      }),
    ).toBe(0);
  });
});
