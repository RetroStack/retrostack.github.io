import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { OutputPanel } from "@/tools/gal/components/output/OutputPanel";
import { compile } from "@/tools/gal/lib/compiler/compile";
import { EXAMPLES } from "@/tools/gal/lib/examples";
import type { CompileFailure, CompileResult } from "@/tools/gal/lib/compiler/types";
import { jedecOutput } from "@/tools/gal/lib/jedecOutput";
import { openJedec } from "@/tools/gal/lib/openedJedec";
import { downloads } from "@/core/lib/__tests__/moduleMocks";

jest.mock("@/core/lib/download", () => jest.requireActual("@/core/lib/__tests__/moduleMocks").downloadModule());

/**
 * The tabbed container every compile lands in. Two of its behaviours are there
 * because of specific defects, and both are pinned by name below: the status
 * pill showing exactly one state, and the previous result staying on screen
 * during a recompile.
 */

const RESULT = compile(EXAMPLES[0].code) as CompileResult;

const FAILURE: CompileFailure = {
  success: false,
  errors: [
    { code: 5, message: "Unexpected character", line: 3, column: 7 },
    { code: 16, message: "Output defined twice", line: 9, column: 1 },
  ],
};

function tabs() {
  return within(screen.getByRole("tablist")).getAllByRole("tab");
}

function tab(name: string) {
  return screen.getByRole("tab", { name });
}

describe("OutputPanel - the tab strip", () => {
  it("offers a tab for each view of a compile result", () => {
    render(<OutputPanel result={RESULT} isCompiling={false} />);
    expect(tabs().map((element) => element.textContent)).toEqual([
      "JEDEC",
      "Fuse Table",
      "Pin Table",
      "Chip Diagram",
      "Internals",
    ]);
  });

  it("starts on the JEDEC tab", () => {
    render(<OutputPanel result={RESULT} isCompiling={false} />);
    expect(tab("JEDEC")).toHaveAttribute("aria-selected", "true");
  });

  it("marks exactly one tab selected", () => {
    render(<OutputPanel result={RESULT} isCompiling={false} />);
    fireEvent.click(tab("Pin Table"));
    const selected = tabs().filter((element) => element.getAttribute("aria-selected") === "true");
    expect(selected.map((element) => element.textContent)).toEqual(["Pin Table"]);
  });

  it("shows the clicked tab's content", () => {
    render(<OutputPanel result={RESULT} isCompiling={false} />);
    fireEvent.click(tab("Pin Table"));
    expect(screen.getByRole("table")).toBeInTheDocument();
  });

  it("keeps one tab stop for the whole strip", () => {
    // A roving tabindex: five separate tab stops in front of the output is
    // what a list of plain buttons costs a keyboard user.
    render(<OutputPanel result={RESULT} isCompiling={false} />);
    const reachable = tabs().filter((element) => element.getAttribute("tabindex") === "0");
    expect(reachable).toHaveLength(1);
  });

  it("names the strip for a screen reader", () => {
    render(<OutputPanel result={RESULT} isCompiling={false} />);
    expect(screen.getByRole("tablist")).toHaveAccessibleName("Compiler output");
  });

  it("points each tab at the panel it controls", () => {
    render(<OutputPanel result={RESULT} isCompiling={false} />);
    const panel = screen.getByRole("tabpanel");
    expect(tab("JEDEC")).toHaveAttribute("aria-controls", panel.id);
  });
});

describe("OutputPanel - keyboard navigation", () => {
  function pressOnStrip(key: string) {
    fireEvent.keyDown(screen.getByRole("tablist"), { key });
  }

  it("moves to the next tab on ArrowRight", () => {
    render(<OutputPanel result={RESULT} isCompiling={false} />);
    pressOnStrip("ArrowRight");
    expect(tab("Fuse Table")).toHaveAttribute("aria-selected", "true");
  });

  it("moves to the previous tab on ArrowLeft", () => {
    render(<OutputPanel result={RESULT} isCompiling={false} />);
    fireEvent.click(tab("Pin Table"));
    pressOnStrip("ArrowLeft");
    expect(tab("Fuse Table")).toHaveAttribute("aria-selected", "true");
  });

  it("wraps from the last tab round to the first", () => {
    render(<OutputPanel result={RESULT} isCompiling={false} />);
    fireEvent.click(tab("Internals"));
    pressOnStrip("ArrowRight");
    expect(tab("JEDEC")).toHaveAttribute("aria-selected", "true");
  });

  it("wraps from the first tab back to the last", () => {
    render(<OutputPanel result={RESULT} isCompiling={false} />);
    pressOnStrip("ArrowLeft");
    expect(tab("Internals")).toHaveAttribute("aria-selected", "true");
  });

  it("jumps to the first tab on Home and the last on End", () => {
    render(<OutputPanel result={RESULT} isCompiling={false} />);
    pressOnStrip("End");
    expect(tab("Internals")).toHaveAttribute("aria-selected", "true");
    pressOnStrip("Home");
    expect(tab("JEDEC")).toHaveAttribute("aria-selected", "true");
  });

  it("moves focus with the selection, not just the highlight", () => {
    render(<OutputPanel result={RESULT} isCompiling={false} />);
    pressOnStrip("ArrowRight");
    expect(tab("Fuse Table")).toHaveFocus();
  });

  it("leaves other keys to the browser", () => {
    render(<OutputPanel result={RESULT} isCompiling={false} />);
    pressOnStrip("ArrowDown");
    expect(tab("JEDEC")).toHaveAttribute("aria-selected", "true");
  });
});

describe("OutputPanel - the status pill", () => {
  it("says Compiled for a successful result", () => {
    render(<OutputPanel result={RESULT} isCompiling={false} />);
    expect(screen.getByText("Compiled")).toBeInTheDocument();
  });

  it("counts the errors of a failed result", () => {
    render(<OutputPanel result={FAILURE} isCompiling={false} />);
    expect(screen.getByText("2 error(s)")).toBeInTheDocument();
  });

  it("says Compiling while a compile is running", () => {
    // Scoped to the strip: the content area says the same thing during a
    // first compile, and this is about the pill.
    render(<OutputPanel result={null} isCompiling={true} />);
    expect(within(screen.getByRole("tablist")).getByText("Compiling...")).toBeInTheDocument();
  });

  it("shows Compiling alone while recompiling an already-good design", () => {
    // These were three independent conditions, so a recompile rendered
    // "Compiling..." and "Compiled" side by side - and the extra width wrapped
    // the tab labels to two lines, making the strip jump on every keystroke.
    render(<OutputPanel result={RESULT} isCompiling={true} />);
    expect(screen.getByText("Compiling...")).toBeInTheDocument();
    expect(screen.queryByText("Compiled")).not.toBeInTheDocument();
  });

  it("shows Compiling alone while recompiling a failed design", () => {
    render(<OutputPanel result={FAILURE} isCompiling={true} />);
    expect(screen.getByText("Compiling...")).toBeInTheDocument();
    expect(screen.queryByText("2 error(s)")).not.toBeInTheDocument();
  });

  it("shows no status at all before the first compile", () => {
    render(<OutputPanel result={null} isCompiling={false} />);
    expect(screen.queryByText("Compiled")).not.toBeInTheDocument();
    expect(screen.queryByText("Compiling...")).not.toBeInTheDocument();
  });
});

describe("OutputPanel - the content area", () => {
  it("invites the user to start when nothing has compiled", () => {
    render(<OutputPanel result={null} isCompiling={false} />);
    expect(screen.getByText("No output yet")).toBeInTheDocument();
  });

  it("shows a loading state for the very first compile", () => {
    render(<OutputPanel result={null} isCompiling={true} />);
    expect(screen.getByText("Compiling...", { selector: "div" })).toBeInTheDocument();
  });

  it("keeps the previous result on screen during a recompile", () => {
    // Unmounting the content area on every keystroke killed the ref that
    // ChipInternalsViewer gates its fit-to-view on, so its zoom dropped from
    // 169% back to 86% each time a character was typed and panning around the
    // chip while editing was impossible.
    const { rerender } = render(<OutputPanel result={RESULT} isCompiling={false} />);
    rerender(<OutputPanel result={RESULT} isCompiling={true} />);
    // The JEDEC viewer's own controls, which only exist while it is mounted.
    expect(screen.getByRole("button", { name: "Download .jed" })).toBeInTheDocument();
  });

  describe("the Internals view when the design changes", () => {
    const zoom = () => screen.getByText(/^\d+%$/).textContent;
    const OTHER_DEVICE = compile(EXAMPLES.find((example) => example.galType === "GAL22V10")!.code) as CompileResult;
    const SAME_DEVICE = compile(EXAMPLES.find((example) => example.galType === RESULT.galType && example.code !== EXAMPLES[0].code)!.code) as CompileResult;

    function zoomedIn() {
      const view = render(<OutputPanel result={RESULT} isCompiling={false} />);
      fireEvent.click(tab("Internals"));
      const fitted = zoom();
      fireEvent.click(screen.getByTitle("Zoom in"));
      expect(zoom()).not.toBe(fitted);
      return { ...view, fitted };
    }

    it("fits again when the new design is for another device", () => {
      // The view fits once, when it mounts. A GAL22V10 loaded over a GAL16V8 is half as tall
      // again, and kept the old scale: its lower half was off the screen until Fit was pressed.
      const { rerender, fitted } = zoomedIn();

      rerender(<OutputPanel result={OTHER_DEVICE} isCompiling={false} />);

      expect(zoom()).toBe(fitted);
    });

    it("keeps the zoom when the new design is for the same device, as an edit must", () => {
      const { rerender } = zoomedIn();
      const chosen = zoom();

      rerender(<OutputPanel result={SAME_DEVICE} isCompiling={false} />);

      expect(zoom()).toBe(chosen);
    });
  });

  it("lists every error of a failed compile", () => {
    render(<OutputPanel result={FAILURE} isCompiling={false} />);
    expect(screen.getByText("Compilation Errors")).toBeInTheDocument();
    expect(screen.getByText("Unexpected character")).toBeInTheDocument();
    expect(screen.getByText("Output defined twice")).toBeInTheDocument();
  });

  it("gives each error its line number", () => {
    render(<OutputPanel result={FAILURE} isCompiling={false} />);
    expect(screen.getByText("Line 3:")).toBeInTheDocument();
    expect(screen.getByText("Line 9:")).toBeInTheDocument();
  });

  it("shows the errors whichever tab was selected", () => {
    // A failed compile has no pin table to show, so the tab choice must not
    // strand the user on an empty panel.
    const { rerender } = render(<OutputPanel result={RESULT} isCompiling={false} />);
    fireEvent.click(tab("Pin Table"));
    rerender(<OutputPanel result={FAILURE} isCompiling={false} />);
    expect(screen.getByText("Compilation Errors")).toBeInTheDocument();
  });
});

/*
 * The security fuse. The compile writes the file without it; with the switch
 * on, the JEDEC tab shows, copies and downloads the file with it.
 */
describe("OutputPanel - the security fuse", () => {
  const fuse = () => screen.getByRole("switch", { name: "Security fuse" });
  const shown = () => document.querySelector("pre")!.textContent;
  const LOCKED = jedecOutput(RESULT, true);

  beforeEach(() => {
    downloads.length = 0;
  });

  it("shows the compile's own file until the switch is turned on, and that file again when it is turned off", () => {
    render(<OutputPanel result={RESULT} isCompiling={false} />);
    expect(shown()).toBe(RESULT.jedecText);

    fireEvent.click(fuse());
    expect(shown()).toBe(LOCKED.text);
    expect(shown()).toContain("*G1");
    expect(screen.getByText(`File Checksum: ${LOCKED.fileChecksum.toString(16).toUpperCase().padStart(4, "0")}`)).toBeInTheDocument();

    fireEvent.click(fuse());
    expect(shown()).toBe(RESULT.jedecText);
    expect(screen.getByText(`File Checksum: ${RESULT.fileChecksum.toString(16).toUpperCase().padStart(4, "0")}`)).toBeInTheDocument();
  });

  it("downloads and copies the file it shows", async () => {
    const writeText = jest.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true });
    render(<OutputPanel result={RESULT} isCompiling={false} />);
    fireEvent.click(fuse());

    fireEvent.click(screen.getByRole("button", { name: "Download .jed" }));
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Copy" }));
    });

    expect(downloads.map(({ name }) => name)).toEqual(["gal16v8.jed"]);
    expect(new TextDecoder().decode(await downloads[0]!.blob.arrayBuffer())).toBe(LOCKED.text);
    expect(writeText).toHaveBeenCalledWith(LOCKED.text);
  });

  it("is the page's to hold where the page drives it", () => {
    const onSecurityFuseChange = jest.fn();
    const { rerender } = render(<OutputPanel result={RESULT} isCompiling={false} securityFuse={false} onSecurityFuseChange={onSecurityFuseChange} />);
    fireEvent.click(fuse());

    // Told, and unchanged until the page says so.
    expect(onSecurityFuseChange).toHaveBeenCalledWith(true);
    expect(shown()).toBe(RESULT.jedecText);
    rerender(<OutputPanel result={RESULT} isCompiling={false} securityFuse onSecurityFuseChange={onSecurityFuseChange} />);
    expect(shown()).toBe(LOCKED.text);
  });
});

/*
 * A .jed file opened to look at. The tabs are the same for a file as for a
 * compile, so the panel says whose output it shows, gives the way back, and
 * shows the file as it is.
 */
describe("OutputPanel - a .jed file that was opened", () => {
  const LOCKED = jedecOutput(RESULT, true).text;
  const opened = (text: string, onClose = jest.fn()) => {
    const file = openJedec("mine.jed", text);
    render(
      <OutputPanel
        result={file.design}
        isCompiling={false}
        securityFuse={false}
        openedFile={{ name: file.name, note: file.note, securityFuse: file.securityFuse, onClose }}
      />,
    );
    return onClose;
  };
  const notice = () => document.querySelector("[data-gal-opened-file]") as HTMLElement;

  it("says whose output it shows and that the source is as it was, in place of the compile's status", () => {
    opened(RESULT.jedecText);

    expect(notice()).toHaveTextContent("Showing mine.jed, read back from its fuses. Pins are named by their numbers, and the source is as it was.");
    expect(notice()).toHaveAttribute("role", "status");
    expect(screen.getByText("From a file")).toBeInTheDocument();
    expect(screen.queryByText("Compiled")).toBeNull();
  });

  it("says nothing of a file while the output is a compile's", () => {
    render(<OutputPanel result={RESULT} isCompiling={false} />);

    expect(notice()).toBeNull();
    expect(screen.getByText("Compiled")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Back to the Source" })).toBeNull();
  });

  it("gives the way back", () => {
    const onClose = opened(RESULT.jedecText);

    fireEvent.click(screen.getByRole("button", { name: "Back to the Source" }));

    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("shows the file as it is, with no switch to write it another way, and says that its fuse is set where it is", () => {
    opened(LOCKED);

    expect(document.querySelector("pre")!.textContent).toBe(LOCKED);
    expect(screen.queryByRole("switch", { name: "Security fuse" })).toBeNull();
    expect(screen.getByText("The security fuse is set: a part programmed from this file cannot be read back.")).toBeInTheDocument();
  });

  it("does not let the page's own switch write a file that was opened another way", () => {
    const file = openJedec("mine.jed", RESULT.jedecText);
    render(<OutputPanel result={file.design} isCompiling={false} securityFuse openedFile={{ name: file.name, note: null, securityFuse: false, onClose: jest.fn() }} />);

    expect(document.querySelector("pre")!.textContent).toBe(RESULT.jedecText);
    expect(screen.queryByText(/cannot be read back/)).toBeNull();
  });

  it("downloads the file it shows, named after its device", async () => {
    downloads.length = 0;
    opened(LOCKED);

    fireEvent.click(screen.getByRole("button", { name: "Download .jed" }));

    expect(downloads.map(({ name }) => name)).toEqual(["gal16v8.jed"]);
    expect(new TextDecoder().decode(await downloads[0]!.blob.arrayBuffer())).toBe(LOCKED);
  });

  it("says where the file's stated checksum does not fit its fuses", () => {
    opened(RESULT.jedecText.replace(/\*C[0-9a-f]{4}/, "*C0000"));

    expect(notice()).toHaveTextContent(/The file states the fuse checksum 0000, and its fuses sum to [0-9A-F]{4}: it was changed after it was written\./);
  });

  it("names the pins of a file by their numbers in the pin table", () => {
    opened(RESULT.jedecText);

    fireEvent.click(tab("Pin Table"));

    // Pin 19 is the gates' first output; a fuse map holds no name for it.
    expect(screen.getByText("P19")).toBeInTheDocument();
  });
});

/*
 * A source that stops compiling. Every tab became the list of errors, on each
 * key pressed: the fuse table went from under the eye that was reading it, and
 * the Internals view lost its zoom. The errors' lines were words.
 */
describe("OutputPanel - a source that stops compiling", () => {
  const strip = () => screen.getByRole("group", { name: "Compilation errors" });

  it("keeps the last build on screen, under a strip that says that is what it is", () => {
    render(<OutputPanel result={FAILURE} lastGood={RESULT} isCompiling={false} />);

    expect(strip()).toHaveTextContent("Showing the last successful build · 2 errors");
    expect(within(strip()).getByText("Unexpected character")).toBeInTheDocument();
    expect(within(strip()).getByText("Output defined twice")).toBeInTheDocument();
    // The JEDEC viewer's own control: the build is there, not a list in its place.
    expect(screen.getByRole("button", { name: "Download .jed" })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Compilation Errors" })).toBeNull();
  });

  it("counts one error in the singular", () => {
    render(<OutputPanel result={{ success: false, errors: [FAILURE.errors[0]!] }} lastGood={RESULT} isCompiling={false} />);

    expect(strip()).toHaveTextContent("Showing the last successful build · 1 error");
    expect(strip()).not.toHaveTextContent("1 errors");
  });

  it("keeps the tab that was chosen, and the Internals view its zoom, when the source stops compiling", () => {
    const zoom = () => screen.getByText(/^\d+%$/).textContent;
    const { rerender } = render(<OutputPanel result={RESULT} lastGood={RESULT} isCompiling={false} />);
    fireEvent.click(tab("Internals"));
    fireEvent.click(screen.getByTitle("Zoom in"));
    const chosen = zoom();

    rerender(<OutputPanel result={FAILURE} lastGood={RESULT} isCompiling={false} />);

    expect(tab("Internals")).toHaveAttribute("aria-selected", "true");
    expect(zoom()).toBe(chosen);
    expect(strip()).toBeInTheDocument();
  });

  it("makes each error's line a button that shows the line in the editor", () => {
    const onRevealLine = jest.fn();
    render(<OutputPanel result={FAILURE} lastGood={RESULT} isCompiling={false} onRevealLine={onRevealLine} />);

    fireEvent.click(within(strip()).getByRole("button", { name: "Line 9" }));

    expect(onRevealLine.mock.calls).toEqual([[9, 1]]);
  });

  it("does the same in the full list, which is what shows where nothing has compiled", () => {
    const onRevealLine = jest.fn();
    render(<OutputPanel result={FAILURE} lastGood={null} isCompiling={false} onRevealLine={onRevealLine} />);

    expect(screen.getByRole("heading", { name: "Compilation Errors" })).toBeInTheDocument();
    expect(screen.queryByRole("group", { name: "Compilation errors" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Line 3" }));

    expect(onRevealLine.mock.calls).toEqual([[3, 7]]);
  });

  it("leaves a line as words where there is no editor to show it in", () => {
    render(<OutputPanel result={FAILURE} lastGood={RESULT} isCompiling={false} />);

    expect(within(strip()).queryByRole("button", { name: /^Line/ })).toBeNull();
    expect(within(strip()).getByText("Line 3:")).toBeInTheDocument();
  });

  it("has no strip over a build that succeeded, nor over a file that was opened", () => {
    const { rerender } = render(<OutputPanel result={RESULT} lastGood={RESULT} isCompiling={false} />);
    expect(screen.queryByRole("group", { name: "Compilation errors" })).toBeNull();

    const opened = openJedec("counter.jed", RESULT.jedecText);
    rerender(
      <OutputPanel
        result={opened.design}
        lastGood={null}
        isCompiling={false}
        openedFile={{ name: opened.name, note: opened.note, securityFuse: opened.securityFuse, onClose: jest.fn() }}
      />,
    );
    expect(screen.queryByRole("group", { name: "Compilation errors" })).toBeNull();
  });
});
