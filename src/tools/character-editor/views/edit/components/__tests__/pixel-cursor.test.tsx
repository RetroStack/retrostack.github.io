/**
 * The pixel canvas from the keyboard.
 *
 * The canvas said it was an application and could not take the focus: there
 * was no key that placed a pixel. Reached with Tab it has a pixel cursor now.
 * The arrows move it, drawn where the pointer's hover is drawn, and Space is
 * the pointer's press at it: down with the key, up with its release, through
 * the handlers a click goes through.
 *
 * Up and Down are Previous and Next Character everywhere else on the page,
 * and stay so for whoever draws with the pointer: a press of the pointer in
 * the canvas focuses it too, and the keys are the page's then, as they were.
 */
import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { installCanvas2D, uninstallCanvas2D } from "@/core/lib/__tests__/canvasFake";
import { KeyboardShortcutsHelp } from "@/tools/character-editor/components/help/KeyboardShortcutsHelp";
import { CANVAS_KEYS, useKeyboardShortcuts } from "@/tools/character-editor/hooks/useKeyboardShortcuts";
import { createMockCharacter } from "@/tools/character-editor/lib/__tests__/testUtils";
import type { CharacterSetConfig } from "@/tools/character-editor/lib/types";
import { EditorCanvas } from "../EditorCanvas";

const CONFIG: CharacterSetConfig = { width: 8, height: 4, padding: "right", bitDirection: "msb" };

beforeEach(installCanvas2D);
afterEach(uninstallCanvas2D);

function mount() {
  const calls = {
    onPixelToggle: jest.fn(),
    onPixelSet: jest.fn(),
    onDragStart: jest.fn(),
    onDragEnd: jest.fn(),
    onPixelHover: jest.fn(),
    onPixelLeave: jest.fn(),
  };
  render(
    <>
      <button type="button">before</button>
      <EditorCanvas character={createMockCharacter(8, 4, "empty")} config={CONFIG} zoom={20} {...calls} />
    </>,
  );
  const canvas = screen.getByTestId("editor-canvas");
  /** A key on the canvas; false when the canvas kept it from the page. */
  const key = (name: string, init: KeyboardEventInit = {}) => fireEvent.keyDown(canvas, { key: name, ...init });
  const release = (name: string) => fireEvent.keyUp(canvas, { key: name });
  /** Reach the canvas as the keyboard does. */
  const tabIn = async () => {
    const user = userEvent.setup();
    await user.tab();
    await user.tab();
    expect(canvas).toHaveFocus();
  };
  return { ...calls, canvas, key, release, tabIn };
}

describe("the pixel canvas, reached with Tab", () => {
  it("takes the focus, and shows its cursor at the first pixel", async () => {
    const { tabIn, onPixelHover } = mount();

    await tabIn();

    expect(onPixelHover).toHaveBeenLastCalledWith(0, 0);
  });

  it("moves its cursor with the arrows and presses the pixel with Space, as a click does", async () => {
    const { tabIn, key, release, onPixelToggle, onDragStart, onDragEnd, onPixelHover } = mount();
    await tabIn();

    key("ArrowRight");
    key("ArrowRight");
    expect(onPixelHover).toHaveBeenLastCalledWith(0, 2);
    key(" ");

    // Row 0, column 2: the press, as the pointer's, and not an erasing one.
    expect(onDragStart).toHaveBeenCalledTimes(1);
    expect(onPixelToggle).toHaveBeenCalledTimes(1);
    expect(onPixelToggle).toHaveBeenCalledWith(0, 2, false);
    expect(onDragEnd).not.toHaveBeenCalled();

    release(" ");
    expect(onDragEnd).toHaveBeenCalledTimes(1);
  });

  it("keeps its keys from the page, where Up and Down are Previous and Next Character", async () => {
    const { tabIn, key } = mount();
    await tabIn();

    expect(["ArrowDown", "ArrowUp", "ArrowLeft", "ArrowRight", " "].map((name) => key(name))).toEqual([false, false, false, false, false]);
  });

  it("stops at the canvas's edges", async () => {
    const { tabIn, key, onPixelHover } = mount();
    await tabIn();

    for (let i = 0; i < 12; i++) key("ArrowRight");
    for (let i = 0; i < 12; i++) key("ArrowDown");
    expect(onPixelHover).toHaveBeenLastCalledWith(3, 7);

    for (let i = 0; i < 12; i++) key("ArrowLeft");
    for (let i = 0; i < 12; i++) key("ArrowUp");
    expect(onPixelHover).toHaveBeenLastCalledWith(0, 0);
  });

  it("draws on while Space is held and the cursor moves, as a drag does", async () => {
    const { tabIn, key, release, onPixelToggle, onPixelSet, onDragEnd } = mount();
    await tabIn();

    key(" ");
    key("ArrowRight");
    key("ArrowDown");
    release(" ");

    expect(onPixelToggle).toHaveBeenCalledTimes(1);
    // The pixel was empty, so the press drew, and the drag draws on.
    expect(onPixelSet.mock.calls).toEqual([
      [0, 1, true],
      [1, 1, true],
    ]);
    expect(onDragEnd).toHaveBeenCalledTimes(1);
  });

  it("presses once for a key held down", async () => {
    const { tabIn, key, onPixelToggle } = mount();
    await tabIn();

    key(" ");
    key(" ", { repeat: true });
    key(" ", { repeat: true });

    expect(onPixelToggle).toHaveBeenCalledTimes(1);
  });

  it("leaves a key with Ctrl, Alt or Cmd to whoever it is for", async () => {
    const { tabIn, key, onPixelHover } = mount();
    await tabIn();
    onPixelHover.mockClear();

    expect([key("ArrowRight", { ctrlKey: true }), key("ArrowRight", { altKey: true }), key("ArrowRight", { metaKey: true })]).toEqual([true, true, true]);
    expect(onPixelHover).not.toHaveBeenCalled();
  });

  it("ends a press and takes its cursor away when the focus goes", async () => {
    const { tabIn, key, canvas, onDragEnd, onPixelLeave } = mount();
    await tabIn();
    key(" ");

    fireEvent.blur(canvas);

    expect(onDragEnd).toHaveBeenCalledTimes(1);
    expect(onPixelLeave).toHaveBeenCalled();
  });

  it("takes every key the shortcut sheet lists for it", async () => {
    const { tabIn, key } = mount();
    await tabIn();

    expect(Object.values(CANVAS_KEYS).map((entry) => key(entry.key))).toEqual(Object.values(CANVAS_KEYS).map(() => false));
  });
});

describe("the pixel canvas, focused by a press of the pointer", () => {
  it("leaves the arrows and Space to the page, as before it could take the focus", () => {
    const { canvas, key, onPixelHover, onPixelToggle } = mount();

    fireEvent.pointerDown(canvas);
    canvas.focus();
    onPixelHover.mockClear();

    expect(["ArrowDown", "ArrowUp", "ArrowLeft", "ArrowRight", " "].map((name) => key(name))).toEqual([true, true, true, true, true]);
    expect(onPixelHover).not.toHaveBeenCalled();
    expect(onPixelToggle).not.toHaveBeenCalled();
  });

  it("has its cursor again when it is next reached with Tab", async () => {
    const { canvas, key, tabIn } = mount();
    fireEvent.pointerDown(canvas);
    canvas.focus();
    fireEvent.blur(canvas);
    canvas.blur();

    await tabIn();

    expect(key("ArrowRight")).toBe(false);
  });
});

describe("the page's Previous and Next Character, with the canvas on the page", () => {
  /** The canvas beside the page's own shortcuts for Up and Down, as the edit page has them. */
  function Page({ previous, next }: { previous: () => void; next: () => void }) {
    useKeyboardShortcuts([
      { key: "ArrowUp", action: previous, description: "Previous character", context: "Navigation" },
      { key: "ArrowDown", action: next, description: "Next character", context: "Navigation" },
    ]);
    return (
      <>
        <button type="button">before</button>
        <EditorCanvas character={createMockCharacter(8, 4, "empty")} config={CONFIG} zoom={20} />
      </>
    );
  }

  it("do not run for an arrow the canvas's cursor took", async () => {
    const previous = jest.fn();
    const next = jest.fn();
    render(<Page previous={previous} next={next} />);
    const user = userEvent.setup();
    await user.tab();
    await user.tab();

    await user.keyboard("{ArrowDown}{ArrowUp}");

    expect(screen.getByTestId("editor-canvas")).toHaveFocus();
    expect(previous).not.toHaveBeenCalled();
    expect(next).not.toHaveBeenCalled();
  });

  it("run as before for whoever pressed the pointer in the canvas", async () => {
    const previous = jest.fn();
    const next = jest.fn();
    render(<Page previous={previous} next={next} />);
    const user = userEvent.setup();

    await user.click(screen.getByTestId("editor-canvas"));
    await user.keyboard("{ArrowDown}{ArrowUp}");

    expect(next).toHaveBeenCalledTimes(1);
    expect(previous).toHaveBeenCalledTimes(1);
  });

  it("run as before with the focus anywhere else", async () => {
    const previous = jest.fn();
    render(<Page previous={previous} next={jest.fn()} />);
    const user = userEvent.setup();

    await user.keyboard("{ArrowUp}");

    expect(previous).toHaveBeenCalledTimes(1);
  });
});

describe("the shortcut sheet", () => {
  it("lists the canvas's keys under a heading of their own, apart from Previous and Next Character", () => {
    render(<KeyboardShortcutsHelp isOpen onClose={jest.fn()} shortcuts={[{ key: "ArrowUp", action: jest.fn(), description: "Previous character", context: "Navigation" }]} />);

    const text = document.body.textContent ?? "";
    expect(text).toContain("Pixel Canvas (reached with Tab)");
    for (const entry of Object.values(CANVAS_KEYS)) expect(text).toContain(entry.description);
    expect(text).toContain("Previous character");
  });
});
