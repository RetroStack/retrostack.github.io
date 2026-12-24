/**
 * The order a sheet's cells are read in: the eight reading orders, as the
 * parser applies them and as `gridIndexFor` and `gridCellAt` state them.
 */
import {
  getDefaultImageImportOptions,
  gridCellAt,
  gridIndexFor,
  parseImageToCharacters,
  type ReadingOrder,
} from "@/tools/character-editor/lib/import/imageImport";

const COLUMNS = 3;
const ROWS = 2;
const CELL = 8;

/**
 * The cells of a 3 x 2 sheet, numbered along the rows from the top left, in
 * the order each reading order visits them:
 *
 *     0 1 2
 *     3 4 5
 */
const VISITED: Record<ReadingOrder, number[]> = {
  "ltr-ttb": [0, 1, 2, 3, 4, 5],
  "rtl-ttb": [2, 1, 0, 5, 4, 3],
  "ltr-btt": [3, 4, 5, 0, 1, 2],
  "rtl-btt": [5, 4, 3, 2, 1, 0],
  "ttb-ltr": [0, 3, 1, 4, 2, 5],
  "ttb-rtl": [2, 5, 1, 4, 0, 3],
  "btt-ltr": [3, 0, 4, 1, 5, 2],
  "btt-rtl": [5, 2, 4, 1, 3, 0],
};
const ORDERS = Object.keys(VISITED) as ReadingOrder[];

/** A white sheet on which cell k carries k + 1 black pixels, so a character says which cell it came from. */
function sheet(): ImageData {
  const width = COLUMNS * CELL;
  const height = ROWS * CELL;
  const data = new Uint8ClampedArray(width * height * 4).fill(255);
  for (let cell = 0; cell < COLUMNS * ROWS; cell++) {
    const left = (cell % COLUMNS) * CELL;
    const top = Math.floor(cell / COLUMNS) * CELL;
    for (let i = 0; i <= cell; i++) data.set([0, 0, 0, 255], (top * width + left + i) * 4);
  }
  return { data, width, height, colorSpace: "srgb" } as ImageData;
}

/** The cell each parsed character came from, read off its ink. */
const cellsOf = (readingOrder: ReadingOrder, maxCharacters = 256) =>
  parseImageToCharacters(sheet(), { ...getDefaultImageImportOptions(), readingOrder, maxCharacters }).characters.map(
    (character) => character.pixels.flat().filter(Boolean).length - 1,
  );

describe("parseImageToCharacters", () => {
  it.each(ORDERS)("reads the cells in %s order", (order) => {
    expect(cellsOf(order)).toEqual(VISITED[order]);
  });

  it.each(ORDERS)("stops at the character limit, having read the first of them in %s order", (order) => {
    expect(cellsOf(order, 4)).toEqual(VISITED[order].slice(0, 4));
  });

  it("reads none when the limit is nought", () => {
    expect(cellsOf("rtl-btt", 0)).toEqual([]);
  });
});

describe("gridIndexFor", () => {
  it.each(ORDERS)("says when each cell is read in %s order", (order) => {
    const when: number[] = [];
    for (let row = 0; row < ROWS; row++) {
      for (let col = 0; col < COLUMNS; col++) when.push(gridIndexFor(order, row, col, ROWS, COLUMNS));
    }

    expect(when).toEqual(VISITED[order].map((_, cell) => VISITED[order].indexOf(cell)));
  });
});

describe("gridCellAt", () => {
  it.each(ORDERS)("says which cell is read when in %s order", (order) => {
    const cells = VISITED[order].map((_, index) => gridCellAt(order, index, ROWS, COLUMNS));

    expect(cells.map(({ row, col }) => row * COLUMNS + col)).toEqual(VISITED[order]);
  });

  it.each([
    [1, 1],
    [1, 5],
    [5, 1],
    [2, 3],
    [4, 4],
    [3, 7],
  ])("undoes gridIndexFor on a grid of %i rows by %i columns, in every order", (rows, columns) => {
    for (const order of ORDERS) {
      const seen = new Set<number>();
      for (let row = 0; row < rows; row++) {
        for (let col = 0; col < columns; col++) {
          const index = gridIndexFor(order, row, col, rows, columns);
          seen.add(index);
          expect(gridCellAt(order, index, rows, columns)).toEqual({ row, col });
        }
      }
      // Every place in the reading is taken by exactly one cell.
      expect([...seen].sort((a, b) => a - b)).toEqual(Array.from({ length: rows * columns }, (_, i) => i));
    }
  });
});
