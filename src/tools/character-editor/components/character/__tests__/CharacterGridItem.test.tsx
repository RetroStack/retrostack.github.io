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
