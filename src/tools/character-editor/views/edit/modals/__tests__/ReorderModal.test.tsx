import { render } from "@testing-library/react";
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
});
