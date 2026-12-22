/**
 * The keys the editor's toolbars show, held against the keys it answers to.
 *
 * The hints were written by hand beside each button and had drifted from the
 * shortcut table: Selection showed S, which shifts the character down;
 * Rectangle showed R, which rotates it; Ellipse showed E, which leaves the
 * editor for the export page; Copy From showed C, which picks the ellipse
 * tool. Selection's own key could never fire at all, being listed after the
 * shift that has the same key.
 */
interface ShownButton {
  label: string;
  shortcut: string | undefined;
  onClick: () => void;
}
const mockButtons: ShownButton[] = [];
jest.mock("@/core/editor/components/ToolbarButton", () => ({
  ToolbarButton: (props: { tooltip: string; shortcut?: string; onClick: () => void }) => {
    mockButtons.push({ label: props.tooltip, shortcut: props.shortcut, onClick: props.onClick });
    return null;
  },
}));
jest.mock("@/core/hooks/useMediaQuery", () => ({ useIsSmallScreen: () => false, useIsTouchScreen: () => false }));

import { render, renderHook } from "@testing-library/react";
import { DrawingToolbar } from "@/tools/character-editor/views/edit/components/DrawingToolbar";
import { TransformToolbar } from "@/tools/character-editor/views/edit/components/TransformToolbar";
import { createEditorShortcuts, EDITOR_SHORTCUT_HINTS, useKeyboardShortcuts } from "../useKeyboardShortcuts";

type Actions = Parameters<typeof createEditorShortcuts>[0];
type ActionName = keyof Actions;

/** What only exists while pixels are selected, or a move of them is pending: the page leaves these out otherwise. */
const SELECTION_ONLY: ActionName[] = ["copySelection", "cutSelection", "pasteSelection", "deleteSelectionPixels", "cancelSelection", "commitSelectionMove"];

/** Every action of the table, each recording its own name when it runs. */
function recording(without: readonly ActionName[] = []) {
  const ran: string[] = [];
  const made: Partial<Record<ActionName, () => void>> = {};
  const actions = new Proxy(made as Actions, {
    get: (_, name: ActionName) => (without.includes(name) ? undefined : (made[name] ??= () => void ran.push(name))),
  });
  return { ran, actions };
}

/** A hint as a toolbar shows it, pressed: "Ctrl+Shift+V", "Del", "Q". */
function press(hint: string) {
  const parts = hint.split("+");
  const named = parts.pop()!;
  const key = { Del: "Delete", Esc: "Escape" }[named] ?? (named.length === 1 ? named.toLowerCase() : named);
  window.dispatchEvent(new KeyboardEvent("keydown", { key, ctrlKey: parts.includes("Ctrl"), altKey: parts.includes("Alt"), shiftKey: parts.includes("Shift"), bubbles: true, cancelable: true }));
}

/** The editor's shortcuts, listening as the page has them, with these actions. */
function listening(actions: Actions) {
  return renderHook(() => useKeyboardShortcuts(createEditorShortcuts(actions)));
}

beforeEach(() => {
  mockButtons.length = 0;
});

describe("the editor's shortcut table", () => {
  it("gives each key to one action, but for Delete and Backspace, which clear a pixel selection while there is one", () => {
    const { actions } = recording();
    const byKey = new Map<string, string[]>();
    for (const shortcut of createEditorShortcuts(actions)) {
      const combo = `${shortcut.ctrl ? "Ctrl+" : ""}${shortcut.alt ? "Alt+" : ""}${shortcut.shift ? "Shift+" : ""}${shortcut.key.toLowerCase()}`;
      byKey.set(combo, [...(byKey.get(combo) ?? []), shortcut.description]);
    }

    const shared = [...byKey].filter(([, descriptions]) => descriptions.length > 1);
    expect(shared).toEqual([
      // As the shortcut sheet lists them: each says what it deletes.
      ["delete", ["Delete the selected pixels", "Delete selected characters"]],
      ["backspace", ["Delete the selected pixels", "Delete selected characters"]],
    ]);
  });

  it("runs, for every key it shows, the action the key is shown for, and no other", () => {
    for (const [name, hint] of Object.entries(EDITOR_SHORTCUT_HINTS)) {
      // With nothing selected in the pixel grid, unless the action is one of a selection's own.
      const { ran, actions } = recording(SELECTION_ONLY.includes(name as ActionName) ? [] : SELECTION_ONLY);
      const { unmount } = listening(actions);

      press(hint!);

      expect({ hint, ran }).toEqual({ hint, ran: [name] });
      unmount();
    }
  });

  it("shows a key for every tool and transform a toolbar offers", () => {
    expect(EDITOR_SHORTCUT_HINTS).toMatchObject({
      selectPencil: "P",
      selectBrush: "B",
      selectSelection: "Q",
      selectLine: "L",
      selectRectangle: "U",
      selectEllipse: "C",
      selectFill: "F",
      copyFromSet: "K",
      rotateLeft: "Shift+R",
      rotateRight: "R",
      shiftDown: "S",
      duplicateSelected: "Ctrl+D",
      pasteHex: "Ctrl+Shift+V",
      deleteSelected: "Del",
      editMetadata: "F2",
      showHelp: "Shift+?",
    });
  });

  it("deletes the pixels of a selection while there is one, and the selected characters otherwise", () => {
    const withSelection = recording();
    const first = listening(withSelection.actions);
    press("Del");
    expect(withSelection.ran).toEqual(["deleteSelectionPixels"]);
    first.unmount();

    const without = recording(SELECTION_ONLY);
    const second = listening(without.actions);
    press("Del");
    expect(without.ran).toEqual(["deleteSelected"]);
    second.unmount();
  });
});

describe("the drawing toolbar", () => {
  it("shows, on each tool, the key that picks that tool", () => {
    const picked: string[] = [];
    render(
      <DrawingToolbar selectedTool="pencil" onToolSelect={(tool) => picked.push(tool)} brushSize={1} onBrushSizeChange={() => {}} fillMode="outline" onFillModeChange={() => {}} drawValue onToggleDrawMode={() => {}} />,
    );
    const tools = mockButtons.filter((button) => /^(Pencil|Brush|Selection|Line|Rectangle|Ellipse|Fill)/.test(button.label));
    expect(tools).toHaveLength(7);
    // The page's wiring of the tool keys; a key that is another action's picks nothing here.
    const { unmount } = listening({
      ...recording(SELECTION_ONLY).actions,
      selectPencil: () => picked.push("pencil"),
      selectBrush: () => picked.push("brush"),
      selectSelection: () => picked.push("select"),
      selectLine: () => picked.push("line"),
      selectRectangle: () => picked.push("rectangle"),
      selectEllipse: () => picked.push("ellipse"),
      selectFill: () => picked.push("fill"),
    });

    for (const tool of tools) {
      picked.length = 0;
      tool.onClick();
      press(tool.shortcut!);

      // The click and the key pick the same tool.
      expect({ tool: tool.label, picked }).toEqual({ tool: tool.label, picked: [picked[0], picked[0]] });
    }
    unmount();
  });
});

describe("the transform toolbar", () => {
  it("shows, on each button with a key, the key that does what the button does", () => {
    const done: string[] = [];
    const does = (what: string) => () => done.push(what);
    render(
      <TransformToolbar
        onShift={(direction) => done.push(`shift ${direction}`)}
        onRotate={(direction) => done.push(`rotate ${direction}`)}
        onFlipHorizontal={does("flip horizontal")}
        onFlipVertical={does("flip vertical")}
        onInvert={does("invert")}
        onClear={does("clear")}
        onFill={does("fill")}
        onCenter={does("center")}
        onScale={does("scale")}
        onDelete={does("delete")}
        onCopy={does("copy from")}
        onAdd={does("add")}
        onDuplicate={does("duplicate")}
        onImport={does("import")}
      />,
    );
    const hinted = mockButtons.filter((button) => button.shortcut);
    expect(hinted.length).toBeGreaterThanOrEqual(14);
    // The page's wiring of the same actions to their keys.
    const { unmount } = listening({
      ...recording(SELECTION_ONLY).actions,
      shiftUp: does("shift up"),
      shiftDown: does("shift down"),
      shiftLeft: does("shift left"),
      shiftRight: does("shift right"),
      rotateLeft: does("rotate left"),
      rotateRight: does("rotate right"),
      flipHorizontal: does("flip horizontal"),
      flipVertical: does("flip vertical"),
      invert: does("invert"),
      deleteSelected: does("delete"),
      copyFromSet: does("copy from"),
      addCharacter: does("add"),
      duplicateSelected: does("duplicate"),
      importSet: does("import"),
    });

    for (const button of hinted) {
      done.length = 0;
      button.onClick();
      press(button.shortcut!);

      expect({ button: button.label, done }).toEqual({ button: button.label, done: [done[0], done[0]] });
    }
    unmount();
  });
});
