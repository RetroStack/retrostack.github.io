/**
 * The number fields of the image and font importers, typed into.
 *
 * They read `parseInt(text) || fallback`. That let a gap of -8 through, which
 * leaves cells of no width: the grid came to Infinity columns and the page
 * threw while drawing it. A hundred million forced columns were laid out one
 * by one. And a zero counted as no number, so an End Code of 0 became 255.
 */
jest.mock("next/navigation", () => jest.requireActual("@/core/lib/__tests__/moduleMocks").navigationModule("/tools/character-rom-editor/import"));
jest.mock("@/tools/character-editor/hooks/useCharacterLibrary", () => ({
  useCharacterLibrary: () => ({ save: jest.fn(), nameExists: async () => false, characterSets: [], loading: false, error: null }),
}));
jest.mock("@/layout/views/Header", () => ({ Header: () => null }));
jest.mock("@/layout/views/Footer", () => ({ Footer: () => null }));
jest.mock("@/core/hooks/useResizeObserver", () => ({
  ...jest.requireActual("@/core/hooks/useResizeObserver"),
  useResizeObserver: () => ({ ref: { current: null }, size: { width: 800, height: 600 } }),
  // The importers' previews, which are measured from when they appear.
  useMeasuredElement: () => ({ ref: () => {}, size: { width: 800, height: 600 } }),
}));

/** A 32 by 16 sheet, white, as the loader would hand it over. */
const SHEET = { width: 32, height: 16, data: new Uint8ClampedArray(32 * 16 * 4).fill(255) };
jest.mock("@/tools/character-editor/lib/import/imageImport", () => ({
  ...jest.requireActual("@/tools/character-editor/lib/import/imageImport"),
  loadImageData: async () => SHEET,
  readImportOptionsFromPng: async () => null,
}));
jest.mock("@/tools/character-editor/lib/import/fontImport", () => ({
  FontParseController: class {
    async parse(_file: File, options: { charWidth: number; charHeight: number; startCode: number; endCode: number }) {
      const glyph = { pixels: Array.from({ length: options.charHeight }, () => new Array(options.charWidth).fill(true)) };
      return { characters: Array.from({ length: Math.max(0, options.endCode - options.startCode + 1) }, () => glyph), fontFamily: "Test", importedCount: 1, missingCount: 0 };
    }
    cancel() {}
    isCancelled() {
      return false;
    }
  },
}));

import { fireEvent, render, screen } from "@testing-library/react";
import { installCanvas2D, uninstallCanvas2D } from "@/core/lib/__tests__/canvasFake";
import { ToolProvider } from "@/core/hooks/useToolContext";
import { characterEditorConfig } from "@/tools/character-editor/lib/toolConfig";
import { Page as FontPage } from "../font/Page";
import { Page as ImagePage } from "../image/Page";

beforeAll(() => {
  // jsdom has neither; the image page shows the chosen file through an object URL.
  Object.defineProperty(URL, "createObjectURL", { value: () => "blob:sheet", configurable: true, writable: true });
  Object.defineProperty(URL, "revokeObjectURL", { value: () => {}, configurable: true, writable: true });
});
beforeEach(installCanvas2D);
afterEach(uninstallCanvas2D);

// The whole importer page is rendered, which takes its time on a busy machine.
jest.setTimeout(60_000);

function open(page: React.ReactElement, file: File) {
  render(<ToolProvider config={characterEditorConfig}>{page}</ToolProvider>);
  const input = document.querySelector('input[type="file"]') as HTMLInputElement;
  Object.defineProperty(input, "files", { value: [file], configurable: true });
  fireEvent.change(input);
}

/** The number field under the label `text`. */
const fieldLabelled = (text: string) => screen.getByText(text, { selector: "label" }).parentElement!.querySelector('input[type="number"]') as HTMLInputElement;

describe("the image importer's number fields", () => {
  const gapField = () => screen.findByTitle(/^Horizontal gap between characters in source pixels/, {}, { timeout: 20_000 }) as Promise<HTMLInputElement>;

  it("hold a gap below zero at zero, and the page goes on drawing", async () => {
    open(<ImagePage />, new File(["x"], "sheet.png", { type: "image/png" }));
    const gap = await gapField();

    fireEvent.change(gap, { target: { value: "-8" } });
    fireEvent.blur(gap);

    expect(gap.value).toBe("0");
    // Four characters of 8 by 8 across, two down: the grid is still there.
    expect(screen.getByText("4 × 2")).toBeInTheDocument();
  });

  it("hold forced columns at the most a sheet has", async () => {
    open(<ImagePage />, new File(["x"], "sheet.png", { type: "image/png" }));
    await gapField();
    const columns = screen.getByTitle(/^Force number of columns\. Set to 0 for automatic detection based on image width/) as HTMLInputElement;

    fireEvent.change(columns, { target: { value: "100000000" } });
    fireEvent.blur(columns);

    expect(columns.value).toBe("256");
  });
});

describe("the font importer's number fields", () => {
  it("keep an End Code of zero, which is a number", async () => {
    open(<FontPage />, new File(["x"], "font.ttf", { type: "font/ttf" }));
    await screen.findByText("End Code", { selector: "label" }, { timeout: 20_000 });
    const end = fieldLabelled("End Code");

    fireEvent.change(end, { target: { value: "0" } });
    fireEvent.blur(end);

    expect(end.value).toBe("0");
  });

  it("hold a width above the most at the most, and one below the least at one", async () => {
    open(<FontPage />, new File(["x"], "font.ttf", { type: "font/ttf" }));
    await screen.findByText("End Code", { selector: "label" }, { timeout: 20_000 });
    const width = fieldLabelled("Width");

    fireEvent.change(width, { target: { value: "500" } });
    fireEvent.blur(width);
    expect(width.value).toBe("32");
    fireEvent.change(width, { target: { value: "0" } });
    fireEvent.blur(width);
    expect(width.value).toBe("1");
  });

  // An emptied field was 8 at once, whatever it had held: a size could not be cleared and typed again.
  it("keep the size they had when a field is emptied and left, and take a size typed after", async () => {
    open(<FontPage />, new File(["x"], "font.ttf", { type: "font/ttf" }));
    await screen.findByText("End Code", { selector: "label" }, { timeout: 20_000 });
    const size = fieldLabelled("Font Size");
    fireEvent.change(size, { target: { value: "20" } });
    fireEvent.blur(size);

    fireEvent.change(size, { target: { value: "" } });
    expect(size.value).toBe("");
    fireEvent.change(size, { target: { value: "24" } });
    fireEvent.blur(size);

    expect(size.value).toBe("24");
  });
});
