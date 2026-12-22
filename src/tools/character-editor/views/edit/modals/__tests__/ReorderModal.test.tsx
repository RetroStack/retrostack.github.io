import { act, fireEvent, render, screen } from "@testing-library/react";
import { ReorderModal } from "../ReorderModal";
import { createMockCharacters } from "@/tools/character-editor/lib/__tests__/testUtils";

jest.mock("@/core/hooks/useFocusTrap", () => ({ useFocusTrap: () => ({ current: null }) }));

function characterTiles() {
  return document.querySelectorAll('[title^="Character "]');
}

describe("ReorderModal", () => {
  it("seeds its list from the characters it is mounted with", () => {
    const { unmount } = render(
      <ReorderModal isOpen onClose={jest.fn()} characters={createMockCharacters(3, 8, 8)} onReorder={jest.fn()} />,
    );
    expect(characterTiles()).toHaveLength(3);
    unmount();

    // A fresh mount (how the page now drives it) reflects the new set, with no
    // reset effect needed.
    render(
      <ReorderModal isOpen onClose={jest.fn()} characters={createMockCharacters(5, 8, 8)} onReorder={jest.fn()} />,
    );
    expect(characterTiles()).toHaveLength(5);
  });

  /*
   * A keyboard drag is Space to pick a character up, the arrows to move it, and
   * Escape to put it back. The dialog took the same Escape for itself and
   * closed, and with it went every move made since it was opened.
   */
  describe("Escape during a keyboard drag", () => {
    const announced = () => document.querySelector("[aria-live]")?.textContent ?? "";
    /** The drag sensor starts listening for the rest of the drag in the next task. */
    const nextTask = () => act(async () => void (await new Promise((resolve) => setTimeout(resolve, 0))));

    async function pickUpTheFirst(onClose: jest.Mock) {
      render(<ReorderModal isOpen onClose={onClose} characters={createMockCharacters(3, 8, 8)} onReorder={jest.fn()} />);
      const tile = characterTiles()[0] as HTMLElement;
      tile.focus();
      fireEvent.keyDown(tile, { code: "Space", key: " " });
      await nextTask();
      // The drag library says what it is doing for screen readers: the character is in hand.
      expect(announced()).toMatch(/[Dd]raggable item char-0/);
      expect(announced()).not.toMatch(/cancelled|dropped/);
      return tile;
    }

    it("puts the character back and leaves the dialog open", async () => {
      const onClose = jest.fn();
      const tile = await pickUpTheFirst(onClose);
      fireEvent.keyDown(tile, { code: "ArrowRight", key: "ArrowRight" });

      fireEvent.keyDown(tile, { code: "Escape", key: "Escape" });
      await nextTask();

      expect(onClose).not.toHaveBeenCalled();
      expect(screen.getByRole("dialog", { name: "Reorder Characters" })).toBeInTheDocument();
      expect(announced()).toMatch(/Dragging was cancelled/);
    });

    it("closes the dialog as before once no character is in hand", async () => {
      const onClose = jest.fn();
      const tile = await pickUpTheFirst(onClose);
      fireEvent.keyDown(tile, { code: "Escape", key: "Escape" });
      await nextTask();
      expect(onClose).not.toHaveBeenCalled();

      fireEvent.keyDown(tile, { code: "Escape", key: "Escape" });

      expect(onClose).toHaveBeenCalledTimes(1);
    });

    it("closes straight away when nothing was picked up", () => {
      const onClose = jest.fn();
      render(<ReorderModal isOpen onClose={onClose} characters={createMockCharacters(3, 8, 8)} onReorder={jest.fn()} />);

      fireEvent.keyDown(characterTiles()[0] as HTMLElement, { code: "Escape", key: "Escape" });

      expect(onClose).toHaveBeenCalledTimes(1);
    });
  });
});
