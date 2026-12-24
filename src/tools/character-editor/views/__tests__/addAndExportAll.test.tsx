/**
 * The two remaining library-level views: creating a set from scratch, and
 * bulk-exporting the whole library.
 *
 * Both are small wizards over the same library hook, and both were untested.
 * The assertions are on what they produce - the metadata record handed to
 * `save`, and the archive handed to `triggerDownload` - rather than on the
 * steps having rendered.
 */
const push = jest.fn();
jest.mock("next/navigation", () => ({
  useRouter: () => ({ push, replace: jest.fn(), back: jest.fn() }),
  useSearchParams: () => new URLSearchParams(),
  usePathname: () => "/tools/character-rom-editor/add",
}));

const downloads: { blob: Blob; filename: string }[] = [];
jest.mock("@/core/lib/download", () => ({
  triggerDownload: (blob: Blob, filename: string) => {
    downloads.push({ blob, filename });
  },
}));

const toasts: { kind: string; message: string }[] = [];
jest.mock("@/core/components/toast/useToast", () => ({
  useToast: () => ({
    success: (message: string) => toasts.push({ kind: "success", message }),
    error: (message: string) => toasts.push({ kind: "error", message }),
    warning: (message: string) => toasts.push({ kind: "warning", message }),
    info: (message: string) => toasts.push({ kind: "info", message }),
    showToast: (message: string, kind = "info") => toasts.push({ kind, message }),
  }),
}));

const save = jest.fn();
let libraryError: string | null = null;
const refresh = jest.fn();
jest.mock("@/tools/character-editor/hooks/useCharacterLibrary", () => ({
  useCharacterLibrary: () => ({
    save,
    characterSets: [...sets],
    loading: false,
    error: libraryError,
    availableSizes: [{ width: 8, height: 8 }],
    getById: async (id: string) => sets.find((s) => s.metadata.id === id) ?? null,
    refresh,
  }),
}));

jest.mock("@/layout/views/Header", () => ({ Header: () => null }));
jest.mock("@/layout/views/Footer", () => ({ Footer: () => null }));

import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { installCanvas2D, uninstallCanvas2D } from "@/core/lib/__tests__/canvasFake";
import { ToolProvider } from "@/core/hooks/useToolContext";
import { characterEditorConfig } from "@/tools/character-editor/lib/toolConfig";
import { createMockSerializedCharacterSet } from "@/tools/character-editor/lib/__tests__/testUtils";
import type { SerializedCharacterSet } from "@/tools/character-editor/lib/types";
import { Page as AddPage } from "../add/Page";
import { Page as ExportAllPage } from "../export-all/Page";

let sets: SerializedCharacterSet[] = [];

function renderPage(node: React.ReactElement) {
  return render(<ToolProvider config={characterEditorConfig}>{node}</ToolProvider>);
}

beforeAll(() => {
  class ResizeObserverStub {
    observe() {}
    unobserve() {}
    disconnect() {}
  }
  Object.defineProperty(globalThis, "ResizeObserver", {
    value: ResizeObserverStub,
    configurable: true,
    writable: true,
  });
  Object.defineProperty(HTMLElement.prototype, "offsetWidth", {
    configurable: true,
    get() {
      return 4000;
    },
  });
});

beforeEach(() => {
  installCanvas2D();
  sets = [
    createMockSerializedCharacterSet({ metadata: { id: "alpha", name: "Alpha" } }),
    createMockSerializedCharacterSet({ metadata: { id: "beta", name: "Beta" } }),
  ];
  downloads.length = 0;
  toasts.length = 0;
  push.mockReset();
  save.mockReset().mockResolvedValue(undefined);
  libraryError = null;
  refresh.mockReset();
});

afterEach(uninstallCanvas2D);

describe("creating a set from scratch", () => {
  it("starts on the first step", () => {
    renderPage(<AddPage />);
    expect(screen.getAllByRole("button").length).toBeGreaterThan(0);
  });

  it("will not advance without a name", async () => {
    const user = userEvent.setup();
    renderPage(<AddPage />);

    const next = screen.getByRole("button", { name: /^next$/i });
    expect(next).toBeDisabled();

    fireEvent.change(screen.getAllByRole("textbox")[0], { target: { value: "New Set" } });

    await waitFor(() => expect(next).toBeEnabled());
    await user.click(next);
  });

  it("saves a new set with the chosen name and returns to the editor", async () => {
    const user = userEvent.setup();
    renderPage(<AddPage />);

    fireEvent.change(screen.getAllByRole("textbox")[0], { target: { value: "New Set" } });
    await user.click(screen.getByRole("button", { name: /^next$/i }));

    // Step 2 chooses the source, step 3 the dimensions.
    await user.click(await screen.findByText("Create New"));
    await user.click(screen.getByRole("button", { name: /^next$/i }));
    await user.click(screen.getByRole("button", { name: "Create & Edit" }));

    await waitFor(() => expect(save).toHaveBeenCalled());
    expect(save.mock.calls[0][0].metadata.name).toBe("New Set");
    expect(save.mock.calls[0][0].metadata.isBuiltIn).toBe(false);
    // The point of "Create & Edit": the new set opens in the editor.
    expect(push).toHaveBeenCalledWith(expect.stringContaining("edit?id="));
  });

  it("creates the character count the user asked for", async () => {
    const user = userEvent.setup();
    renderPage(<AddPage />);

    fireEvent.change(screen.getAllByRole("textbox")[0], { target: { value: "Sized" } });
    await user.click(screen.getByRole("button", { name: /^next$/i }));
    await user.click(await screen.findByText("Create New"));
    await user.click(screen.getByRole("button", { name: /^next$/i }));
    await user.click(await screen.findByText("128"));
    await user.click(screen.getByRole("button", { name: "Create & Edit" }));

    await waitFor(() => expect(save).toHaveBeenCalled());
    expect(save.mock.calls[0][0].characters).toHaveLength(128);
    const created = save.mock.calls[0][0];
    expect(created.characters.length).toBeGreaterThan(0);
    expect(created.characters[0].pixels).toHaveLength(created.config.height);
  });
});

describe("exporting the whole library", () => {
  /** The Export action, which is disabled until something is selected. */
  const exportButton = () =>
    screen
      .getAllByRole("button", { name: /export/i })
      .find((candidate) => !candidate.hasAttribute("disabled"))!;

  it("lists every set", () => {
    renderPage(<ExportAllPage />);
    expect(screen.getAllByText("Alpha").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Beta").length).toBeGreaterThan(0);
  });

  it("says the library failed to load, gives the reason, and tries again when asked", async () => {
    libraryError = "the database is unavailable";
    renderPage(<ExportAllPage />);

    expect(screen.getByRole("heading", { name: "Failed to load library" })).toBeInTheDocument();
    expect(screen.getByText("the database is unavailable")).toBeInTheDocument();
    expect(screen.queryByText("Alpha")).not.toBeInTheDocument();

    await userEvent.setup().click(screen.getByRole("button", { name: "Try again" }));

    expect(refresh).toHaveBeenCalledTimes(1);
  });

  it("says so when there is nothing to export", () => {
    sets = [];
    renderPage(<ExportAllPage />);

    expect(screen.getByRole("heading", { name: "No results found" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Clear all filters" })).toBeInTheDocument();
    expect(screen.queryByText("Alpha")).not.toBeInTheDocument();
  });

  it("will not export with nothing selected", () => {
    renderPage(<ExportAllPage />);
    const button = screen.getAllByRole("button", { name: /export/i })[0];
    expect(button).toBeDisabled();
  });

  it("writes one JSON document holding the selected sets", async () => {
    const user = userEvent.setup();
    renderPage(<ExportAllPage />);

    await user.click(screen.getByRole("button", { name: "Select All" }));
    await user.click(exportButton());

    await waitFor(() => expect(downloads).toHaveLength(1));
    expect(downloads[0].filename).toMatch(/^character-sets-export-\d{4}-\d{2}-\d{2}\.json$/);
    const parsed = JSON.parse(await downloads[0].blob.text());
    expect(parsed.count).toBe(2);
    expect(parsed.characterSets.map((set: { metadata: { name: string } }) => set.metadata.name)).toEqual([
      "Alpha",
      "Beta",
    ]);
  });

  it("writes a shape the tool's own JSON exporter does not read", async () => {
    const user = userEvent.setup();
    renderPage(<ExportAllPage />);
    await user.click(screen.getByRole("button", { name: "Select All" }));
    await user.click(exportButton());
    await waitFor(() => expect(downloads).toHaveLength(1));

    // `lib/exports/jsonExport.ts` writes `version: "1.0"`; this writes
    // `version: 1`, with different keys around it, and neither has an importer.
    // Pinned on both sides so the divergence is visible rather than assumed.
    expect(JSON.parse(await downloads[0].blob.text()).version).toBe(1);
  });

  it("tells the user how many were exported", async () => {
    const user = userEvent.setup();
    renderPage(<ExportAllPage />);
    await user.click(screen.getByRole("button", { name: "Select All" }));
    await user.click(exportButton());

    await waitFor(() =>
      expect(toasts).toContainEqual({ kind: "success", message: "Exported 2 character sets" }),
    );
  });

  it("clears the selection", async () => {
    const user = userEvent.setup();
    renderPage(<ExportAllPage />);
    await user.click(screen.getByRole("button", { name: "Select All" }));
    expect(exportButton()).toBeEnabled();

    await user.click(screen.getByRole("button", { name: "Clear Selection" }));

    await waitFor(() => expect(screen.getAllByRole("button", { name: /export/i })[0]).toBeDisabled());
  });
});
