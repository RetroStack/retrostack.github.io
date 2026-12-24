/**
 * The image importer's sheet as it is shown, and the scale of its preview.
 */
jest.mock("@/tools/character-editor/lib/import/imageImport", () => ({
  ...jest.requireActual("@/tools/character-editor/lib/import/imageImport"),
  // Turning an image is a canvas's work, which jsdom has none of: the turned image is given.
  rotateImageData: jest.fn(),
}));

import { rotateImageData } from "@/tools/character-editor/lib/import/imageImport";
import { previewFit, rotatedPreview } from "@/tools/character-editor/lib/import/imagePreview";

const image = (width: number, height: number) =>
  ({ data: new Uint8ClampedArray(width * height * 4), width, height, colorSpace: "srgb" }) as ImageData;

describe("rotatedPreview", () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it("is the file as it came while the sheet is not turned", () => {
    const sheet = image(24, 16);

    expect(rotatedPreview(sheet, 0, "blob:sheet")).toEqual({ imageData: sheet, url: "blob:sheet" });
    expect(rotateImageData).not.toHaveBeenCalled();
  });

  it("is nothing while there is no sheet", () => {
    expect(rotatedPreview(null, 1.5, null)).toEqual({ imageData: null, url: null });
  });

  it("is the turned sheet, with a picture of it, once it is turned", () => {
    // A canvas that says what size it was when asked for its picture.
    const putImageData = jest.fn();
    jest.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue({ putImageData } as unknown as CanvasRenderingContext2D);
    jest.spyOn(HTMLCanvasElement.prototype, "toDataURL").mockImplementation(function (this: HTMLCanvasElement) {
      return `data:image/png;of=${this.width}x${this.height}`;
    });
    const sheet = image(24, 16);
    const turned = image(26, 18);
    jest.mocked(rotateImageData).mockReturnValue(turned);

    const shown = rotatedPreview(sheet, 1.5, "blob:sheet");

    expect(rotateImageData).toHaveBeenCalledWith(sheet, 1.5);
    expect(putImageData).toHaveBeenCalledWith(turned, 0, 0);
    expect(shown).toEqual({ imageData: turned, url: "data:image/png;of=26x18" });
  });

  it("stays the file as it came where there is no canvas to draw the turned sheet on", () => {
    jest.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(null);
    const sheet = image(24, 16);
    jest.mocked(rotateImageData).mockReturnValue(image(26, 18));

    expect(rotatedPreview(sheet, 1.5, "blob:sheet")).toEqual({ imageData: sheet, url: "blob:sheet" });
  });
});

describe("previewFit", () => {
  const parsed = (columns: number, rows: number) => ({ characters: [{ pixels: [[true]] }], columns, rows });
  const BOX = { width: 800, height: 600 };

  it("leaves sixteen pixels of the box clear", () => {
    expect(previewFit(BOX, parsed(3, 2), 8, 8)).toMatchObject({ maxWidth: 784, maxHeight: 584 });
  });

  it("is never more than four times", () => {
    expect(previewFit(BOX, parsed(3, 2), 8, 8).scale).toBe(4);
  });

  it("is the largest whole scale at which both the width and the height fit", () => {
    // 256 pixels wide: three times is 768 of the 784 there are.
    expect(previewFit(BOX, parsed(32, 2), 8, 8).scale).toBe(3);
    // 16 rows of 16 are 256 high, of 584: twice. The width would have allowed four times.
    expect(previewFit(BOX, parsed(2, 16), 8, 16).scale).toBe(2);
  });

  it("is never less than once, however large the grid", () => {
    expect(previewFit(BOX, parsed(100, 2), 8, 8).scale).toBe(1);
  });

  it("is twice while nothing has been parsed", () => {
    expect(previewFit(BOX, null, 8, 8)).toEqual({ scale: 2, maxWidth: 784, maxHeight: 584 });
    expect(previewFit(BOX, { characters: [], columns: 0, rows: 0 }, 8, 8).scale).toBe(2);
  });

  it("takes a box not yet measured to be 400 by 500", () => {
    expect(previewFit({ width: 0, height: 0 }, parsed(3, 2), 8, 8)).toEqual({ scale: 4, maxWidth: 384, maxHeight: 484 });
    // 64 columns of 8 are 512 wide: more than the 384 assumed.
    expect(previewFit({ width: 0, height: 0 }, parsed(64, 2), 8, 8).scale).toBe(1);
  });
});
