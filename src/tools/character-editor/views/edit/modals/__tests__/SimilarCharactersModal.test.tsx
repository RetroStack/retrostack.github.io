import { render, screen, waitFor } from "@testing-library/react";
import { SimilarCharactersModal } from "../SimilarCharactersModal";
import { createMockCharacters, createMockConfig } from "@/tools/character-editor/lib/__tests__/testUtils";

jest.mock("@/core/hooks/useFocusTrap", () => ({ useFocusTrap: () => ({ current: null }) }));

const mockLibrary = { characterSets: [], loading: false };
jest.mock("@/tools/character-editor/hooks/useCharacterLibrary", () => ({
  useCharacterLibrary: () => mockLibrary,
}));

describe("SimilarCharactersModal", () => {
  const props = {
    onClose: jest.fn(),
    currentCharacters: createMockCharacters(4, 8, 8, ["checkerboard"]),
    currentConfig: createMockConfig(),
    excludeId: "self",
    foregroundColor: "#fff",
    backgroundColor: "#000",
    onSelectForOverlay: jest.fn(),
  };

  it("renders when mounted open and reports no similar sets for an empty library", async () => {
    render(<SimilarCharactersModal isOpen {...props} />);

    expect(screen.getByRole("dialog")).toBeInTheDocument();
    // With an empty library the calculation settles to no results rather than
    // hanging on the initial calculating state.
    await waitFor(() => expect(screen.queryByText(/calculating/i)).not.toBeInTheDocument());
  });
});
