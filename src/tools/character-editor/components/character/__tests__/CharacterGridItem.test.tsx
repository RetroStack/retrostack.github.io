/**
 * The character tile's long press, by touch.
 *
 * A long press on a tile starts selecting. The timer for it is armed when the
 * finger goes down, and a touch the system takes away ends with a cancel and
 * no end. The tile did not listen for that, so the timer ran out and the grid
 * went into selection for a finger that was no longer there.
 */
import { act, fireEvent, render } from "@testing-library/react";
import { CharacterGridItem } from "../CharacterGridItem";
import { createMockCharacters } from "@/tools/character-editor/lib/__tests__/testUtils";

function tile(onLongPress: jest.Mock) {
  const [character] = createMockCharacters(1, 8, 8);
  const { container } = render(
    <CharacterGridItem character={character} index={3} onLongPress={onLongPress} smallScale={2} foregroundColor="#fff" backgroundColor="#000" showIndices={false} />,
  );
  return container.firstElementChild as HTMLElement;
}

describe("CharacterGridItem, pressed by touch", () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it("starts selecting after a long press", () => {
    const onLongPress = jest.fn();
    const element = tile(onLongPress);

    fireEvent.touchStart(element, { touches: [{ clientX: 10, clientY: 10 }] });
    act(() => {
      jest.advanceTimersByTime(600);
    });

    expect(onLongPress).toHaveBeenCalledWith(3);
  });

  it("does not when the system takes the touch away first", () => {
    const onLongPress = jest.fn();
    const element = tile(onLongPress);

    fireEvent.touchStart(element, { touches: [{ clientX: 10, clientY: 10 }] });
    fireEvent.touchCancel(element);
    act(() => {
      jest.advanceTimersByTime(2000);
    });

    expect(onLongPress).not.toHaveBeenCalled();
  });
});

// The menu opened under a right click and under nothing a keyboard has.
describe("CharacterGridItem, asked for its menu from the keyboard", () => {
  function tileWithMenu(selectedIndex: number) {
    const [character] = createMockCharacters(1, 8, 8);
    const onContextMenu = jest.fn();
    const onSelect = jest.fn();
    const { container } = render(
      <CharacterGridItem character={character} index={3} selectedIndex={selectedIndex} onSelect={onSelect} onContextMenu={onContextMenu} smallScale={2} foregroundColor="#fff" backgroundColor="#000" showIndices={false} />,
    );
    const element = container.firstElementChild as HTMLElement;
    // jsdom lays nothing out: the tile is given a place, as a browser gives it one.
    element.getBoundingClientRect = () => ({ left: 40, top: 60, right: 56, bottom: 76, width: 16, height: 16, x: 40, y: 60, toJSON: () => ({}) });
    return { element, onContextMenu, onSelect };
  }

  it.each([
    ["Shift+F10", { key: "F10", shiftKey: true }],
    ["the menu key", { key: "ContextMenu" }],
  ])("opens it under the tile on %s", (_name, key) => {
    const { element, onContextMenu } = tileWithMenu(3);

    const let_through = fireEvent.keyDown(element, key);

    expect(onContextMenu).toHaveBeenCalledWith(40, 76, 3);
    // The browser's own menu must not open over it.
    expect(let_through).toBe(false);
  });

  it("selects the tile first when it is not the one selected, as a right click does", () => {
    const { element, onSelect } = tileWithMenu(0);

    fireEvent.keyDown(element, { key: "F10", shiftKey: true });

    expect(onSelect).toHaveBeenCalledWith(3, false, false);
  });

  it("leaves F10 alone without Shift", () => {
    const { element, onContextMenu } = tileWithMenu(3);

    expect(fireEvent.keyDown(element, { key: "F10" })).toBe(true);
    expect(onContextMenu).not.toHaveBeenCalled();
  });
});
