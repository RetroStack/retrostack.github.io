/**
 * A project file in the editor.
 *
 * Opening one put its text into the editor's only assembly buffer, which is
 * the machine's own program as far as auto-save knew. Every edit to a project
 * file was therefore saved over the machine's program, and never reached the
 * project: reopening the file, or exporting the project, gave the text as it
 * was first written. `updateFileContent` existed and nothing called it.
 */
import "@/tools/ide/testing/dom-setup";
import { render, act } from "@testing-library/react";
import { useAutoSave } from "@/tools/ide/lib/auto-save";
import { saveSource } from "@/tools/ide/lib/persistence";
import { exportProjectAsZip, importProjectFromZip } from "@/tools/ide/lib/project-export";
import { activeProjectWithEdits, deleteProject, deleteProjectFile, openProjectFile, selectProject } from "@/tools/ide/lib/project-files";
import { resetStorageReports } from "@/tools/ide/lib/storage-report";
import { useEditorStore } from "@/tools/ide/store/editor-store";
import { useProjectStore } from "@/tools/ide/store/project-store";

const srcKey = (id: string) => `retro-asm-ide:source:${id}`;
const MACHINE = "trs80-model1";

function AutoSaveHost() {
  useAutoSave();
  return null;
}

/** A project with two files, and the machine's own program in storage and in the editor. */
function setup() {
  saveSource(MACHINE, "; THE MACHINE'S OWN PROGRAM");
  useEditorStore.getState().hydrate();
  useEditorStore.setState({ machineId: MACHINE, source: "; THE MACHINE'S OWN PROGRAM", dirty: false });
  const projects = useProjectStore.getState();
  const id = projects.createProject("Blinker", MACHINE);
  projects.addFile(id, "utils.asm", "; UTILS");
  return id;
}

const fileText = (id: string, name: string) => useProjectStore.getState().getFileContent(id, name);
const type = (text: string) => act(() => useEditorStore.getState().setSource(text));

beforeEach(() => {
  resetStorageReports();
});

describe("editing a project file", () => {
  it("opens the file's text in the editor", () => {
    const id = setup();

    expect(openProjectFile(id, "utils.asm")).toBe(true);

    expect(useEditorStore.getState()).toMatchObject({ source: "; UTILS", fileName: "utils.asm", dirty: false });
    expect(useProjectStore.getState()).toMatchObject({ activeProjectId: id, activeFileName: "utils.asm" });
  });

  it("keeps an edit in the project when another file is opened", () => {
    const id = setup();
    openProjectFile(id, "utils.asm");
    type("; UTILS, EDITED");

    openProjectFile(id, "main.asm");

    expect(fileText(id, "utils.asm")).toBe("; UTILS, EDITED");
    expect(useEditorStore.getState().source).toContain("; Blinker");
    // Reopened, the edit is there.
    openProjectFile(id, "utils.asm");
    expect(useEditorStore.getState().source).toBe("; UTILS, EDITED");
    // And the machine's own program was never written over.
    expect(localStorage.getItem(srcKey(MACHINE))).toBe("; THE MACHINE'S OWN PROGRAM");
  });

  it("auto-saves to the project file, not to the machine's program", () => {
    jest.useFakeTimers();
    try {
      const id = setup();
      render(<AutoSaveHost />);
      act(() => {
        openProjectFile(id, "utils.asm");
      });
      type("; UTILS, EDITED");

      act(() => {
        jest.advanceTimersByTime(2000);
      });

      expect(fileText(id, "utils.asm")).toBe("; UTILS, EDITED");
      expect(localStorage.getItem(srcKey(MACHINE))).toBe("; THE MACHINE'S OWN PROGRAM");
      expect(useEditorStore.getState().dirty).toBe(false);
      // It is in storage, not only in memory: a reload reads the projects back.
      expect(localStorage.getItem("retro-asm-ide:projects")).toContain("; UTILS, EDITED");
    } finally {
      jest.useRealTimers();
    }
  });

  it("does not let a pending write follow the editor to the next file", () => {
    jest.useFakeTimers();
    try {
      const id = setup();
      render(<AutoSaveHost />);
      act(() => {
        openProjectFile(id, "utils.asm");
      });
      type("; UTILS, EDITED");
      act(() => {
        openProjectFile(id, "main.asm");
      });
      const main = useEditorStore.getState().source;

      act(() => {
        jest.advanceTimersByTime(2000);
      });

      expect(fileText(id, "main.asm")).toBe(main);
      expect(fileText(id, "utils.asm")).toBe("; UTILS, EDITED");
    } finally {
      jest.useRealTimers();
    }
  });

  it("writes the machine's program before a project file takes the editor", () => {
    const id = setup();
    type("; THE MACHINE'S PROGRAM, EDITED A MOMENT AGO");

    openProjectFile(id, "utils.asm");

    expect(localStorage.getItem(srcKey(MACHINE))).toBe("; THE MACHINE'S PROGRAM, EDITED A MOMENT AGO");
  });

  it("saves the project file when the page is hidden", () => {
    const id = setup();
    render(<AutoSaveHost />);
    act(() => {
      openProjectFile(id, "utils.asm");
    });
    type("; UTILS, EDITED");

    act(() => {
      window.dispatchEvent(new Event("pagehide"));
    });

    expect(fileText(id, "utils.asm")).toBe("; UTILS, EDITED");
    expect(localStorage.getItem(srcKey(MACHINE))).toBe("; THE MACHINE'S OWN PROGRAM");
  });
});

describe("Save, with a project file open", () => {
  it("writes the file to the project as well as under the name - Save used to cancel that write", () => {
    // Save stores a named copy and cleared the dirty flag, which is what
    // auto-save waits on: what was typed in the half second before never
    // reached the project.
    const id = setup();
    openProjectFile(id, "utils.asm");
    type("; UTILS, EDITED THEN SAVED");

    useEditorStore.getState().saveFile("a-copy");

    expect(fileText(id, "utils.asm")).toBe("; UTILS, EDITED THEN SAVED");
    expect(useEditorStore.getState().dirty).toBe(false);
    // The editor still holds the project's file, and says so.
    expect(useEditorStore.getState()).toMatchObject({ fileName: "utils.asm", projectFile: { projectId: id, name: "utils.asm" } });
  });

  it("does the same for the machine's own program, which takes the name it was saved under", () => {
    setup();
    type("; THE MACHINE'S PROGRAM, EDITED THEN SAVED");

    useEditorStore.getState().saveFile("blinker");

    expect(localStorage.getItem(srcKey(MACHINE))).toBe("; THE MACHINE'S PROGRAM, EDITED THEN SAVED");
    expect(useEditorStore.getState()).toMatchObject({ fileName: "blinker", dirty: false });
  });
});

describe("exporting a project", () => {
  it("has what was typed a moment ago in it", async () => {
    // Inside the half second before auto-save, the ZIP was made from the
    // file as last stored.
    const id = setup();
    openProjectFile(id, "utils.asm");
    type("; UTILS, EDITED A MOMENT AGO");

    const project = activeProjectWithEdits();

    expect(project?.files.find((f) => f.name === "utils.asm")?.content).toBe("; UTILS, EDITED A MOMENT AGO");
    // And so does the archive made from it, read back the way an import reads it.
    const archive = importProjectFromZip(new Uint8Array(await exportProjectAsZip(project!).arrayBuffer()));
    expect(archive.ok && archive.files.find((f) => f.name === "utils.asm")?.content).toBe("; UTILS, EDITED A MOMENT AGO");
  });
});

describe("leaving a project file", () => {
  it("goes back to the machine's own program on a machine switch, having saved the file", () => {
    const id = setup();
    saveSource("c64", "; C64 PROGRAM");
    openProjectFile(id, "utils.asm");
    type("; UTILS, EDITED");

    expect(useEditorStore.getState().switchMachine("c64", "m6502", "m6502-standard")).toBe(true);
    expect(fileText(id, "utils.asm")).toBe("; UTILS, EDITED");
    expect(useEditorStore.getState().source).toBe("; C64 PROGRAM");

    // What is typed now is the C64's program again, and no file's.
    type("; C64, EDITED");
    useEditorStore.getState().flushOutgoing();
    expect(localStorage.getItem(srcKey("c64"))).toBe("; C64, EDITED");
    expect(fileText(id, "utils.asm")).toBe("; UTILS, EDITED");
  });

  it("is no longer the file once something else is loaded over it", () => {
    const id = setup();
    openProjectFile(id, "utils.asm");

    useEditorStore.getState().replaceSource("; AN EXAMPLE", { fileName: null });
    type("; AN EXAMPLE, EDITED");
    useEditorStore.getState().flushOutgoing();

    expect(fileText(id, "utils.asm")).toBe("; UTILS");
    expect(localStorage.getItem(srcKey(MACHINE))).toBe("; AN EXAMPLE, EDITED");
  });

  it("shows the machine's program again when the open file is deleted", () => {
    const id = setup();
    openProjectFile(id, "utils.asm");
    type("; UTILS, EDITED");

    deleteProjectFile(id, "utils.asm");

    expect(fileText(id, "utils.asm")).toBeNull();
    expect(useEditorStore.getState()).toMatchObject({ source: "; THE MACHINE'S OWN PROGRAM", fileName: null, dirty: false });
    // The deleted file's text does not become the machine's program.
    type("; TYPED AFTERWARDS");
    useEditorStore.getState().flushOutgoing();
    expect(localStorage.getItem(srcKey(MACHINE))).toBe("; TYPED AFTERWARDS");
  });

  it("does the same when its project is deleted, and leaves another file's editor alone", () => {
    const id = setup();
    const other = useProjectStore.getState().createProject("Other", MACHINE);
    openProjectFile(id, "utils.asm");

    deleteProject(other);
    expect(useEditorStore.getState().source).toBe("; UTILS");

    deleteProject(id);
    expect(useEditorStore.getState().source).toBe("; THE MACHINE'S OWN PROGRAM");
    expect(useProjectStore.getState().projects).toEqual([]);
  });
});

describe("selecting a project", () => {
  it("opens its main file, so the tree and the editor show the same thing", () => {
    // Selecting marked the main file as the open one in the tree while the
    // editor went on showing whatever it had.
    const id = setup();

    selectProject(id);

    expect(useProjectStore.getState()).toMatchObject({ activeProjectId: id, activeFileName: "main.asm" });
    expect(useEditorStore.getState().fileName).toBe("main.asm");
    expect(useEditorStore.getState().source).toContain("; Blinker");
  });

  it("answers false for a file the project does not have, and changes nothing", () => {
    const id = setup();

    expect(openProjectFile(id, "missing.asm")).toBe(false);

    expect(useEditorStore.getState().source).toBe("; THE MACHINE'S OWN PROGRAM");
  });
});
