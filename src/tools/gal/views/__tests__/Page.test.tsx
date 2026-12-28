import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";

/**
 * The GAL Assembler page: source in, compiled output out, persisted between
 * visits.
 *
 * `CodeEditor` is stubbed rather than `@monaco-editor/react`, following the
 * precedent in `src/tools/ide/views/__tests__/emulator-orchestration.test.tsx`,
 * which mocks the component that owns the editor rather than the third-party
 * library. That keeps this suite about the page's own logic - storage, file
 * opening, what it derives from a compile - and the stub exposes the source as
 * a plain textarea so an edit can be driven from a test.
 */

/** The lines the page asked the editor to show, as [line, column]. */
const mockRevealed: number[][] = [];

jest.mock("@/tools/gal/components/editor/CodeEditor", () => ({
  CodeEditor: ({
    ref,
    value,
    onChange,
    pinNames = [],
    errors = [],
  }: {
    ref?: { current: { revealLine: (line: number, column: number) => void } | null };
    value: string;
    onChange: (next: string) => void;
    pinNames?: string[];
    errors?: Array<{ message: string }>;
  }) => {
    if (ref) ref.current = { revealLine: (line, column) => mockRevealed.push([line, column]) };
    return (
    <div>
      <textarea
        aria-label="Source"
        value={value}
        onChange={(event) => onChange(event.target.value)}
      />
      <output data-testid="pin-names">{pinNames.join(",")}</output>
      <output data-testid="error-count">{errors.length}</output>
    </div>
    );
  },
}));

jest.mock("@/core/lib/download", () => jest.requireActual("@/core/lib/__tests__/moduleMocks").downloadModule());

import { ToastProvider } from "@/core/components/toast/ToastProvider";
import { downloads } from "@/core/lib/__tests__/moduleMocks";
import { Page } from "@/tools/gal/views/Page";
import { EXAMPLES } from "@/tools/gal/lib/examples";
import { GAL_STORAGE_KEY_SECURITY_FUSE, GAL_STORAGE_KEY_SOURCE } from "@/tools/gal/lib/storage/keys";
import { compile } from "@/tools/gal/lib/compiler/compile";
import type { CompileResult } from "@/tools/gal/lib/compiler/types";

const DEFAULT_CODE = EXAMPLES[0].code;

function source() {
  return screen.getByLabelText("Source") as HTMLTextAreaElement;
}

/** The page under the toast provider the app keeps at its root. */
function renderPage() {
  return render(
    <ToastProvider>
      <Page />
    </ToastProvider>,
  );
}

/** Types `text` into the editor and lets the debounced compile settle. */
async function type(text: string) {
  fireEvent.change(source(), { target: { value: text } });
  await act(async () => {
    jest.advanceTimersByTime(400);
  });
}

/*
 * jsdom lays nothing out, so every element is 0 wide and the toolbar, seeing no room, folds all
 * but two of its entries into its overflow menu. The page is tested at a desktop's width.
 */
const offsetWidth = Object.getOwnPropertyDescriptor(HTMLElement.prototype, "offsetWidth")!;
beforeAll(() => Object.defineProperty(HTMLElement.prototype, "offsetWidth", { configurable: true, get: () => 1280 }));
afterAll(() => Object.defineProperty(HTMLElement.prototype, "offsetWidth", offsetWidth));

beforeEach(() => {
  window.localStorage.clear();
  jest.useFakeTimers();
});

afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

describe("Page - the initial source", () => {
  it("starts from the first bundled example on a first visit", () => {
    renderPage();
    expect(source().value).toBe(DEFAULT_CODE);
  });

  it("restores the source from the previous visit", () => {
    window.localStorage.setItem(GAL_STORAGE_KEY_SOURCE, "GAL22V10\nsaved");
    renderPage();
    expect(source().value).toBe("GAL22V10\nsaved");
  });

  it("falls back to the example when the stored source is empty", () => {
    window.localStorage.setItem(GAL_STORAGE_KEY_SOURCE, "");
    renderPage();
    expect(source().value).toBe(DEFAULT_CODE);
  });

  it("falls back to the example when storage is blocked", () => {
    // Private mode, or a browser configured to deny site data. Losing the
    // previous source is acceptable; failing to open the tool is not.
    jest.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("blocked");
    });
    renderPage();
    expect(source().value).toBe(DEFAULT_CODE);
  });
});

describe("Page - persistence", () => {
  it("saves the source as it is edited", async () => {
    renderPage();
    await type("GAL16V8\nedited");
    expect(window.localStorage.getItem(GAL_STORAGE_KEY_SOURCE)).toBe("GAL16V8\nedited");
  });

  it("keeps editing when the save fails", () => {
    // A quota error is not worth interrupting an edit for; the source is still
    // in the editor either way.
    jest.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("quota");
    });
    expect(() => renderPage()).not.toThrow();
    expect(source().value).toBe(DEFAULT_CODE);
    // Nothing of the user's has been lost yet: opening the tool in a private
    // window is not something to raise an error about.
    expect(screen.queryByRole("alert")).toBeNull();
  });

  describe("when an edit cannot be saved", () => {
    const NOT_SAVED = /not being saved in this browser: Browser storage is full\. Copy it out of the editor to keep it\./;

    function failSaves() {
      return jest.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
        throw new DOMException("The quota has been exceeded.", "QuotaExceededError");
      });
    }

    it("says so, with the reason and a way to keep the work", async () => {
      // This browser's copy is the only one there is. The failure was
      // swallowed, and the source was gone at the next visit.
      renderPage();
      failSaves();

      await type("GAL16V8\nmine");

      expect(source().value).toBe("GAL16V8\nmine");
      expect(screen.getByText(NOT_SAVED)).toBeInTheDocument();
    });

    it("says it once while it keeps failing, not on every keystroke", async () => {
      renderPage();
      failSaves();

      await type("GAL16V8\na");
      await type("GAL16V8\nab");
      await type("GAL16V8\nabc");

      expect(screen.getAllByText(NOT_SAVED)).toHaveLength(1);
    });

    it("says it again if saving worked in between", async () => {
      renderPage();
      const failing = failSaves();
      await type("GAL16V8\na");
      failing.mockRestore();
      await type("GAL16V8\nsaved again");
      expect(window.localStorage.getItem(GAL_STORAGE_KEY_SOURCE)).toBe("GAL16V8\nsaved again");

      failSaves();
      await type("GAL16V8\nfailing again");

      expect(screen.getAllByText(NOT_SAVED)).toHaveLength(2);
    });
  });
});

describe("Page - compiling", () => {
  it("compiles the source and shows the output", async () => {
    renderPage();
    await act(async () => {
      jest.advanceTimersByTime(400);
    });
    await waitFor(() => expect(screen.getByText("Compiled")).toBeInTheDocument());
  });

  it("hands the compiled pin names to the editor for autocomplete", async () => {
    renderPage();
    await act(async () => {
      jest.advanceTimersByTime(400);
    });
    await waitFor(() =>
      expect(screen.getByTestId("pin-names").textContent!.length).toBeGreaterThan(0)
    );
  });

  it("leaves the supply and not-connected pins out of the suggestions", async () => {
    // They are keywords the completion provider offers separately; listing
    // them twice would put duplicates in the widget.
    renderPage();
    await act(async () => {
      jest.advanceTimersByTime(400);
    });
    await waitFor(() => {
      const names = screen.getByTestId("pin-names").textContent!.split(",");
      expect(names).not.toContain("GND");
      expect(names).not.toContain("VCC");
      expect(names).not.toContain("NC");
    });
  });

  it("passes compiler errors to the editor so it can mark them", async () => {
    renderPage();
    await type("NOT A GAL FILE");
    await waitFor(() =>
      expect(Number(screen.getByTestId("error-count").textContent)).toBeGreaterThan(0)
    );
  });

  it("suggests nothing while the source does not compile", async () => {
    renderPage();
    await type("NOT A GAL FILE");
    await waitFor(() => expect(screen.getByTestId("pin-names").textContent).toBe(""));
  });

  /*
   * A typo took the output away. Every tab became the list of errors 300 ms
   * after the key, and the lines the errors named were words.
   */
  describe("a source that stops compiling", () => {
    /** The first example with an equation for a pin it never declared. */
    const BROKEN = `${DEFAULT_CODE.split("\n").slice(0, 5).join("\n")}\n\n QQ = A\n\nDESCRIPTION:\n`;
    const failure = compile(BROKEN);
    const strip = () => screen.queryByRole("group", { name: "Compilation errors" });
    /** The page with its first source compiled, as it is a moment after it opens. */
    async function compiledPage() {
      mockRevealed.length = 0;
      renderPage();
      await act(async () => {
        jest.advanceTimersByTime(400);
      });
      expect(screen.getByRole("button", { name: "Download .jed" })).toBeInTheDocument();
    }

    it("keeps the build it last made on screen, under its errors", async () => {
      expect(failure.success).toBe(false);
      await compiledPage();

      await type(BROKEN);

      expect(strip()).toHaveTextContent("Showing the last successful build");
      expect(screen.getByRole("button", { name: "Download .jed" })).toBeInTheDocument();
      expect(screen.queryByRole("heading", { name: "Compilation Errors" })).toBeNull();
    });

    it("shows the line an error is on in the editor, from the error's own button", async () => {
      await compiledPage();
      await type(BROKEN);
      const [first] = failure.success ? [] : failure.errors;

      fireEvent.click(screen.getByRole("button", { name: `Line ${first!.line}` }));

      expect(mockRevealed).toEqual([[first!.line, first!.column]]);
    });

    it("is the build alone again, once the source compiles", async () => {
      await compiledPage();
      await type(BROKEN);

      await type(DEFAULT_CODE);

      expect(strip()).toBeNull();
      expect(screen.getByRole("button", { name: "Download .jed" })).toBeInTheDocument();
    });

    it("shows another document's errors alone, not over the build of the one before", async () => {
      await compiledPage();

      const file = new File([BROKEN], "broken.pld", { type: "text/plain" });
      await act(async () => {
        fireEvent.change(document.querySelector<HTMLInputElement>('input[type="file"][accept*=".pld"]')!, { target: { files: [file] } });
      });
      await waitFor(() => expect(source().value).toBe(BROKEN));
      await act(async () => {
        jest.advanceTimersByTime(400);
      });

      expect(screen.getByRole("heading", { name: "Compilation Errors" })).toBeInTheDocument();
      expect(strip()).toBeNull();
      expect(screen.queryByRole("button", { name: "Download .jed" })).toBeNull();
    });
  });
});

describe("Page - opening a .pld file", () => {
  function fileInput() {
    return document.querySelector('input[type="file"]') as HTMLInputElement;
  }

  it("accepts .pld files", () => {
    renderPage();
    expect(fileInput().accept).toContain(".pld");
  });

  it("loads the file's text into the editor", async () => {
    renderPage();
    const file = new File(["GAL22V10\nfrom a file"], "design.pld", { type: "text/plain" });
    await act(async () => {
      fireEvent.change(fileInput(), { target: { files: [file] } });
    });
    await waitFor(() => expect(source().value).toBe("GAL22V10\nfrom a file"));
  });

  it("clears the input so the same file can be chosen twice in a row", async () => {
    renderPage();
    const file = new File(["GAL16V8"], "design.pld", { type: "text/plain" });
    await act(async () => {
      fireEvent.change(fileInput(), { target: { files: [file] } });
    });
    expect(fileInput().value).toBe("");
  });

  it("leaves the editor untouched when the file cannot be read", async () => {
    // Blanking the editor would lose whatever the user had, for a file they
    // may not even have meant to pick.
    renderPage();
    const unreadable = {
      name: "broken.pld",
      text: () => Promise.reject(new Error("unreadable")),
    } as unknown as File;
    await act(async () => {
      fireEvent.change(fileInput(), { target: { files: [unreadable] } });
    });
    expect(source().value).toBe(DEFAULT_CODE);
  });

  it("says that the file could not be read, and why: nothing at all happened before", async () => {
    renderPage();
    const unreadable = {
      name: "broken.pld",
      text: () => Promise.reject(new Error("The file is in use")),
    } as unknown as File;
    await act(async () => {
      fireEvent.change(fileInput(), { target: { files: [unreadable] } });
    });

    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent('"broken.pld" could not be read, so the source is as it was: The file is in use');
  });

  it("says nothing of the kind for a file that is read", async () => {
    renderPage();
    await act(async () => {
      fireEvent.change(fileInput(), { target: { files: [new File(["GAL16V8"], "design.pld", { type: "text/plain" })] } });
    });
    await waitFor(() => expect(source().value).toBe("GAL16V8"));

    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("leaves the editor untouched when the picker is dismissed", async () => {
    renderPage();
    await act(async () => {
      fireEvent.change(fileInput(), { target: { files: [] } });
    });
    expect(source().value).toBe(DEFAULT_CODE);
  });
});

describe("Page - the chrome", () => {
  it("names the tool", () => {
    renderPage();
    expect(screen.getAllByText(/GAL Assembler/).length).toBeGreaterThan(0);
  });

  it("labels both panes of the split", () => {
    renderPage();
    expect(screen.getByText("Source Code (*.pld)")).toBeInTheDocument();
    expect(screen.getByText("Output")).toBeInTheDocument();
  });

  it("keeps the hook the layout spec measures the split through", () => {
    // The spec used to find this element by its Tailwind classes, which a
    // restyle would have broken silently.
    const { container } = renderPage();
    expect(container.querySelector("[data-gal-split]")).toBeInTheDocument();
  });

  it("lists the devices it supports in the status bar", () => {
    renderPage();
    expect(
      screen.getByText(/Supported: GAL16V8, GAL20V8, GAL22V10, GAL20RA10/)
    ).toBeInTheDocument();
  });

  it("credits the compiler it is based on", () => {
    renderPage();
    expect(screen.getByRole("link", { name: "GALasm (opens in a new tab)" })).toHaveAttribute(
      "href",
      "https://github.com/daveho/GALasm"
    );
  });

  it("loads a chosen example into the editor", async () => {
    renderPage();
    fireEvent.click(screen.getByRole("button", { name: /Examples/ }));
    fireEvent.click(screen.getByText(EXAMPLES[0].name));
    await waitFor(() => expect(source().value).toBe(EXAMPLES[0].code));
  });
});

/*
 * The page keeps one copy of the source. Picking an example wrote over it
 * without a word, and what the user had typed was gone on the next visit.
 */
describe("Page - an example over the user's own design", () => {
  const MINE = EXAMPLES[0].code.replace("W = A * B * C", "W = A * B");
  const pick = (name: string) => {
    fireEvent.click(screen.getByRole("button", { name: /Examples/ }));
    fireEvent.click(screen.getByText(name));
  };

  beforeEach(() => {
    expect(EXAMPLES.map((example) => example.code)).not.toContain(MINE);
    window.localStorage.setItem(GAL_STORAGE_KEY_SOURCE, MINE);
  });

  it("asks before it replaces a source that is no example, and leaves it where the user says no", () => {
    renderPage();
    pick(EXAMPLES[1].name);

    const dialog = screen.getByRole("alertdialog", { name: "Replace the Source?" });
    expect(dialog).toHaveTextContent("The editor holds a design that is not one of the examples");
    expect(source().value).toBe(MINE);

    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(screen.queryByRole("alertdialog")).toBeNull();
    expect(source().value).toBe(MINE);
    expect(window.localStorage.getItem(GAL_STORAGE_KEY_SOURCE)).toBe(MINE);
    expect(screen.queryByText(/loaded/i)).toBeNull();
  });

  it("replaces it once the user says so, and says that it did", () => {
    renderPage();
    pick(EXAMPLES[1].name);
    fireEvent.click(screen.getByRole("button", { name: "Replace" }));

    expect(source().value).toBe(EXAMPLES[1].code);
    expect(screen.queryByRole("alertdialog")).toBeNull();
    expect(screen.getByText(`Loaded "${EXAMPLES[1].name}"`)).toBeInTheDocument();
  });

  it("asks nothing over an example, an empty editor, or the example already there", () => {
    window.localStorage.setItem(GAL_STORAGE_KEY_SOURCE, EXAMPLES[2].code);
    renderPage();
    pick(EXAMPLES[1].name);
    expect(screen.queryByRole("alertdialog")).toBeNull();
    expect(source().value).toBe(EXAMPLES[1].code);

    // Emptied by hand: nothing is there to lose.
    fireEvent.change(source(), { target: { value: "  \n" } });
    pick(EXAMPLES[0].name);
    expect(screen.queryByRole("alertdialog")).toBeNull();
    expect(source().value).toBe(EXAMPLES[0].code);
    // And no toast for a choice that asked nothing.
    expect(screen.queryByText(/^Loaded/)).toBeNull();
  });
});

/*
 * An example asked before it replaced a design of the user's own. A .pld from
 * this computer did not: the design in the editor was gone with no question.
 */
describe("Page - a .pld over the user's own design", () => {
  const MINE = EXAMPLES[0].code.replace("W = A * B * C", "W = A * B");
  const THEIRS = "GAL22V10\nfrom a file";
  const open = async (text: string, name = "design.pld") => {
    await act(async () => {
      fireEvent.change(document.querySelector<HTMLInputElement>('input[type="file"][accept*=".pld"]')!, { target: { files: [new File([text], name, { type: "text/plain" })] } });
    });
  };

  beforeEach(() => window.localStorage.setItem(GAL_STORAGE_KEY_SOURCE, MINE));

  it("asks before it replaces a source that is no example, and leaves it where the user says no", async () => {
    renderPage();
    await open(THEIRS);

    const dialog = await screen.findByRole("alertdialog", { name: "Replace the Source?" });
    expect(dialog).toHaveTextContent("The editor holds a design that is not one of the examples");
    expect(source().value).toBe(MINE);

    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(screen.queryByRole("alertdialog")).toBeNull();
    expect(source().value).toBe(MINE);
    expect(screen.queryByText(/^Opened/)).toBeNull();
  });

  it("replaces it once the user says so, and says which file it opened", async () => {
    renderPage();
    await open(THEIRS, "counter.pld");
    fireEvent.click(await screen.findByRole("button", { name: "Replace" }));

    expect(source().value).toBe(THEIRS);
    expect(screen.getByText('Opened "counter.pld"')).toBeInTheDocument();
  });

  it("asks nothing for the file the editor already holds, or over an example", async () => {
    renderPage();
    await open(MINE);
    expect(screen.queryByRole("alertdialog")).toBeNull();
    expect(source().value).toBe(MINE);

    fireEvent.change(source(), { target: { value: EXAMPLES[1].code } });
    await open(THEIRS);
    await waitFor(() => expect(source().value).toBe(THEIRS));
    expect(screen.queryByRole("alertdialog")).toBeNull();
    // No toast for an open that asked nothing.
    expect(screen.queryByText(/^Opened/)).toBeNull();
  });
});

describe("Page - the compile's status", () => {
  it("is beside the word Output, not in the tab strip, which scrolls", async () => {
    renderPage();
    await act(async () => {
      jest.advanceTimersByTime(400);
    });

    const status = document.querySelector("[data-gal-status]")!;
    expect(status.parentElement).toHaveTextContent(/^Output/);
    expect(screen.getByRole("tablist").contains(status)).toBe(false);
    // Announced as a status of its own (the toasts have theirs).
    expect(status.querySelector("[role='status']")).toHaveTextContent("The source compiled.");
  });
});

/*
 * A .pld could be opened and not saved: the only way to keep a design was to
 * copy it out of the editor.
 */
describe("Page - saving a .pld file", () => {
  const saveButton = () => screen.getByRole("button", { name: "Save .pld" });
  const saved = async () => Promise.all(downloads.map(async ({ name, blob }) => ({ name, text: new TextDecoder().decode(await blob.arrayBuffer()) })));

  beforeEach(() => {
    downloads.length = 0;
  });

  it("downloads the source as it is in the editor, named after its device", async () => {
    renderPage();
    const mine = EXAMPLES[0].code.replace("W = A * B * C", "W = A * B");
    await type(mine);
    fireEvent.click(saveButton());

    expect(await saved()).toEqual([{ name: `${EXAMPLES[0].galType.toLowerCase()}.pld`, text: mine }]);
  });

  it("saves a source that does not compile too, under a name of its own", async () => {
    renderPage();
    await type("not a GAL source at all");
    fireEvent.click(saveButton());

    expect(await saved()).toEqual([{ name: "source.pld", text: "not a GAL source at all" }]);
  });
});

/*
 * The security fuse is a choice about the part, not about one visit: it is
 * kept, and a page that opens with it on says so at once.
 */
describe("Page - the security fuse", () => {
  const fuse = () => screen.getByRole("switch", { name: "Security fuse" });
  const settle = async () => {
    await act(async () => {
      jest.advanceTimersByTime(400);
    });
  };

  it("is off on a first visit, and the file is the compile's own", async () => {
    renderPage();
    await settle();

    expect(fuse()).toHaveAttribute("aria-checked", "false");
    expect(document.querySelector("pre")!.textContent).toContain("*G0");
    expect(window.localStorage.getItem(GAL_STORAGE_KEY_SECURITY_FUSE)).toBeNull();
  });

  it("is remembered once it is turned on, and off again once it is turned off", async () => {
    renderPage();
    await settle();
    fireEvent.click(fuse());

    expect(window.localStorage.getItem(GAL_STORAGE_KEY_SECURITY_FUSE)).toBe("true");
    expect(document.querySelector("pre")!.textContent).toContain("*G1");

    fireEvent.click(fuse());
    expect(window.localStorage.getItem(GAL_STORAGE_KEY_SECURITY_FUSE)).toBe("false");
    expect(document.querySelector("pre")!.textContent).toContain("*G0");
  });

  it("opens with the fuse set where the last visit left it set, and says what that means", async () => {
    window.localStorage.setItem(GAL_STORAGE_KEY_SECURITY_FUSE, "true");
    renderPage();
    await settle();

    expect(fuse()).toHaveAttribute("aria-checked", "true");
    expect(document.querySelector("pre")!.textContent).toContain("*G1");
    expect(screen.getByText(/a part programmed from this file cannot be read back/)).toBeInTheDocument();
  });

  it("reads anything else that is stored as off", async () => {
    window.localStorage.setItem(GAL_STORAGE_KEY_SECURITY_FUSE, "yes please");
    renderPage();
    await settle();

    expect(fuse()).toHaveAttribute("aria-checked", "false");
  });
});

/*
 * Open .jed. JEDEC files were written and could not be read. One is opened to
 * look at: the output tabs show the design its fuses program, the source is
 * not touched, and the output is the source's again as soon as the source
 * changes or the user goes back.
 */
describe("Page - opening a .jed file", () => {
  /** A design that is not the one the page opens with, so the two outputs can be told apart. */
  const COUNTER = compile(EXAMPLES.find((example) => example.name === "4-Bit Counter")!.code) as CompileResult;
  const jedecInput = () => document.querySelector('input[type="file"][accept*=".jed"]') as HTMLInputElement;
  const notice = () => document.querySelector("[data-gal-opened-file]");
  const shown = () => document.querySelector("pre")!.textContent;
  const settle = async () => {
    await act(async () => {
      jest.advanceTimersByTime(400);
    });
  };
  const choose = async (text: string, name = "counter.jed", size?: number) => {
    const file = new File([text], name, { type: "text/plain" });
    if (size !== undefined) Object.defineProperty(file, "size", { value: size });
    await act(async () => {
      fireEvent.change(jedecInput(), { target: { files: [file] } });
    });
  };
  /** Chosen, and read: the file's text arrives a moment after the choice. */
  const open = async (text: string, name?: string) => {
    await choose(text, name);
    await waitFor(() => expect(notice()).not.toBeNull());
  };

  it("offers the entry beside the others, with an input of its own that takes .jed files", async () => {
    renderPage();

    expect(screen.getByRole("button", { name: "Open .jed" })).toBeInTheDocument();
    expect(jedecInput().accept).toContain(".jed");
    // The .pld input is the first, as it was: it does not take fuse maps.
    expect((document.querySelector('input[type="file"]') as HTMLInputElement).accept).not.toContain(".jed");
  });

  it("shows the file in the output tabs and leaves the source as it was", async () => {
    renderPage();
    await settle();
    expect(shown()).not.toBe(COUNTER.jedecText);

    await open(COUNTER.jedecText);

    expect(notice()).toHaveTextContent("Showing counter.jed, read back from its fuses.");
    expect(shown()).toBe(COUNTER.jedecText);
    expect(source().value).toBe(DEFAULT_CODE);
    expect(window.localStorage.getItem(GAL_STORAGE_KEY_SOURCE)).toBe(DEFAULT_CODE);
    // Nothing was asked and nothing confirmed, so nothing is announced either.
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("goes back to the output of the source when the user says so", async () => {
    renderPage();
    await settle();
    const compiled = shown();
    await open(COUNTER.jedecText);

    fireEvent.click(screen.getByRole("button", { name: "Back to the Source" }));

    expect(notice()).toBeNull();
    expect(shown()).toBe(compiled);
  });

  it("goes back to the output of the source as soon as the source is another", async () => {
    renderPage();
    await settle();
    await open(COUNTER.jedecText);

    await type(`${DEFAULT_CODE}\n`);

    expect(notice()).toBeNull();
    expect(shown()).not.toBe(COUNTER.jedecText);
  });

  it("keeps the file's own security fuse and offers no switch for it, whatever the page's switch says", async () => {
    window.localStorage.setItem(GAL_STORAGE_KEY_SECURITY_FUSE, "true");
    renderPage();
    await settle();

    await open(COUNTER.jedecText);

    expect(shown()).toContain("*G0");
    expect(screen.queryByRole("switch", { name: "Security fuse" })).toBeNull();
    // The page's own setting is as it was, for when the source's output is back.
    fireEvent.click(screen.getByRole("button", { name: "Back to the Source" }));
    expect(screen.getByRole("switch", { name: "Security fuse" })).toHaveAttribute("aria-checked", "true");
  });

  it("says what is wrong with a file that is no fuse map, and shows what it showed", async () => {
    renderPage();
    await settle();
    const compiled = shown();

    await choose(DEFAULT_CODE, "gates.pld");

    await waitFor(() =>
      expect(screen.getByRole("alert")).toHaveTextContent('"gates.pld" was not opened. The file states no fuse count (QF), so it is not a JEDEC fuse map.'),
    );
    expect(notice()).toBeNull();
    expect(shown()).toBe(compiled);
  });

  it("refuses a file by its size before any of it is read", async () => {
    renderPage();
    await settle();
    const text = jest.spyOn(File.prototype, "text");

    await choose("x", "huge.jed", 50_000_000);

    expect(screen.getByRole("alert")).toHaveTextContent("\"huge.jed\" was not opened. The file is too large to be a GAL's JEDEC fuse map.");
    expect(text).not.toHaveBeenCalled();
  });

  it("clears the input so the same file can be chosen twice in a row", async () => {
    renderPage();
    await settle();

    await choose(COUNTER.jedecText);

    expect(jedecInput().value).toBe("");
  });
});
