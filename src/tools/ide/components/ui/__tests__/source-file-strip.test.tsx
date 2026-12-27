/**
 * The assembly program's file in Files.
 *
 * A program was kept in the browser, per machine, and went anywhere else only
 * as a download. The strip under the toolbar is where it meets Files: Open
 * reads an assembly source there, Save and Save As write the program, and a
 * link from Files opens the file it names. It
 * runs here on a file store held in memory, over the real editor store, and
 * what it wrote is read back from the file store as Files would read it.
 */
import "@/tools/ide/testing/dom-setup";
import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ToastProvider } from "@/core/components/toast/ToastProvider";
import { navigation } from "@/core/lib/__tests__/moduleMocks";
import type { FileSystem } from "@/core/vfs/lib/FileSystem";
import { createMemoryFileSystem, setFileSystem } from "@/core/vfs/lib/instance";
import SourceFileStrip from "@/tools/ide/components/ui/SourceFileStrip";
import { saveSource } from "@/tools/ide/lib/persistence";
import { useIdeSourceFile } from "@/tools/ide/lib/use-source-file";
import { useEditorStore, WELCOME_SOURCE } from "@/tools/ide/store/editor-store";
import { useProjectStore } from "@/tools/ide/store/project-store";
import { useToastStore } from "@/tools/ide/store/toast-store";

/** The strip as the page mounts it: over the page's one hook. */
function Host() {
  const file = useIdeSourceFile();
  return <SourceFileStrip file={file} machineConfig={null} />;
}

const MINE = "; a program somebody wrote\n        RET\n";
const BLINK = "; blink\nLOOP:   JMP LOOP\n";

let fs: FileSystem;

beforeEach(async () => {
  fs = await createMemoryFileSystem();
  await fs.ensureFolder("/Assembly");
  setFileSystem(fs);
  useEditorStore.getState().hydrate();
});

afterEach(() => setFileSystem(null));

const editor = () => useEditorStore.getState();
const strip = () => within(document.querySelector("[data-ide-file-strip]") as HTMLElement);
/** The name the strip shows, without the mark for unsaved work that follows it. */
const stripName = () => (document.querySelector("[data-ide-file-strip] span[title]") as HTMLElement).childNodes[0]!.textContent;
const textOf = async (path: string) => (await fs.readFile(path)).payload.data;
const toasts = () => useToastStore.getState().toasts.map(({ message, type }) => [type, message]);
const inFiles = (path: string, text: string) => fs.writeFile(path, { encoding: "text", data: text }, { typeId: "assembly" });

async function open() {
  render(
    <ToastProvider>
      <Host />
    </ToastProvider>,
  );
  await screen.findByRole("button", { name: "Save As" });
}

async function saveAs(name: string) {
  await userEvent.click(strip().getByRole("button", { name: "Save As" }));
  await userEvent.clear(screen.getByLabelText("File name"));
  await userEvent.type(screen.getByLabelText("File name"), name);
  await userEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Save" }));
  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
}

async function openFromStrip(name: RegExp) {
  await userEvent.click(strip().getByRole("button", { name: "Open" }));
  await userEvent.dblClick(await screen.findByRole("option", { name }));
}

describe("the program's file in Files", () => {
  it("has no file until it is saved to one", async () => {
    await open();

    expect(stripName()).toBe("Untitled source");
    expect(strip().queryByLabelText("Unsaved changes")).toBeNull();
  });

  it("is written by Save As as an assembly source, where Files lists it, and is then the program's file", async () => {
    await open();
    act(() => editor().setSource(MINE));

    await saveAs("routine");

    await waitFor(() => expect(stripName()).toBe("routine.asm"));
    expect(fs.stat("/Assembly/routine.asm")).toMatchObject({ kind: "file", typeId: "assembly", toolId: "ide" });
    expect(await textOf("/Assembly/routine.asm")).toBe(MINE);
    expect(strip().queryByLabelText("Unsaved changes")).toBeNull();
    // The tab carries the file's name, as it does for a program saved under a name.
    expect(editor().fileName).toBe("routine.asm");
  });

  it("marks an edit the file does not have, and writes it back with Save, with no dialog in the way", async () => {
    await open();
    act(() => editor().setSource(MINE));
    await saveAs("routine");
    await waitFor(() => expect(stripName()).toBe("routine.asm"));

    act(() => editor().setSource(BLINK));
    expect(strip().getByLabelText("Unsaved changes")).toBeInTheDocument();
    await userEvent.click(strip().getByRole("button", { name: "Save" }));

    await waitFor(() => expect(strip().queryByLabelText("Unsaved changes")).toBeNull());
    expect(await textOf("/Assembly/routine.asm")).toBe(BLINK);
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("takes the mark off again when the edit is undone by hand: the program is as the file holds it", async () => {
    await open();
    act(() => editor().setSource(MINE));
    await saveAs("routine");
    await waitFor(() => expect(stripName()).toBe("routine.asm"));

    act(() => editor().setSource(BLINK));
    act(() => editor().setSource(MINE));

    expect(strip().queryByLabelText("Unsaved changes")).toBeNull();
  });

  it("opens Save As for a program that has no file yet, where Save has nowhere to write", async () => {
    await open();

    await userEvent.click(strip().getByRole("button", { name: "Save" }));

    expect(screen.getByLabelText("Save File")).toBeInTheDocument();
  });

  it("keeps the browser's own copy of the program as it always was", async () => {
    await open();
    act(() => editor().setSource(MINE));
    await saveAs("routine");

    // What a reload reads: the machine's program, written when the buffer is flushed.
    act(() => void editor().flushOutgoing());
    expect(localStorage.getItem(`retrostack-ide-source:${editor().machineId}`)).toBe(MINE);
  });
});

describe("opening a source from Files", () => {
  it("puts the file in the assembly buffer, with the editor's line ends, and Save then writes that file", async () => {
    await inFiles("/Assembly/dos.asm", "; from DOS\r\n        RET\r\n");
    await open();

    await openFromStrip(/dos\.asm/);

    await waitFor(() => expect(editor().source).toBe("; from DOS\n        RET\n"));
    expect(stripName()).toBe("dos.asm");
    expect(editor().fileName).toBe("dos.asm");
    expect(strip().queryByLabelText("Unsaved changes")).toBeNull();
    // The welcome text was there: nobody's program, so nothing was asked.
    expect(screen.queryByRole("alertdialog")).toBeNull();

    act(() => editor().setSource(BLINK));
    await userEvent.click(strip().getByRole("button", { name: "Save" }));
    await waitFor(() => expect(strip().queryByLabelText("Unsaved changes")).toBeNull());
    expect(await textOf("/Assembly/dos.asm")).toBe(BLINK);
  });

  it("asks before a file replaces a program somebody wrote, and leaves it where the user says no", async () => {
    await inFiles("/Assembly/blink.asm", BLINK);
    await open();
    act(() => editor().setSource(MINE));

    await openFromStrip(/blink\.asm/);

    const question = await screen.findByRole("alertdialog");
    expect(within(question).getByText("Replace the program?")).toBeInTheDocument();
    await userEvent.click(within(question).getByRole("button", { name: "Cancel" }));
    expect(editor().source).toBe(MINE);
    expect(stripName()).toBe("Untitled source");
    expect(toasts()).toEqual([]);
  });

  it("replaces it once they say so, and says that it did", async () => {
    await inFiles("/Assembly/blink.asm", BLINK);
    await open();
    act(() => editor().setSource(MINE));

    await openFromStrip(/blink\.asm/);
    await userEvent.click(within(await screen.findByRole("alertdialog")).getByRole("button", { name: "Replace" }));

    await waitFor(() => expect(editor().source).toBe(BLINK));
    expect(stripName()).toBe("blink.asm");
    expect(toasts()).toEqual([["success", 'Opened "blink.asm".']]);
  });

  it("asks nothing over a program its own file holds as it is", async () => {
    await inFiles("/Assembly/first.asm", MINE);
    await inFiles("/Assembly/blink.asm", BLINK);
    await open();
    await openFromStrip(/first\.asm/);
    await waitFor(() => expect(stripName()).toBe("first.asm"));

    await openFromStrip(/blink\.asm/);

    await waitFor(() => expect(stripName()).toBe("blink.asm"));
    expect(screen.queryByRole("alertdialog")).toBeNull();
    expect(editor().source).toBe(BLINK);
  });

  it("refuses a file that is not text, and says so", async () => {
    await fs.writeFile("/Assembly/rom.asm", { encoding: "bytes", data: new Uint8Array([0x3e, 0x00, 0xc9]) }, { typeId: "assembly" });
    await open();

    await openFromStrip(/rom\.asm/);

    await waitFor(() => expect(toasts()).toEqual([["error", '"rom.asm" is not a text file, so it is not opened as a program.']]));
    expect(editor().source).toBe(WELCOME_SOURCE);
    expect(stripName()).toBe("Untitled source");
  });
});

describe("a link from Files", () => {
  /** Arrive as Files' Open sends a visitor: with the file's id in the address. */
  function arriveAt(id: string) {
    window.history.replaceState(null, "", `/tools/ide/?file=${id}`);
    navigation.searchParams = new URLSearchParams(window.location.search);
  }

  afterEach(() => {
    window.history.replaceState(null, "", "/tools/ide/");
    navigation.searchParams = new URLSearchParams();
  });

  it("opens the file it names, and is taken off the address", async () => {
    const node = await inFiles("/Assembly/blink.asm", BLINK);
    arriveAt(node.id);

    await open();

    await waitFor(() => expect(editor().source).toBe(BLINK));
    expect(stripName()).toBe("blink.asm");
    // A request made once: a reload does not open the file over later work.
    expect(window.location.search).toBe("");
  });

  it("shows the assembly program when it arrives while the editor shows the BASIC one", async () => {
    const node = await inFiles("/Assembly/blink.asm", BLINK);
    act(() => editor().setEditorMode("basic"));
    arriveAt(node.id);

    render(
      <ToastProvider>
        <Host />
      </ToastProvider>,
    );

    await waitFor(() => expect(editor().source).toBe(BLINK));
    expect(editor().editorMode).toBe("assembly");
    expect(stripName()).toBe("blink.asm");
  });

  it("asks before its file replaces a program somebody wrote", async () => {
    const node = await inFiles("/Assembly/blink.asm", BLINK);
    act(() => editor().setSource(MINE));
    arriveAt(node.id);

    await open();

    const question = await screen.findByRole("alertdialog");
    await userEvent.click(within(question).getByRole("button", { name: "Cancel" }));
    expect(editor().source).toBe(MINE);
    expect(stripName()).toBe("Untitled source");
  });

  it("refuses a file that is no assembly source, whatever link named it: Save would write a program into it", async () => {
    const song = await fs.writeFile("/Songs/intro.rsong.json", { encoding: "json", data: { bpm: 120 } }, { typeId: "song", createParents: true });
    arriveAt(song.id);

    await open();

    await waitFor(() => expect(toasts()).toEqual([["error", '"intro.rsong.json" is not an assembly source.']]));
    expect(editor().source).toBe(WELCOME_SOURCE);
    expect(stripName()).toBe("Untitled source");
  });

  it("says so for a link to a file that is gone", async () => {
    arriveAt("no-such-file");

    await open();

    await waitFor(() => expect(toasts()).toEqual([["error", "That file no longer exists."]]));
  });
});

describe("what is no file's", () => {
  async function opened() {
    await inFiles("/Assembly/first.asm", MINE);
    await open();
    await openFromStrip(/first\.asm/);
    await waitFor(() => expect(stripName()).toBe("first.asm"));
  }

  it("lets go of the file when another program is put in the buffer: Save does not write it over the file", async () => {
    await opened();

    act(() => editor().replaceSource(BLINK, { fileName: "from-this-device.asm" }));

    expect(stripName()).toBe("Untitled source");
    await userEvent.click(strip().getByRole("button", { name: "Save" }));
    // Nowhere to write: it is Save As.
    expect(screen.getByLabelText("Save File")).toBeInTheDocument();
    expect(await textOf("/Assembly/first.asm")).toBe(MINE);
  });

  it("lets go of the file when the machine is switched, and does not take it back on the way home", async () => {
    await opened();
    const home = editor().machineId;
    saveSource("altair8800", "; the Altair's own\n");
    // An edit, so that the browser keeps the program for the machine as its own.
    act(() => editor().setSource(`${MINE}; edited\n`));

    act(() => void editor().switchMachine("altair8800", "i8080", "i8080-intel"));
    expect(stripName()).toBe("Untitled source");
    act(() => void editor().switchMachine(home, "z80", "z80-zilog"));

    // The editor comes back to the program, and not to the file: Save has nowhere to write it.
    expect(editor().source).toBe(`${MINE}; edited\n`);
    expect(stripName()).toBe("Untitled source");
    await userEvent.click(strip().getByRole("button", { name: "Save" }));
    expect(screen.getByLabelText("Save File")).toBeInTheDocument();
    expect(await textOf("/Assembly/first.asm")).toBe(MINE);
  });

  it("is not shown for the BASIC program, nor for a project's file, which its project holds", async () => {
    await opened();

    act(() => editor().setEditorMode("basic"));
    expect(document.querySelector("[data-ide-file-strip]")).toBeNull();

    act(() => editor().setEditorMode("assembly"));
    expect(document.querySelector("[data-ide-file-strip]")).not.toBeNull();

    const id = useProjectStore.getState().createProject("Demo", editor().machineId);
    act(() => editor().replaceSource("; main\n", { fileName: "main.asm", projectFile: { projectId: id, name: "main.asm" } }));
    expect(document.querySelector("[data-ide-file-strip]")).toBeNull();
  });

  it("turns Save into Save As for a file locked in Files", async () => {
    await opened();
    act(() => editor().setSource(BLINK));
    await act(async () => {
      await fs.setLocked("/Assembly/first.asm", true);
    });

    await userEvent.click(strip().getByRole("button", { name: "Save" }));

    expect(screen.getByLabelText("Save File")).toBeInTheDocument();
    expect(await textOf("/Assembly/first.asm")).toBe(MINE);
  });
});
