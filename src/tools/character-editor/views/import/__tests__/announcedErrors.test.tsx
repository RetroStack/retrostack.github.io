/**
 * The import wizards say their errors aloud.
 *
 * Each wizard showed a refused file or a failed save as red text and nothing
 * more, so a screen reader was told nothing: the page looked the same to it
 * as before the file was chosen. The errors are alerts now.
 *
 * The font wizard's parse error needs its parser mocked, and is covered in
 * `font/__tests__/Page.test.tsx`.
 */
const push = jest.fn();
jest.mock("next/navigation", () => ({
  useRouter: () => ({ push, replace: jest.fn(), back: jest.fn() }),
  useSearchParams: () => new URLSearchParams(),
  usePathname: () => "/tools/character-rom-editor/import",
}));

const save = jest.fn();
jest.mock("@/tools/character-editor/hooks/useCharacterLibrary", () => ({
  useCharacterLibrary: () => ({ save, nameExists: async () => false, characterSets: [], loading: false, error: null }),
}));

jest.mock("@/layout/views/Header", () => ({ Header: () => null }));
jest.mock("@/layout/views/Footer", () => ({ Footer: () => null }));
jest.mock("@/core/hooks/useResizeObserver", () => ({
  ...jest.requireActual("@/core/hooks/useResizeObserver"),
  useResizeObserver: () => ({ ref: { current: null }, size: { width: 800, height: 600 } }),
  useMeasuredElement: () => ({ ref: () => {}, size: { width: 800, height: 600 } }),
}));

import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { installCanvas2D, uninstallCanvas2D } from "@/core/lib/__tests__/canvasFake";
import { ToolProvider } from "@/core/hooks/useToolContext";
import { characterEditorConfig } from "@/tools/character-editor/lib/toolConfig";
import { Page as BdfImport } from "../bdf/Page";
import { Page as PsfImport } from "../psf/Page";
import { Page as BinaryImport } from "../binary/Page";
import { Page as ImageImport } from "../image/Page";
import { Page as TextImport } from "../text/Page";

jest.setTimeout(30_000);

/** An 8x8 BDF with one glyph. */
const BDF = `STARTFONT 2.1
FONT -test-fixed-medium-r-normal--8-80-75-75-c-80-iso10646-1
SIZE 8 75 75
FONTBOUNDINGBOX 8 8 0 0
CHARS 1
STARTCHAR A
ENCODING 65
DWIDTH 8 0
BBX 8 8 0 0
BITMAP
${Array(8).fill("FF").join("\n")}
ENDCHAR
ENDFONT
`;

function renderPage(node: React.ReactElement) {
  return render(<ToolProvider config={characterEditorConfig}>{node}</ToolProvider>);
}

/** Hand `file` to the wizard's hidden file input, whatever its `accept` says. */
function upload(file: File) {
  const input = document.querySelector('input[type="file"]') as HTMLInputElement;
  Object.defineProperty(input, "files", { value: [file], configurable: true });
  fireEvent.change(input);
}

/** The text of the page's alerts. */
const alerts = () => screen.queryAllByRole("alert").map((alert) => alert.textContent);

beforeAll(() => {
  class ResizeObserverStub {
    observe() {}
    unobserve() {}
    disconnect() {}
  }
  Object.defineProperty(globalThis, "ResizeObserver", { value: ResizeObserverStub, configurable: true, writable: true });
  Object.defineProperty(HTMLElement.prototype, "offsetWidth", { configurable: true, get: () => 4000 });
});

beforeEach(() => {
  installCanvas2D();
  push.mockReset();
  save.mockReset().mockRejectedValue(new Error("The library is full"));
});

afterEach(uninstallCanvas2D);

describe("a file a wizard cannot use", () => {
  it("is announced by the BDF wizard", async () => {
    renderPage(<BdfImport />);
    expect(alerts()).toEqual([]);

    upload(new File(["not a font at all"], "broken.bdf", { type: "text/plain" }));

    await waitFor(() => expect(alerts()).toEqual(["No glyphs found in BDF file"]));
  });

  it("is announced by the PSF wizard", async () => {
    renderPage(<PsfImport />);

    upload(new File(["plain text"], "notes.txt", { type: "text/plain" }));

    await waitFor(() => expect(alerts()).toEqual(["Please select a valid PSF font file (.psf, .psfu or .psf.gz)"]));
  });

  it("is announced by the binary wizard", async () => {
    renderPage(<BinaryImport />);

    upload(new File([new Uint8Array(1024 * 1024 + 1)], "too-big.bin", { type: "application/octet-stream" }));

    await waitFor(() => expect(alerts()).toEqual(["File too large. Maximum size is 1MB."]));
  });

  it("is announced by the image wizard", async () => {
    renderPage(<ImageImport />);

    upload(new File(["plain text"], "notes.txt", { type: "text/plain" }));

    await waitFor(() => expect(alerts()).toHaveLength(1));
    expect(alerts()[0]).toMatch(/image/i);
  });
});

describe("a save that fails", () => {
  it("is announced by the bitmap font wizards", async () => {
    const user = userEvent.setup();
    renderPage(<BdfImport />);
    upload(new File([BDF], "test.bdf", { type: "text/plain" }));
    await waitFor(() => expect(screen.getByText("Choose different file")).toBeInTheDocument());
    await user.click(screen.getByRole("button", { name: "Next" }));
    await user.click(screen.getByRole("button", { name: "Next" }));

    await user.click(screen.getByRole("button", { name: "Save" }));

    await waitFor(() => expect(alerts()).toEqual(["The library is full"]));
    expect(push).not.toHaveBeenCalled();
  });

  it("is announced by the binary wizard", async () => {
    const user = userEvent.setup();
    renderPage(<BinaryImport />);
    upload(new File([new Uint8Array(64 * 8).fill(0b10101010)], "chargen.bin", { type: "application/octet-stream" }));
    await waitFor(() => expect(screen.getAllByText("512 bytes").length).toBeGreaterThan(0));
    await user.click(screen.getByRole("button", { name: /^next$/i }));
    await waitFor(() => expect(screen.getByText("Character Set Details")).toBeInTheDocument());
    fireEvent.change(screen.getAllByRole("textbox")[0]!, { target: { value: "Chargen" } });
    await user.click(screen.getByRole("button", { name: /^next$/i }));

    await user.click(await screen.findByRole("button", { name: "Save to Library" }));

    await waitFor(() => expect(alerts()).toEqual(["The library is full"]));
  });

  it("is announced by the text wizard", async () => {
    const user = userEvent.setup();
    renderPage(<TextImport />);
    await user.click(screen.getByRole("textbox"));
    await user.paste("0xFF, 0x81, 0x81, 0x81, 0x81, 0x81, 0x81, 0xFF");
    // The text is parsed a moment after it is pasted; Next waits for characters.
    await waitFor(() => expect(screen.getByRole("button", { name: /^next$/i })).toBeEnabled());
    await user.click(screen.getByRole("button", { name: /^next$/i }));
    await waitFor(() => expect(screen.getByText("Character Set Details")).toBeInTheDocument());
    fireEvent.change(screen.getAllByRole("textbox")[0]!, { target: { value: "Pasted" } });
    await user.click(screen.getByRole("button", { name: /^next$/i }));

    await user.click(await screen.findByRole("button", { name: /^save( to library)?$/i }));

    await waitFor(() => expect(alerts()).toEqual(["The library is full"]));
  });
});
