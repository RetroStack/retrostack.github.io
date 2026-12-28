/**
 * The image import wizard's configure step: what the settings do to the grid
 * that is read, what the overlays mark on the sheet, and the four pickers.
 *
 * The sheet is handed over where the page reads its file (`readImageFile`), as
 * pixels, so no rasteriser is faked: the parser and the page run as they are.
 * Rotation stays at zero, the one setting that needs a canvas to be shown.
 */
jest.mock("next/navigation", () => jest.requireActual("@/core/lib/__tests__/moduleMocks").navigationModule("/tools/character-rom-editor/import/image"));
jest.mock("@/tools/character-editor/hooks/useCharacterLibrary", () => ({
  useCharacterLibrary: () => ({ save: jest.fn(), characterSets: [], loading: false, error: null }),
}));
jest.mock("@/layout/views/Header", () => ({ Header: () => null }));
jest.mock("@/layout/views/Footer", () => ({ Footer: () => null }));
jest.mock("@/core/hooks/useResizeObserver", () => ({
  ...jest.requireActual("@/core/hooks/useResizeObserver"),
  useResizeObserver: () => ({ ref: { current: null }, size: { width: 800, height: 600 } }),
  useMeasuredElement: () => ({ ref: () => {}, size: { width: 800, height: 600 } }),
}));
jest.mock("@/tools/character-editor/lib/import/importFiles", () => ({
  ...jest.requireActual("@/tools/character-editor/lib/import/importFiles"),
  readImageFile: jest.fn(),
}));

import { fireEvent, render, screen, within } from "@testing-library/react";
import { installCanvas2D, uninstallCanvas2D } from "@/core/lib/__tests__/canvasFake";
import { ToolProvider } from "@/core/hooks/useToolContext";
import { characterEditorConfig } from "@/tools/character-editor/lib/toolConfig";
import { getDefaultImageImportOptions, type ImageImportOptions } from "@/tools/character-editor/lib/import/imageImport";
import { readImageFile } from "@/tools/character-editor/lib/import/importFiles";
import { Page } from "../image/Page";

const COLUMNS = 3;
const ROWS = 2;
const CELL = 8;
const WIDTH = COLUMNS * CELL;
const HEIGHT = ROWS * CELL;

/** Where the sheet has ink: cell k, counted along the rows, has k + 1 pixels on its top line. */
function inkOfSheet(): string[] {
  const ink: string[] = [];
  for (let row = 0; row < ROWS; row++) {
    for (let col = 0; col < COLUMNS; col++) {
      const cell = row * COLUMNS + col;
      for (let i = 0; i <= cell; i++) ink.push(`${col * CELL + i},${row * CELL}`);
    }
  }
  return ink.sort();
}

/** A white sheet of 3 x 2 cells, 8 pixels square, each with its own amount of black ink. */
function sheet(): ImageData {
  const data = new Uint8ClampedArray(WIDTH * HEIGHT * 4).fill(255);
  for (const point of inkOfSheet()) {
    const [x, y] = point.split(",").map(Number);
    data.set([0, 0, 0, 255], (y * WIDTH + x) * 4);
  }
  return { data, width: WIDTH, height: HEIGHT, colorSpace: "srgb" } as ImageData;
}

/** A sheet from elsewhere, 128 pixels square and blank: only its dimensions say anything. */
const foreignSheet = (): ImageData => ({ data: new Uint8ClampedArray(128 * 128 * 4).fill(255), width: 128, height: 128, colorSpace: "srgb" }) as ImageData;

async function openSheet(fromExport: ImageImportOptions | null = null, imageData: ImageData = sheet()) {
  jest.mocked(readImageFile).mockResolvedValue({ imageData, fromExport, name: "sheet" });
  render(
    <ToolProvider config={characterEditorConfig}>
      <Page />
    </ToolProvider>,
  );
  const input = document.querySelector('input[type="file"]') as HTMLInputElement;
  Object.defineProperty(input, "files", { value: [new File(["png"], "sheet.png", { type: "image/png" })], configurable: true });
  fireEvent.change(input);
  await screen.findByText("Grid Settings");
}

/** The source pixels the overlay marks as recognised ink. */
const marked = () =>
  [...document.querySelectorAll('rect[fill="rgba(0, 255, 0, 0.5)"]')].map((rect) => `${rect.getAttribute("x")},${rect.getAttribute("y")}`).sort();
/** The top-left corner of every cell the overlay outlines. */
const outlined = () =>
  [...document.querySelectorAll('rect[fill="rgba(236, 72, 153, 0.25)"]')].map((rect) => `${rect.getAttribute("x")},${rect.getAttribute("y")}`);
const field = (title: RegExp) => screen.getByTitle(title) as HTMLInputElement;
/** Type a value and leave the field, which is when a number is written (a slider writes as it moves). */
const type = (title: RegExp, value: string) => {
  fireEvent.change(field(title), { target: { value } });
  fireEvent.blur(field(title));
};
/** The scrolling box the sheet is shown in, which is what a pick is a click on. */
const sheetBox = () => screen.getByAltText("Source image").parentElement!.parentElement!;
const clickSheet = (x: number, y: number) => fireEvent.click(sheetBox(), { clientX: x, clientY: y });
/** The four "Pick from image" buttons, in the order the settings list them. */
const pick = (which: "gridLine" | "offset" | "pixelSize" | "gap") =>
  fireEvent.click(screen.getAllByRole("button", { name: "Pick from image" })[["gridLine", "offset", "pixelSize", "gap"].indexOf(which)]);
const nextButton = () => screen.getByRole("button", { name: /Next/ }) as HTMLButtonElement;

const CHAR_WIDTH = /^Width of each character/;
const CHAR_HEIGHT = /^Height of each character/;
const OFFSET_X = /^Horizontal offset from the left edge/;
const OFFSET_Y = /^Vertical offset from the top edge/;
const PIXEL_WIDTH = /per logical pixel width/;
const PIXEL_HEIGHT = /per logical pixel height/;
const GAP_X = /^Horizontal gap between characters/;
const GAP_Y = /^Vertical gap between characters/;
const COLUMNS_FORCED = /^Force number of columns/;
const ROWS_FORCED = /^Force number of rows/;
const THRESHOLD = /^Brightness threshold/;
const GRID_LINE_X = /^Horizontal offset for alignment grid lines/;
const GRID_LINE_Y = /^Vertical offset for alignment grid lines/;

beforeAll(() => {
  URL.createObjectURL = jest.fn(() => "blob:sheet");
  URL.revokeObjectURL = jest.fn();
});
beforeEach(installCanvas2D);
afterEach(uninstallCanvas2D);

/*
 * The upload step promised that the importer "will auto-detect common
 * character sizes", and it never did: a sheet from elsewhere kept 8 x 8.
 * It now suggests, and the choice stays the user's.
 */
describe("the sizes suggested for a sheet", () => {
  const suggestions = () => screen.getByRole("group", { name: "Sizes that fit this image" });
  const chip = (size: string) => within(suggestions()).getByRole("button", { name: new RegExp(`^${size}\\b`) });

  it("are the ones its dimensions could be cut into, each saying the grid it gives", async () => {
    await openSheet(null, foreignSheet());

    expect(within(suggestions()).getAllByRole("button").map((button) => button.textContent)).toEqual(expect.arrayContaining(["8x8", "8x16", "16x16"]));
    expect(chip("8x16")).toHaveAccessibleName("8x16: a 16 x 8 grid, 128 characters");
  });

  it("apply nothing until one is chosen, and then set the character size", async () => {
    await openSheet(null, foreignSheet());
    // The size the page opens with: not one the suggestions put there.
    expect([field(CHAR_WIDTH).value, field(CHAR_HEIGHT).value]).toEqual(["8", "8"]);
    expect(chip("8x8")).toHaveAttribute("aria-pressed", "true");
    expect(chip("16x16")).toHaveAttribute("aria-pressed", "false");

    fireEvent.click(chip("16x16"));

    expect([field(CHAR_WIDTH).value, field(CHAR_HEIGHT).value]).toEqual(["16", "16"]);
    expect(screen.getByText("8 × 8")).toBeInTheDocument();
    expect(screen.getByText("Preview (64 characters)")).toBeInTheDocument();
    expect(chip("16x16")).toHaveAttribute("aria-pressed", "true");
  });

  it("are not offered for a PNG that carries its own settings", async () => {
    await openSheet({ ...getDefaultImageImportOptions(), charWidth: 16, charHeight: 16 }, foreignSheet());

    expect(screen.queryByRole("group", { name: "Sizes that fit this image" })).toBeNull();
    expect(field(CHAR_WIDTH).value).toBe("16");
  });

  it("are promised as suggestions, not as detection, where the file is chosen", () => {
    render(
      <ToolProvider config={characterEditorConfig}>
        <Page />
      </ToolProvider>,
    );

    expect(screen.getByText("The importer suggests common character sizes that fit the image, like 8x8 and 8x16. The choice is yours.")).toBeInTheDocument();
    expect(screen.queryByText(/auto-detect/)).toBeNull();
  });
});

// The page kept the chosen file in a state it never read, "for potential future use (e.g., displaying filename)".
describe("the sheet that was chosen", () => {
  it("is named above its settings, and no longer once another is asked for", async () => {
    await openSheet();

    expect(screen.getByText("sheet.png")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Change Image" }));
    expect(screen.queryByText("sheet.png")).toBeNull();
  });
});

describe("the grid read from the sheet", () => {
  it("is the sheet's, at the default character size, and can be taken on", async () => {
    await openSheet();

    expect(screen.getByText("3 × 2")).toBeInTheDocument();
    expect(screen.getByText("Preview (6 characters)")).toBeInTheDocument();
    expect(screen.getByText(`${WIDTH} x ${HEIGHT} px`)).toBeInTheDocument();
    expect(outlined()).toEqual(["0,0", "8,0", "16,0", "0,8", "8,8", "16,8"]);
    expect(nextButton()).toBeEnabled();
  });

  it("follows the character size, and a Reset puts the size back", async () => {
    await openSheet();

    type(CHAR_WIDTH, "4");
    expect(screen.getByText("6 × 2")).toBeInTheDocument();
    expect(screen.getByText("Preview (12 characters)")).toBeInTheDocument();
    expect(screen.getByText("Characters will be imported at 4x8 pixels.")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Reset" }));
    expect(field(CHAR_WIDTH).value).toBe("8");
    expect(screen.getByText("Preview (6 characters)")).toBeInTheDocument();
  });

  it("starts where the offset says, with the gap between cells, at the pixel size given", async () => {
    await openSheet();

    type(OFFSET_X, "8");
    expect(screen.getByText("2 × 2")).toBeInTheDocument();
    expect(outlined()[0]).toBe("8,0");

    type(OFFSET_X, "0");
    type(GAP_X, "8");
    // Two cells of 8 with a gap of 8 between them fill the 24 pixels.
    expect(screen.getByText("2 × 2")).toBeInTheDocument();
    expect(outlined()).toEqual(["0,0", "16,0", "0,8", "16,8"]);

    type(GAP_X, "0");
    type(PIXEL_WIDTH, "2");
    type(PIXEL_HEIGHT, "2");
    expect(screen.getByText("1 × 1")).toBeInTheDocument();
    expect(screen.getByText("Preview (1 character)")).toBeInTheDocument();
  });

  it("is as many columns and rows as are forced", async () => {
    await openSheet();

    type(COLUMNS_FORCED, "2");
    type(ROWS_FORCED, "1");

    expect(screen.getByText("2 × 1")).toBeInTheDocument();
    expect(outlined()).toEqual(["0,0", "8,0"]);
  });

  // The preview's box is measured at 800 by 600 here.
  it("is previewed at the largest whole scale that fits its box, from one to four", async () => {
    await openSheet();
    expect(screen.getByText("3 x 2 grid - 4x")).toBeInTheDocument();

    // 100 columns of 8 pixels are wider than the box at any scale above one.
    type(COLUMNS_FORCED, "100");
    expect(screen.getByText("100 x 2 grid")).toBeInTheDocument();

    // 32 columns are 256 pixels: three times fits in the 784 there are, four times does not.
    type(COLUMNS_FORCED, "32");
    expect(screen.getByText("32 x 2 grid - 3x")).toBeInTheDocument();
  });

  it("has nothing to take on when no cell fits", async () => {
    await openSheet();

    type(OFFSET_X, "100");

    expect(screen.getByText("No characters detected")).toBeInTheDocument();
    expect(screen.getByText("Preview (0 characters)")).toBeInTheDocument();
    expect(nextButton()).toBeDisabled();
  });

  it("comes from the file when the file is one of this tool's own exports, and says so", async () => {
    await openSheet({ ...getDefaultImageImportOptions(), charWidth: 4 });

    expect(screen.getByText(/Grid read from this PNG's own export settings/)).toBeInTheDocument();
    expect(field(CHAR_WIDTH).value).toBe("4");
    expect(screen.getByText("6 × 2")).toBeInTheDocument();
  });

  it("is let go with the image", async () => {
    await openSheet();

    fireEvent.click(screen.getByRole("button", { name: "Change Image" }));

    expect(screen.getByText("Upload Image")).toBeInTheDocument();
    expect(screen.queryByText("Grid Settings")).not.toBeInTheDocument();
  });
});

describe("what the overlay marks on the sheet", () => {
  const ORDERS = [
    "→ ↓ Left to right, top to bottom",
    "← ↓ Right to left, top to bottom",
    "→ ↑ Left to right, bottom to top",
    "← ↑ Right to left, bottom to top",
    "↓ → Top to bottom, left to right",
    "↓ ← Top to bottom, right to left",
    "↑ → Bottom to top, left to right",
    "↑ ← Bottom to top, right to left",
  ];

  // The characters are read in the chosen order, and each is drawn back over
  // the cell it came from. A mapping that disagreed with the parser would
  // paint one cell's ink over another.
  it.each(ORDERS)("is the ink, where it is, read %s", async (order) => {
    await openSheet();

    fireEvent.click(screen.getByRole("button", { name: "Order in which characters are read from the image" }));
    fireEvent.click(screen.getByRole("option", { name: order }));

    expect(marked()).toEqual(inkOfSheet());
    expect(outlined()).toHaveLength(6);
  });

  it("is everything but the ink once the colors are inverted", async () => {
    await openSheet();

    fireEvent.click(screen.getByRole("switch"));

    const ink = new Set(inkOfSheet());
    expect(marked()).toHaveLength(WIDTH * HEIGHT - ink.size);
    expect(marked().some((point) => ink.has(point))).toBe(false);
  });

  it("is nothing when the threshold lets no pixel count as dark", async () => {
    await openSheet();

    type(THRESHOLD, "0");

    expect(marked()).toEqual([]);
  });

  it("has its alignment lines through the grid line offset", async () => {
    await openSheet();
    const lines = () =>
      [...document.querySelectorAll('line[stroke^="rgba(0, 255, 255"]')].map((line) => `${line.getAttribute("x1")},${line.getAttribute("y1")}`);
    expect(lines()).toEqual(["0,0", "0,0"]);

    type(GRID_LINE_X, "5");
    type(GRID_LINE_Y, "9");

    // One line across at y = 9 and one down at x = 5; the next of each is off the sheet.
    expect(lines()).toEqual(["0,9", "5,0"]);
  });
});

describe("picking from the sheet", () => {
  it("takes the offset from one click", async () => {
    await openSheet();

    pick("offset");
    expect(screen.getByText("Setting Offset")).toBeInTheDocument();
    expect(screen.getByText("Click on the top-left corner of the first character")).toBeInTheDocument();
    expect(screen.getByText("— Click to pick point")).toBeInTheDocument();

    clickSheet(8, 8);

    expect(field(OFFSET_X).value).toBe("8");
    expect(field(OFFSET_Y).value).toBe("8");
    expect(screen.queryByText("Setting Offset")).not.toBeInTheDocument();
    expect(screen.getByText("2 × 1")).toBeInTheDocument();
  });

  it("takes the pixel size from two corners of one pixel", async () => {
    await openSheet();

    pick("pixelSize");
    expect(screen.getByText("Setting Pixel Size (1/2)")).toBeInTheDocument();
    expect(screen.getByText("Click on the top-left corner of a pixel")).toBeInTheDocument();

    clickSheet(2, 3);
    expect(screen.getByText("Setting Pixel Size (2/2)")).toBeInTheDocument();
    expect(screen.getByText("Click on the bottom-right corner of the same pixel")).toBeInTheDocument();
    expect(screen.getByText("First point: (2, 3)")).toBeInTheDocument();
    // The first corner is shown on the sheet while the second is awaited.
    const point = document.querySelector('circle[fill="#00ff00"]')!;
    expect([point.getAttribute("cx"), point.getAttribute("cy")]).toEqual(["2", "3"]);

    clickSheet(4, 7);
    expect(field(PIXEL_WIDTH).value).toBe("2");
    expect(field(PIXEL_HEIGHT).value).toBe("4");
    expect(document.querySelector('circle[fill="#00ff00"]')).toBeNull();
  });

  it("never takes a pixel of no size", async () => {
    await openSheet();

    pick("pixelSize");
    clickSheet(5, 5);
    clickSheet(5, 5);

    expect(field(PIXEL_WIDTH).value).toBe("1");
    expect(field(PIXEL_HEIGHT).value).toBe("1");
  });

  it("takes the gap from two pairs of points, one across and one down", async () => {
    await openSheet();

    pick("gap");
    expect(screen.getByText("Setting Gap (1/4)")).toBeInTheDocument();
    expect(screen.getByText("Click on a point at the right edge of a character")).toBeInTheDocument();
    clickSheet(7, 0);
    expect(screen.getByText("Setting Gap (2/4)")).toBeInTheDocument();
    expect(screen.getByText("Click on the corresponding point at the left edge of the next character")).toBeInTheDocument();
    clickSheet(10, 0);
    expect(screen.getByText("Setting Gap (3/4)")).toBeInTheDocument();
    expect(screen.getByText("Click on a point at the bottom edge of a character")).toBeInTheDocument();
    clickSheet(0, 7);
    expect(screen.getByText("Setting Gap (4/4)")).toBeInTheDocument();
    expect(screen.getByText("Click on the corresponding point at the top edge of the character below")).toBeInTheDocument();
    expect(document.querySelectorAll('circle[fill="#00ff00"]')).toHaveLength(3);
    clickSheet(0, 12);

    expect(field(GAP_X).value).toBe("3");
    expect(field(GAP_Y).value).toBe("5");
    expect(screen.queryByText(/Setting Gap/)).not.toBeInTheDocument();
  });

  it("takes the grid line offset from one click, and leaves the grid that is read alone", async () => {
    await openSheet();

    pick("gridLine");
    expect(screen.getByText("Setting Grid Line Offset")).toBeInTheDocument();
    expect(screen.getByText("Click where the first grid line intersection should appear")).toBeInTheDocument();
    clickSheet(5, 9);

    expect(field(GRID_LINE_X).value).toBe("5");
    expect(field(GRID_LINE_Y).value).toBe("9");
    expect(field(OFFSET_X).value).toBe("0");
    expect(screen.getByText("3 × 2")).toBeInTheDocument();
  });

  it("changes nothing when it is cancelled, or when no pick is under way", async () => {
    await openSheet();

    clickSheet(8, 8);
    expect(field(OFFSET_X).value).toBe("0");

    pick("gap");
    clickSheet(7, 0);
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(screen.queryByText(/Setting Gap/)).not.toBeInTheDocument();
    expect(screen.queryByText("— Click to pick point")).not.toBeInTheDocument();

    clickSheet(10, 0);
    expect(field(GAP_X).value).toBe("0");
    expect(field(GAP_Y).value).toBe("0");
    expect(document.querySelector('circle[fill="#00ff00"]')).toBeNull();
  });
});
