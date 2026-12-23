/**
 * The Snapshots dialog, where it touches a snapshot's own dimensions.
 *
 * A snapshot keeps the size the set had when it was taken. The dialog drew
 * its preview with the set's current size and handed the restore only the
 * characters, so a snapshot from before a resize was shown and restored wrong.
 */
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { installCanvas2D, uninstallCanvas2D } from "@/core/lib/__tests__/canvasFake";
import { createMockCharacters, createMockConfig } from "@/tools/character-editor/lib/__tests__/testUtils";
import type { RestoredSnapshot } from "@/tools/character-editor/lib/snapshotRestore";
import type { Snapshot } from "@/tools/character-editor/lib/storage/interfaces";
import type { Character, CharacterSetConfig } from "@/tools/character-editor/lib/types";
import { SnapshotsModal } from "../SnapshotsModal";

jest.mock("@/core/hooks/useFocusTrap", () => ({
  useFocusTrap: () => ({ current: null }),
}));

// The grid draws on canvases; what matters here is which size it was asked to draw.
jest.mock("@/tools/character-editor/components/character/CharacterPreviewGrid", () => ({
  CharacterPreviewGrid: ({ characters, config }: { characters: Character[]; config: CharacterSetConfig }) => (
    <div data-testid="preview-grid" data-size={`${config.width}x${config.height}`} data-count={characters.length} />
  ),
}));

beforeEach(installCanvas2D);
afterEach(uninstallCanvas2D);

const SET_CONFIG = createMockConfig({ width: 8, height: 8 });
const TALL = createMockConfig({ width: 8, height: 16 });

const snapshot = (id: string, name: string): Snapshot => ({
  id,
  characterSetId: "set",
  name,
  createdAt: 0,
  binaryData: "",
  config: TALL,
  characterCount: 2,
});

const tall = (): RestoredSnapshot => ({ characters: createMockCharacters(2, 8, 16, ["filled"]), config: TALL });

function renderModal(
  onRestore: (id: string) => Promise<RestoredSnapshot | null>,
  onRestoreApply = jest.fn(),
) {
  render(
    <SnapshotsModal
      isOpen
      onClose={jest.fn()}
      snapshots={[snapshot("a", "First"), snapshot("b", "Second")]}
      loading={false}
      error={null}
      isAtCapacity={false}
      maxSnapshots={10}
      currentCharacters={createMockCharacters(2, 8, 8)}
      currentConfig={SET_CONFIG}
      foregroundColor="#ffffff"
      backgroundColor="#000000"
      onSave={jest.fn()}
      onRestore={onRestore}
      onDelete={jest.fn()}
      onRename={jest.fn()}
      onRestoreApply={onRestoreApply}
    />,
  );
  return { user: userEvent.setup(), onRestoreApply };
}

const sizes = () => screen.getAllByTestId("preview-grid").map((grid) => grid.getAttribute("data-size"));

describe("SnapshotsModal — renaming", () => {
  // Escape in the name being edited went on to the dialog, which closed with it.
  it("gives up a rename on Escape, and stays open", async () => {
    const onClose = jest.fn();
    const onRename = jest.fn(async () => true);
    render(
      <SnapshotsModal
        isOpen
        onClose={onClose}
        snapshots={[snapshot("a", "First"), snapshot("b", "Second")]}
        loading={false}
        error={null}
        isAtCapacity={false}
        maxSnapshots={10}
        currentCharacters={createMockCharacters(2, 8, 8)}
        currentConfig={SET_CONFIG}
        foregroundColor="#ffffff"
        backgroundColor="#000000"
        onSave={jest.fn()}
        onRestore={jest.fn(async () => null)}
        onDelete={jest.fn()}
        onRename={onRename}
        onRestoreApply={jest.fn()}
      />,
    );
    const user = userEvent.setup();
    await user.click(screen.getAllByTitle("Rename")[0]);
    const name = screen.getByDisplayValue("First");

    fireEvent.keyDown(name, { key: "Escape" });

    expect(screen.queryByDisplayValue("First")).toBeNull();
    expect(screen.getByText("First")).toBeInTheDocument();
    expect(onClose).not.toHaveBeenCalled();
  });
});

describe("SnapshotsModal", () => {
  it("previews a snapshot at the size it was taken, beside the set at the size it is", async () => {
    const { user } = renderModal(async () => tall());

    await user.click(screen.getByText("First"));
    await screen.findByRole("button", { name: "Restore This Snapshot" });

    // The preview, then the footer's "Current State".
    expect(sizes()).toEqual(["8x16", "8x8"]);
  });

  it("drops the preview when the snapshot that was asked for cannot be read", async () => {
    // "Second" is selected and unreadable. The preview kept showing "First",
    // and Restore would have put First's characters back under Second's name.
    const { user } = renderModal(async (id) => (id === "a" ? tall() : null));
    await user.click(screen.getByText("First"));
    await screen.findByRole("button", { name: "Restore This Snapshot" });

    await user.click(screen.getByText("Second"));

    await waitFor(() => expect(screen.queryByRole("button", { name: "Restore This Snapshot" })).toBeNull());
    expect(sizes()).toEqual(["8x8"]);
  });

  it("hands the restore the snapshot's characters together with their size", async () => {
    const restored = tall();
    const { user, onRestoreApply } = renderModal(async () => restored);
    await user.click(screen.getByText("First"));
    await user.click(await screen.findByRole("button", { name: "Restore This Snapshot" }));

    // Every character is chosen to begin with.
    await user.click(screen.getByRole("button", { name: "Restore 2 Characters" }));

    expect(onRestoreApply).toHaveBeenCalledTimes(1);
    const [applied, indices, name] = onRestoreApply.mock.calls[0];
    expect(applied).toEqual(restored);
    expect([...indices]).toEqual([0, 1]);
    expect(name).toBe("First");
  });
});
