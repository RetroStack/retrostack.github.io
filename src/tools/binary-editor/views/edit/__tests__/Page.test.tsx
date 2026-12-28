import type React from "react";
/**
 * Tests for the edit page's document load.
 *
 * The page loads its document in an effect that depends on callbacks from
 * `useBinaryLibrary`. These tests render the real page - editor, grid, panels
 * and status bar - with its collaborators mocked the way the other page tests
 * do, and assert on what the user sees: the bytes in the grid, the selection
 * readout and the dirty badge.
 *
 * `useBinaryLibrary` is mocked with hoisted, stable functions so that the one
 * thing a test changes between renders is the thing it says it changes.
 */

import { configure, render, screen, fireEvent, waitFor, act, within } from "@testing-library/react";
import { Page } from "../Page";
import { ToolProvider } from "@/core/hooks/useToolContext";
import { binaryEditorConfig } from "@/tools/binary-editor/lib/toolConfig";
import { CharacterRomSyncError } from "@/tools/binary-editor/lib/integration/characterRomAdapter";
import { DEFAULT_TIPS_PREFERENCES } from "@/core/lib/tips/types";
import { BINARY_EDITOR_STORAGE_KEY_DISPLAY, BINARY_EDITOR_STORAGE_KEY_RECENT, BINARY_EDITOR_STORAGE_KEY_TIPS_OVERLAY } from "@/tools/binary-editor/lib/storage/keys";
import {
  ROM_HANDOFF_SESSION_KEY_PENDING_FILE,
  ROM_HANDOFF_SESSION_KEY_PENDING_ADDRESSES,
  ROM_HANDOFF_SESSION_KEY_PENDING_FILENAME,
} from "@/core/lib/storage/keys";
import { createDocumentFromFile } from "@/tools/binary-editor/lib/types";
import { crc32 } from "@/core/lib/checksum";
import { downloads } from "@/core/lib/__tests__/moduleMocks";

// One object for the life of a test, as the real hook's is for the life of a URL.
let mockSearchParams = new URLSearchParams();
const mockPush = jest.fn();
const mockReplace = jest.fn();
jest.mock("next/navigation", () => ({
  useSearchParams: () => mockSearchParams,
  useRouter: () => ({ push: mockPush, replace: mockReplace, back: jest.fn() }),
  usePathname: () => "/tools/binary-rom-editor/edit",
}));
jest.mock("@/layout/views/Header", () => ({ Header: () => null }));
jest.mock("@/layout/views/Footer", () => ({ Footer: () => null }));
jest.mock("@/core/lib/download", () => jest.requireActual("@/core/lib/__tests__/moduleMocks").downloadModule());

const mockShowToast = jest.fn();
jest.mock("@/core/components/toast/useToast", () => ({
  useToast: () => ({
    showToast: mockShowToast,
    success: jest.fn(),
    error: jest.fn(),
    info: jest.fn(),
    warning: jest.fn(),
  }),
}));

const mockGetById = jest.fn<
  Promise<ReturnType<typeof createDocumentFromFile> | null>,
  [string, { rethrow?: boolean }?]
>(async () => null);
let mockLoadCharacterRom = jest.fn(async () => null);
const mockSave = jest.fn();
type SavedDocument = ReturnType<typeof createDocumentFromFile>;
const mockSaveAs = jest.fn<Promise<string>, [SavedDocument, string, { description?: string }?]>(
  async () => "new-doc-id",
);
const mockDeleteDocument = jest.fn();
const mockNameExists = jest.fn(async () => false);
// One object for the life of the file, as the real hook's is: the editor's effects depend on it.
const mockDocumentStorage = { saveDocument: jest.fn<Promise<void>, [SavedDocument]>(async () => {}) };
jest.mock("@/tools/binary-editor/hooks/useBinaryLibrary", () => ({
  useBinaryLibrary: () => ({
    getById: mockGetById,
    loadCharacterRom: mockLoadCharacterRom,
    save: mockSave,
    saveAs: mockSaveAs,
    deleteDocument: mockDeleteDocument,
    nameExists: mockNameExists,
    documentStorage: mockDocumentStorage,
  }),
}));

function ramp(length: number, start = 0): Uint8Array {
  const data = new Uint8Array(length);
  for (let i = 0; i < length; i += 1) data[i] = (start + i) % 256;
  return data;
}

/** The same one-shot handoff the landing page and the library use. */
function seedPendingFile(bytes: Uint8Array, name: string): void {
  sessionStorage.setItem(ROM_HANDOFF_SESSION_KEY_PENDING_FILE, Buffer.from(bytes).toString("base64"));
  sessionStorage.setItem(ROM_HANDOFF_SESSION_KEY_PENDING_FILENAME, name);
}

/** The hex cell for an offset; the ASCII cell carries the same attribute but comes later in the row. */
function hexCell(offset: number): HTMLElement | null {
  return document.querySelector(`[data-offset="${offset}"]`);
}

/** The status bar's dirty badge - "Modified" is also the file-info panel's date label. */
function dirtyBadge(): HTMLElement | null {
  return within(screen.getByTestId("editor-status-bar")).queryByText("Modified");
}

beforeAll(() => {
  // Ctrl+V is the one edit path the page wires to the grid; it reads the clipboard.
  Object.defineProperty(navigator, "clipboard", {
    value: { readText: async () => "FF", writeText: async () => {} },
    configurable: true,
  });
});

/**
 * Each test here renders the whole hex editor over a real 64-byte document —
 * virtualised grid, data inspector, toolbar and all — which is several seconds
 * of work on its own and considerably more when the full suite runs in
 * parallel. Jest's 5 s default made these fail intermittently under whole-repo
 * contention, on a different test each run; the render is genuinely slow, not
 * hung.
 */
const PAGE_RENDER_TIMEOUT_MS = 60_000;

/*
 * The same goes for a wait inside a case. Testing Library gives one a second,
 * and on a loaded machine the save that follows a key press here came later
 * than that: "leaves the URL of a document that was opened by its id alone"
 * failed in two full runs of two and passed alone. A wait that is met returns
 * at once, so a longer one costs nothing where the page works.
 */
configure({ asyncUtilTimeout: 10_000 });

beforeEach(() => {
  sessionStorage.clear();
  // A first visit opens the tips over the editor a second after the document
  // loads, and the editor's shortcuts are off while they are up. Alone these
  // tests finish before that; in a full run they did not, and a shortcut then
  // did nothing. The tips have been seen, as in the browser tests.
  localStorage.setItem(BINARY_EDITOR_STORAGE_KEY_TIPS_OVERLAY, JSON.stringify({ ...DEFAULT_TIPS_PREFERENCES, hasSeen: true }));
  mockSearchParams = new URLSearchParams();
  mockLoadCharacterRom = jest.fn(async () => null);
  mockGetById.mockReset();
  mockGetById.mockImplementation(async () => null);
  mockShowToast.mockClear();
  mockPush.mockClear();
  mockReplace.mockClear();
  mockSaveAs.mockClear();
  mockSaveAs.mockImplementation(async () => "new-doc-id");
  mockDocumentStorage.saveDocument.mockReset().mockResolvedValue(undefined);
  mockDeleteDocument.mockReset();
});

describe("shortcuts while a question is open over the editor", () => {
  it("does not undo bytes behind a confirmation", async () => {
    // The page listed the dialogs that switch its shortcuts off, and the
    // three confirmations - Reset, Delete, Clear History - were not on the
    // list. With one of them on screen, Ctrl+Z went on undoing the document
    // behind it.
    seedPendingFile(ramp(64), "fixture.bin");
    render(<ToolProvider config={binaryEditorConfig}><Page /></ToolProvider>);
    await waitFor(() => expect(hexCell(0)).not.toBeNull());
    fireEvent.click(hexCell(0) as HTMLElement);
    await screen.findByText("Selected:");
    await act(async () => {
      fireEvent.keyDown(window, { code: "KeyV", ctrlKey: true });
    });
    await waitFor(() => expect(hexCell(0)?.textContent).toBe("FF"));

    fireEvent.click(screen.getByRole("button", { name: "Clear history" }));
    const question = await screen.findByRole("alertdialog");
    // A warning, as the Character ROM Editor asks it: the document is untouched. It was asked as a danger here.
    expect(within(question).getByRole("button", { name: "Clear History" }).className).toMatch(/status-warn/);
    await act(async () => {
      fireEvent.keyDown(window, { code: "KeyZ", ctrlKey: true });
    });

    expect(hexCell(0)?.textContent).toBe("FF");

    // With the question answered "Cancel", the same key undoes again.
    fireEvent.click(within(screen.getByRole("alertdialog")).getByRole("button", { name: "Cancel" }));
    await waitFor(() => expect(screen.queryByRole("alertdialog")).toBeNull());
    // The listener comes back in an effect, after the render that removed the dialog.
    await act(async () => {});
    await act(async () => {
      fireEvent.keyDown(window, { code: "KeyZ", ctrlKey: true });
    });
    await waitFor(() => expect(hexCell(0)?.textContent).toBe("00"), { timeout: 10_000 });
  }, PAGE_RENDER_TIMEOUT_MS);
});

describe("saving a character ROM", () => {
  async function openRomWithAnEdit({ isBuiltIn = false } = {}) {
    const bytes = ramp(64);
    const doc = createDocumentFromFile(new File([new Uint8Array(bytes)], "font.bin"), bytes);
    mockLoadCharacterRom = jest.fn(async () => ({
      ...doc,
      id: "char-cs-1",
      metadata: { ...doc.metadata, id: "char-cs-1", origin: "character-editor" as const, linkedCharacterSetId: "cs-1", isBuiltIn },
    })) as unknown as typeof mockLoadCharacterRom;
    mockSearchParams = new URLSearchParams("charSetId=cs-1");
    render(<ToolProvider config={binaryEditorConfig}><Page /></ToolProvider>);
    await waitFor(() => expect(hexCell(0)).not.toBeNull());
    fireEvent.click(hexCell(0) as HTMLElement);
    await screen.findByText("Selected:");
    await act(async () => {
      fireEvent.keyDown(window, { code: "KeyV", ctrlKey: true });
    });
    await waitFor(() => expect(hexCell(0)?.textContent).toBe("FF"));
  }

  it("saves through the library's storage, which is what sends it to the character set", async () => {
    await openRomWithAnEdit();

    await act(async () => {
      fireEvent.keyDown(window, { code: "KeyS", ctrlKey: true });
    });

    await waitFor(() => expect(mockDocumentStorage.saveDocument).toHaveBeenCalledTimes(1));
    const saved = mockDocumentStorage.saveDocument.mock.calls[0]![0];
    expect([saved.id, saved.data[0]]).toEqual(["char-cs-1", 0xff]);
    await waitFor(() => expect(dirtyBadge()).toBeNull());
  }, PAGE_RENDER_TIMEOUT_MS);

  it("does not promise to keep changes it cannot write: a built-in set's ROM says leaving loses them", async () => {
    // The leave dialog says the changes are kept in the document, which is
    // true of what the save on leaving can write. A built-in set refuses it.
    await openRomWithAnEdit({ isBuiltIn: true });

    fireEvent.click(screen.getAllByRole("button", { name: /back/i })[0]!);

    const question = await screen.findByRole("alertdialog");
    expect(question).toHaveTextContent(/cannot be saved into the character set/i);
    expect(question).toHaveTextContent(/Save As/);
    expect(question).not.toHaveTextContent(/kept in the document/i);
  }, PAGE_RENDER_TIMEOUT_MS);

  it("keeps its usual word for a set that can take the changes", async () => {
    await openRomWithAnEdit();

    fireEvent.click(screen.getAllByRole("button", { name: /back/i })[0]!);

    expect(await screen.findByRole("alertdialog")).toHaveTextContent(/kept in the document/i);
  }, PAGE_RENDER_TIMEOUT_MS);

  it("does not claim to delete the set: Delete says where a character set is deleted", async () => {
    // The ROM has no record of its own in this tool's store. Deleting it
    // removed nothing and said it was deleted.
    await openRomWithAnEdit();

    fireEvent.click(screen.getByRole("button", { name: /more actions/i }));
    fireEvent.click(await screen.findByRole("menuitem", { name: /^delete/i }));
    fireEvent.click(within(await screen.findByRole("alertdialog")).getByRole("button", { name: /^delete$/i }));

    await waitFor(() =>
      expect(mockShowToast).toHaveBeenCalledWith("This ROM is a character set. Delete it in the Character ROM Editor.", "error"),
    );
    expect(mockDeleteDocument).not.toHaveBeenCalled();
    expect(mockShowToast).not.toHaveBeenCalledWith(expect.stringMatching(/^Deleted /), "success");
    expect(mockPush).not.toHaveBeenCalled();
  }, PAGE_RENDER_TIMEOUT_MS);

  it("says why a ROM could not go into its set, and leaves it unsaved", async () => {
    await openRomWithAnEdit();
    mockDocumentStorage.saveDocument.mockRejectedValueOnce(
      new CharacterRomSyncError("built-in", '"Font" is a built-in character set and cannot be changed. Use Save As to keep your edits as a new document.'),
    );
    const quiet = jest.spyOn(console, "error").mockImplementation(() => {});
    try {
      await act(async () => {
        fireEvent.keyDown(window, { code: "KeyS", ctrlKey: true });
      });

      await waitFor(() =>
        expect(mockShowToast).toHaveBeenCalledWith(
          '"Font" is a built-in character set and cannot be changed. Use Save As to keep your edits as a new document.',
          "error",
        ),
      );
    } finally {
      quiet.mockRestore();
    }
    expect(dirtyBadge()).not.toBeNull();
    expect(mockShowToast).not.toHaveBeenCalledWith(expect.stringMatching(/^Saved/), "success");
  }, PAGE_RENDER_TIMEOUT_MS);
});

describe("Open File over changes that are not saved", () => {
  /** Press Ctrl+O and hand the picker's answer back, as choosing a file does. */
  async function pickFile(file: File) {
    const pickers: HTMLInputElement[] = [];
    const createElement = document.createElement.bind(document);
    const spy = jest.spyOn(document, "createElement").mockImplementation((tag: string, options?: ElementCreationOptions) => {
      const element = createElement(tag, options);
      if (tag === "input") pickers.push(element as HTMLInputElement);
      return element;
    });
    try {
      await act(async () => {
        fireEvent.keyDown(window, { code: "KeyO", ctrlKey: true });
      });
    } finally {
      spy.mockRestore();
    }
    const picker = pickers.find((input) => input.type === "file");
    expect(picker).toBeDefined();
    Object.defineProperty(picker, "files", { value: [file] });
    await act(async () => {
      fireEvent.change(picker as HTMLInputElement);
    });
  }

  async function openWithAnEdit() {
    seedPendingFile(ramp(64), "fixture.bin");
    render(<ToolProvider config={binaryEditorConfig}><Page /></ToolProvider>);
    await waitFor(() => expect(hexCell(0)).not.toBeNull());
    fireEvent.click(hexCell(0) as HTMLElement);
    await screen.findByText("Selected:");
    await act(async () => {
      fireEvent.keyDown(window, { code: "KeyV", ctrlKey: true });
    });
    await waitFor(() => expect(hexCell(0)?.textContent).toBe("FF"));
  }

  const other = () => new File([new Uint8Array([0xaa, 0xbb, 0xcc])], "other.bin");

  it("asks first, and keeps the document and its edit when the answer is Cancel", async () => {
    // The file replaced the document at once. The edit was gone with it:
    // opening clears the unsaved flag and the auto-save that would have kept it.
    await openWithAnEdit();

    await pickFile(other());

    const question = await screen.findByRole("alertdialog");
    expect(within(question).getByText("Open a file over your changes?")).toBeInTheDocument();
    expect(hexCell(0)?.textContent).toBe("FF");

    fireEvent.click(within(question).getByRole("button", { name: "Cancel" }));
    await waitFor(() => expect(screen.queryByRole("alertdialog")).toBeNull());
    expect(hexCell(0)?.textContent).toBe("FF");
    expect(dirtyBadge()).not.toBeNull();
  }, PAGE_RENDER_TIMEOUT_MS);

  it("opens the file once confirmed, and says so", async () => {
    await openWithAnEdit();
    await pickFile(other());

    fireEvent.click(within(await screen.findByRole("alertdialog")).getByRole("button", { name: "Open" }));

    await waitFor(() => expect(hexCell(0)?.textContent).toBe("AA"), { timeout: 10_000 });
    expect(hexCell(3)).toBeNull();
    expect(mockShowToast).toHaveBeenCalledWith('Opened "other.bin"', "success");
  }, PAGE_RENDER_TIMEOUT_MS);

  // The editor's picker offers .hex too, and loaded the file's text as the document.
  it("opens the bytes an Intel HEX file describes, not its text", async () => {
    seedPendingFile(ramp(64), "fixture.bin");
    render(<ToolProvider config={binaryEditorConfig}><Page /></ToolProvider>);
    await waitFor(() => expect(hexCell(0)).not.toBeNull());

    await pickFile(new File([":04000000DEADBEEFC4\n:00000001FF\n"], "kernal.hex"));

    await waitFor(() => expect(hexCell(0)?.textContent).toBe("DE"), { timeout: 10_000 });
    expect([1, 2, 3].map((offset) => hexCell(offset)?.textContent)).toEqual(["AD", "BE", "EF"]);
    expect(hexCell(4)).toBeNull();
  }, PAGE_RENDER_TIMEOUT_MS);

  it("keeps the document and says what is wrong when an Intel HEX file does not add up", async () => {
    seedPendingFile(ramp(64), "fixture.bin");
    render(<ToolProvider config={binaryEditorConfig}><Page /></ToolProvider>);
    await waitFor(() => expect(hexCell(0)).not.toBeNull());

    await pickFile(new File([":04000000DEADBEEFC5\n:00000001FF\n"], "kernal.hex"));

    await waitFor(() => expect(mockShowToast).toHaveBeenCalledWith(expect.stringMatching(/^Intel HEX parse error at line 1: /), "error"));
    expect(hexCell(0)?.textContent).toBe("00");
    expect(hexCell(63)).not.toBeNull();
  }, PAGE_RENDER_TIMEOUT_MS);

  /*
   * Every other way in refuses a file over the editor's limit and says so: the
   * library's picker, the import and compare pages, the agent's tool. This
   * picker read one of any size.
   */
  const oversized = () => Object.defineProperty(new File([new Uint8Array(4)], "huge.bin"), "size", { value: 17 * 1024 * 1024 });

  it("refuses a file over the size limit with the limit, and keeps the document", async () => {
    seedPendingFile(ramp(64), "fixture.bin");
    render(<ToolProvider config={binaryEditorConfig}><Page /></ToolProvider>);
    await waitFor(() => expect(hexCell(0)).not.toBeNull());

    await pickFile(oversized());

    await waitFor(() => expect(mockShowToast).toHaveBeenCalledWith("File too large. Maximum size is 16 MB.", "error"));
    expect(hexCell(0)?.textContent).toBe("00");
    expect(hexCell(63)).not.toBeNull();
    expect(mockShowToast).not.toHaveBeenCalledWith('Opened "huge.bin"', "success");
  }, PAGE_RENDER_TIMEOUT_MS);

  it("does not ask about unsaved changes for a file it will not open", async () => {
    await openWithAnEdit();

    await pickFile(oversized());

    await waitFor(() => expect(mockShowToast).toHaveBeenCalledWith("File too large. Maximum size is 16 MB.", "error"));
    expect(screen.queryByRole("alertdialog")).toBeNull();
    expect(hexCell(0)?.textContent).toBe("FF");
    expect(dirtyBadge()).not.toBeNull();
  }, PAGE_RENDER_TIMEOUT_MS);

  it("opens straight away when nothing would be lost", async () => {
    seedPendingFile(ramp(64), "fixture.bin");
    render(<ToolProvider config={binaryEditorConfig}><Page /></ToolProvider>);
    await waitFor(() => expect(hexCell(0)).not.toBeNull());

    await pickFile(other());

    await waitFor(() => expect(hexCell(0)?.textContent).toBe("AA"), { timeout: 10_000 });
    expect(screen.queryByRole("alertdialog")).toBeNull();
    expect(mockShowToast).not.toHaveBeenCalledWith('Opened "other.bin"', "success");
  }, PAGE_RENDER_TIMEOUT_MS);
});

/*
 * The Data Inspector's LE and BE buttons are always on the page. They called a
 * prop the page never passed, so the byte order stayed little-endian and a
 * big-endian reading of the bytes could not be had.
 */
describe("the Data Inspector's byte order", () => {
  /** What the inspector shows in the row labelled `label`. */
  const inspected = (label: string) => screen.getByText(label).parentElement!.querySelector("[title]")!.textContent;

  beforeEach(() => localStorage.removeItem(BINARY_EDITOR_STORAGE_KEY_DISPLAY));

  it("reads the bytes the other way round once BE is chosen, and back with LE", async () => {
    seedPendingFile(ramp(64), "fixture.bin");
    render(
      <ToolProvider config={binaryEditorConfig}>
        <Page />
      </ToolProvider>,
    );
    await waitFor(() => expect(hexCell(0)).not.toBeNull());
    // Bytes 02 03: 0x0302 little-endian, 0x0203 big-endian.
    fireEvent.click(hexCell(2) as HTMLElement);
    await waitFor(() => expect(inspected("Unsigned 16-bit")).toBe("770"));

    fireEvent.click(screen.getByRole("button", { name: "BE" }));
    await waitFor(() => expect(inspected("Unsigned 16-bit")).toBe("515"));
    expect(screen.getByRole("button", { name: "BE" })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("button", { name: "LE" })).toHaveAttribute("aria-pressed", "false");

    fireEvent.click(screen.getByRole("button", { name: "LE" }));
    await waitFor(() => expect(inspected("Unsigned 16-bit")).toBe("770"));
  }, PAGE_RENDER_TIMEOUT_MS);

  it("keeps the byte order for the next visit", async () => {
    seedPendingFile(ramp(64), "fixture.bin");
    const wrap = () => (
      <ToolProvider config={binaryEditorConfig}>
        <Page />
      </ToolProvider>
    );
    const first = render(wrap());
    await waitFor(() => expect(hexCell(0)).not.toBeNull());
    fireEvent.click(screen.getByRole("button", { name: "BE" }));
    await waitFor(() => expect(screen.getByRole("button", { name: "BE" })).toHaveAttribute("aria-pressed", "true"));
    first.unmount();

    seedPendingFile(ramp(64), "fixture.bin");
    render(wrap());
    await waitFor(() => expect(hexCell(0)).not.toBeNull());

    await waitFor(() => expect(screen.getByRole("button", { name: "BE" })).toHaveAttribute("aria-pressed", "true"));
  }, PAGE_RENDER_TIMEOUT_MS);
});

describe("edit page document load", () => {
  it("keeps an edit and the selection when useBinaryLibrary's callbacks change identity", async () => {
    seedPendingFile(ramp(64), "fixture.bin");
    const wrap = (ui: React.ReactElement) => <ToolProvider config={binaryEditorConfig}>{ui}</ToolProvider>;
    const { rerender } = render(wrap(<Page />));

    await waitFor(() => expect(hexCell(0)).not.toBeNull());
    expect(hexCell(0)?.textContent).toBe("00");

    fireEvent.click(hexCell(0) as HTMLElement);
    await screen.findByText("Selected:");

    await act(async () => {
      fireEvent.keyDown(window, { code: "KeyV", ctrlKey: true });
    });
    await waitFor(() => expect(hexCell(0)?.textContent).toBe("FF"));
    await waitFor(() => expect(dirtyBadge()).not.toBeNull());

    // The character storage module landing is what re-creates `loadCharacterRom`.
    mockLoadCharacterRom = jest.fn(async () => null);
    rerender(wrap(<Page />));
    await act(async () => {});

    expect(hexCell(0)?.textContent).toBe("FF");
    expect(dirtyBadge()).not.toBeNull();
    expect(screen.getByText("Selected:")).toBeInTheDocument();
    expect(mockShowToast).not.toHaveBeenCalledWith(expect.stringMatching(/^Could not open/), "error");
  }, PAGE_RENDER_TIMEOUT_MS);

  it("says why a document that is there could not be opened", async () => {
    // The library used to answer null for a store it could not read, so the
    // page logged the real error, then logged "Document not found" over it,
    // and told the user only that the load had failed.
    mockGetById.mockImplementation(async () => {
      throw new Error("This document's data is damaged and cannot be opened.");
    });
    const error = jest.spyOn(console, "error").mockImplementation(() => {});
    mockSearchParams = new URLSearchParams("id=doc-1");

    render(<ToolProvider config={binaryEditorConfig}><Page /></ToolProvider>);
    await waitFor(() =>
      expect(mockShowToast).toHaveBeenCalledWith(
        "Could not open this document: This document's data is damaged and cannot be opened.",
        "error",
      ),
    );

    // Asked in the way that lets the reason through.
    expect(mockGetById).toHaveBeenCalledWith("doc-1", { rethrow: true });
    const logged = error.mock.calls.filter((call) => String(call[0]).includes("doc-1"));
    expect(logged).toHaveLength(1);
    expect(mockShowToast).toHaveBeenCalledTimes(1);
    error.mockRestore();
  }, PAGE_RENDER_TIMEOUT_MS);

  it("says a document is gone when the id names nothing", async () => {
    const error = jest.spyOn(console, "error").mockImplementation(() => {});
    mockSearchParams = new URLSearchParams("id=ghost");

    render(<ToolProvider config={binaryEditorConfig}><Page /></ToolProvider>);

    await waitFor(() =>
      expect(mockShowToast).toHaveBeenCalledWith("Could not open this document: it no longer exists.", "error"),
    );
    // Nothing failed. There is no error to log.
    expect(error.mock.calls.filter((call) => String(call[0]).includes("ghost"))).toEqual([]);
    error.mockRestore();
  }, PAGE_RENDER_TIMEOUT_MS);

  // Files writes a file's id as `file`; the library and the editor write `id`. A document is its file: one id.
  it("opens the document a link from Files names, and says so when that file is gone", async () => {
    mockGetById.mockImplementation(async (id) => (id === "node-7" ? createDocumentFromFile({ name: "kernal.rom" } as File, ramp(32, 0x10)) : null));
    mockSearchParams = new URLSearchParams("file=node-7");
    const wrap = (ui: React.ReactElement) => <ToolProvider config={binaryEditorConfig}>{ui}</ToolProvider>;
    const { rerender } = render(wrap(<Page />));

    await waitFor(() => expect(hexCell(0)?.textContent).toBe("10"));
    expect(mockGetById).toHaveBeenCalledWith("node-7", { rethrow: true });

    mockSearchParams = new URLSearchParams("file=deleted-since");
    rerender(wrap(<Page />));
    await waitFor(() => expect(mockShowToast).toHaveBeenCalledWith("Could not open this document: it no longer exists.", "error"));
  }, PAGE_RENDER_TIMEOUT_MS);

  /*
   * `highlight` was read only for a file handed over, and nothing wrote it. The
   * way back from a region's import carries it now, for a document by its id.
   */
  describe("a link that names bytes to show", () => {
    const stored = () => mockGetById.mockImplementation(async () => createDocumentFromFile({ name: "kernal.rom" } as File, ramp(0x400)));

    it("selects them once the document is open, the last byte included", async () => {
      stored();
      mockSearchParams = new URLSearchParams("id=doc-1&highlight=0x100-0x1FF");

      render(<ToolProvider config={binaryEditorConfig}><Page /></ToolProvider>);

      // 0x100 to 0x1FF is 256 bytes.
      await waitFor(() => expect(screen.getByText("Selected:").parentElement).toHaveTextContent(/256 bytes/));
      // The cursor is at the region's first byte, so the grid shows it.
      expect(screen.getByText("Offset:").parentElement).toHaveTextContent(/100/);
    }, PAGE_RENDER_TIMEOUT_MS);

    it("stops at the document's end, and selects nothing that lies past it", async () => {
      stored();
      mockSearchParams = new URLSearchParams("id=doc-1&highlight=0x3F0-0x4FF");
      const wrap = (ui: React.ReactElement) => <ToolProvider config={binaryEditorConfig}>{ui}</ToolProvider>;
      const { unmount } = render(wrap(<Page />));
      await waitFor(() => expect(screen.getByText("Selected:").parentElement).toHaveTextContent(/16 bytes/));
      unmount();

      mockSearchParams = new URLSearchParams("id=doc-1&highlight=0x800-0x8FF");
      render(wrap(<Page />));
      await waitFor(() => expect(hexCell(0)).not.toBeNull());
      expect(screen.queryByText("Selected:")).toBeNull();
    }, PAGE_RENDER_TIMEOUT_MS);

    it("does not select them again when the user has selected something else", async () => {
      stored();
      mockSearchParams = new URLSearchParams("id=doc-1&highlight=0x100-0x1FF");
      render(<ToolProvider config={binaryEditorConfig}><Page /></ToolProvider>);
      await waitFor(() => expect(screen.getByText("Selected:").parentElement).toHaveTextContent(/256 bytes/));

      fireEvent.click(hexCell(0) as HTMLElement);

      await waitFor(() => expect(screen.getByText("Selected:").parentElement).not.toHaveTextContent(/256 bytes/));
    }, PAGE_RENDER_TIMEOUT_MS);

    it("opens the file that was kept for the way back, with its region, and leaves it alone on any other visit", async () => {
      sessionStorage.setItem("binary-editor-return-file", JSON.stringify({ data: btoa(String.fromCharCode(...ramp(64))), fileName: "dropped.bin" }));
      const wrap = (ui: React.ReactElement) => <ToolProvider config={binaryEditorConfig}>{ui}</ToolProvider>;

      // A bare visit is a new, empty document: the file was kept for the way back, not for this.
      const bare = render(wrap(<Page />));
      await screen.findByText("No file loaded");
      expect(hexCell(0)).toBeNull();
      bare.unmount();

      mockSearchParams = new URLSearchParams("return=1&highlight=0x10-0x1F");
      render(wrap(<Page />));

      await waitFor(() => expect(hexCell(0x10)?.textContent).toBe("10"));
      await waitFor(() => expect(screen.getByText("Selected:").parentElement).toHaveTextContent(/16 bytes/));
      expect(sessionStorage.getItem("binary-editor-return-file")).toBeNull();
    }, PAGE_RENDER_TIMEOUT_MS);
  });

  it("loads the document named by the route, and a different one when the route changes", async () => {
    mockGetById.mockImplementation(async (id) =>
      id === "doc-1"
        ? createDocumentFromFile({ name: "first.bin" } as File, ramp(32, 0x10))
        : createDocumentFromFile({ name: "second.bin" } as File, ramp(32, 0x40)),
    );
    mockSearchParams = new URLSearchParams("id=doc-1");
    const wrap = (ui: React.ReactElement) => <ToolProvider config={binaryEditorConfig}>{ui}</ToolProvider>;
    const { rerender } = render(wrap(<Page />));

    await waitFor(() => expect(hexCell(0)?.textContent).toBe("10"));
    expect(mockGetById).toHaveBeenCalledTimes(1);

    mockSearchParams = new URLSearchParams("id=doc-2");
    rerender(wrap(<Page />));

    await waitFor(() => expect(hexCell(0)?.textContent).toBe("40"));
    expect(mockGetById).toHaveBeenLastCalledWith("doc-2", { rethrow: true });
  }, PAGE_RENDER_TIMEOUT_MS);
});

/*
 * Paste overwrites from the cursor and stops at the end of the document. The
 * bytes that did not fit were dropped without a word: a ROM pasted near the end
 * looked pasted, and was short.
 */
/*
 * A question that is confirmed says what was done; one that is cancelled says
 * nothing. Clear All Bookmarks asked and then cleared in silence.
 */
describe("Clear All Bookmarks", () => {
  async function openWithABookmark() {
    seedPendingFile(ramp(64), "fixture.bin");
    render(<ToolProvider config={binaryEditorConfig}><Page /></ToolProvider>);
    await waitFor(() => expect(hexCell(0)).not.toBeNull());
    fireEvent.click(screen.getByTitle("Add bookmark at cursor"));
    fireEvent.click(within(await screen.findByRole("dialog", { name: "Add Bookmark" })).getByRole("button", { name: "Add" }));
    await waitFor(() => expect(screen.getByTitle("Clear all bookmarks")).toBeInTheDocument());
    fireEvent.click(screen.getByTitle("Clear all bookmarks"));
    return screen.findByRole("alertdialog", { name: "Clear All Bookmarks?" });
  }

  it("says how many were cleared once it is confirmed", async () => {
    const question = await openWithABookmark();

    fireEvent.click(within(question).getByRole("button", { name: "Clear All" }));

    await waitFor(() => expect(screen.getByText("No bookmarks")).toBeInTheDocument());
    expect(mockShowToast).toHaveBeenCalledWith("Cleared 1 bookmark", "success");
  }, PAGE_RENDER_TIMEOUT_MS);

  it("says nothing, and keeps the bookmark, when it is cancelled", async () => {
    const question = await openWithABookmark();

    fireEvent.click(within(question).getByRole("button", { name: "Cancel" }));

    expect(screen.queryByRole("alertdialog")).toBeNull();
    expect(screen.getByTitle("Clear all bookmarks")).toBeInTheDocument();
    expect(mockShowToast).not.toHaveBeenCalledWith(expect.stringContaining("Cleared"), expect.anything());
  }, PAGE_RENDER_TIMEOUT_MS);
});

/*
 * Delete, Paste Insert and Hex Mode were in the shortcut catalogue with no
 * handler on the page: the keys did nothing, and the sheet left them out for
 * that reason. The editor could already delete and insert; nothing called it.
 */
describe("keys the catalogue listed and the page did not answer", () => {
  function clipboardHolds(text: string) {
    Object.defineProperty(navigator, "clipboard", { value: { readText: async () => text, writeText: async () => {} }, configurable: true });
  }
  afterEach(() => clipboardHolds("FF"));

  async function openWithSelection(first: number, last: number) {
    seedPendingFile(ramp(64), "fixture.bin");
    render(<ToolProvider config={binaryEditorConfig}><Page /></ToolProvider>);
    await waitFor(() => expect(hexCell(0)).not.toBeNull());
    fireEvent.click(hexCell(first) as HTMLElement);
    if (last !== first) fireEvent.click(hexCell(last) as HTMLElement, { shiftKey: true });
    await screen.findByText("Selected:");
  }
  const press = (init: KeyboardEventInit) =>
    act(async () => {
      fireEvent.keyDown(window, init);
    });

  it("Delete removes the selected bytes, the document shrinks by them, and Undo brings them back", async () => {
    await openWithSelection(0, 1);

    await press({ code: "Delete", key: "Delete" });

    await waitFor(() => expect(hexCell(0)?.textContent).toBe("02"));
    expect(hexCell(61)?.textContent).toBe("3F");
    expect(hexCell(62)).toBeNull();
    expect(dirtyBadge()).not.toBeNull();

    await press({ code: "KeyZ", ctrlKey: true });

    await waitFor(() => expect(hexCell(0)?.textContent).toBe("00"));
    expect(hexCell(63)?.textContent).toBe("3F");
  }, PAGE_RENDER_TIMEOUT_MS);

  it("Ctrl+Shift+V inserts the clipboard's bytes, and the document grows by them", async () => {
    clipboardHolds("AA BB");
    await openWithSelection(4, 4);

    await press({ code: "KeyV", ctrlKey: true, shiftKey: true });

    await waitFor(() => expect(hexCell(4)?.textContent).toBe("AA"));
    expect([hexCell(5)?.textContent, hexCell(6)?.textContent]).toEqual(["BB", "04"]);
    expect(hexCell(65)?.textContent).toBe("3F");
    // Not the overwriting paste, which Ctrl+V alone is.
    expect(mockShowToast).not.toHaveBeenCalledWith(expect.stringContaining("Pasted"), expect.anything());
  }, PAGE_RENDER_TIMEOUT_MS);

  it("Ctrl+Shift+H goes back to hex from another base, as the header's HEX button does", async () => {
    await openWithSelection(10, 10);
    fireEvent.click(screen.getByTitle("Decimal"));
    await waitFor(() => expect(hexCell(10)?.textContent).toBe("010"));

    await press({ code: "KeyH", ctrlKey: true, shiftKey: true });

    await waitFor(() => expect(hexCell(10)?.textContent).toBe("0A"));
  }, PAGE_RENDER_TIMEOUT_MS);

  it("lists the three in the shortcut sheet, now that they do something", async () => {
    await openWithSelection(0, 0);

    await press({ code: "Slash", key: "?", shiftKey: true });

    const sheet = await screen.findByRole("dialog");
    // The sheet shows what each key does: its description.
    for (const row of ["Delete selection", "Paste and insert", "Switch to hex view"]) expect(within(sheet).getByText(row)).toBeInTheDocument();
  }, PAGE_RENDER_TIMEOUT_MS);
});

/*
 * The tips promise checksums of a selected region, and the catalogue lists
 * Ctrl+K for them. The dialog that calculates them was rendered nowhere, and
 * the key was bound to nothing.
 */
describe("the Checksums dialog", () => {
  async function openWithSelection(first: number, last: number) {
    seedPendingFile(ramp(64), "fixture.bin");
    render(<ToolProvider config={binaryEditorConfig}><Page /></ToolProvider>);
    await waitFor(() => expect(hexCell(0)).not.toBeNull());
    fireEvent.click(hexCell(first) as HTMLElement);
    if (last !== first) fireEvent.click(hexCell(last) as HTMLElement, { shiftKey: true });
    await screen.findByText("Selected:");
  }
  const pressCtrlK = () =>
    act(async () => {
      fireEvent.keyDown(window, { code: "KeyK", ctrlKey: true });
    });
  /** The CRC32 of the ramp's bytes from `first` to `last`, as the dialog prints it. */
  const crcOf = (first: number, last: number) => crc32(ramp(64).slice(first, last + 1)).toString(16).toUpperCase().padStart(8, "0");

  it("opens on Ctrl+K with the selected region's checksums, and the file's one click away", async () => {
    await openWithSelection(0, 15);

    await pressCtrlK();

    const dialog = await screen.findByRole("dialog", { name: "Checksums" });
    expect(within(dialog).getByRole("button", { name: "Selection (16 bytes)" })).toBeInTheDocument();
    expect(await within(dialog).findByText(crcOf(0, 15))).toBeInTheDocument();

    fireEvent.click(within(dialog).getByRole("button", { name: "Entire File" }));

    expect(await within(dialog).findByText(crcOf(0, 63))).toBeInTheDocument();
    // By the document's name, as the header has it.
    expect(within(dialog).getByText("fixture")).toBeInTheDocument();
  }, PAGE_RENDER_TIMEOUT_MS);

  it("takes a selection dragged backwards as the same region", async () => {
    await openWithSelection(15, 8);

    await pressCtrlK();

    const dialog = await screen.findByRole("dialog", { name: "Checksums" });
    expect(within(dialog).getByRole("button", { name: "Selection (8 bytes)" })).toBeInTheDocument();
    expect(await within(dialog).findByText(crcOf(8, 15))).toBeInTheDocument();
  }, PAGE_RENDER_TIMEOUT_MS);

  it("opens from the File Info panel as well, and keeps the editor's keys off while it is up", async () => {
    await openWithSelection(0, 0);
    await act(async () => {
      fireEvent.keyDown(window, { code: "KeyV", ctrlKey: true });
    });
    await waitFor(() => expect(hexCell(0)?.textContent).toBe("FF"));

    fireEvent.click(screen.getByRole("button", { name: "Open Checksums" }));
    await screen.findByRole("dialog", { name: "Checksums" });
    await act(async () => {
      fireEvent.keyDown(window, { code: "KeyZ", ctrlKey: true });
    });

    // The paste behind the dialog is not undone by a key meant for the dialog.
    expect(hexCell(0)?.textContent).toBe("FF");
  }, PAGE_RENDER_TIMEOUT_MS);
});

/*
 * Find, Go to Offset, bookmarks and the clipboard had a key each and nothing
 * else: no button, so no way to them on a phone or a tablet, where the
 * toolbar's overflow menu is all there is to touch.
 */
describe("what only the keyboard reached, in the toolbar", () => {
  // ResponsiveToolbar measures with offsetWidth, which jsdom reports as 0: see "save as" below.
  let originalOffsetWidth: PropertyDescriptor | undefined;
  beforeAll(() => {
    originalOffsetWidth = Object.getOwnPropertyDescriptor(HTMLElement.prototype, "offsetWidth");
    Object.defineProperty(HTMLElement.prototype, "offsetWidth", { configurable: true, get: () => 4000 });
  });
  afterAll(() => {
    if (originalOffsetWidth) Object.defineProperty(HTMLElement.prototype, "offsetWidth", originalOffsetWidth);
    else delete (HTMLElement.prototype as unknown as Record<string, unknown>).offsetWidth;
  });

  const written: string[] = [];
  function clipboardHolds(text: string) {
    written.length = 0;
    Object.defineProperty(navigator, "clipboard", {
      value: { readText: async () => text, writeText: async (value: string) => void written.push(value) },
      configurable: true,
    });
  }
  afterEach(() => clipboardHolds("FF"));

  async function openWithSelection(first: number, last: number) {
    seedPendingFile(ramp(64), "fixture.bin");
    render(<ToolProvider config={binaryEditorConfig}><Page /></ToolProvider>);
    await waitFor(() => expect(hexCell(0)).not.toBeNull());
    fireEvent.click(hexCell(first) as HTMLElement);
    if (last !== first) fireEvent.click(hexCell(last) as HTMLElement, { shiftKey: true });
    await screen.findByText("Selected:");
  }
  const toolbarButton = (name: string) => screen.getAllByRole("button", { name })[0]!;
  const click = (name: string) =>
    act(async () => {
      fireEvent.click(toolbarButton(name));
    });

  it("opens Find and Go to Offset, and names the key each has", async () => {
    await openWithSelection(0, 0);

    // The tooltip a pointer gets, with the key the page binds.
    fireEvent.mouseEnter(toolbarButton("Find"));
    expect(await screen.findByRole("tooltip")).toHaveTextContent(/Find bytes or text.*Ctrl\+F/);
    fireEvent.mouseLeave(toolbarButton("Find"));
    await waitFor(() => expect(screen.queryByRole("tooltip")).toBeNull());
    fireEvent.mouseEnter(toolbarButton("Go to Offset"));
    expect(await screen.findByRole("tooltip")).toHaveTextContent(/Jump to an offset.*Ctrl\+G/);
    fireEvent.mouseLeave(toolbarButton("Go to Offset"));

    await click("Find");
    expect(await screen.findByRole("dialog", { name: "Search" })).toBeInTheDocument();
    fireEvent.keyDown(screen.getByRole("dialog", { name: "Search" }), { key: "Escape" });
    await waitFor(() => expect(screen.queryByRole("dialog", { name: "Search" })).toBeNull());

    await click("Go to Offset");
    expect(await screen.findByRole("dialog", { name: "Go to offset" })).toBeInTheDocument();
  }, PAGE_RENDER_TIMEOUT_MS);

  // Ctrl+D was in the catalogue for Compare and bound to nothing; the toolbar had no entry either.
  it("goes to the compare view, from the toolbar and by Ctrl+D", async () => {
    await openWithSelection(0, 0);

    await click("Compare");
    expect(mockPush).toHaveBeenLastCalledWith("/tools/binary-rom-editor/compare");

    mockPush.mockClear();
    await act(async () => {
      fireEvent.keyDown(window, { code: "KeyD", ctrlKey: true });
    });
    expect(mockPush).toHaveBeenCalledWith("/tools/binary-rom-editor/compare");
  }, PAGE_RENDER_TIMEOUT_MS);

  // The editor could copy the selection as text and save it as a file, and had no control for either.
  it("copies the selection as the text it spells", async () => {
    clipboardHolds("");
    await openWithSelection(0x30, 0x34);

    await click("Copy as ASCII");

    await waitFor(() => expect(written).toEqual(["01234"]));
  }, PAGE_RENDER_TIMEOUT_MS);

  it("saves exactly the selected bytes as a file named for where they are from", async () => {
    downloads.length = 0;
    await openWithSelection(0x30, 0x34);

    await click("Export Selection");

    expect(downloads.map((saved) => saved.name)).toEqual(["fixture-0030-0034.bin"]);
    const bytes = await new Promise<Uint8Array>((resolve) => {
      const reader = new FileReader();
      reader.onload = () => resolve(new Uint8Array(reader.result as ArrayBuffer));
      reader.readAsArrayBuffer(downloads[0]!.blob);
    });
    expect(Array.from(bytes)).toEqual([0x30, 0x31, 0x32, 0x33, 0x34]);
  }, PAGE_RENDER_TIMEOUT_MS);

  it("bookmarks the byte under the cursor, and takes the bookmark away again", async () => {
    await openWithSelection(5, 5);
    expect(await screen.findByText("No bookmarks")).toBeInTheDocument();

    await click("Toggle Bookmark");
    await waitFor(() => expect(screen.queryByText("No bookmarks")).toBeNull());

    await click("Toggle Bookmark");
    expect(await screen.findByText("No bookmarks")).toBeInTheDocument();
  }, PAGE_RENDER_TIMEOUT_MS);

  it("copies the selection, pastes over it, and pastes without overwriting", async () => {
    clipboardHolds("AA BB");
    await openWithSelection(2, 3);

    await click("Copy");
    await waitFor(() => expect(written).toEqual(["02 03"]));

    // Paste replaces the two selected bytes with the clipboard's two.
    await click("Paste");
    await waitFor(() => expect(hexCell(2)?.textContent).toBe("AA"));
    expect([hexCell(3)?.textContent, hexCell(4)?.textContent, hexCell(64)]).toEqual(["BB", "04", null]);

    // Paste & Insert puts them in before the selection, and the document grows by two.
    await click("Paste & Insert");
    await waitFor(() => expect(hexCell(65)?.textContent).toBe("3F"));
    expect([2, 3, 4, 5, 6].map((offset) => hexCell(offset)?.textContent)).toEqual(["AA", "BB", "AA", "BB", "04"]);
  }, PAGE_RENDER_TIMEOUT_MS);
});

/*
 * The grid draws by eight settings and keeps them between visits, and the
 * page had a control for one of them: the number base. Bytes per row,
 * grouping, the ASCII and offset columns, the offsets' base and the letters'
 * case could be changed by nothing on the page.
 */
describe("the hex grid's view settings", () => {
  beforeEach(() => localStorage.removeItem(BINARY_EDITOR_STORAGE_KEY_DISPLAY));
  afterEach(() => localStorage.removeItem(BINARY_EDITOR_STORAGE_KEY_DISPLAY));

  async function openDocument() {
    seedPendingFile(ramp(64), "fixture.bin");
    const view = render(<ToolProvider config={binaryEditorConfig}><Page /></ToolProvider>);
    await waitFor(() => expect(hexCell(0)).not.toBeNull());
    return view;
  }
  async function openView() {
    fireEvent.click(screen.getByRole("button", { name: "View" }));
    return screen.findByRole("group", { name: "View settings" });
  }
  const rowHeaders = () => screen.getAllByRole("rowheader").map((header) => header.textContent?.trim());
  const asciiColumns = () => document.querySelectorAll('[role="gridcell"][aria-label="ASCII"]').length;

  it("lays the bytes out eight to a row when asked, and still does after a reload", async () => {
    const first = await openDocument();
    expect(rowHeaders().slice(0, 2)).toEqual(["0000", "0010"]);

    const settings = await openView();
    fireEvent.click(within(settings).getByRole("radio", { name: "8 bytes per row" }));

    await waitFor(() => expect(rowHeaders().slice(0, 3)).toEqual(["0000", "0008", "0010"]));
    expect(within(settings).getByRole("radio", { name: "8 bytes per row" })).toHaveAttribute("aria-checked", "true");

    first.unmount();
    await openDocument();
    await waitFor(() => expect(rowHeaders().slice(0, 3)).toEqual(["0000", "0008", "0010"]));
  }, PAGE_RENDER_TIMEOUT_MS);

  it("hides and shows the ASCII column, from the control and by Ctrl+U", async () => {
    await openDocument();
    expect(asciiColumns()).toBeGreaterThan(0);

    const settings = await openView();
    fireEvent.click(within(settings).getByRole("switch", { name: "ASCII column" }));
    await waitFor(() => expect(asciiColumns()).toBe(0));

    await act(async () => {
      fireEvent.keyDown(window, { code: "KeyU", ctrlKey: true });
    });
    await waitFor(() => expect(asciiColumns()).toBeGreaterThan(0));
  }, PAGE_RENDER_TIMEOUT_MS);

  it("counts the offsets in decimal, hides them, and writes the bytes in lower case", async () => {
    await openDocument();
    const settings = await openView();

    fireEvent.click(within(settings).getByRole("radio", { name: "Decimal offsets" }));
    await waitFor(() => expect(rowHeaders()[1]).toBe("16"));

    fireEvent.click(within(settings).getByRole("switch", { name: "Offset column" }));
    await waitFor(() => expect(screen.queryAllByRole("rowheader")).toHaveLength(0));

    expect(hexCell(63)?.textContent).toBe("3F");
    fireEvent.click(within(settings).getByRole("switch", { name: "Uppercase" }));
    await waitFor(() => expect(hexCell(63)?.textContent).toBe("3f"));
  }, PAGE_RENDER_TIMEOUT_MS);

  it("groups the bytes in fours, and says so by which choice is taken", async () => {
    await openDocument();
    const settings = await openView();

    fireEvent.click(within(settings).getByRole("radio", { name: "Groups of 4" }));

    await waitFor(() => expect(within(settings).getByRole("radio", { name: "Groups of 4" })).toHaveAttribute("aria-checked", "true"));
    expect(within(settings).getByRole("radio", { name: "Groups of 1" })).toHaveAttribute("aria-checked", "false");
  }, PAGE_RENDER_TIMEOUT_MS);
});

/*
 * A finger has no Shift and its drag scrolls: the header's Select Range
 * button makes a tap extend the selection, for as long as it is on.
 */
/*
 * A file opened from disk is in the editor and not in the library. It came
 * in unchanged, so Save was disabled, and unless a byte was changed it never
 * reached the library: Back, and it was gone. New led to the library, which
 * is where Back leads, and the page that exports in other formats could only
 * be reached from a card's menu.
 */
describe("the document's place in the library", () => {
  // ResponsiveToolbar measures with offsetWidth, which jsdom reports as 0: see "save as" below.
  let originalOffsetWidth: PropertyDescriptor | undefined;
  beforeAll(() => {
    originalOffsetWidth = Object.getOwnPropertyDescriptor(HTMLElement.prototype, "offsetWidth");
    Object.defineProperty(HTMLElement.prototype, "offsetWidth", { configurable: true, get: () => 4000 });
  });
  afterAll(() => {
    if (originalOffsetWidth) Object.defineProperty(HTMLElement.prototype, "offsetWidth", originalOffsetWidth);
    else delete (HTMLElement.prototype as unknown as Record<string, unknown>).offsetWidth;
  });

  const toolbarButton = (name: string) => screen.getAllByRole("button", { name })[0]!;
  const click = (name: string) =>
    act(async () => {
      fireEvent.click(toolbarButton(name));
    });
  const stored = () => {
    const doc = createDocumentFromFile({ name: "boot.rom" } as File, ramp(64));
    return { ...doc, id: "doc-1", metadata: { ...doc.metadata, id: "doc-1" } };
  };
  async function openFromDisk() {
    seedPendingFile(ramp(64), "fixture.bin");
    render(<ToolProvider config={binaryEditorConfig}><Page /></ToolProvider>);
    await waitFor(() => expect(hexCell(0)).not.toBeNull());
  }
  async function openFromLibrary() {
    mockSearchParams = new URLSearchParams("id=doc-1");
    mockGetById.mockResolvedValue(stored());
    render(<ToolProvider config={binaryEditorConfig}><Page /></ToolProvider>);
    await waitFor(() => expect(hexCell(0)).not.toBeNull());
  }

  it("says a file opened from disk is not in the library, and saves it there unchanged", async () => {
    await openFromDisk();

    expect(screen.getByText("Not in library")).toBeInTheDocument();
    expect(toolbarButton("Save")).toBeEnabled();

    await click("Save");

    await waitFor(() => expect(mockDocumentStorage.saveDocument).toHaveBeenCalledTimes(1));
    expect(mockDocumentStorage.saveDocument.mock.calls[0]![0]).toMatchObject({ name: "fixture" });
    await waitFor(() => expect(screen.queryByText("Not in library")).toBeNull());
    // In the library and unchanged: there is nothing left to save.
    expect(toolbarButton("Save")).toBeDisabled();
  }, PAGE_RENDER_TIMEOUT_MS);

  // What the library's Recently opened strip is made of.
  it("writes a document down as opened when the library holds it, and a file once it is saved there", async () => {
    const recentIds = () => (JSON.parse(localStorage.getItem(BINARY_EDITOR_STORAGE_KEY_RECENT) ?? "[]") as { id: string }[]).map((entry) => entry.id);
    localStorage.removeItem(BINARY_EDITOR_STORAGE_KEY_RECENT);

    const first = await (async () => {
      mockSearchParams = new URLSearchParams("id=doc-1");
      mockGetById.mockResolvedValue(stored());
      const view = render(<ToolProvider config={binaryEditorConfig}><Page /></ToolProvider>);
      await waitFor(() => expect(hexCell(0)).not.toBeNull());
      return view;
    })();
    await waitFor(() => expect(recentIds()).toEqual(["doc-1"]));
    first.unmount();

    mockSearchParams = new URLSearchParams();
    await openFromDisk();
    expect(recentIds()).toEqual(["doc-1"]);
    await click("Save");
    await waitFor(() => expect(recentIds()).toHaveLength(2));
    expect(recentIds()[1]).toBe("doc-1");
    localStorage.removeItem(BINARY_EDITOR_STORAGE_KEY_RECENT);
  }, PAGE_RENDER_TIMEOUT_MS);

  it("says nothing of a document the library opened, and has nothing to save until it changes", async () => {
    await openFromLibrary();

    expect(screen.queryByText("Not in library")).toBeNull();
    expect(toolbarButton("Save")).toBeDisabled();
  }, PAGE_RENDER_TIMEOUT_MS);

  // Compare led to two empty drop zones, whatever was open.
  it("takes the open document to the compare view, saving what is unsaved first", async () => {
    await openFromLibrary();

    await click("Compare");
    await waitFor(() => expect(mockPush).toHaveBeenCalledWith("/tools/binary-rom-editor/compare?id=doc-1"));
    expect(mockDocumentStorage.saveDocument).not.toHaveBeenCalled();

    mockPush.mockClear();
    fireEvent.doubleClick(hexCell(0) as HTMLElement);
    fireEvent.change(screen.getByRole("grid").querySelector("input") as HTMLInputElement, { target: { value: "FF" } });
    await waitFor(() => expect(dirtyBadge()).not.toBeNull());
    await act(async () => {
      fireEvent.keyDown(window, { code: "KeyD", ctrlKey: true });
    });

    await waitFor(() => expect(mockPush).toHaveBeenCalledWith("/tools/binary-rom-editor/compare?id=doc-1"));
    expect(mockDocumentStorage.saveDocument.mock.calls.at(-1)![0].data[0]).toBe(0xff);
  }, PAGE_RENDER_TIMEOUT_MS);

  it("goes to the New page from New, not back to the library", async () => {
    await openFromLibrary();

    await click("New");

    expect(mockPush).toHaveBeenCalledWith("/tools/binary-rom-editor/add");
  }, PAGE_RENDER_TIMEOUT_MS);

  /*
   * Export meant two things: in the library it opened the page of formats,
   * and here it downloaded the bytes at once, with the formats under another
   * button called Export As. Export opens the formats here too, and the
   * bytes as they are come from Download.
   */
  it("opens the exporter for the document from Export, as the library's Export does", async () => {
    await openFromLibrary();
    downloads.length = 0;

    await click("Export");

    await waitFor(() => expect(mockPush).toHaveBeenCalledWith("/tools/binary-rom-editor/export?id=doc-1"));
    // Nothing had changed: nothing was written on the way. And nothing was downloaded.
    expect(mockDocumentStorage.saveDocument).not.toHaveBeenCalled();
    expect(downloads).toEqual([]);
    expect(screen.queryByRole("button", { name: "Export As" })).toBeNull();
  }, PAGE_RENDER_TIMEOUT_MS);

  it("opens the exporter for Ctrl+Shift+E, the key on the Export button", async () => {
    await openFromLibrary();
    downloads.length = 0;

    await act(async () => {
      fireEvent.keyDown(window, { code: "KeyE", ctrlKey: true, shiftKey: true });
    });

    await waitFor(() => expect(mockPush).toHaveBeenCalledWith("/tools/binary-rom-editor/export?id=doc-1"));
    expect(downloads).toEqual([]);
  }, PAGE_RENDER_TIMEOUT_MS);

  it("downloads the bytes as they are from Download, and stays on the page", async () => {
    await openFromLibrary();
    downloads.length = 0;

    await click("Download");

    // Under the name the file came with, not one made for it.
    expect(downloads.map((saved) => saved.name)).toEqual(["boot.rom"]);
    expect(mockShowToast).toHaveBeenCalledWith("File downloaded", "success");
    expect(mockPush).not.toHaveBeenCalled();
  }, PAGE_RENDER_TIMEOUT_MS);

  // The exporter reads the library's copy, so what is not in it yet goes there first.
  it("saves unsaved changes before it opens the exporter, and stays if they cannot be saved", async () => {
    await openFromLibrary();
    // Two hex digits commit the byte.
    fireEvent.doubleClick(hexCell(0) as HTMLElement);
    fireEvent.change(screen.getByRole("grid").querySelector("input") as HTMLInputElement, { target: { value: "FF" } });
    await waitFor(() => expect(dirtyBadge()).not.toBeNull());

    mockDocumentStorage.saveDocument.mockRejectedValueOnce(new Error("The storage is full."));
    await click("Export");
    await waitFor(() => expect(mockShowToast).toHaveBeenCalledWith(expect.stringMatching(/save the document.*The storage is full\./i), "error"));
    expect(mockPush).not.toHaveBeenCalled();

    await click("Export");
    await waitFor(() => expect(mockPush).toHaveBeenCalledWith("/tools/binary-rom-editor/export?id=doc-1"));
    expect(mockDocumentStorage.saveDocument.mock.calls.at(-1)![0].data[0]).toBe(0xff);
  }, PAGE_RENDER_TIMEOUT_MS);

  /*
   * ROM Export was built to take a raw binary and to lead back to this
   * editor, and nothing here led to it.
   */
  it("opens ROM Export with the document as its ROM, and says why when the document is not a file in Files", async () => {
    const { createMemoryFileSystem, setFileSystem } = await import("@/core/vfs/lib/instance");
    setFileSystem(await createMemoryFileSystem());
    await openFromLibrary();

    // A browser with no database keeps documents in localStorage, where ROM Export cannot read them.
    await click("ROM Export");
    await waitFor(() => expect(mockShowToast).toHaveBeenCalledWith("ROM Export reads a document from Files, and this browser keeps documents in localStorage.", "info"));
    expect(mockPush).not.toHaveBeenCalled();

    const fs = await createMemoryFileSystem();
    await fs.writeFile("/Binary ROMs/first.bin", { encoding: "bytes", data: new Uint8Array([1]) }, { createParents: true, typeId: "binary-rom", id: "doc-1" });
    setFileSystem(fs);
    await click("ROM Export");

    await waitFor(() => expect(mockPush).toHaveBeenCalledWith("/tools/rom-export?ids=doc-1&source=binary-rom-editor"));
    setFileSystem(null);
  }, PAGE_RENDER_TIMEOUT_MS);

  it("draws the bytes a save would write in amber, and plainly once it has", async () => {
    await openFromLibrary();
    expect(hexCell(0)?.className).not.toMatch(/text-retro-amber/);

    fireEvent.doubleClick(hexCell(0) as HTMLElement);
    fireEvent.change(screen.getByRole("grid").querySelector("input") as HTMLInputElement, { target: { value: "FF" } });

    await waitFor(() => expect(hexCell(0)?.className).toMatch(/text-retro-amber/));
    expect(hexCell(1)?.className).not.toMatch(/text-retro-amber/);

    await act(async () => {
      fireEvent.keyDown(window, { code: "KeyS", ctrlKey: true });
    });
    await waitFor(() => expect(hexCell(0)?.className).not.toMatch(/text-retro-amber/));
  }, PAGE_RENDER_TIMEOUT_MS);

  it("has no exporter to open for a file that is not in the library yet, and still downloads it", async () => {
    await openFromDisk();
    downloads.length = 0;

    expect(toolbarButton("Export")).toBeDisabled();
    expect(toolbarButton("ROM Export")).toBeDisabled();

    // The bytes are here whether the library holds them or not.
    expect(toolbarButton("Download")).toBeEnabled();
    await click("Download");
    expect(downloads).toHaveLength(1);
  }, PAGE_RENDER_TIMEOUT_MS);
});

/*
 * The built-in ROM templates were a data file nothing read. A file its header
 * identifies opens with its regions marked; one that only its size suggests
 * is offered the templates that fit, in File Info.
 */
describe("ROM templates and the document's regions", () => {
  const ines = () => {
    const bytes = ramp(80);
    bytes.set([0x4e, 0x45, 0x53, 0x1a]);
    return bytes;
  };
  async function openFile(bytes: Uint8Array, name: string) {
    seedPendingFile(bytes, name);
    render(<ToolProvider config={binaryEditorConfig}><Page /></ToolProvider>);
    await waitFor(() => expect(hexCell(0)).not.toBeNull());
    return screen.getByRole("region", { name: "Regions" });
  }
  const regionRows = (section: HTMLElement) => within(section).queryAllByRole("listitem").map((row) => row.textContent);

  it("lists the header of an iNES file as a region, and selects it when it is clicked", async () => {
    const section = await openFile(ines(), "game.nes");

    expect(regionRows(section)).toEqual([expect.stringMatching(/^Header.*Header.*0x0000.*0x000F/)]);
    fireEvent.click(within(section).getByRole("button", { name: /^Header/ }));

    expect(await screen.findByText("16 bytes")).toBeInTheDocument();
  }, PAGE_RENDER_TIMEOUT_MS);

  it("removes the regions, and offers the template that fits to put them back", async () => {
    const section = await openFile(ines(), "game.nes");
    expect(within(section).queryByRole("button", { name: "Apply NES iNES ROM" })).toBeNull();

    fireEvent.click(within(section).getByRole("button", { name: "Remove Regions" }));

    await waitFor(() => expect(regionRows(section)).toEqual([]));
    expect(dirtyBadge()).not.toBeNull();
    fireEvent.click(within(section).getByRole("button", { name: "Apply NES iNES ROM" }));
    await waitFor(() => expect(regionRows(section)).toHaveLength(1));
  }, PAGE_RENDER_TIMEOUT_MS);

  it("offers both 8 KB Commodore layouts for an 8 KB .bin, and lays out the one chosen", async () => {
    const section = await openFile(new Uint8Array(8192), "c64.bin");
    expect(regionRows(section)).toEqual([]);
    expect(within(section).getByRole("button", { name: "Apply Commodore 64 BASIC ROM" })).toBeInTheDocument();

    fireEvent.click(within(section).getByRole("button", { name: "Apply Commodore 64 Kernal ROM" }));

    await waitFor(() => expect(regionRows(section)).toHaveLength(3));
    expect(regionRows(section)[2]).toMatch(/^Vectors.*Data.*0x1F00.*0x1FFF/);
    // The other is still on offer: it replaces what was laid out.
    fireEvent.click(within(section).getByRole("button", { name: "Apply Commodore 64 BASIC ROM" }));
    await waitFor(() => expect(regionRows(section)).toHaveLength(2));
  }, PAGE_RENDER_TIMEOUT_MS);

  it("has no Regions section for a file no template fits", async () => {
    seedPendingFile(ramp(64), "fixture.bin");
    render(<ToolProvider config={binaryEditorConfig}><Page /></ToolProvider>);
    await waitFor(() => expect(hexCell(0)).not.toBeNull());

    expect(screen.queryByRole("region", { name: "Regions" })).toBeNull();
  }, PAGE_RENDER_TIMEOUT_MS);
});

describe("selecting a range by touch", () => {
  it("extends the selection with a tap while Select Range is on, and not once it is off", async () => {
    seedPendingFile(ramp(64), "fixture.bin");
    render(<ToolProvider config={binaryEditorConfig}><Page /></ToolProvider>);
    await waitFor(() => expect(hexCell(0)).not.toBeNull());
    const toggle = screen.getByRole("button", { name: "Select Range" });
    expect(toggle).toHaveAttribute("aria-pressed", "false");

    fireEvent.click(hexCell(0x10) as HTMLElement);
    fireEvent.click(toggle);
    expect(toggle).toHaveAttribute("aria-pressed", "true");
    fireEvent.click(hexCell(0x1f) as HTMLElement);

    expect(await screen.findByText("16 bytes")).toBeInTheDocument();

    fireEvent.click(toggle);
    fireEvent.click(hexCell(0x05) as HTMLElement);
    expect(await screen.findByText("1 byte")).toBeInTheDocument();
  }, PAGE_RENDER_TIMEOUT_MS);
});

/*
 * On a screen narrower than the desktop layout the two sidebars are not
 * drawn beside the grid. The page's own note said their panels were for the
 * desktop only; they are sheets, opened from the bar at the bottom.
 */
describe("the side panels on a small screen", () => {
  const original = window.matchMedia;
  beforeEach(() => {
    window.matchMedia = ((query: string) => ({
      matches: query.includes("max-width"),
      media: query,
      onchange: null,
      addListener: () => {},
      removeListener: () => {},
      addEventListener: () => {},
      removeEventListener: () => {},
      dispatchEvent: () => false,
    })) as typeof window.matchMedia;
  });
  afterEach(() => {
    window.matchMedia = original;
  });

  const openSheet = () => screen.getAllByRole("dialog", { hidden: true }).filter((sheet) => !sheet.hasAttribute("aria-hidden"));

  it("opens the file's details and bookmarks, and the inspector and the rest, as sheets", async () => {
    seedPendingFile(ramp(64), "fixture.bin");
    render(<ToolProvider config={binaryEditorConfig}><Page /></ToolProvider>);
    await waitFor(() => expect(hexCell(0)).not.toBeNull());

    fireEvent.click(screen.getByRole("button", { name: "Open Tools" }));
    await waitFor(() => expect(openSheet().map((sheet) => sheet.getAttribute("aria-label"))).toEqual(["Tools"]));
    expect(within(openSheet()[0]!).getByText("Data Inspector")).toBeInTheDocument();
    expect(within(openSheet()[0]!).getByText("Character ROM Detection")).toBeInTheDocument();

    // Named for both things it holds: it was "File Info", and the bookmarks were the part nobody looked for there.
    fireEvent.click(screen.getByRole("button", { name: "Open File Info & Bookmarks" }));
    await waitFor(() => expect(openSheet().map((sheet) => sheet.getAttribute("aria-label"))).toEqual(["File Info & Bookmarks"]));
    expect(within(openSheet()[0]!).getByText("No bookmarks")).toBeInTheDocument();
    expect(within(openSheet()[0]!).getByRole("button", { name: "Open Checksums" })).toBeInTheDocument();
  }, PAGE_RENDER_TIMEOUT_MS);
});

describe("a paste that runs past the end of the document", () => {
  function clipboardHolds(text: string) {
    Object.defineProperty(navigator, "clipboard", { value: { readText: async () => text, writeText: async () => {} }, configurable: true });
  }
  afterEach(() => clipboardHolds("FF"));

  // With no selection - the state Go To, a bookmark and Ctrl+End leave - a paste
  // overwrites from the cursor. (Over a selection it replaces it, and the document grows.)
  async function openAndPaste(text: string, { atTheEnd = false } = {}) {
    clipboardHolds(text);
    seedPendingFile(ramp(64), "fixture.bin");
    render(<ToolProvider config={binaryEditorConfig}><Page /></ToolProvider>);
    await waitFor(() => expect(hexCell(0)).not.toBeNull());
    if (atTheEnd) {
      await act(async () => {
        fireEvent.keyDown(window, { code: "End", key: "End", ctrlKey: true });
      });
    }
    await act(async () => {
      fireEvent.keyDown(window, { code: "KeyV", ctrlKey: true });
    });
  }

  it("says how many bytes went in and that the rest did not fit", async () => {
    await openAndPaste("A1 A2 A3", { atTheEnd: true });

    await waitFor(() => expect(hexCell(63)?.textContent).toBe("A1"));
    expect(hexCell(64)).toBeNull();
    expect(mockShowToast).toHaveBeenCalledWith("Pasted 1 of 3 bytes. Paste overwrites, and stops at the end of the document.", "warning");
  }, PAGE_RENDER_TIMEOUT_MS);

  it("says nothing when the whole paste fits", async () => {
    await openAndPaste("A1 A2");

    await waitFor(() => expect(hexCell(1)?.textContent).toBe("A2"));
    expect(mockShowToast).not.toHaveBeenCalledWith(expect.stringContaining("Pasted"), expect.anything());
  }, PAGE_RENDER_TIMEOUT_MS);
});

/*
 * Copy, Cut and Paste by their shortcuts, in a browser that will not give the
 * clipboard: the page not focused, permission denied, or no clipboard at all.
 * Nothing was said. The copy's promise rejected with nobody listening, and a
 * refused paste looked like an empty clipboard.
 */
describe("a clipboard the browser will not give", () => {
  const REFUSED = "The browser refused access to the clipboard.";
  const refuse = async () => {
    throw new DOMException("Document is not focused.", "NotAllowedError");
  };
  function clipboard(value: unknown) {
    Object.defineProperty(navigator, "clipboard", { value, configurable: true });
  }
  afterEach(() => clipboard({ readText: async () => "FF", writeText: async () => {} }));

  async function openAndPress(...codes: string[]) {
    seedPendingFile(ramp(64), "fixture.bin");
    render(<ToolProvider config={binaryEditorConfig}><Page /></ToolProvider>);
    await waitFor(() => expect(hexCell(0)).not.toBeNull());
    for (const code of codes) {
      await act(async () => {
        fireEvent.keyDown(window, { code, ctrlKey: true });
      });
    }
  }

  it("says a copy was refused", async () => {
    clipboard({ readText: refuse, writeText: refuse });

    await openAndPress("KeyA", "KeyC");

    await waitFor(() => expect(mockShowToast).toHaveBeenCalledWith(REFUSED, "error"));
  }, PAGE_RENDER_TIMEOUT_MS);

  it("keeps the bytes of a cut it could not copy, and says so", async () => {
    clipboard({ readText: refuse, writeText: refuse });

    await openAndPress("KeyA", "KeyX");

    await waitFor(() => expect(mockShowToast).toHaveBeenCalledWith(REFUSED, "error"));
    expect(hexCell(0)?.textContent).toBe("00");
    expect(hexCell(63)?.textContent).toBe("3F");
  }, PAGE_RENDER_TIMEOUT_MS);

  it("cuts once the bytes are on the clipboard, and says nothing", async () => {
    const written: string[] = [];
    clipboard({ readText: async () => "", writeText: async (text: string) => void written.push(text) });

    await openAndPress("KeyA", "KeyX");

    await waitFor(() => expect(hexCell(0)).toBeNull());
    expect(written[0]?.startsWith("00 01 02 03")).toBe(true);
    expect(mockShowToast).not.toHaveBeenCalledWith(expect.anything(), "error");
  }, PAGE_RENDER_TIMEOUT_MS);

  it("says a paste was refused, where it looked like an empty clipboard", async () => {
    clipboard({ readText: refuse, writeText: refuse });

    await openAndPress("KeyV");

    await waitFor(() => expect(mockShowToast).toHaveBeenCalledWith(REFUSED, "error"));
    expect(hexCell(0)?.textContent).toBe("00");
  }, PAGE_RENDER_TIMEOUT_MS);

  it("says nothing of a clipboard that is only empty", async () => {
    clipboard({ readText: async () => "", writeText: async () => {} });

    await openAndPress("KeyV");

    expect(hexCell(0)?.textContent).toBe("00");
    expect(mockShowToast).not.toHaveBeenCalledWith(expect.anything(), "error");
  }, PAGE_RENDER_TIMEOUT_MS);
});

/*
 * What two of the editor's dialogs say. Save As warned that a document of the
 * same name "will be overwritten", which it never is: a second one is made.
 * And Delete asked about "this document" without saying which.
 */
describe("what the editor's dialogs say", () => {
  async function openEditor() {
    const stored = createDocumentFromFile({ name: "kernal.bin" } as File, ramp(32, 0x10));
    mockGetById.mockImplementation(async () => stored);
    mockSearchParams = new URLSearchParams(`id=${stored.id}`);
    render(<ToolProvider config={binaryEditorConfig}><Page /></ToolProvider>);
    await waitFor(() => expect(hexCell(0)?.textContent).toBe("10"));
  }

  it("says that Save As under a name in use makes a second document of that name", async () => {
    mockNameExists.mockResolvedValue(true);
    await openEditor();

    await act(async () => {
      fireEvent.keyDown(window, { code: "KeyS", ctrlKey: true, shiftKey: true });
    });

    const dialog = await screen.findByRole("dialog", { name: "Save As" });
    expect(await within(dialog).findByText("A document with this name already exists. Saving makes a second document with the same name.", {}, { timeout: 5_000 })).toBeInTheDocument();
    expect(within(dialog).queryByText(/overwritten/)).toBeNull();
    mockNameExists.mockResolvedValue(false);
  }, PAGE_RENDER_TIMEOUT_MS);

  it("names the document it asks to delete", async () => {
    await openEditor();

    fireEvent.click(screen.getByRole("button", { name: /more actions/i }));
    fireEvent.click(await screen.findByRole("menuitem", { name: /^delete/i }));

    const question = await screen.findByRole("alertdialog", { name: 'Delete "kernal"?' });
    expect(within(question).getByText('"kernal" is removed from this browser, and undo cannot bring it back.')).toBeInTheDocument();
  }, PAGE_RENDER_TIMEOUT_MS);
});

/*
 * A file handed over by the library opens at /edit, with no id in the URL. Once
 * the page had taken it, it showed it on every later run of its load, whatever
 * the URL had come to say: after Save As the URL named the copy while the
 * editor, and its auto-save with it, stayed with the file that was handed over.
 * And the file never got a URL of its own, so a reload after saving it found an
 * empty editor.
 */
describe("a handed-over file and the URL", () => {
  const wrap = (ui: React.ReactElement) => <ToolProvider config={binaryEditorConfig}>{ui}</ToolProvider>;

  it("shows the document the URL names once it names one, not the file that was handed over", async () => {
    mockGetById.mockImplementation(async (id) => (id === "copy-1" ? createDocumentFromFile({ name: "copy.bin" } as File, ramp(32, 0x40)) : null));
    seedPendingFile(ramp(64), "fixture.bin");
    const { rerender } = render(wrap(<Page />));
    await waitFor(() => expect(hexCell(0)?.textContent).toBe("00"));

    // What Save As and Duplicate do: the URL comes to name the copy.
    mockSearchParams = new URLSearchParams("id=copy-1");
    rerender(wrap(<Page />));

    await waitFor(() => expect(hexCell(0)?.textContent).toBe("40"));
    expect(mockGetById).toHaveBeenLastCalledWith("copy-1", { rethrow: true });
    expect(hexCell(32)).toBeNull();
  }, PAGE_RENDER_TIMEOUT_MS);

  it("gives the file a URL of its own once it is saved", async () => {
    seedPendingFile(ramp(64), "fixture.bin");
    render(wrap(<Page />));
    await waitFor(() => expect(hexCell(0)).not.toBeNull());
    expect(mockReplace).not.toHaveBeenCalled();

    await act(async () => {
      fireEvent.keyDown(window, { code: "KeyS", ctrlKey: true });
    });

    await waitFor(() => expect(mockDocumentStorage.saveDocument).toHaveBeenCalled());
    const saved = mockDocumentStorage.saveDocument.mock.calls[0][0];
    await waitFor(() => expect(mockReplace).toHaveBeenCalledWith(`/tools/binary-rom-editor/edit?id=${saved.id}`));
  }, PAGE_RENDER_TIMEOUT_MS);

  // What Save As does to a document opened from Files: the copy is another file, and the URL names it alone.
  it("names one document in the URL when the one a Files link opened is saved under another id", async () => {
    mockGetById.mockImplementation(async (id) => (id === "node-7" ? createDocumentFromFile({ name: "kernal.rom" } as File, ramp(32, 0x10)) : null));
    mockSearchParams = new URLSearchParams("file=node-7");
    render(wrap(<Page />));
    await waitFor(() => expect(hexCell(0)?.textContent).toBe("10"));

    fireEvent.click(hexCell(0) as HTMLElement);
    await screen.findByText("Selected:");
    await act(async () => {
      fireEvent.keyDown(window, { code: "KeyV", ctrlKey: true });
    });
    await waitFor(() => expect(hexCell(0)?.textContent).toBe("FF"));
    await act(async () => {
      fireEvent.keyDown(window, { code: "KeyS", ctrlKey: true });
    });

    await waitFor(() => expect(mockDocumentStorage.saveDocument).toHaveBeenCalled());
    const saved = mockDocumentStorage.saveDocument.mock.calls[0][0];
    await waitFor(() => expect(mockReplace).toHaveBeenCalledWith(`/tools/binary-rom-editor/edit?id=${saved.id}`));
  }, PAGE_RENDER_TIMEOUT_MS);

  it("does not load the document again when the URL takes its id: the edit and the selection stay", async () => {
    seedPendingFile(ramp(64), "fixture.bin");
    const { rerender } = render(wrap(<Page />));
    await waitFor(() => expect(hexCell(0)).not.toBeNull());
    fireEvent.click(hexCell(0) as HTMLElement);
    await screen.findByText("Selected:");
    await act(async () => {
      fireEvent.keyDown(window, { code: "KeyV", ctrlKey: true });
    });
    await waitFor(() => expect(hexCell(0)?.textContent).toBe("FF"));
    await act(async () => {
      fireEvent.keyDown(window, { code: "KeyS", ctrlKey: true });
    });
    await waitFor(() => expect(mockReplace).toHaveBeenCalled());
    const href = mockReplace.mock.calls[0][0] as string;

    mockSearchParams = new URLSearchParams(href.split("?")[1]);
    rerender(wrap(<Page />));
    await act(async () => {});

    expect(mockGetById).not.toHaveBeenCalled();
    expect(hexCell(0)?.textContent).toBe("FF");
    expect(screen.getByText("Selected:")).toBeInTheDocument();
    // Undo still takes the edit back: the history was not thrown away with a reload.
    await act(async () => {
      fireEvent.keyDown(window, { code: "KeyZ", ctrlKey: true });
    });
    await waitFor(() => expect(hexCell(0)?.textContent).toBe("00"));
  }, PAGE_RENDER_TIMEOUT_MS);

  it("leaves the URL of a document that was opened by its id alone", async () => {
    const stored = createDocumentFromFile({ name: "first.bin" } as File, ramp(32, 0x10));
    mockGetById.mockImplementation(async () => stored);
    mockSearchParams = new URLSearchParams(`id=${stored.id}`);
    render(wrap(<Page />));
    await waitFor(() => expect(hexCell(0)?.textContent).toBe("10"));

    await act(async () => {
      fireEvent.keyDown(window, { code: "KeyS", ctrlKey: true });
    });

    await waitFor(() => expect(mockDocumentStorage.saveDocument).toHaveBeenCalled());
    expect(mockReplace).not.toHaveBeenCalled();
  }, PAGE_RENDER_TIMEOUT_MS);
});

/**
 * Save As, and the silent failure behind a long-broken e2e test.
 *
 * `e2e/library-layout.spec.ts` seeds a document by saving one under a new name,
 * and had never passed: the confirm resolved without writing, without a toast
 * and without navigating, while `SaveAsModal.handleSave` closed the dialog
 * afterwards regardless - so a lost save looked exactly like a successful one.
 * Three commits tried to fix the *test*; the fault was here.
 *
 * The cause was `handleSaveAsConfirm` reading `editor.document` from the render
 * scope. `SaveAsModal` memoises its own `handleSave` around the `onSave` it was
 * given, and that snapshot can be older than the page's current render - old
 * enough to predate the document finishing loading, where `editor.document` is
 * still null. Reading through a ref is what makes the handler see the document
 * the page is actually showing.
 */
describe("save as", () => {
  const wrap = (ui: React.ReactElement) => <ToolProvider config={binaryEditorConfig}>{ui}</ToolProvider>;

  /*
   * `ResponsiveToolbar` hides what does not fit, measured with `offsetWidth`,
   * which jsdom reports as 0 - so every action collapses into "More actions"
   * and Save As is not reachable by name. Scoped to this block, and restored
   * afterwards, because the suite's other tests drive the grid rather than the
   * toolbar and pass without it.
   */
  let originalOffsetWidth: PropertyDescriptor | undefined;
  beforeAll(() => {
    originalOffsetWidth = Object.getOwnPropertyDescriptor(HTMLElement.prototype, "offsetWidth");
    Object.defineProperty(HTMLElement.prototype, "offsetWidth", { configurable: true, get: () => 4000 });
  });
  afterAll(() => {
    if (originalOffsetWidth) Object.defineProperty(HTMLElement.prototype, "offsetWidth", originalOffsetWidth);
    else delete (HTMLElement.prototype as unknown as Record<string, unknown>).offsetWidth;
  });

  async function openSaveAs(): Promise<void> {
    fireEvent.click(screen.getAllByRole("button", { name: /^save as$/i })[0]);
    await screen.findByPlaceholderText("Enter document name");
  }

  /*
   * Scoped to the dialog that holds the name box rather than to "the dialog":
   * the first-visit Tips and Tricks overlay is also a `role="dialog"`, and
   * whether it has appeared by this point depends on timing — which made this
   * ambiguous only under whole-repo load.
   */
  async function confirmWith(name: string): Promise<void> {
    const dialog = screen.getByPlaceholderText("Enter document name").closest('[role="dialog"]') as HTMLElement;
    fireEvent.change(within(dialog).getByPlaceholderText("Enter document name"), {
      target: { value: name },
    });
    await act(async () => {
      fireEvent.click(within(dialog).getByRole("button", { name: "Save" }));
    });
  }

  it("keeps the address a staged file came with, in the document it saves", async () => {
    seedPendingFile(ramp(64), "fixture.hex");
    sessionStorage.setItem(ROM_HANDOFF_SESSION_KEY_PENDING_ADDRESSES, JSON.stringify({ baseAddress: 0xc000 }));
    render(wrap(<Page />));
    await waitFor(() => expect(hexCell(0)).not.toBeNull());

    await openSaveAs();
    await confirmWith("At C000");

    await waitFor(() => expect(mockSaveAs).toHaveBeenCalledTimes(1));
    expect(mockSaveAs.mock.calls[0][0]).toMatchObject({ name: "fixture", metadata: { baseAddress: 0xc000 } });
  }, PAGE_RENDER_TIMEOUT_MS);

  it("writes the loaded document under the new name and opens it", async () => {
    seedPendingFile(ramp(64), "fixture.bin");
    render(wrap(<Page />));
    await waitFor(() => expect(hexCell(0)).not.toBeNull());

    await openSaveAs();
    await confirmWith("Overflow probe");

    await waitFor(() => expect(mockSaveAs).toHaveBeenCalledTimes(1));
    expect(mockSaveAs.mock.calls[0][1]).toBe("Overflow probe");
    expect(mockSaveAs.mock.calls[0][0]).toMatchObject({ name: "fixture" });
  }, PAGE_RENDER_TIMEOUT_MS);

  it("announces the save and navigates to the new document", async () => {
    seedPendingFile(ramp(64), "fixture.bin");
    render(wrap(<Page />));
    await waitFor(() => expect(hexCell(0)).not.toBeNull());

    await openSaveAs();
    await confirmWith("Overflow probe");

    // The toast is the e2e seed's only signal that the write actually happened,
    // which is why its absence was the symptom rather than the cause.
    await waitFor(() =>
      expect(mockShowToast).toHaveBeenCalledWith('Saved as "Overflow probe"', "success"),
    );
    expect(mockPush).toHaveBeenCalledWith("/tools/binary-rom-editor/edit?id=new-doc-id");
  }, PAGE_RENDER_TIMEOUT_MS);

  it("saves the document the page is showing, not the one it had when the dialog opened", async () => {
    // The regression itself. The handler must resolve the document at call
    // time; a handler that captured it at creation time saw null and returned.
    seedPendingFile(ramp(64), "fixture.bin");
    render(wrap(<Page />));
    await waitFor(() => expect(hexCell(0)).not.toBeNull());

    await openSaveAs();
    await confirmWith("Overflow probe");

    await waitFor(() => expect(mockSaveAs).toHaveBeenCalled());
    expect(mockSaveAs.mock.calls[0][0]).not.toBeNull();
    expect(mockShowToast).not.toHaveBeenCalledWith("No document to save", "error");
  }, PAGE_RENDER_TIMEOUT_MS);

  it("still saves when the editor is showing an empty document", async () => {
    // No pending file and no `?id=`: the page falls back to
    // `createEmptyDocument()`, so there is still something to save. Worth
    // pinning because it shows the null branch in `handleSaveAsConfirm` is
    // defensive rather than a state the UI can reach - and therefore that a
    // silent return there would have been invisible forever.
    render(wrap(<Page />));
    await screen.findByRole("button", { name: /^save as$/i });

    await openSaveAs();
    await confirmWith("From empty");

    await waitFor(() => expect(mockSaveAs).toHaveBeenCalledTimes(1));
    expect(mockShowToast).not.toHaveBeenCalledWith("No document to save", "error");
  }, PAGE_RENDER_TIMEOUT_MS);
});

/*
 * Leaving the editor writes what the auto-save had not yet written, and the
 * leave dialog says the changes are kept. When that write failed, only the
 * console was told.
 */
describe("leaving the editor when the save on leaving fails", () => {
  it("says which document's changes were not saved, and why", async () => {
    const quiet = jest.spyOn(console, "error").mockImplementation(() => {});
    seedPendingFile(ramp(64), "fixture.bin");
    const { unmount } = render(<ToolProvider config={binaryEditorConfig}><Page /></ToolProvider>);
    await waitFor(() => expect(hexCell(0)).not.toBeNull());
    fireEvent.click(hexCell(0) as HTMLElement);
    await screen.findByText("Selected:");
    await act(async () => {
      fireEvent.keyDown(window, { code: "KeyV", ctrlKey: true });
    });
    await waitFor(() => expect(hexCell(0)?.textContent).toBe("FF"));
    mockDocumentStorage.saveDocument.mockRejectedValue(new Error("The storage is full."));

    unmount();

    await waitFor(() => expect(mockShowToast).toHaveBeenCalledWith(expect.stringMatching(/^Your last changes to "fixture(\.bin)?" were not saved: The storage is full\.$/), "error"));
    quiet.mockRestore();
  }, PAGE_RENDER_TIMEOUT_MS);
});

/*
 * A save, a delete or a duplicate that failed said "Failed to save document"
 * and its like, whatever the store had answered. The reason was in the
 * console only.
 */
describe("a write that fails says why", () => {
  async function openWithAnEdit() {
    seedPendingFile(ramp(64), "fixture.bin");
    render(<ToolProvider config={binaryEditorConfig}><Page /></ToolProvider>);
    await waitFor(() => expect(hexCell(0)).not.toBeNull());
    fireEvent.click(hexCell(0) as HTMLElement);
    await screen.findByText("Selected:");
    await act(async () => {
      fireEvent.keyDown(window, { code: "KeyV", ctrlKey: true });
    });
    await waitFor(() => expect(hexCell(0)?.textContent).toBe("FF"));
  }

  it("on Save", async () => {
    const quiet = jest.spyOn(console, "error").mockImplementation(() => {});
    await openWithAnEdit();
    mockDocumentStorage.saveDocument.mockRejectedValueOnce(new Error("The storage is full."));

    await act(async () => {
      fireEvent.keyDown(window, { code: "KeyS", ctrlKey: true });
    });

    await waitFor(() => expect(mockShowToast).toHaveBeenCalledWith("Could not save the document: The storage is full.", "error"));
    quiet.mockRestore();
  }, PAGE_RENDER_TIMEOUT_MS);

  it("on Delete", async () => {
    const quiet = jest.spyOn(console, "error").mockImplementation(() => {});
    await openWithAnEdit();
    mockDeleteDocument.mockRejectedValueOnce(new Error("The document is locked."));

    fireEvent.click(screen.getByRole("button", { name: /more actions/i }));
    fireEvent.click(await screen.findByRole("menuitem", { name: /^delete/i }));
    fireEvent.click(within(await screen.findByRole("alertdialog")).getByRole("button", { name: /^delete$/i }));

    await waitFor(() => expect(mockShowToast).toHaveBeenCalledWith("Could not delete the document: The document is locked.", "error"));
    expect(mockPush).not.toHaveBeenCalled();
    quiet.mockRestore();
  }, PAGE_RENDER_TIMEOUT_MS);
});

/*
 * The toolbar's hints come from the keys the tool binds. The bookmarks panel
 * and the status bar had "Ctrl" typed into them, so on a Mac the page named
 * two different keys for its shortcuts.
 */
describe("shortcut hints outside the toolbar", () => {
  afterEach(() => Reflect.deleteProperty(window.navigator, "platform"));

  it("name the keys this keyboard has, as the toolbar does", async () => {
    Object.defineProperty(window.navigator, "platform", { value: "MacIntel", configurable: true });
    seedPendingFile(ramp(64), "fixture.bin");
    render(<ToolProvider config={binaryEditorConfig}><Page /></ToolProvider>);
    await waitFor(() => expect(hexCell(0)).not.toBeNull());

    expect(await screen.findByText("Press Cmd+B to add one")).toBeInTheDocument();
    // The overwrite chip promised Ctrl+Shift+V for Paste & Insert while the page bound no such key,
    // and named none until it did. It is bound now, and named as this keyboard has it.
    expect(screen.getByText("OVR")).toHaveAttribute("title", "Typing and Paste replace bytes in place. Paste & Insert (Cmd+Shift+V) adds them instead.");
  }, PAGE_RENDER_TIMEOUT_MS);
});
