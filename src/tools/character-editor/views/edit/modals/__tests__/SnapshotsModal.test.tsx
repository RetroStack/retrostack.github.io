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
import { defaultSnapshotName } from "@/core/lib/storage/snapshotUtils";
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
      loadError={null}
      actionError={null}
      onRetry={jest.fn()}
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

/*
 * A snapshot's row was a box with a click handler. Tab went past it, and
 * Restore is offered only for the snapshot that is chosen: from the keyboard
 * a snapshot could be renamed and deleted, and never restored.
 */
describe("SnapshotsModal — without a pointer", () => {
  it("chooses a snapshot with Enter, and Restore is then within reach", async () => {
    const { user } = renderModal(async () => tall());
    const first = screen.getByRole("button", { name: /^First/ });

    expect(first).toHaveAttribute("aria-pressed", "false");
    first.focus();
    await user.keyboard("{Enter}");

    expect(await screen.findByRole("button", { name: "Restore This Snapshot" })).toBeEnabled();
    expect(screen.getByRole("button", { name: /^First/ })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("button", { name: /^Second/ })).toHaveAttribute("aria-pressed", "false");
  });

  it("asks for the snapshot once for a click on its name", async () => {
    const onRestore = jest.fn(async () => tall());
    const { user } = renderModal(onRestore);

    await user.click(screen.getByRole("button", { name: /^First/ }));
    await screen.findByRole("button", { name: "Restore This Snapshot" });

    expect(onRestore).toHaveBeenCalledTimes(1);
  });

  it("gives the row's place to the name's field while it is renamed", async () => {
    const { user } = renderModal(async () => tall());

    await user.click(screen.getAllByRole("button", { name: "Rename" })[0]!);

    expect(screen.getByDisplayValue("First")).toHaveFocus();
    expect(screen.queryByRole("button", { name: /^First/ })).toBeNull();
    expect(screen.getByRole("button", { name: /^Second/ })).toBeInTheDocument();
  });
});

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
        loadError={null}
      actionError={null}
      onRetry={jest.fn()}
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

/*
 * The name a new snapshot is offered was written out in this dialog twice
 * (on opening, and again after a save) and once more in the shared one.
 */
describe("SnapshotsModal — the name a new snapshot is offered", () => {
  /** The offered name is of the minute, and written the way the machine running the test writes a date. */
  const nameOfTheMoment = () => expect.stringMatching(/^Snapshot - \S.*\d{1,2}:\d{2}/);

  function open(onSave: (name: string) => Promise<boolean>) {
    render(
      <SnapshotsModal
        isOpen
        onClose={jest.fn()}
        snapshots={[]}
        loading={false}
        loadError={null}
      actionError={null}
      onRetry={jest.fn()}
        isAtCapacity={false}
        maxSnapshots={10}
        currentCharacters={createMockCharacters(2, 8, 8)}
        currentConfig={SET_CONFIG}
        foregroundColor="#ffffff"
        backgroundColor="#000000"
        onSave={onSave}
        onRestore={jest.fn()}
        onDelete={jest.fn()}
        onRename={jest.fn()}
        onRestoreApply={jest.fn()}
      />,
    );
    return screen.getByPlaceholderText("Snapshot name") as HTMLInputElement;
  }

  it("is \"Snapshot\" and the moment, without the year", () => {
    const before = defaultSnapshotName();
    const field = open(jest.fn());
    const after = defaultSnapshotName();

    expect(field.value).toEqual(nameOfTheMoment());
    expect([before, after]).toContain(field.value);
  });

  it("is offered afresh once a snapshot has been saved under another name", async () => {
    const onSave = jest.fn(async () => true);
    const field = open(onSave);

    fireEvent.change(field, { target: { value: "Before the rewrite" } });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));

    await waitFor(() => expect(field.value).toEqual(nameOfTheMoment()));
    expect(onSave).toHaveBeenCalledWith("Before the rewrite");
  });

  it("keeps the name typed when the save did not land, so it can be tried again", async () => {
    const onSave = jest.fn(async () => false);
    const field = open(onSave);

    fireEvent.change(field, { target: { value: "Before the rewrite" } });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));

    await waitFor(() => expect(onSave).toHaveBeenCalled());
    await waitFor(() => expect(screen.getByRole("button", { name: "Save" })).toBeEnabled());
    expect(field.value).toBe("Before the rewrite");
  });
});

/*
 * A snapshot that could not be saved (ten are kept at most) put the dialog
 * into "Failed to load snapshots": the list gone, Save locked.
 */
describe("SnapshotsModal — when something fails", () => {
  function failing(errors: { loadError?: string | null; actionError?: string | null }, onRetry = jest.fn()) {
    render(
      <SnapshotsModal
        isOpen
        onClose={jest.fn()}
        snapshots={errors.loadError ? [] : [snapshot("a", "First"), snapshot("b", "Second")]}
        loading={false}
        loadError={errors.loadError ?? null}
        actionError={errors.actionError ?? null}
        onRetry={onRetry}
        isAtCapacity={false}
        maxSnapshots={10}
        currentCharacters={createMockCharacters(2, 8, 8)}
        currentConfig={SET_CONFIG}
        foregroundColor="#ffffff"
        backgroundColor="#000000"
        onSave={jest.fn(async () => false)}
        onRestore={jest.fn(async () => null)}
        onDelete={jest.fn()}
        onRename={jest.fn()}
        onRestoreApply={jest.fn()}
      />,
    );
    return { onRetry };
  }

  it("keeps the list and leaves Save usable after an action fails, and says why", () => {
    failing({ actionError: "Could not save the snapshot: Maximum of 10 snapshots per character set. Delete an existing snapshot first." });

    expect(screen.getByText("First")).toBeInTheDocument();
    expect(screen.getByText("Second")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Save" })).toBeEnabled();
    expect(screen.getByRole("alert")).toHaveTextContent(/^Could not save the snapshot: Maximum of 10 snapshots/);
    expect(screen.queryByRole("button", { name: "Try Again" })).toBeNull();
  });

  it("says the snapshots could not be loaded only when they could not, and offers to try again", () => {
    const { onRetry } = failing({ loadError: "Could not load the snapshots: store is unavailable" });

    expect(screen.getByRole("alert")).toHaveTextContent("Could not load the snapshots: store is unavailable");
    expect(screen.getByRole("button", { name: "Save" })).toBeDisabled();

    fireEvent.click(screen.getByRole("button", { name: "Try Again" }));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });
});
