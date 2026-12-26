/**
 * The dialogs and the notice every library page shares.
 *
 * Driven through the real page state: what is asserted is that the page's
 * state opens the right dialog with the right words, and that each button
 * reaches the handler or the state it should.
 */
jest.mock("@/core/hooks/useFocusTrap", () => ({ useFocusTrap: () => ({ current: null }) }));

import { act, fireEvent, render, screen } from "@testing-library/react";
import { LibraryStandardModals } from "../LibraryStandardModals";
import { StorageFallbackNotice } from "../StorageFallbackNotice";
import { useLibraryPageState, type UseLibraryPageStateResult } from "@/core/library/hooks/useLibraryPageState";

type Actions = { confirmDelete: jest.Mock; confirmDeleteMultiple: jest.Mock; confirmRename: jest.Mock };

/** The page: its state, and the dialogs wired to it. `expose` hands the state out to the test. */
function Harness(props: { actions: Actions; deleteItemName: string | null; expose: (state: UseLibraryPageStateResult) => void }) {
  const state = useLibraryPageState();
  props.expose(state);
  return (
    <LibraryStandardModals
      pageState={state}
      actions={props.actions}
      itemLabel="character set"
      itemTitle="Character Set"
      deleteItemName={props.deleteItemName}
      deleteMultipleNames={state.deleteMultipleIds.map((id) => NAMES[id] ?? id)}
    />
  );
}

/** The names of the items the tests select, by id. */
const NAMES: Record<string, string> = { a: "Apple II", b: "BBC Micro", c: "C64 – PETSCII" };

function mount(deleteItemName: string | null = "Commodore 64") {
  const actions: Actions = { confirmDelete: jest.fn(), confirmDeleteMultiple: jest.fn(), confirmRename: jest.fn() };
  const held: { state?: UseLibraryPageStateResult } = {};
  render(<Harness actions={actions} deleteItemName={deleteItemName} expose={(state) => (held.state = state)} />);
  return { actions, state: () => held.state! };
}

describe("LibraryStandardModals", () => {
  it("shows nothing until the page asks", () => {
    mount();

    expect(screen.queryByRole("alertdialog")).toBeNull();
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("asks before deleting one item, by its name", () => {
    const { actions, state } = mount();
    act(() => state().setDeleteId("c64"));

    // The title names the item: it read "Delete Character set", half in Title Case.
    const dialog = screen.getByRole("alertdialog", { name: 'Delete "Commodore 64"?' });
    expect(dialog).toHaveTextContent('"Commodore 64" is removed from this browser, and undo cannot bring it back.');

    fireEvent.click(screen.getByRole("button", { name: "Delete" }));
    expect(actions.confirmDelete).toHaveBeenCalledTimes(1);
  });

  it("forgets the item when the question is cancelled", () => {
    const { actions, state } = mount();
    act(() => state().setDeleteId("c64"));

    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));

    expect(state().deleteId).toBeNull();
    expect(actions.confirmDelete).not.toHaveBeenCalled();
    expect(screen.queryByRole("alertdialog")).toBeNull();
  });

  it("asks nothing about an item that is no longer in the list", () => {
    const { state } = mount(null);
    act(() => state().setDeleteId("gone"));

    expect(screen.queryByRole("alertdialog")).toBeNull();
  });

  it("asks before deleting the selection, with its count and the names", () => {
    const { actions, state } = mount();
    act(() => state().selectAll(["a", "b", "c"]));
    act(() => state().confirmDeleteMultiple());

    const dialog = screen.getByRole("alertdialog", { name: "Delete 3 Character Sets?" });
    // Named as they are, a dash included: this is the page's own question, not an agent's.
    expect(dialog).toHaveTextContent('"Apple II", "BBC Micro" and "C64 – PETSCII" are removed from this browser, and undo cannot bring them back.');

    fireEvent.click(screen.getByRole("button", { name: "Delete" }));
    expect(actions.confirmDeleteMultiple).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(state().deleteMultipleIds).toEqual([]);
  });

  it("renames from the item's name, through the page's state", () => {
    const { actions, state } = mount();
    act(() => state().startRename("c64", "Commodore 64"));

    expect(screen.getByRole("dialog", { name: "Rename Character Set" })).toBeInTheDocument();
    const field = screen.getByRole("textbox", { name: "New name" });
    expect(field).toHaveValue("Commodore 64");

    fireEvent.change(field, { target: { value: "C64" } });
    expect(state().renameName).toBe("C64");

    fireEvent.click(screen.getByRole("button", { name: "Rename" }));
    expect(actions.confirmRename).toHaveBeenCalledTimes(1);
  });

  it("gives the rename up on Cancel", () => {
    const { actions, state } = mount();
    act(() => state().startRename("c64", "Commodore 64"));

    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));

    expect(state().renameId).toBeNull();
    expect(actions.confirmRename).not.toHaveBeenCalled();
  });
});

describe("StorageFallbackNotice", () => {
  it("says where the items are kept when the browser has no database", () => {
    render(<StorageFallbackNotice backend="localstorage" itemsLabel="documents" />);

    expect(screen.getByRole("status")).toHaveTextContent(
      "This browser is not providing IndexedDB, so documents are kept in localStorage. They stay on this device but are not moved into the database if it becomes available later.",
    );
  });

  // What a tool has to add of its own: the binary editor takes files that localStorage cannot hold.
  it("adds what the tool has to say of its own, after the two sentences", () => {
    render(<StorageFallbackNotice backend="localstorage" itemsLabel="documents" note="A large file may not fit." />);

    expect(screen.getByRole("status")).toHaveTextContent(/if it becomes available later\. A large file may not fit\.$/);
  });

  // Held in memory, nothing stays on the device: the localStorage sentences would be false of it.
  it("says that nothing is kept when the items are held in memory", () => {
    render(<StorageFallbackNotice backend="memory" itemsLabel="character sets" />);

    expect(screen.getByRole("status")).toHaveTextContent(
      "This browser is not providing IndexedDB, so character sets are held in memory for this visit only. They are gone when this tab is closed or reloaded: export what you want to keep.",
    );
  });

  it("adds the tool's own sentence to the memory notice only when it is given one for it", () => {
    render(<StorageFallbackNotice backend="memory" itemsLabel="documents" note="A large file may not fit." />);

    expect(screen.getByRole("status")).not.toHaveTextContent("A large file may not fit.");
  });

  it.each(["indexeddb", null, undefined] as const)("says nothing for %s", (backend) => {
    const { container } = render(<StorageFallbackNotice backend={backend} itemsLabel="documents" />);

    expect(container).toBeEmptyDOMElement();
  });
});
