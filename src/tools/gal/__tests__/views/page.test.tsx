import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";

/**
 * The GAL Assembler page: source in, compiled output out, persisted between
 * visits.
 *
 * `CodeEditor` is stubbed rather than `@monaco-editor/react`, following the
 * precedent in `src/tools/ide/__tests__/dom/emulator-orchestration.test.tsx`,
 * which mocks the component that owns the editor rather than the third-party
 * library. That keeps this suite about the page's own logic - storage, file
 * opening, what it derives from a compile - and the stub exposes the source as
 * a plain textarea so an edit can be driven from a test.
 */

jest.mock("@/tools/gal/components/Editor/CodeEditor", () => ({
  CodeEditor: ({
    value,
    onChange,
    pinNames = [],
    errors = [],
  }: {
    value: string;
    onChange: (next: string) => void;
    pinNames?: string[];
    errors?: Array<{ message: string }>;
  }) => (
    <div>
      <textarea
        aria-label="Source"
        value={value}
        onChange={(event) => onChange(event.target.value)}
      />
      <output data-testid="pin-names">{pinNames.join(",")}</output>
      <output data-testid="error-count">{errors.length}</output>
    </div>
  ),
}));

/**
 * jsdom has no ResizeObserver, and ResponsiveToolbar constructs one on mount to
 * decide which toolbar items collapse. Observing never fires a callback here,
 * which is fine: none of these tests is about the collapse. Same stub as
 * `src/tools/ide/__tests__/dom/setup.ts`.
 */
class ResizeObserverStub {
  observe(): void {}
  unobserve(): void {}
  disconnect(): void {}
}
globalThis.ResizeObserver ??= ResizeObserverStub as unknown as typeof ResizeObserver;

import { ToastProvider } from "@/core/components/toast/ToastProvider";
import { Page } from "@/tools/gal/views/Page";
import { EXAMPLES } from "@/tools/gal/lib/examples";
import { GAL_STORAGE_KEY_SOURCE } from "@/tools/gal/lib/storage/keys";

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
    expect(screen.getByRole("link", { name: "GALasm" })).toHaveAttribute(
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
