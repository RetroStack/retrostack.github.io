/**
 * The ROM export wizard, rendered.
 *
 * One integration walk rather than four isolated step tests: the steps take the
 * whole `useExportWizard` return as a prop and hand it straight back down, so a
 * step rendered against a hand-built object would prove only that the object
 * was hand-built correctly. Driving the real hook through the real page is
 * what shows the steps and the wizard agreeing.
 *
 * The hook's own behaviour is covered in
 * `hooks/__tests__/useExportWizard.test.tsx`; what this file asserts is what
 * the user sees and can click at each step.
 */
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

let searchParams = new URLSearchParams();
jest.mock("next/navigation", () => ({
  useSearchParams: () => searchParams,
  usePathname: () => "/tools/character-rom-editor/export",
  useRouter: () => ({ push: jest.fn(), replace: jest.fn(), back: jest.fn() }),
}));

let libraryLoading = false;
const getById = jest.fn();
jest.mock("@/tools/character-editor/hooks/useCharacterLibrary", () => ({
  useCharacterLibrary: () => ({
    getById,
    loading: libraryLoading,
    error: null,
    characterSets: [...sets.values()],
  }),
}));

jest.mock("@/layout/views/Header", () => ({ Header: () => null }));
jest.mock("@/layout/views/Footer", () => ({ Footer: () => null }));

import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { installCanvas2D, uninstallCanvas2D } from "@/core/lib/__tests__/canvasFake";
import { createMockCharacterSet } from "@/tools/character-editor/lib/__tests__/testUtils";
import type { CharacterSet } from "@/tools/character-editor/lib/types";
import { Page } from "../Page";

const sets = new Map<string, CharacterSet>();

function seed(id: string, name: string, characterCount = 4) {
  const set = createMockCharacterSet({ metadata: { id, name }, characterCount });
  sets.set(id, set);
  return set;
}

/** Render the wizard with `ids` already selected, past the loading state. */
async function open(ids: string[] = [], extra = "") {
  if (ids.length > 0) searchParams = new URLSearchParams(`ids=${ids.join(",")}${extra}`);
  else if (extra) searchParams = new URLSearchParams(extra.replace(/^&/, ""));
  render(<Page />);
  await waitFor(() => expect(screen.queryByText("Loading ROMs...")).not.toBeInTheDocument());
  return userEvent.setup();
}

beforeEach(() => {
  installCanvas2D();
  searchParams = new URLSearchParams();
  libraryLoading = false;
  sets.clear();
  downloads.length = 0;
  toasts.length = 0;
  window.history.replaceState(null, "", "/tools/character-rom-editor/export");
  getById.mockReset();
  getById.mockImplementation(async (id: string) => sets.get(id) ?? null);
});

afterEach(uninstallCanvas2D);

describe("the wizard shell", () => {
  it("shows a spinner while the library is still opening", () => {
    libraryLoading = true;
    render(<Page />);
    expect(screen.getByText("Loading ROMs...")).toBeInTheDocument();
  });

  it("names itself and its four steps", async () => {
    await open();
    expect(screen.getByText("ROM Export")).toBeInTheDocument();
  });

  it("says so when nothing is selected", async () => {
    await open();
    // The subtitle and the step-1 empty state both say it.
    expect(screen.getAllByText("No ROMs selected").length).toBeGreaterThan(0);
  });

  it("counts the selection in the subtitle", async () => {
    seed("a", "Alpha");
    seed("b", "Beta");
    await open(["a", "b"]);
    expect(screen.getByText("2 ROMs selected")).toBeInTheDocument();
  });

  it("uses the singular for one ROM", async () => {
    seed("a", "Alpha");
    await open(["a"]);
    expect(screen.getByText("1 ROM selected")).toBeInTheDocument();
  });

  it("adds the format to the subtitle once one is chosen", async () => {
    seed("a", "Alpha");
    await open(["a"], "&format=source-code&step=3");
    expect(screen.getByText("1 ROM selected · source code")).toBeInTheDocument();
  });
});

describe("step 1 - choosing ROMs", () => {
  it("cannot advance with an empty selection", async () => {
    await open();
    expect(screen.getByRole("button", { name: /next/i })).toBeDisabled();
  });

  it("hides Back on the first step", async () => {
    await open();
    expect(screen.getByRole("button", { name: /back/i })).toBeDisabled();
  });

  it("lists the selected ROMs by name", async () => {
    seed("a", "Alpha");
    seed("b", "Beta");
    await open(["a", "b"]);
    expect(screen.getAllByText("Alpha").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Beta").length).toBeGreaterThan(0);
  });

  it("advances once something is selected", async () => {
    seed("a", "Alpha");
    const user = await open(["a"]);

    await user.click(screen.getByRole("button", { name: /next/i }));

    expect(screen.getByText("Data Formats")).toBeInTheDocument();
  });
});

describe("step 2 - choosing a format", () => {
  it("offers every format grouped by category", async () => {
    seed("a", "Alpha");
    await open(["a"], "&step=2");

    for (const heading of ["Data Formats", "Code Formats", "Visual Formats"]) {
      expect(screen.getByText(heading)).toBeInTheDocument();
    }
  });

  it("switches the options panel to whichever format was picked", async () => {
    seed("a", "Alpha");
    const user = await open(["a"], "&step=2");

    await user.click(screen.getByRole("button", { name: /PNG Image/i }));
    await user.click(screen.getByRole("button", { name: /next/i }));

    expect(screen.getAllByText(/Scale/i).length).toBeGreaterThan(0);
  });

  it("badges the formats that can carry several ROMs", async () => {
    seed("a", "Alpha");
    seed("b", "Beta");
    await open(["a", "b"], "&step=2");

    expect(screen.getAllByText("Multi-ROM").length).toBeGreaterThan(0);
  });

  it("does not badge multi-ROM support for a single ROM", async () => {
    seed("a", "Alpha");
    await open(["a"], "&step=2");
    expect(screen.queryByText("Multi-ROM")).not.toBeInTheDocument();
  });
});

describe("step 3 - the options panels", () => {
  it.each([
    ["binary", /Layout/i],
    ["source-code", /Language/i],
    ["png", /Scale/i],
    ["json", /Pretty/i],
  ] as const)("shows the %s panel", async (format, marker) => {
    seed("a", "Alpha");
    await open(["a"], `&format=${format}&step=3`);
    expect(screen.getAllByText(marker).length).toBeGreaterThan(0);
  });

  it("shows the export preview beside the options", async () => {
    seed("a", "Alpha");
    await open(["a"], "&format=binary&step=3");
    expect(screen.getAllByText("Alpha").length).toBeGreaterThan(0);
  });
});

describe("step 4 - downloading", () => {
  it("offers a download rather than a next", async () => {
    seed("a", "Alpha");
    await open(["a"], "&format=binary&step=4&fn=alpha.bin");

    expect(screen.getByRole("button", { name: /download/i })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /^next$/i })).not.toBeInTheDocument();
  });

  it("writes the file when the button is pressed", async () => {
    seed("a", "Alpha", 4);
    const user = await open(["a"], "&format=binary&step=4&fn=alpha.bin");

    await user.click(screen.getByRole("button", { name: /download/i }));

    await waitFor(() => expect(downloads).toHaveLength(1));
    expect(downloads[0].filename).toBe("alpha.bin");
    expect(new Uint8Array(await downloads[0].blob.arrayBuffer())).toHaveLength(4 * 8);
  });
});

describe("navigating between steps", () => {
  it("goes back one step", async () => {
    seed("a", "Alpha");
    const user = await open(["a"], "&step=2");

    await user.click(screen.getByRole("button", { name: /back/i }));

    expect(screen.queryByText("Data Formats")).not.toBeInTheDocument();
  });
});

describe("the error state", () => {
  it("shows the failure and a way out instead of the wizard", async () => {
    // The hook catches per-ROM faults, so an unreadable URL is what drives its
    // outer catch - the one path that replaces the wizard with an error page.
    searchParams = {
      get: () => {
        throw new Error("URL is unreadable");
      },
    } as unknown as URLSearchParams;

    render(<Page />);

    await waitFor(() => expect(screen.getByText("URL is unreadable")).toBeInTheDocument());
    expect(screen.getByRole("link", { name: /back to tools/i })).toBeInTheDocument();
  });
});
