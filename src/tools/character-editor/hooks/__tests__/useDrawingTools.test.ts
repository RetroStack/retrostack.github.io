import { act, fireEvent, renderHook } from "@testing-library/react";
import { useDrawingTools } from "@/tools/character-editor/hooks/useDrawingTools";
import type { DrawingTool } from "@/core/lib/drawing/types";
import type { Character } from "@/core/lib/rom/types";
import { createMockCharacter } from "@/tools/character-editor/lib/__tests__/testUtils";

/**
 * The seven drawing tools, the selection, and the batching that decides how
 * much of a drag lands in one undo step. 768 lines and 255 statements, and it
 * was the largest hook in the tool with no test at all.
 *
 * It takes only callbacks - `getCharacter`, `updateCharacter`, `startBatch`,
 * `endBatch` - so it needs no DOM, no canvas and no storage. It is driven here
 * as a state machine over a single mutable character, and what is asserted is
 * the **resulting pixel set**, not which helper was called: a test that says
 * "drawLine was invoked" would pass just as happily if the line came out
 * diagonal.
 */

const SIZE = 8;

/** A mutable one-character model plus a record of the batches opened. */
function editorModel(initial?: Character) {
  let character = initial ?? createMockCharacter(SIZE, SIZE, "empty");
  const batches: Array<string | undefined> = [];
  let open = 0;
  let updates = 0;
  return {
    get character() {
      return character;
    },
    /** How many times the character was replaced: each is a step to undo. */
    get updates() {
      return updates;
    },
    batches,
    get openBatches() {
      return open;
    },
    options: {
      getCharacter: () => character,
      updateCharacter: (next: Character) => {
        character = next;
        updates++;
      },
      startBatch: () => {
        open++;
      },
      endBatch: (label?: string) => {
        open--;
        batches.push(label);
      },
    },
  };
}

/** The set of lit pixels, as `row,col` strings, so order does not matter. */
function litPixels(character: Character): Set<string> {
  const lit = new Set<string>();
  character.pixels.forEach((row, r) =>
    row.forEach((on, c) => {
      if (on) lit.add(`${r},${c}`);
    })
  );
  return lit;
}

function countLit(character: Character): number {
  return litPixels(character).size;
}

/** Renders the hook against a fresh model and returns both. */
function setup(initial?: Character) {
  const model = editorModel(initial);
  const { result } = renderHook(() => useDrawingTools(model.options));
  return { model, result };
}

type HookResult = { current: ReturnType<typeof useDrawingTools> };

function withTool(result: HookResult, tool: DrawingTool) {
  act(() => {
    result.current.setTool(tool);
  });
}

/**
 * Each pointer event gets its own act().
 *
 * The shape and selection paths key off React state - `isDrawingShape`,
 * `selection`, `pendingMove` - rather than refs, so two events batched into one
 * act() would leave the second reading the state from before the first. The
 * pencil and brush survive that (they use refs), which is exactly what makes
 * the mistake easy to miss.
 */
function down(result: HookResult, row: number, col: number, isRightClick?: boolean) {
  act(() => {
    result.current.handlePointerDown(row, col, isRightClick);
  });
}

function move(result: HookResult, row: number, col: number) {
  act(() => {
    result.current.handlePointerMove(row, col);
  });
}

function up(result: HookResult) {
  act(() => {
    result.current.handlePointerUp();
  });
}

function leave(result: HookResult) {
  act(() => {
    result.current.handlePointerLeave();
  });
}

describe("useDrawingTools - tool capabilities", () => {
  it("starts on the pencil at brush size one, drawing rather than erasing", () => {
    const { result } = setup();
    expect(result.current.state).toMatchObject({
      tool: "pencil",
      brushSize: 1,
      drawValue: true,
      fillMode: "outline",
    });
  });

  it.each<[DrawingTool, boolean]>([
    ["pencil", false],
    ["brush", false],
    ["line", true],
    ["rectangle", true],
    ["ellipse", true],
    ["fill", false],
    ["select", false],
  ])("treats %s as a shape tool: %s", (tool, isShape) => {
    const { result } = setup();
    expect(result.current.isShapeTool(tool)).toBe(isShape);
  });

  it.each<[DrawingTool, boolean]>([
    ["pencil", false],
    ["brush", true],
    ["line", true],
    ["rectangle", true],
    ["ellipse", true],
    ["fill", false],
    ["select", false],
  ])("reports brush-size support for %s as %s", (tool, supported) => {
    const { result } = setup();
    expect(result.current.supportsBrushSize(tool)).toBe(supported);
  });

  it.each<[DrawingTool, boolean]>([
    ["rectangle", true],
    ["ellipse", true],
    ["line", false],
    ["pencil", false],
  ])("reports fill-mode support for %s as %s", (tool, supported) => {
    const { result } = setup();
    expect(result.current.supportsFillMode(tool)).toBe(supported);
  });

  it("withholds the draw/erase toggle from the pencil, which always toggles", () => {
    const { result } = setup();
    expect(result.current.supportsDrawModeToggle("pencil")).toBe(false);
    expect(result.current.supportsDrawModeToggle("select")).toBe(false);
    expect(result.current.supportsDrawModeToggle("brush")).toBe(true);
  });

  it("falls back to the current tool when none is named", () => {
    const { result } = setup();
    withTool(result, "rectangle");
    expect(result.current.supportsFillMode()).toBe(true);
    expect(result.current.isShapeTool()).toBe(true);
  });
});

describe("useDrawingTools - the pencil", () => {
  it("lights a pixel on click", () => {
    const { model, result } = setup();
    down(result, 2, 3);
    up(result);
    expect(litPixels(model.character)).toEqual(new Set(["2,3"]));
  });

  it("toggles a lit pixel off rather than lighting it again", () => {
    // The pencil is a toggle; the draw/erase mode does not apply to it.
    const { model, result } = setup(createMockCharacter(SIZE, SIZE, "filled"));
    down(result, 2, 3);
    up(result);
    expect(model.character.pixels[2][3]).toBe(false);
  });

  it("keeps the whole drag on the value chosen at the first pixel", () => {
    // Otherwise dragging across a mixed area would toggle each pixel
    // individually and leave a dotted line.
    const mixed = createMockCharacter(SIZE, SIZE, "empty");
    mixed.pixels[0][1] = true;
    const { model, result } = setup(mixed);
    down(result, 0, 0);
    move(result, 0, 1);
    move(result, 0, 2);
    up(result);
    expect(litPixels(model.character)).toEqual(new Set(["0,0", "0,1", "0,2"]));
  });

  it("draws every pixel the pointer passes through", () => {
    const { model, result } = setup();
    down(result, 1, 1);
    move(result, 1, 2);
    move(result, 1, 3);
    up(result);
    expect(litPixels(model.character)).toEqual(new Set(["1,1", "1,2", "1,3"]));
  });

  it("ignores a move that stays on the same pixel", () => {
    const { model, result } = setup(createMockCharacter(SIZE, SIZE, "empty"));
    down(result, 4, 4);
    move(result, 4, 4);
    up(result);
    expect(countLit(model.character)).toBe(1);
  });
});

describe("useDrawingTools - batching", () => {
  it("opens exactly one batch for a whole drag, however long", () => {
    // This is the history-entry count. Twenty entries for one stroke is the
    // shape of the deep-clone performance defect in the plan's follow-ups;
    // one entry per stroke is the contract that keeps undo usable.
    const { model, result } = setup();
    down(result, 0, 0);
    for (let col = 1; col < 8; col++) move(result, 0, col);
    up(result);
    expect(model.batches).toEqual(["Draw"]);
    expect(model.openBatches).toBe(0);
  });

  it("labels the batch so the history slider can name it", () => {
    const { model, result } = setup();
    down(result, 0, 0);
    up(result);
    expect(model.batches).toEqual(["Draw"]);
  });

  it("closes the batch when the pointer leaves the canvas mid-stroke", () => {
    // Otherwise the batch stays open and the next stroke joins it.
    const { model, result } = setup();
    down(result, 0, 0);
    leave(result);
    expect(model.openBatches).toBe(0);
    expect(model.batches).toEqual(["Draw"]);
  });

  it("opens no batch for the flood fill, which is a single instant edit", () => {
    const { model, result } = setup();
    withTool(result, "fill");
    down(result, 0, 0);
    up(result);
    expect(model.batches).toEqual([]);
  });

  it("opens no batch for a shape, which is applied once on release", () => {
    const { model, result } = setup();
    withTool(result, "line");
    down(result, 0, 0);
    move(result, 0, 3);
    up(result);
    expect(model.batches).toEqual([]);
  });
});

describe("useDrawingTools - the brush", () => {
  it("paints a block the width of the brush", () => {
    const { model, result } = setup();
    withTool(result, "brush");
    act(() => {
      result.current.setBrushSize(3);
    });
    down(result, 3, 3);
    up(result);
    // A 3-wide brush centred on (3,3) covers rows 2-4 and columns 2-4.
    expect(countLit(model.character)).toBe(9);
    expect(model.character.pixels[2][2]).toBe(true);
    expect(model.character.pixels[4][4]).toBe(true);
  });

  it("paints a single pixel at brush size one", () => {
    const { model, result } = setup();
    withTool(result, "brush");
    down(result, 3, 3);
    up(result);
    expect(countLit(model.character)).toBe(1);
  });

  it("erases instead of drawing when the draw mode is off", () => {
    const { model, result } = setup(createMockCharacter(SIZE, SIZE, "filled"));
    withTool(result, "brush");
    act(() => {
      result.current.toggleDrawMode();
    });
    down(result, 3, 3);
    up(result);
    expect(model.character.pixels[3][3]).toBe(false);
  });

  it("inverts the draw mode on a right-click", () => {
    // Right-drag erases while left-drag draws, without changing the mode.
    const { model, result } = setup(createMockCharacter(SIZE, SIZE, "filled"));
    withTool(result, "brush");
    down(result, 3, 3, true);
    up(result);
    expect(model.character.pixels[3][3]).toBe(false);
  });

  it("sets the draw mode explicitly", () => {
    const { result } = setup();
    act(() => {
      result.current.setDrawValue(false);
    });
    expect(result.current.state.drawValue).toBe(false);
  });
});

describe("useDrawingTools - shapes", () => {
  it("draws a line only on release, not while dragging", () => {
    const { model, result } = setup();
    withTool(result, "line");
    down(result, 0, 0);
    move(result, 0, 4);
    expect(countLit(model.character)).toBe(0);
    up(result);
    expect(countLit(model.character)).toBeGreaterThan(0);
  });

  it("draws a straight horizontal line between its endpoints", () => {
    const { model, result } = setup();
    withTool(result, "line");
    down(result, 2, 1);
    move(result, 2, 5);
    up(result);
    expect(litPixels(model.character)).toEqual(
      new Set(["2,1", "2,2", "2,3", "2,4", "2,5"])
    );
  });

  it("snaps a line to 45 degrees while shift is held", () => {
    const { model, result } = setup();
    withTool(result, "line");
    act(() => {
      result.current.setShiftHeld(true);
    });
    // A shallow drag snaps to the horizontal rather than ending at (1,5):
    // atan2(1,5) is 11 degrees, which rounds to 0.
    down(result, 0, 0);
    move(result, 1, 5);
    up(result);
    const rows = [...litPixels(model.character)].map((key) => Number(key.split(",")[0]));
    expect(new Set(rows).size).toBe(1);
  });

  it("draws a rectangle outline, leaving the middle clear", () => {
    const { model, result } = setup();
    withTool(result, "rectangle");
    down(result, 1, 1);
    move(result, 4, 4);
    up(result);
    expect(model.character.pixels[1][1]).toBe(true);
    expect(model.character.pixels[4][4]).toBe(true);
    expect(model.character.pixels[2][2]).toBe(false);
  });

  it("fills a rectangle when the fill mode says so", () => {
    const { model, result } = setup();
    withTool(result, "rectangle");
    act(() => {
      result.current.setFillMode("filled");
    });
    down(result, 1, 1);
    move(result, 4, 4);
    up(result);
    expect(model.character.pixels[2][2]).toBe(true);
    expect(countLit(model.character)).toBe(16);
  });

  it("constrains a rectangle to a square while shift is held", () => {
    const { model, result } = setup();
    withTool(result, "rectangle");
    act(() => {
      result.current.setShiftHeld(true);
    });
    down(result, 0, 0);
    move(result, 2, 6);
    up(result);
    const keys = [...litPixels(model.character)];
    const rows = keys.map((k) => Number(k.split(",")[0]));
    const cols = keys.map((k) => Number(k.split(",")[1]));
    expect(Math.max(...rows) - Math.min(...rows)).toBe(Math.max(...cols) - Math.min(...cols));
  });

  it("draws an ellipse", () => {
    const { model, result } = setup();
    withTool(result, "ellipse");
    down(result, 1, 1);
    move(result, 5, 5);
    up(result);
    expect(countLit(model.character)).toBeGreaterThan(0);
    // An outline ellipse leaves its centre clear.
    expect(model.character.pixels[3][3]).toBe(false);
  });

  it("previews the shape while it is being dragged", () => {
    const { result } = setup();
    withTool(result, "line");
    down(result, 0, 0);
    move(result, 0, 4);
    expect(result.current.getPreview().length).toBeGreaterThan(0);
  });

  it("previews nothing before a shape is started", () => {
    const { result } = setup();
    withTool(result, "line");
    expect(result.current.getPreview()).toEqual([]);
  });

  it("abandons a shape when the pointer leaves the canvas", () => {
    const { model, result } = setup();
    withTool(result, "line");
    down(result, 0, 0);
    move(result, 0, 4);
    leave(result);
    up(result);
    expect(countLit(model.character)).toBe(0);
  });
});

describe("useDrawingTools - the flood fill", () => {
  it("fills the enclosed region on click, without waiting for release", () => {
    const { model, result } = setup();
    withTool(result, "fill");
    down(result, 0, 0);
    expect(countLit(model.character)).toBe(SIZE * SIZE);
  });

  it("clears the region when the draw mode is off", () => {
    const { model, result } = setup(createMockCharacter(SIZE, SIZE, "filled"));
    withTool(result, "fill");
    act(() => {
      result.current.toggleDrawMode();
    });
    down(result, 0, 0);
    expect(countLit(model.character)).toBe(0);
  });

  it("stops at a boundary rather than flooding the whole character", () => {
    const bounded = createMockCharacter(SIZE, SIZE, "empty");
    for (let i = 0; i < SIZE; i++) bounded.pixels[3][i] = true;
    const { model, result } = setup(bounded);
    withTool(result, "fill");
    down(result, 0, 0);
    // Rows 0-2 fill; the line at row 3 stops it; rows 4-7 stay clear.
    expect(model.character.pixels[4][0]).toBe(false);
    expect(model.character.pixels[0][0]).toBe(true);
  });
});

describe("useDrawingTools - selection", () => {
  /** Drags a selection rectangle and returns the hook result. */
  function selectRegion(
    result: { current: ReturnType<typeof useDrawingTools> },
    fromRow: number,
    fromCol: number,
    toRow: number,
    toCol: number
  ) {
    withTool(result, "select");
    down(result, fromRow, fromCol);
    move(result, toRow, toCol);
    up(result);
  }

  it("records a dragged selection", () => {
    const { result } = setup();
    selectRegion(result, 1, 1, 3, 3);
    expect(result.current.hasSelection()).toBe(true);
    expect(result.current.state.selection).toMatchObject({
      startRow: 1,
      startCol: 1,
      endRow: 3,
      endCol: 3,
    });
  });

  it("reports which points fall inside the selection", () => {
    const { result } = setup();
    selectRegion(result, 1, 1, 3, 3);
    expect(result.current.isPointInSelection(2, 2)).toBe(true);
    expect(result.current.isPointInSelection(5, 5)).toBe(false);
  });

  it("reports nothing inside a selection that does not exist", () => {
    const { result } = setup();
    expect(result.current.isPointInSelection(2, 2)).toBe(false);
  });

  it("does not draw while selecting", () => {
    const { model, result } = setup();
    selectRegion(result, 1, 1, 3, 3);
    expect(countLit(model.character)).toBe(0);
  });

  it("deletes the pixels inside the selection and nothing outside it", () => {
    const { model, result } = setup(createMockCharacter(SIZE, SIZE, "filled"));
    selectRegion(result, 1, 1, 2, 2);
    act(() => {
      result.current.deleteSelection();
    });
    expect(model.character.pixels[1][1]).toBe(false);
    expect(model.character.pixels[2][2]).toBe(false);
    expect(model.character.pixels[0][0]).toBe(true);
    expect(model.character.pixels[3][3]).toBe(true);
  });

  it("copies without changing the character", () => {
    const { model, result } = setup(createMockCharacter(SIZE, SIZE, "filled"));
    selectRegion(result, 1, 1, 2, 2);
    act(() => {
      result.current.copyToClipboard();
    });
    expect(result.current.hasClipboard()).toBe(true);
    expect(countLit(model.character)).toBe(SIZE * SIZE);
  });

  it("cuts by copying and then clearing", () => {
    const { model, result } = setup(createMockCharacter(SIZE, SIZE, "filled"));
    selectRegion(result, 1, 1, 2, 2);
    act(() => {
      result.current.cutSelection();
    });
    expect(result.current.hasClipboard()).toBe(true);
    expect(model.character.pixels[1][1]).toBe(false);
    expect(model.character.pixels[0][0]).toBe(true);
  });

  it("pastes the copied block at the current selection's top-left", () => {
    const source = createMockCharacter(SIZE, SIZE, "empty");
    source.pixels[0][0] = true;
    source.pixels[1][1] = true;
    const { model, result } = setup(source);
    selectRegion(result, 0, 0, 1, 1);
    act(() => {
      result.current.copyToClipboard();
    });
    selectRegion(result, 4, 4, 5, 5);
    act(() => {
      result.current.pasteFromClipboard();
    });
    expect(model.character.pixels[4][4]).toBe(true);
    expect(model.character.pixels[5][5]).toBe(true);
    // The source is untouched: paste copies, it does not move.
    expect(model.character.pixels[0][0]).toBe(true);
  });

  it("moves the selection to cover what was just pasted", () => {
    const source = createMockCharacter(SIZE, SIZE, "empty");
    source.pixels[0][0] = true;
    const { result } = setup(source);
    selectRegion(result, 0, 0, 1, 1);
    act(() => {
      result.current.copyToClipboard();
    });
    selectRegion(result, 4, 4, 5, 5);
    act(() => {
      result.current.pasteFromClipboard();
    });
    expect(result.current.state.selection).toMatchObject({ startRow: 4, startCol: 4 });
  });

  it("pastes at the origin when nothing is selected", () => {
    const source = createMockCharacter(SIZE, SIZE, "empty");
    source.pixels[3][3] = true;
    const { model, result } = setup(source);
    selectRegion(result, 3, 3, 3, 3);
    act(() => {
      result.current.copyToClipboard();
      result.current.cancelSelection();
    });
    act(() => {
      result.current.pasteFromClipboard();
    });
    expect(model.character.pixels[0][0]).toBe(true);
  });

  it("does nothing on paste with an empty clipboard", () => {
    const { model, result } = setup();
    withTool(result, "select");
    act(() => {
      result.current.pasteFromClipboard();
    });
    expect(countLit(model.character)).toBe(0);
  });

  it("ignores copy and delete when nothing is selected", () => {
    const { model, result } = setup(createMockCharacter(SIZE, SIZE, "filled"));
    withTool(result, "select");
    act(() => {
      result.current.copyToClipboard();
      result.current.deleteSelection();
    });
    expect(result.current.hasClipboard()).toBe(false);
    expect(countLit(model.character)).toBe(SIZE * SIZE);
  });

  it("cancels a selection", () => {
    const { result } = setup();
    selectRegion(result, 1, 1, 3, 3);
    act(() => {
      result.current.cancelSelection();
    });
    expect(result.current.hasSelection()).toBe(false);
  });

  it("drops an incomplete selection when the pointer leaves mid-drag", () => {
    const { result } = setup();
    withTool(result, "select");
    down(result, 1, 1);
    move(result, 3, 3);
    leave(result);
    expect(result.current.hasSelection()).toBe(false);
  });

  it("keeps a finished selection when the pointer leaves afterwards", () => {
    const { result } = setup();
    selectRegion(result, 1, 1, 3, 3);
    leave(result);
    expect(result.current.hasSelection()).toBe(true);
  });

  it("outlines the selection as a preview", () => {
    const { result } = setup();
    selectRegion(result, 1, 1, 3, 3);
    expect(result.current.getPreview().length).toBeGreaterThan(0);
  });

  it("clears the selection when switching to another tool", () => {
    const { result } = setup();
    selectRegion(result, 1, 1, 3, 3);
    withTool(result, "pencil");
    expect(result.current.hasSelection()).toBe(false);
  });
});

describe("useDrawingTools - moving a selection", () => {
  function selectAndGrab(
    result: { current: ReturnType<typeof useDrawingTools> },
    initial: Character
  ) {
    withTool(result, "select");
    down(result, 0, 0);
    move(result, 1, 1);
    up(result);
    // Press inside the selection to begin a move.
    down(result, 0, 0);
    move(result, 2, 2);
    return initial;
  }

  it("previews the move without changing the character until it is committed", () => {
    const source = createMockCharacter(SIZE, SIZE, "empty");
    source.pixels[0][0] = true;
    const { model, result } = setup(source);
    selectAndGrab(result, source);
    expect(model.character.pixels[0][0]).toBe(true);
    expect(result.current.getSelectionMovePreview()).not.toBeNull();
  });

  it("applies the move on commit", () => {
    const source = createMockCharacter(SIZE, SIZE, "empty");
    source.pixels[0][0] = true;
    const { model, result } = setup(source);
    selectAndGrab(result, source);
    act(() => {
      result.current.commitMove();
    });
    expect(model.character.pixels[2][2]).toBe(true);
    expect(model.character.pixels[0][0]).toBe(false);
  });

  it("restores the original character on cancel", () => {
    const source = createMockCharacter(SIZE, SIZE, "empty");
    source.pixels[0][0] = true;
    const { model, result } = setup(source);
    selectAndGrab(result, source);
    act(() => {
      result.current.cancelMove();
    });
    expect(model.character.pixels[0][0]).toBe(true);
    expect(model.character.pixels[2][2]).toBe(false);
  });

  it("commits a pending move when the tool changes", () => {
    // Switching tools mid-move must not silently discard it.
    const source = createMockCharacter(SIZE, SIZE, "empty");
    source.pixels[0][0] = true;
    const { model, result } = setup(source);
    selectAndGrab(result, source);
    withTool(result, "pencil");
    expect(model.character.pixels[2][2]).toBe(true);
  });

  it("reports no move preview when nothing is being moved", () => {
    const { result } = setup();
    expect(result.current.getSelectionMovePreview()).toBeNull();
  });

  describe("when another character is shown before the move is committed", () => {
    /**
     * The editor shows one character of a set at a time. A move is a preview
     * until it is committed, and the page commits it when the user goes to
     * another character - by which time "the current character" is the other
     * one. The move was written there: A's pixels over B, and A unchanged.
     */
    function twoCharacters() {
      const a = createMockCharacter(SIZE, SIZE, "empty");
      a.pixels[0][0] = true;
      const b = createMockCharacter(SIZE, SIZE, "empty");
      b.pixels[7][7] = true;
      const characters = [a, b];
      let shown = 0;
      const { result } = renderHook(() =>
        useDrawingTools({
          getCharacter: () => characters[shown],
          getCharacterIndex: () => shown,
          // As the page does: the character the tools name, else the one on screen.
          updateCharacter: (next, index) => {
            characters[index ?? shown] = next;
          },
        }),
      );
      return {
        result,
        characters,
        show(index: number) {
          shown = index;
        },
      };
    }

    it("commits the move to the character it was made on", () => {
      const { result, characters, show } = twoCharacters();
      selectAndGrab(result, characters[0]);

      show(1);
      act(() => {
        result.current.commitMove();
      });

      // A has its pixel moved...
      expect(litPixels(characters[0])).toEqual(new Set(["2,2"]));
      // ...and B is as it was.
      expect(litPixels(characters[1])).toEqual(new Set(["7,7"]));
    });

    it("commits it there when the tool changes, too", () => {
      const { result, characters, show } = twoCharacters();
      selectAndGrab(result, characters[0]);

      show(1);
      withTool(result, "pencil");

      expect(litPixels(characters[0])).toEqual(new Set(["2,2"]));
      expect(litPixels(characters[1])).toEqual(new Set(["7,7"]));
    });

    it("cancels without touching the character now on screen", () => {
      const { result, characters, show } = twoCharacters();
      selectAndGrab(result, characters[0]);

      show(1);
      act(() => {
        result.current.cancelMove();
      });

      expect(litPixels(characters[0])).toEqual(new Set(["0,0"]));
      expect(litPixels(characters[1])).toEqual(new Set(["7,7"]));
    });
  });
});

/*
 * The pointer reports where it is, not where it has been. A stroke set the
 * one pixel under each report, so a pencil moved quickly left a row of dots
 * with gaps between them.
 */
describe("a pencil or brush stroke moved faster than a pixel at a time", () => {
  it("joins one report to the next with a line", () => {
    const { model, result } = setup();
    withTool(result, "pencil");

    act(() => result.current.handlePointerDown(0, 0));
    act(() => result.current.handlePointerMove(0, 5));
    act(() => result.current.handlePointerUp());

    expect(litPixels(model.character)).toEqual(new Set(["0,0", "0,1", "0,2", "0,3", "0,4", "0,5"]));
  });

  it("joins them on a slant too, and from each report to the one after", () => {
    const { model, result } = setup();
    withTool(result, "pencil");

    act(() => result.current.handlePointerDown(0, 0));
    act(() => result.current.handlePointerMove(3, 3));
    act(() => result.current.handlePointerMove(3, 6));
    act(() => result.current.handlePointerUp());

    expect(litPixels(model.character)).toEqual(new Set(["0,0", "1,1", "2,2", "3,3", "3,4", "3,5", "3,6"]));
  });

  it("joins a brush's reports at the brush's width", () => {
    const { model, result } = setup();
    withTool(result, "brush");
    act(() => result.current.setBrushSize(2));

    act(() => result.current.handlePointerDown(2, 0));
    act(() => result.current.handlePointerMove(2, 6));
    act(() => result.current.handlePointerUp());

    // No column between the two reports is left bare.
    const columns = new Set([...litPixels(model.character)].map((pixel) => Number(pixel.split(",")[1])));
    for (let col = 0; col <= 6; col++) expect(columns.has(col)).toBe(true);
  });

  it("erases along the line as it draws along it", () => {
    const filled: Character = { pixels: Array.from({ length: 8 }, () => new Array<boolean>(8).fill(true)) };
    const { model, result } = setup(filled);
    withTool(result, "pencil");

    // The stroke takes the opposite of the pixel it starts on: here, off.
    act(() => result.current.handlePointerDown(0, 0));
    act(() => result.current.handlePointerMove(0, 4));
    act(() => result.current.handlePointerUp());

    expect(model.character.pixels[0]).toEqual([false, false, false, false, false, true, true, true]);
  });
});


/*
 * The shape tools' tooltips say "Shift for 45°", "Shift for square" and
 * "Shift for circle", and the hook has always known how to constrain. Nothing
 * told it the key was down: only its tests ever did.
 */
describe("the Shift key", () => {
  const shift = (down: boolean) =>
    act(() => {
      fireEvent[down ? "keyDown" : "keyUp"](window, { key: "Shift", shiftKey: down });
    });
  /** How far the lit pixels reach, down and across. */
  function extent(character: Character) {
    const keys = [...litPixels(character)];
    const rows = keys.map((key) => Number(key.split(",")[0]));
    const cols = keys.map((key) => Number(key.split(",")[1]));
    return { rows: Math.max(...rows) - Math.min(...rows), cols: Math.max(...cols) - Math.min(...cols) };
  }
  /** Drag from the corner to two down and six across: wide, unless something makes it a square of the longer side. */
  function dragWide(result: HookResult) {
    down(result, 0, 0);
    move(result, 2, 6);
    up(result);
  }

  it("makes a rectangle a square while it is down", () => {
    const { model, result } = setup();
    withTool(result, "rectangle");

    shift(true);
    dragWide(result);

    expect(extent(model.character)).toEqual({ rows: 6, cols: 6 });
  });

  it("makes an ellipse a circle, and holds a line to the nearest 45 degrees", () => {
    const ellipse = setup();
    withTool(ellipse.result, "ellipse");
    shift(true);
    dragWide(ellipse.result);
    const round = extent(ellipse.model.character);
    expect(round.rows).toBe(round.cols);

    const line = setup();
    withTool(line.result, "line");
    shift(true);
    down(line.result, 0, 0);
    move(line.result, 1, 5);
    up(line.result);
    // Eleven degrees is nearest to none: the line stays on its row.
    expect(extent(line.model.character)).toEqual({ rows: 0, cols: 5 });
  });

  it("takes hold in the middle of a drag, in what the preview shows and in what is drawn", () => {
    const { model, result } = setup();
    withTool(result, "rectangle");
    down(result, 0, 0);
    move(result, 2, 6);
    const lowest = () => Math.max(...result.current.getPreview().map((point) => point.row));
    expect(lowest()).toBe(2);

    shift(true);

    expect(lowest()).toBe(6);
    up(result);
    expect(extent(model.character)).toEqual({ rows: 6, cols: 6 });
  });

  it("lets go when the key is released", () => {
    const { model, result } = setup();
    withTool(result, "rectangle");
    shift(true);

    shift(false);
    dragWide(result);

    expect(extent(model.character)).toEqual({ rows: 2, cols: 6 });
  });

  // The key-up goes to whichever window has the keyboard by then.
  it("lets go when the window loses the keyboard with the key still down", () => {
    const { model, result } = setup();
    withTool(result, "rectangle");
    shift(true);

    act(() => {
      fireEvent.blur(window);
    });
    dragWide(result);

    expect(extent(model.character)).toEqual({ rows: 2, cols: 6 });
  });

  it("is told by any key pressed with it, and stops listening when the editor is left", () => {
    const { model, result } = setup();
    withTool(result, "rectangle");
    act(() => {
      fireEvent.keyDown(window, { key: "A", shiftKey: true });
    });
    dragWide(result);
    expect(extent(model.character)).toEqual({ rows: 6, cols: 6 });

    const added = jest.spyOn(window, "addEventListener");
    const removed = jest.spyOn(window, "removeEventListener");
    const second = renderHook(() => useDrawingTools(editorModel().options));
    second.unmount();
    const listened = (spy: jest.SpyInstance) => spy.mock.calls.map(([type]) => type as string).filter((type) => ["keydown", "keyup", "blur"].includes(type)).sort();
    expect(listened(added)).toEqual(["blur", "keydown", "keyup"]);
    expect(listened(removed)).toEqual(["blur", "keydown", "keyup"]);
    added.mockRestore();
    removed.mockRestore();
  });
});

/*
 * A selection could be copied, cut, pasted and deleted by key, and by nothing
 * else: the strip above the canvas had one button, Dismiss. Filling and
 * inverting a selection were written in the drawing library and called by
 * nothing at all.
 */
describe("what can be done to the selected pixels", () => {
  /** Select the two-by-two square at the top left. */
  function selectCorner(result: HookResult) {
    withTool(result, "select");
    down(result, 0, 0);
    move(result, 1, 1);
    up(result);
  }
  const corner = (character: Character) => [0, 1].map((row) => [0, 1].map((col) => character.pixels[row]![col]));
  /** A character with one pixel lit in the corner square, and one outside it. */
  const marked = () => {
    const character = createMockCharacter(8, 8, "empty");
    character.pixels[0]![0] = true;
    character.pixels[5]![5] = true;
    return character;
  };

  it("fills them, and nothing outside them", () => {
    const { model, result } = setup(marked());
    selectCorner(result);

    act(() => result.current.fillSelection());

    expect(corner(model.character)).toEqual([[true, true], [true, true]]);
    expect(countLit(model.character)).toBe(5);
  });

  it("inverts them, and nothing outside them", () => {
    const { model, result } = setup(marked());
    selectCorner(result);

    act(() => result.current.invertSelection());

    expect(corner(model.character)).toEqual([[false, true], [true, true]]);
    expect(model.character.pixels[5]![5]).toBe(true);
  });

  // The action was named for clearing the area and let go of the selection instead.
  it("clears them, and keeps them selected", () => {
    const { model, result } = setup(marked());
    selectCorner(result);

    act(() => result.current.clearSelectionArea());

    expect(corner(model.character)).toEqual([[false, false], [false, false]]);
    expect(model.character.pixels[5]![5]).toBe(true);
    expect(result.current.hasSelection()).toBe(true);
  });

  it("makes one change of each, which is one step to undo", () => {
    const { model, result } = setup(marked());
    selectCorner(result);
    const before = model.updates;

    act(() => result.current.fillSelection());
    act(() => result.current.invertSelection());
    act(() => result.current.cutSelection());

    expect(model.updates - before).toBe(3);
  });

  it("does nothing with no pixels selected", () => {
    const { model, result } = setup(marked());
    const before = model.updates;

    act(() => {
      result.current.fillSelection();
      result.current.invertSelection();
      result.current.clearSelectionArea();
    });

    expect(model.updates).toBe(before);
  });
});
