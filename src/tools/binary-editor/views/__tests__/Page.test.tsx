/**
 * The binary document library - the tool's front door.
 *
 * The seam here is deliberately low: only `lib/storage/documents` is replaced, so
 * the real `useBinaryLibrary`, the real `lib/library/filters.ts`, the real
 * `LibraryFilters` and the real `LibraryCard` all run. What is asserted is what
 * a user sees - which documents are listed, what searching and filtering do to
 * that list, and where each action sends them.
 *
 * The character editor's storage is mocked too. It is imported lazily by
 * `useBinaryLibrary` to merge character ROMs into the list, and unmocked it
 * pulls in a 3.85 MB fixture on every render.
 */
jest.mock("next/navigation", () => jest.requireActual("@/core/lib/__tests__/moduleMocks").navigationModule("/tools/binary-rom-editor"));

jest.mock("@/core/components/toast/useToast", () => jest.requireActual("@/core/lib/__tests__/moduleMocks").toastModule());

jest.mock("@/layout/views/Header", () => ({ Header: () => null }));
jest.mock("@/layout/views/Footer", () => ({ Footer: () => null }));

// The lazy cross-tool import. `jest.mock` of a path outside this tool is a call
// expression rather than an ImportDeclaration, so the tool's
// `no-restricted-imports` rule does not apply to it.
jest.mock("@/tools/character-editor/lib/storage/characterStorage", () => ({
  characterStorage: {
    getAll: async () => [],
    getById: async () => null,
    save: async () => {},
  },
}));

let stored: SerializedBinaryDocument[] = [];
const deleteDocument = jest.fn(async (id: string) => {
  stored = stored.filter((d) => d.metadata.id !== id);
});
const toggleDocumentPinned = jest.fn(async () => {});
const updateDocumentMetadata = jest.fn(async () => {});
const renameDocument = jest.fn(async () => {});
const saveDocument = jest.fn<Promise<void>, [unknown]>(async () => {});
/** The storage layer decodes `binaryData` on the way out; so does this. */
const loadDocument = jest.fn(async (id: string): Promise<BinaryDocument | null> => {
  const serialized = stored.find((d) => d.metadata.id === id);
  if (!serialized) return null;
  return {
    id: serialized.metadata.id,
    name: serialized.metadata.name,
    metadata: serialized.metadata,
    data: new Uint8Array(Buffer.from(serialized.binaryData, "base64")),
    regions: serialized.regions,
    bookmarks: serialized.bookmarks,
  };
});
/** What the library reads; a test may hold it back or have it fail. */
const getAllSerializedDocuments = jest.fn(async (): Promise<SerializedBinaryDocument[]> => stored);
/** Where the documents are kept: the database, or localStorage in a browser without one. */
let storageBackend: "indexeddb" | "localstorage" = "indexeddb";
jest.mock("@/tools/binary-editor/lib/storage/documents", () => ({
  indexedDBDocumentStorage: {
    getAllSerializedDocuments: () => getAllSerializedDocuments(),
    loadDocument: (id: string) => loadDocument(id),
    saveDocument: (doc: unknown) => saveDocument(doc),
    deleteDocument: (id: string) => deleteDocument(id),
    toggleDocumentPinned: () => toggleDocumentPinned(),
    updateDocumentMetadata: () => updateDocumentMetadata(),
    documentNameExists: async () => false,
    renameDocument: () => renameDocument(),
    backend: async () => storageBackend,
  },
}));

const setPendingFile = jest.fn();
jest.mock("@/core/lib/rom/handoff", () => ({
  setPendingFile: (...staged: unknown[]) => setPendingFile(...staged),
}));

import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ToolProvider } from "@/core/hooks/useToolContext";
import { BINARY_EDITOR_STORAGE_KEY_RECENT } from "@/tools/binary-editor/lib/storage/keys";
import { binaryEditorConfig } from "@/tools/binary-editor/lib/toolConfig";
import { createSerializedDocument, ramp } from "@/tools/binary-editor/lib/__tests__/testUtils";
import type { BinaryDocument, SerializedBinaryDocument } from "@/tools/binary-editor/lib/types";
import { Page } from "../Page";
import { navigation, toasts } from "@/core/lib/__tests__/moduleMocks";
const { push } = navigation;

/*
 * Every test renders the whole library - the shared layout, the filter bar with
 * its ten dropdowns, and a card per document. That is real work rather than a
 * hang, and it goes past Jest's 5 s default under a full-repo run.
 */
jest.setTimeout(30_000);

beforeEach(() => {
  stored = [];
  storageBackend = "indexeddb";
  toasts.length = 0;
  push.mockReset();
  setPendingFile.mockReset();
  deleteDocument.mockClear();
  getAllSerializedDocuments.mockReset().mockImplementation(async () => stored);
  localStorage.clear();
});

/** Render the library and wait for its first load to settle. */
async function open() {
  render(
    <ToolProvider config={binaryEditorConfig}>
      <Page />
    </ToolProvider>,
  );
  await waitFor(() => expect(screen.getByText("Binary ROM Editor")).toBeInTheDocument());
  return userEvent.setup();
}

/**
 * The invitation to get started, which is drawn once the library has been read
 * and is empty: both passes of the load, which under a full run take a while.
 */
const invitation = () => screen.findByText("Open a ROM file to get started", {}, { timeout: 10_000 });

/**
 * Wait for the cards themselves, not just for a name.
 *
 * The library loads twice: once from storage, and again once the lazily
 * imported character-ROM adapter lands. The filter bar reports the document
 * count from the first pass while the grid is still drawing placeholders, so a
 * bare `findByText` on a document name can resolve against a node that the
 * second pass then replaces. Waiting for a card's own menu button is the first
 * moment a card is really there.
 */
async function findCards(count: number): Promise<HTMLElement[]> {
  return screen.findAllByRole("button", { name: "Document actions" }, { timeout: 10_000 }).then(async (menus) => {
    await waitFor(() => expect(screen.getAllByRole("button", { name: "Document actions" })).toHaveLength(count));
    return menus;
  });
}

/** The card element carrying `name`, so an action hits the card it names. */
function cardFor(name: string): HTMLElement {
  const heading = screen.getByText(name);
  const card = heading.closest(".card-retro");
  if (!card) throw new Error(`No card found around "${name}"`);
  return card as HTMLElement;
}

/** The overflow menu on the card named `name`, opened. */
async function openCardMenu(user: ReturnType<typeof userEvent.setup>, name: string) {
  await user.click(within(cardFor(name)).getByRole("button", { name: "Document actions" }));
}

/** A file of a stated size without allocating its bytes. */
function fileOfSize(name: string, size: number): File {
  const file = new File([Buffer.from([0])], name);
  Object.defineProperty(file, "size", { value: size });
  return file;
}

/*
 * The page asked one thing, whether the library holds anything, and drew its
 * "get started" card when it did not. It holds nothing while it is still being
 * read, and nothing when reading it failed: every visit flashed the card, and a
 * library that could not be read looked like an empty one.
 */
describe("before the library is known", () => {
  const getStarted = () => screen.queryByText("Open a ROM file to get started");

  it("draws placeholders while the library is being read, not the invitation to get started", async () => {
    getAllSerializedDocuments.mockImplementation(() => new Promise(() => {}));
    await open();

    expect(getStarted()).not.toBeInTheDocument();
    expect(document.querySelectorAll(".animate-pulse").length).toBeGreaterThan(0);
  });

  /**
   * The library is read twice: the documents, and again once the character
   * ROMs' storage has loaded. What the page shows is what stands after both.
   */
  const bothPasses = () => waitFor(() => expect(getAllSerializedDocuments.mock.calls.length).toBeGreaterThanOrEqual(2), { timeout: 10_000 });

  it("says that the library could not be read, and why, with a way to try again", async () => {
    // The hook logs a library it could not load; this case is about what the page shows.
    const consoleError = jest.spyOn(console, "error").mockImplementation(() => {});
    getAllSerializedDocuments.mockRejectedValue(new Error("The database is blocked."));
    await open();
    await bothPasses();

    await waitFor(() => expect(screen.getByText("Failed to load library")).toBeInTheDocument(), { timeout: 10_000 });
    expect(screen.getByText("The database is blocked.")).toBeInTheDocument();
    expect(getStarted()).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Try Again" })).toBeInTheDocument();
    consoleError.mockRestore();
  });

  it("reads the library again on Try again, and shows what is there", async () => {
    // The hook logs a library it could not load; this case is about what the page shows.
    const consoleError = jest.spyOn(console, "error").mockImplementation(() => {});
    stored = [createSerializedDocument("Kernal")];
    // Both passes fail; the third reading is the one Try again asks for.
    getAllSerializedDocuments.mockRejectedValueOnce(new Error("The database is blocked.")).mockRejectedValueOnce(new Error("The database is blocked."));
    const user = await open();
    await bothPasses();

    await user.click(await screen.findByRole("button", { name: "Try Again" }, { timeout: 10_000 }));

    await findCards(1);
    expect(screen.getByText("Kernal")).toBeInTheDocument();
    expect(screen.queryByText("Failed to load library")).not.toBeInTheDocument();
    consoleError.mockRestore();
  });

  it("invites the user to get started only once the library has been read and is empty", async () => {
    let finish: (documents: SerializedBinaryDocument[]) => void = () => {};
    getAllSerializedDocuments.mockImplementationOnce(() => new Promise((resolve) => (finish = resolve)));
    await open();
    expect(getStarted()).not.toBeInTheDocument();
    expect(document.querySelectorAll(".animate-pulse").length).toBeGreaterThan(0);

    await act(async () => finish([]));

    expect(await invitation()).toBeInTheDocument();
    // The two buttons are under the sentence: it said "above".
    expect(screen.getByText("Drag and drop a file here, or use the buttons below")).toBeInTheDocument();
    expect(document.querySelectorAll(".animate-pulse")).toHaveLength(0);
  });
});

/*
 * Without IndexedDB the documents go to localStorage. The character and
 * chiptune libraries say so above their lists; this one only wrote a warning
 * to the console, so a library that would stay behind looked like any other.
 */
/*
 * The editor wrote down each file it opened, and nothing ever read the list.
 */
describe("the documents opened lately", () => {
  const remembered = (...ids: string[]) =>
    localStorage.setItem(BINARY_EDITOR_STORAGE_KEY_RECENT, JSON.stringify(ids.map((id, index) => ({ id, name: `was ${id}`, openedAt: 100 - index }))));
  beforeEach(() => {
    stored = [createSerializedDocument("Kernal"), createSerializedDocument("Basic"), createSerializedDocument("Monitor")];
  });
  afterEach(() => localStorage.removeItem(BINARY_EDITOR_STORAGE_KEY_RECENT));

  it("are listed above the library, most recent first, each leading to its editor", async () => {
    remembered("basic", "deleted-since", "kernal");
    await open();

    const strip = await screen.findByRole("region", { name: "Recently opened" });
    const links = within(strip).getAllByRole("link");
    // By the names the documents have now, and without the one the library no longer holds.
    expect(links.map((link) => link.textContent)).toEqual(["Basic", "Kernal"]);
    expect(links[0]).toHaveAttribute("href", "/tools/binary-rom-editor/edit?id=basic");
  });

  it("are forgotten with Clear", async () => {
    remembered("basic");
    const user = await open();
    const strip = await screen.findByRole("region", { name: "Recently opened" });

    await user.click(within(strip).getByRole("button", { name: "Clear" }));

    await waitFor(() => expect(screen.queryByRole("region", { name: "Recently opened" })).toBeNull());
    expect(localStorage.getItem(BINARY_EDITOR_STORAGE_KEY_RECENT)).toBeNull();
  });

  it("take no room when nothing was opened", async () => {
    await open();
    await findCards(3);

    expect(screen.queryByRole("region", { name: "Recently opened" })).toBeNull();
  });
});

describe("in a browser without a database", () => {
  const NOTICE =
    "This browser is not providing IndexedDB, so documents are kept in localStorage. They stay on this device but are not moved into the database if it becomes available later.";

  it("says above the list that documents are kept in localStorage", async () => {
    storageBackend = "localstorage";
    stored = [createSerializedDocument("kernal.bin")];
    await open();

    const notice = await screen.findByRole("status");
    expect(notice).toHaveTextContent(NOTICE);
    // The editor opens files of up to 16 MB; localStorage holds about 5 MB for everything. Nothing said so.
    expect(notice).toHaveTextContent("localStorage holds about 5 MB in all, so a large file may not be saved.");
  });

  it("says nothing of it where the database is there", async () => {
    stored = [createSerializedDocument("kernal.bin")];
    await open();
    await screen.findAllByText("kernal.bin");

    expect(screen.queryByText(new RegExp(NOTICE.slice(0, 60)))).toBeNull();
  });
});

describe("with an empty library", () => {
  it("invites the user to open a file", async () => {
    await open();
    expect(await invitation()).toBeInTheDocument();
  });

  it("does not draw the filter bar with nothing to filter", async () => {
    await open();
    await invitation();
    expect(screen.queryByPlaceholderText(/search/i)).not.toBeInTheDocument();
  });

  it("sends Create Empty to the add page", async () => {
    const user = await open();
    await user.click(await screen.findByRole("button", { name: /create empty/i }));
    expect(push).toHaveBeenCalledWith("/tools/binary-rom-editor/add");
  });
});

describe("listing documents", () => {
  beforeEach(() => {
    stored = [
      createSerializedDocument("Kernal", { manufacturer: "Commodore", tags: ["kernal"] }),
      createSerializedDocument("Basic", { manufacturer: "Microsoft", tags: ["basic"] }),
    ];
  });

  it("lists every document in the library", async () => {
    await open();
    await findCards(2);
    expect(screen.getByText("Kernal")).toBeInTheDocument();
    expect(screen.getByText("Basic")).toBeInTheDocument();
  });

  it("replaces the drop zone with the filter bar", async () => {
    await open();
    await findCards(2);
    expect(screen.queryByText("Open a ROM file to get started")).not.toBeInTheDocument();
    expect(screen.getByPlaceholderText(/search/i)).toBeInTheDocument();
  });

  /*
   * An agent could set the Modified filter, and the list narrowed and the
   * badge counted it, with no control on the page to see it by or to clear it.
   */
  it("offers the Modified filter, which narrows the list to what was changed then", async () => {
    stored = [
      createSerializedDocument("Kernal", { manufacturer: "Commodore", updatedAt: Date.now() }),
      createSerializedDocument("Basic", { manufacturer: "Microsoft", updatedAt: Date.now() - 400 * 24 * 60 * 60 * 1000 }),
    ];
    const user = await open();
    await findCards(2);

    await user.click(screen.getByRole("button", { name: /Modified/ }));
    await user.click(await screen.findByText("Older"));

    await waitFor(() => expect(screen.queryByText("Kernal")).not.toBeInTheDocument());
    expect(screen.getByText("Basic")).toBeInTheDocument();
  });

  // Nothing on the site led to the compare view: only an agent's navigation did.
  it("leads to the compare view from its header", async () => {
    await open();
    await findCards(2);

    expect(screen.getByRole("link", { name: "Compare" })).toHaveAttribute("href", "/tools/binary-rom-editor/compare");
  });

  it("narrows the list as the user searches", async () => {
    const user = await open();
    await findCards(2);

    await user.type(screen.getByPlaceholderText(/search/i), "kern");

    await waitFor(() => expect(screen.queryByText("Basic")).not.toBeInTheDocument());
    expect(screen.getByText("Kernal")).toBeInTheDocument();
  });

  it("explains a search that matches nothing, and says how many are hidden", async () => {
    const user = await open();
    await findCards(2);

    await user.type(screen.getByPlaceholderText(/search/i), "nothing matches this");

    // The grid is told not to draw its own empty card and the page's empty
    // state only renders for an empty *library*, so without this branch the
    // user got a blank region under a filter bar still reporting two documents.
    expect(await screen.findByText("No documents match your filters.")).toBeInTheDocument();
    expect(screen.getByText("2 documents in the library.")).toBeInTheDocument();
  });

  it("counts a single hidden document in the singular", async () => {
    stored = [createSerializedDocument("Kernal")];
    const user = await open();
    await findCards(1);

    await user.type(screen.getByPlaceholderText(/search/i), "zzz");

    expect(await screen.findByText("1 document in the library.")).toBeInTheDocument();
  });

  it("opens a document in the editor by id", async () => {
    const user = await open();
    await findCards(2);

    // The card's quick action, not its title: the title is only clickable in
    // selection mode, where it toggles the tick rather than opening anything.
    // Scoped to the named card, because the default sort is by file name and
    // puts Basic first.
    await user.click(within(cardFor("Kernal")).getByRole("button", { name: "Edit" }));

    expect(push).toHaveBeenCalledWith("/tools/binary-rom-editor/edit?id=kernal");
  });

  it("duplicates a document under a copied name and opens the copy", async () => {
    const user = await open();
    await findCards(2);

    await openCardMenu(user, "Kernal");
    await user.click(await screen.findByRole("menuitem", { name: "Duplicate" }));

    await waitFor(() => expect(saveDocument).toHaveBeenCalled());
    const saved = saveDocument.mock.calls[0][0] as { metadata: { id: string; name: string } };
    expect(saved.metadata.name).toBe("Kernal (Copy)");
    // `saveAs` mints a fresh identity rather than overwriting the original.
    expect(saved.metadata.id).not.toBe("kernal");
    expect(toasts).toContainEqual({ kind: "success", message: 'Duplicated "Kernal"' });
  });

  it("sends Export to the export page for that document", async () => {
    const user = await open();
    await findCards(2);

    await openCardMenu(user, "Kernal");
    await user.click(await screen.findByRole("menuitem", { name: "Export" }));

    expect(push).toHaveBeenCalledWith("/tools/binary-rom-editor/export?id=kernal");
  });
});

describe("deleting a document", () => {
  beforeEach(() => {
    stored = [createSerializedDocument("Kernal")];
  });

  it("asks first, and does nothing when the confirmation is dismissed", async () => {
    const user = await open();
    await findCards(1);

    await openCardMenu(user, "Kernal");
    await user.click(await screen.findByRole("menuitem", { name: "Delete" }));
    await user.click(await screen.findByRole("button", { name: /cancel/i }));

    expect(deleteDocument).not.toHaveBeenCalled();
    expect(toasts).toHaveLength(0);
  });

  it("deletes on confirmation and says so", async () => {
    const user = await open();
    await findCards(1);

    await openCardMenu(user, "Kernal");
    await user.click(await screen.findByRole("menuitem", { name: "Delete" }));
    // The menu entry is a `menuitem`; the confirmation's is a `button`, so this
    // cannot pick the one that opened the dialog.
    await user.click(await screen.findByRole("button", { name: /^delete$/i }));

    await waitFor(() => expect(deleteDocument).toHaveBeenCalledWith("kernal"));
    // Said once the deletion is through: the document, its snapshots, and the list read again.
    await waitFor(() => expect(toasts.some((t) => t.kind === "success")).toBe(true));
  });
});

describe("opening a file from disk", () => {
  it("refuses a file over the maximum size, naming the limit", async () => {
    await open();
    const input = document.querySelector("input[type='file']") as HTMLInputElement;

    await userEvent.setup().upload(input, fileOfSize("huge.bin", 17 * 1024 * 1024));

    await waitFor(() => expect(toasts[0]?.message).toBe("File too large. Maximum size is 16 MB."));
    expect(setPendingFile).not.toHaveBeenCalled();
  });

  it("stages an accepted file and navigates to the editor", async () => {
    await open();
    const input = document.querySelector("input[type='file']") as HTMLInputElement;

    await userEvent.setup().upload(input, new File([Buffer.from(ramp(16))], "rom.bin"));

    await waitFor(() => expect(setPendingFile).toHaveBeenCalled());
    expect(setPendingFile.mock.calls[0][1]).toBe("rom.bin");
    expect(push).toHaveBeenCalledWith("/tools/binary-rom-editor/edit");
  });

  /*
   * The picker offers .hex, .ihex, .srec and .s19, and handed one to the editor
   * as it was: the file's own text, where the ROM it describes was meant.
   */
  it("hands the editor the bytes an Intel HEX file describes, not its text", async () => {
    await open();
    const input = document.querySelector("input[type='file']") as HTMLInputElement;

    await userEvent.setup().upload(input, new File([":04000000DEADBEEFC4\n:00000001FF\n"], "kernal.hex"));

    await waitFor(() => expect(setPendingFile).toHaveBeenCalled());
    // With the address the file gave them: the editor's export starts there.
    expect(setPendingFile).toHaveBeenCalledWith(Buffer.from([0xde, 0xad, 0xbe, 0xef]).toString("base64"), "kernal.hex", { baseAddress: 0 });
    expect(push).toHaveBeenCalledWith("/tools/binary-rom-editor/edit");
  });

  it("says what is wrong with an Intel HEX file that does not add up, and opens nothing", async () => {
    await open();
    const input = document.querySelector("input[type='file']") as HTMLInputElement;

    // The first record's checksum is one off.
    await userEvent.setup().upload(input, new File([":04000000DEADBEEFC5\n:00000001FF\n"], "kernal.hex"));

    await waitFor(() => expect(toasts[0]?.message).toMatch(/^Intel HEX parse error at line 1: .*To open the file as it is, import it as Binary on the Import page\.$/));
    expect(setPendingFile).not.toHaveBeenCalled();
    expect(push).not.toHaveBeenCalled();
  });

  /*
   * The page says "Maximum file size: 16 MB", and handed every file to the
   * editor through sessionStorage, which holds about 5 MB of everything: a
   * 4 MB ROM passed the stated limit and was then refused, with advice to
   * try a file under 3 MB. A file too large to stage goes to the library,
   * as an import does, and is opened from there.
   */
  it("saves a file too large to stage to the library, and opens it from there", async () => {
    saveDocument.mockClear();
    await open();
    const input = document.querySelector("input[type='file']") as HTMLInputElement;
    const large = new Uint8Array(3 * 1024 * 1024 + 1);
    large.set([0xde, 0xad], 0);

    await userEvent.setup().upload(input, new File([Buffer.from(large)], "big.rom"));

    await waitFor(() => expect(saveDocument).toHaveBeenCalledTimes(1));
    const saved = saveDocument.mock.calls[0]![0] as BinaryDocument;
    expect(saved).toMatchObject({ name: "big", metadata: { fileName: "big.rom", fileSize: large.length, origin: "uploaded" } });
    expect([saved.data.length, saved.data[0], saved.data[1]]).toEqual([large.length, 0xde, 0xad]);
    await waitFor(() => expect(push).toHaveBeenCalledWith(`/tools/binary-rom-editor/edit?id=${saved.id}`));
    expect(setPendingFile).not.toHaveBeenCalled();
    expect(toasts).toEqual([]);
  });

  it("does the same for a smaller file the session's storage has no room left for", async () => {
    // jsdom's sessionStorage has no quota, so the DOMException is thrown from the seam.
    setPendingFile.mockImplementation(() => {
      throw new DOMException("quota", "QuotaExceededError");
    });
    saveDocument.mockClear();
    await open();
    const input = document.querySelector("input[type='file']") as HTMLInputElement;

    await userEvent.setup().upload(input, new File([Buffer.from(ramp(16))], "rom.bin"));

    await waitFor(() => expect(saveDocument).toHaveBeenCalledTimes(1));
    const saved = saveDocument.mock.calls[0]![0] as BinaryDocument;
    await waitFor(() => expect(push).toHaveBeenCalledWith(`/tools/binary-rom-editor/edit?id=${saved.id}`));
    expect(toasts).toEqual([]);
  });

  it("says why when the library does not take the file either, and goes nowhere", async () => {
    saveDocument.mockRejectedValueOnce(new DOMException("quota", "QuotaExceededError"));
    jest.spyOn(console, "error").mockImplementation(() => {});
    await open();
    const input = document.querySelector("input[type='file']") as HTMLInputElement;

    await userEvent.setup().upload(input, new File([Buffer.from(new Uint8Array(3 * 1024 * 1024 + 1))], "big.rom"));

    await waitFor(() =>
      expect(toasts[0]?.message).toBe("Could not add it to the library: the browser's storage is full. Delete documents you no longer need, then try again."),
    );
    expect(push).not.toHaveBeenCalled();
  });

  it("says why, for a failure that is not the quota", async () => {
    setPendingFile.mockImplementation(() => {
      throw new Error("nope");
    });
    await open();
    const input = document.querySelector("input[type='file']") as HTMLInputElement;

    await userEvent.setup().upload(input, new File([Buffer.from(ramp(16))], "rom.bin"));

    // It said "Failed to read file. Please try again." whatever had happened.
    await waitFor(() => expect(toasts[0]?.message).toBe("Could not read the file: nope"));
  });
});
