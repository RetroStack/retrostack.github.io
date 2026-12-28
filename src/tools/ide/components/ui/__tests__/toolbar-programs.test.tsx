/**
 * The toolbar's Save, Load and Share, in each of the editor's two modes.
 *
 * The toolbar had never been mounted by a test. In BASIC mode its Save put
 * the assembly program under the name typed for the BASIC one, and Share
 * copied a link to the assembly program.
 */
import "@/tools/ide/testing/dom-setup";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { useToastStore } from "@/tools/ide/store/toast-store";
import Toolbar from "@/tools/ide/components/ui/Toolbar";
import { copyToClipboard } from "@/tools/ide/lib/clipboard";
import { loadNamedSource, saveNamedSource } from "@/tools/ide/lib/persistence";
import { decodeShareUrl } from "@/tools/ide/lib/url-share";
import { useEditorStore } from "@/tools/ide/store/editor-store";

jest.mock("@/tools/ide/lib/clipboard", () => ({ copyToClipboard: jest.fn(async () => true) }));

const MACHINE = "trs80-model1";
const editor = () => useEditorStore.getState();

function open(mode: "assembly" | "basic") {
  editor().hydrate();
  useEditorStore.setState({
    machineId: MACHINE,
    basicDialect: "trs80-level2",
    editorMode: mode,
    source: "; THE ASSEMBLY PROGRAM",
    basicSource: "10 REM THE BASIC PROGRAM",
  });
  render(<Toolbar />);
}

function saveAs(name: string) {
  fireEvent.click(screen.getByRole("button", { name: "Save" }));
  const field = screen.getByLabelText("Name");
  fireEvent.change(field, { target: { value: name } });
  fireEvent.keyDown(field, { key: "Enter" });
}

beforeEach(() => jest.mocked(copyToClipboard).mockClear());

describe("Save", () => {
  it("stores the BASIC program under the name in BASIC mode", () => {
    open("basic");

    saveAs("hello");

    expect(loadNamedSource("hello")).toEqual({ source: "10 REM THE BASIC PROGRAM", machineId: MACHINE, mode: "basic" });
  });

  it("stores the assembly program in assembly mode", () => {
    open("assembly");

    saveAs("blinker");

    expect(loadNamedSource("blinker")).toEqual({ source: "; THE ASSEMBLY PROGRAM", machineId: MACHINE });
    expect(editor().fileName).toBe("blinker");
  });

  it("does not offer the assembly program's name for a BASIC one", () => {
    open("basic");
    useEditorStore.setState({ fileName: "blinker" });

    fireEvent.click(screen.getByRole("button", { name: "Save" }));

    expect(screen.getByLabelText("Name")).toHaveValue("");
  });
});

/*
 * What is saved and loaded is a program: the editor holds assembly or BASIC,
 * and "source" was the word for only one of them. The language is BASIC, and
 * the converter is called what the site's menu calls it.
 */
describe("the toolbar's words", () => {
  it("calls saved work a program, in Save, Load and their dialogs", () => {
    open("assembly");

    expect(screen.getByRole("button", { name: "Save" })).toHaveAttribute("title", "Save the program in this browser");
    expect(screen.getByRole("button", { name: "Load" })).toHaveAttribute("title", "Load a saved program");

    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    expect(screen.getByRole("heading", { name: "Save Program" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));

    fireEvent.click(screen.getByRole("button", { name: "Load" }));
    expect(screen.getByRole("heading", { name: "Load Saved Program" })).toBeInTheDocument();
    expect(screen.getByText("No saved programs yet.")).toBeInTheDocument();
  });

  it("writes BASIC in capitals on the switch to it", () => {
    open("assembly");

    expect(screen.getByRole("button", { name: "BASIC" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Basic" })).toBeNull();
  });

  it("names the Assembly Converter as the site's menu does", () => {
    open("assembly");
    fireEvent.click(screen.getByRole("button", { name: "Tools" }));

    expect(screen.getByRole("link", { name: "Assembly Converter (opens in a new tab)" })).toHaveAttribute("href", "/tools/assembly-converter/");
    expect(screen.queryByText("Syntax Converter")).toBeNull();
  });
});

describe("Load", () => {
  it("opens a saved BASIC program in the BASIC editor, and closes", () => {
    saveNamedSource("hello", "10 REM SAVED", MACHINE, "basic");
    open("assembly");

    fireEvent.click(screen.getByRole("button", { name: "Load" }));
    fireEvent.click(screen.getByText("hello"));

    expect(editor()).toMatchObject({ editorMode: "basic", basicSource: "10 REM SAVED", source: "; THE ASSEMBLY PROGRAM" });
    expect(screen.queryByText("Load Saved Program")).toBeNull();
  });

  it("stays open on a program for a machine this build does not have", () => {
    saveNamedSource("alien", "; X", "no-such-machine");
    open("assembly");

    fireEvent.click(screen.getByRole("button", { name: "Load" }));
    fireEvent.click(within(screen.getByText("Load Saved Program").closest("div")!.parentElement!).getByText("alien"));

    expect(screen.getByText("Load Saved Program")).toBeInTheDocument();
    expect(editor().source).toBe("; THE ASSEMBLY PROGRAM");
  });
});

describe("Share", () => {
  const copied = () => {
    const url = jest.mocked(copyToClipboard).mock.calls[0]![0];
    return decodeShareUrl(url.slice(url.indexOf("#")))!;
  };

  it("copies a link to the BASIC program in BASIC mode", () => {
    open("basic");

    fireEvent.click(screen.getByRole("button", { name: "Share" }));

    expect(copied()).toMatchObject({ mode: "basic", basicSource: "10 REM THE BASIC PROGRAM", machineId: MACHINE });
  });

  it("copies a link to the assembly program in assembly mode", () => {
    open("assembly");

    fireEvent.click(screen.getByRole("button", { name: "Share" }));

    expect(copied()).toMatchObject({ source: "; THE ASSEMBLY PROGRAM", machineId: MACHINE });
    expect(copied().mode).toBeUndefined();
  });

  /*
   * A link was copied whatever its length, and nothing said when it had grown
   * past what a chat or a mail carries: it arrived cut short, and opened as
   * a damaged link.
   */
  describe("a long program", () => {
    /** Lines that do not repeat, so that they do not compress away. */
    const lines = (count: number) =>
      Array.from({ length: count }, (_, i) => `L${((i + 7) * 2654435761 % 4294967296).toString(36)}: LD A,${(i * 37) & 0xff} ; ${((i + 3) * 40503 % 65536).toString(36)}`).join("\n");
    const toasts = () => useToastStore.getState().toasts.map((toast) => [toast.type, toast.message]);

    beforeEach(() => useToastStore.setState({ toasts: [] }));

    it("is copied with a word that the link is long", async () => {
      open("assembly");
      act(() => useEditorStore.setState({ source: lines(160) }));

      fireEvent.click(screen.getByRole("button", { name: "Share" }));

      await waitFor(() => expect(toasts()).toEqual([["info", "Share URL copied to clipboard. This link is long, and some browsers and services may cut it short."]]));
      expect(copied().source).toBe(lines(160));
    });

    it("is not copied once it is too large for a link, and says what to do instead", async () => {
      open("assembly");
      act(() => useEditorStore.setState({ source: lines(1500) }));

      fireEvent.click(screen.getByRole("button", { name: "Share" }));

      await waitFor(() => expect(toasts()).toEqual([["error", "Too large to share as a link. Send it as a file instead."]]));
      expect(copyToClipboard).not.toHaveBeenCalled();
    });
  });
});

describe("Open File", () => {
  const picker = () => document.querySelector("input[type='file'][data-open-source]") as HTMLInputElement;

  it("opens the file that is chosen: a .bas in BASIC mode, with its text", async () => {
    open("assembly");
    expect(screen.getByRole("button", { name: "Open File" })).toHaveAttribute("title", "Open a source file from this device");

    fireEvent.change(picker(), { target: { files: [new File(['10 PRINT "FROM DISK"\n'], "disk.bas")] } });

    await waitFor(() => expect(editor()).toMatchObject({ editorMode: "basic", basicSource: '10 PRINT "FROM DISK"\n' }));
  });

  it("opens an assembly file under its name", async () => {
    open("basic");

    fireEvent.change(picker(), { target: { files: [new File(["  RET\n"], "tiny.asm")] } });

    await waitFor(() => expect(editor()).toMatchObject({ editorMode: "assembly", source: "  RET\n", fileName: "tiny.asm" }));
  });

  it("offers the same file again: the picker forgets what it last gave", async () => {
    open("assembly");
    const input = picker();
    Object.defineProperty(input, "value", { value: "C:\\fakepath\\tiny.asm", writable: true });

    fireEvent.change(input, { target: { files: [new File(["  RET\n"], "tiny.asm")] } });

    await waitFor(() => expect(editor().fileName).toBe("tiny.asm"));
    expect(input.value).toBe("");
  });
});
