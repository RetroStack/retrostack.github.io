import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { SimilarCharactersModal } from "../SimilarCharactersModal";
import { installCanvas2D, uninstallCanvas2D } from "@/core/lib/__tests__/canvasFake";
import { createMockCharacters, createMockCharacterSet, createMockConfig } from "@/tools/character-editor/lib/__tests__/testUtils";
import { resetLibraryStorage, storeSet } from "@/tools/character-editor/lib/__tests__/libraryStorage";

jest.mock("@/core/hooks/useFocusTrap", () => ({ useFocusTrap: () => ({ current: null }) }));

// The library's storage, not the library: the real hook opens an empty store.
jest.mock("@/tools/character-editor/lib/storage/characterStorage", () => jest.requireActual("@/tools/character-editor/lib/__tests__/libraryStorage").storageModule());

beforeEach(() => {
  installCanvas2D();
  resetLibraryStorage();
});
afterEach(uninstallCanvas2D);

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

  // Which of the sets found was picked for the overlay was a border's color.
  it("says which of the sets it found is the one picked", async () => {
    storeSet(createMockCharacterSet({ metadata: { id: "twin", name: "Twin" }, characters: createMockCharacters(4, 8, 8, ["checkerboard"]) }));
    storeSet(createMockCharacterSet({ metadata: { id: "kin", name: "Kin" }, characters: createMockCharacters(4, 8, 8, ["checkerboard", "filled"]) }));
    render(<SimilarCharactersModal isOpen {...props} />);

    const twin = (await screen.findByText("Twin")).closest("button")!;
    const kin = screen.getByText("Kin").closest("button")!;
    expect(twin).toHaveAttribute("aria-pressed", "false");

    fireEvent.click(twin);

    expect(twin).toHaveAttribute("aria-pressed", "true");
    expect(kin).toHaveAttribute("aria-pressed", "false");
  });
});
