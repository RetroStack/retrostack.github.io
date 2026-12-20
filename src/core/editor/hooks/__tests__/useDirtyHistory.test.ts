/**
 * "Unsaved" has to mean what is on screen differs from what was last saved or
 * loaded. A flag that an edit sets and only a save clears gets that wrong in
 * both directions once there is an undo: undoing past a save shows unsaved
 * work as saved, and undoing every edit leaves a clean document asking to be
 * saved. These tests are the cases that flag got wrong.
 */
import { act, renderHook } from "@testing-library/react";
import { useDirtyHistory } from "../useDirtyHistory";

interface Doc {
  text: string;
}

const doc = (text: string): Doc => ({ text });

function setup(initial: Doc = doc("loaded")) {
  return renderHook(() => useDirtyHistory<Doc>(initial, 100));
}

describe("useDirtyHistory", () => {
  it("starts clean and turns dirty with the first edit", () => {
    const { result } = setup();
    expect(result.current.isDirty).toBe(false);

    act(() => result.current.setState(doc("edited"), "Edit"));

    expect(result.current.isDirty).toBe(true);
    expect(result.current.state.text).toBe("edited");
  });

  it("is clean again once every edit since loading is undone", () => {
    const { result } = setup();
    act(() => result.current.setState(doc("one")));
    act(() => result.current.setState(doc("two")));

    act(() => result.current.undo());
    expect(result.current.isDirty).toBe(true);
    act(() => result.current.undo());

    expect(result.current.state.text).toBe("loaded");
    expect(result.current.isDirty).toBe(false);
  });

  it("is dirty after undoing past a save, and clean on redoing back to it", () => {
    const { result } = setup();
    act(() => result.current.setState(doc("edited")));
    act(() => result.current.markSaved());
    expect(result.current.isDirty).toBe(false);

    // What is on screen is the document before the save; the save holds the edit.
    act(() => result.current.undo());
    expect(result.current.state.text).toBe("loaded");
    expect(result.current.isDirty).toBe(true);

    act(() => result.current.redo());
    expect(result.current.isDirty).toBe(false);
  });

  it("follows a jump along the history the same way", () => {
    const { result } = setup();
    act(() => result.current.setState(doc("one")));
    act(() => result.current.setState(doc("two")));
    act(() => result.current.markSaved());
    act(() => result.current.setState(doc("three")));

    act(() => result.current.jumpToHistory(0));
    expect(result.current.isDirty).toBe(true);
    act(() => result.current.jumpToHistory(2));
    expect(result.current.state.text).toBe("two");
    expect(result.current.isDirty).toBe(false);
  });

  it("marks the state a save was started from, not an edit made while it ran", () => {
    const { result } = setup();
    act(() => result.current.setState(doc("being saved")));
    // The save handler holds this render's markSaved while it awaits storage.
    const { markSaved } = result.current;
    act(() => result.current.setState(doc("typed during the save")));

    act(() => markSaved());

    // The later edit is in no store yet.
    expect(result.current.isDirty).toBe(true);
    act(() => result.current.undo());
    expect(result.current.state.text).toBe("being saved");
    expect(result.current.isDirty).toBe(false);
  });

  it("counts a drag as one edit: dirty when it ends, clean when it is undone", () => {
    const { result } = setup();
    act(() => result.current.startBatch());
    act(() => result.current.setState(doc("dra")));
    act(() => result.current.setState(doc("drag")));
    act(() => result.current.endBatch("Drag"));
    expect(result.current.isDirty).toBe(true);

    act(() => result.current.undo());

    expect(result.current.state.text).toBe("loaded");
    expect(result.current.isDirty).toBe(false);
  });

  it("starts over clean from a document that was just loaded", () => {
    const { result } = setup();
    act(() => result.current.setState(doc("edited")));

    act(() => result.current.resetState(doc("another document")));

    expect(result.current.state.text).toBe("another document");
    expect(result.current.isDirty).toBe(false);
    expect(result.current.canUndo).toBe(false);
  });

  it("starts over dirty from a recovered draft, which is in no store", () => {
    const { result } = setup();

    act(() => result.current.resetState(doc("recovered draft"), { unsaved: true }));

    expect(result.current.state.text).toBe("recovered draft");
    expect(result.current.isDirty).toBe(true);
    expect(result.current.canUndo).toBe(false);

    // Editing and undoing comes back to the draft, which is still unsaved...
    act(() => result.current.setState(doc("draft, edited")));
    act(() => result.current.undo());
    expect(result.current.isDirty).toBe(true);

    // ...until it is saved.
    act(() => result.current.markSaved());
    expect(result.current.isDirty).toBe(false);
  });

  it("stays dirty when the saved state has dropped off a capped history", () => {
    const { result } = renderHook(() => useDirtyHistory<Doc>(doc("loaded"), 2));
    for (const text of ["one", "two", "three"]) act(() => result.current.setState(doc(text)));

    // Two steps back is as far as the cap allows, and that is not the loaded document.
    act(() => result.current.undo());
    act(() => result.current.undo());

    expect(result.current.canUndo).toBe(false);
    expect(result.current.state.text).toBe("one");
    expect(result.current.isDirty).toBe(true);
  });
});
