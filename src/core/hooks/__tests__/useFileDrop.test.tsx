/**
 * The drag-and-drop state machine every page-level drop target shares.
 *
 * Small, but the one thing it must never get wrong is `preventDefault` on
 * dragover: without it the browser navigates away from the app to display the
 * dropped file, losing whatever was unsaved.
 */
import { act, renderHook } from "@testing-library/react";
import { useFileDrop } from "../useFileDrop";

function dragEvent(files: File[] = []) {
  return {
    preventDefault: jest.fn(),
    dataTransfer: { files: Object.assign(files, { length: files.length }) },
  } as unknown as React.DragEvent & { preventDefault: jest.Mock };
}

describe("useFileDrop", () => {
  it("lights up while a drag is over the target and goes dark when it leaves", () => {
    const { result } = renderHook(() => useFileDrop({ onFiles: jest.fn() }));
    expect(result.current.isDragging).toBe(false);

    act(() => result.current.dropHandlers.onDragOver(dragEvent()));
    expect(result.current.isDragging).toBe(true);

    act(() => result.current.dropHandlers.onDragLeave(dragEvent()));
    expect(result.current.isDragging).toBe(false);
  });

  it("stops the browser from opening the file itself", () => {
    const { result } = renderHook(() => useFileDrop({ onFiles: jest.fn() }));

    for (const handler of ["onDragOver", "onDragLeave", "onDrop"] as const) {
      const event = dragEvent();
      act(() => result.current.dropHandlers[handler](event));
      // Without this the browser navigates away to display the file, and
      // anything unsaved goes with it.
      expect(event.preventDefault).toHaveBeenCalled();
    }
  });

  it("hands the dropped files over and clears the highlight", () => {
    const onFiles = jest.fn();
    const { result } = renderHook(() => useFileDrop({ onFiles }));

    act(() => result.current.dropHandlers.onDragOver(dragEvent()));
    const file = new File(["x"], "rom.bin");
    act(() => result.current.dropHandlers.onDrop(dragEvent([file])));

    expect(onFiles.mock.calls[0][0]).toHaveLength(1);
    expect(onFiles.mock.calls[0][0][0]).toBe(file);
    expect(result.current.isDragging).toBe(false);
  });

  it("says nothing when a drop carries no files", () => {
    const onFiles = jest.fn();
    const { result } = renderHook(() => useFileDrop({ onFiles }));

    act(() => result.current.dropHandlers.onDragOver(dragEvent()));
    act(() => result.current.dropHandlers.onDrop(dragEvent()));

    // Dragging text or a link onto the page is not an import.
    expect(onFiles).not.toHaveBeenCalled();
    expect(result.current.isDragging).toBe(false);
  });

  it("lets the target look at a drop first, and takes its no for an answer", () => {
    // A page that cannot read a dropped folder, or is busy, says so itself and wants no files.
    const onFiles = jest.fn();
    const seen: unknown[] = [];
    const { result } = renderHook(() =>
      useFileDrop({
        onFiles,
        onDropEvent: (event) => {
          seen.push(event);
          return false;
        },
      }),
    );
    const drop = dragEvent([new File(["x"], "a.bin")]);

    act(() => result.current.dropHandlers.onDragOver(dragEvent()));
    act(() => result.current.dropHandlers.onDrop(drop));

    expect(seen).toEqual([drop]);
    expect(onFiles).not.toHaveBeenCalled();
    // Refused or not, the browser must not open the file, and the highlight goes.
    expect(drop.preventDefault).toHaveBeenCalled();
    expect(result.current.isDragging).toBe(false);
  });

  it("hands the files over when the target has looked and not said no", () => {
    const onFiles = jest.fn();
    const { result } = renderHook(() => useFileDrop({ onFiles, onDropEvent: () => true }));
    const quiet = renderHook(() => useFileDrop({ onFiles, onDropEvent: () => {} }));

    act(() => result.current.dropHandlers.onDrop(dragEvent([new File(["x"], "a.bin")])));
    act(() => quiet.result.current.dropHandlers.onDrop(dragEvent([new File(["x"], "b.bin")])));

    expect(onFiles).toHaveBeenCalledTimes(2);
  });

  it("keeps the handler object stable so it can be spread onto a memoised target", () => {
    const onFiles = jest.fn();
    const { result, rerender } = renderHook(() => useFileDrop({ onFiles }));
    const first = result.current.dropHandlers;

    rerender();

    expect(result.current.dropHandlers).toBe(first);
  });
});
