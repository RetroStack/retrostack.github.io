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
    />
  );
}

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

    const dialog = screen.getByRole("alertdialog", { name: "Delete Character set" });
    expect(dialog).toHaveTextContent('Are you sure you want to delete "Commodore 64"? This action cannot be undone.');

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

  it("asks before deleting the selection, with its count", () => {
    const { actions, state } = mount();
    act(() => state().selectAll(["a", "b", "c"]));
    act(() => state().confirmDeleteMultiple());

    const dialog = screen.getByRole("alertdialog", { name: "Delete Character sets" });
    expect(dialog).toHaveTextContent("Are you sure you want to delete 3 character sets? This action cannot be undone.");

    fireEvent.click(screen.getByRole("button", { name: "Delete 3" }));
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

  it.each(["indexeddb", null, undefined] as const)("says nothing for %s", (backend) => {
    const { container } = render(<StorageFallbackNotice backend={backend} itemsLabel="documents" />);

    expect(container).toBeEmptyDOMElement();
  });
});
