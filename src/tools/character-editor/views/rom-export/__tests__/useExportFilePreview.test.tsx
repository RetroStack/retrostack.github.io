/*
 * A picture is shown through an object URL, which holds the file for as long
 * as it is not let go: one made for every preview and never released keeps
 * every picture the wizard has drawn.
 */
import { render, renderHook, screen, waitFor } from "@testing-library/react";
import { installCanvas2D, uninstallCanvas2D } from "@/core/lib/__tests__/canvasFake";
import { getDefaultLayoutOptions } from "@/tools/character-editor/lib/export/multiTypes";
import { getDefaultPngOptions } from "@/tools/character-editor/lib/export/types";
import type { FormatOptions, WizardRomEntry } from "@/tools/character-editor/lib/export/wizardTypes";
import type { CharacterSet } from "@/tools/character-editor/lib/types";
import { createMockCharacterSet } from "@/tools/character-editor/lib/__tests__/testUtils";
import { PREVIEW_TEXT_CHARACTERS } from "@/tools/character-editor/lib/export/romExportPreview";
import { ExportFilePreview } from "../components/ExportFilePreview";
import { useExportFilePreview, type ExportFilePreview as ExportFilePreviewState } from "../useExportFilePreview";

const loadedCharacterSets = new Map<string, CharacterSet>([["a", createMockCharacterSet({ metadata: { name: "Alpha" }, characterCount: 4 })]]);
const roms: WizardRomEntry[] = [{ id: "a", name: "Alpha", characterCount: 4, size: 32, colorIndex: 0, type: "character-set" }];
const PNG: FormatOptions = { format: "png", pngOptions: getDefaultPngOptions(), multiRomOutput: "combined" };
const BINARY: FormatOptions = { format: "binary", padding: "right", bitDirection: "msb", byteOrder: "big", layoutOptions: getDefaultLayoutOptions("pack") };

let made: string[];
const revoked = () => jest.mocked(URL.revokeObjectURL).mock.calls.map(([url]) => url);

beforeEach(() => {
  installCanvas2D();
  made = [];
  URL.createObjectURL = jest.fn(() => {
    made.push(`blob:preview-${made.length + 1}`);
    return made[made.length - 1]!;
  });
  URL.revokeObjectURL = jest.fn();
});
afterEach(uninstallCanvas2D);

const mount = (formatOptions: FormatOptions, filename = "out") =>
  renderHook((props: { formatOptions: FormatOptions; filename: string }) => useExportFilePreview({ roms, loadedCharacterSets, ...props }), { initialProps: { formatOptions, filename } });

describe("useExportFilePreview", () => {
  it("builds once the step shows, and says so until it has", async () => {
    const { result } = mount(BINARY);
    expect(result.current).toMatchObject({ building: true, preview: null, error: null });

    await waitFor(() => expect(result.current.building).toBe(false));

    expect(result.current.preview).toMatchObject({ type: "hex", meta: { totalSize: 32 } });
    expect(result.current.imageUrl).toBeNull();
    expect(made).toEqual([]);
  });

  it("shows a picture through an address of its own, and lets it go when the format changes", async () => {
    const { result, rerender } = mount(PNG);
    await waitFor(() => expect(result.current.imageUrl).toBe("blob:preview-1"));
    expect(revoked()).toEqual([]);

    rerender({ formatOptions: BINARY, filename: "out" });

    await waitFor(() => expect(result.current.preview?.type).toBe("hex"));
    expect(result.current.imageUrl).toBeNull();
    expect(revoked()).toEqual(["blob:preview-1"]);
  });

  it("lets the picture go when the step is left", async () => {
    const { result, unmount } = mount(PNG);
    await waitFor(() => expect(result.current.imageUrl).toBe("blob:preview-1"));

    unmount();

    expect(revoked()).toEqual(["blob:preview-1"]);
  });

  it("does not build again for a keystroke in the filename, which is not in the file", async () => {
    const { result, rerender } = mount(PNG, "o");
    await waitFor(() => expect(result.current.imageUrl).toBe("blob:preview-1"));
    const shown = result.current.preview;

    rerender({ formatOptions: PNG, filename: "ou" });
    rerender({ formatOptions: PNG, filename: "out" });

    expect(result.current.preview).toBe(shown);
    expect(result.current.building).toBe(false);
    expect(made).toHaveLength(1);
  });

  it("gives the reason a file cannot be built, as Download would", async () => {
    const tooSmall = { ...BINARY, layoutOptions: { ...getDefaultLayoutOptions("slot"), slotSize: 16 } } as FormatOptions;

    const { result } = mount(tooSmall);

    await waitFor(() => expect(result.current.error).toBe('ROM "Alpha" (32 B) exceeds slot size (16 B)'));
    expect(result.current).toMatchObject({ building: false, preview: null, addresses: null });
  });
});

/* What the step shows of each kind of preview, and what it says of how much that is. */
describe("ExportFilePreview", () => {
  const state = (over: Partial<ExportFilePreviewState>): ExportFilePreviewState => ({ preview: null, imageUrl: null, building: false, error: null, addresses: null, ...over });
  const lines = (count: number) => Array.from({ length: count }, (_, line) => `line ${line + 1}`).join("\n");

  it("says a text is all there, or how much of it is", () => {
    const whole = render(<ExportFilePreview filename="a.h" state={state({ preview: { type: "code", content: lines(3), meta: { lineCount: 3, totalSize: lines(3).length } } })} />);
    expect(screen.getByText("All 3 lines")).toBeInTheDocument();
    whole.unmount();

    const head = render(<ExportFilePreview filename="a.h" state={state({ preview: { type: "code", content: lines(40), meta: { lineCount: 100, totalSize: lines(100).length } } })} />);
    expect(screen.getByText("First 40 of 100 lines")).toBeInTheDocument();
    head.unmount();

    // JSON written on one line: a line count says nothing of how much is shown.
    render(<ExportFilePreview filename="a.json" state={state({ preview: { type: "json", content: "x".repeat(PREVIEW_TEXT_CHARACTERS), meta: { lineCount: 1, totalSize: 20480 } } })} />);
    expect(screen.getByText("The start of 1 line (20 KB)")).toBeInTheDocument();
  });

  it("shows a PDF's first page as a picture, and says which page it is", () => {
    const page = { type: "image", content: new Blob(["png"], { type: "image/png" }) } as const;

    const several = render(<ExportFilePreview filename="sheets.pdf" state={state({ imageUrl: "blob:page", preview: { ...page, meta: { pageCount: 2 } } })} />);
    expect(screen.getByAltText("Preview of sheets.pdf")).toHaveAttribute("src", "blob:page");
    expect(screen.getByText("Page 1 of 2, as it is drawn")).toBeInTheDocument();
    several.unmount();

    render(<ExportFilePreview filename="sheet.png" state={state({ imageUrl: "blob:sheet", preview: page })} />);
    expect(screen.queryByText(/as it is drawn/)).toBeNull();
  });

  it("says that it is building, and why a file could not be built", () => {
    const building = render(<ExportFilePreview filename="a.bin" state={state({ building: true })} />);
    expect(screen.getByText("Building the preview...")).toBeInTheDocument();
    building.unmount();

    render(<ExportFilePreview filename="a.bin" state={state({ error: 'ROM "Alpha" (32 B) exceeds slot size (16 B)' })} />);
    expect(screen.getByRole("alert")).toHaveTextContent('ROM "Alpha" (32 B) exceeds slot size (16 B)');
  });
});
