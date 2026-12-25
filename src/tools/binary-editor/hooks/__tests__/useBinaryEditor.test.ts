/**
 * Tests for useBinaryEditor's persistence at the edges: what happens to
 * unsaved edits when the editor goes away, and what a failure in the
 * fire-and-forget recent-files bookkeeping does to loading a file.
 */

import { StrictMode } from "react";
import { renderHook, act } from "@testing-library/react";
import { useBinaryEditor } from "../useBinaryEditor";
import { createDocumentFromFile } from "@/tools/binary-editor/lib/types";

const mockSaveDocument = jest.fn();
const mockAddRecentFile = jest.fn();

jest.mock("@/tools/binary-editor/lib/storage/documents", () => ({
  indexedDBDocumentStorage: {
    saveDocument: (...args: unknown[]) => mockSaveDocument(...args),
  },
}));
jest.mock("@/tools/binary-editor/lib/storage/settings", () => ({
  settingsStorage: {
    getDisplaySettings: jest.fn(() => Promise.resolve(null)),
    setDisplaySettings: jest.fn(),
    addRecentFile: (...args: unknown[]) => mockAddRecentFile(...args),
  },
}));
jest.mock("@/tools/binary-editor/lib/export/download", () => ({
  downloadDocument: jest.fn(),
  downloadSelection: jest.fn(),
}));

function sampleDocument() {
  const bytes = new Uint8Array([1, 2, 3, 4]);
  return createDocumentFromFile(new File([bytes], "rom.bin"), bytes);
}

beforeAll(() => {
  // jsdom's Blob has no arrayBuffer(); loadFile needs it.
  if (typeof Blob.prototype.arrayBuffer !== "function") {
    Blob.prototype.arrayBuffer = function arrayBuffer(this: Blob): Promise<ArrayBuffer> {
      return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result as ArrayBuffer);
        reader.onerror = () => reject(reader.error);
        reader.readAsArrayBuffer(this);
      });
    };
  }
});

beforeEach(() => {
  mockSaveDocument.mockReset().mockResolvedValue(undefined);
  mockAddRecentFile.mockReset().mockResolvedValue(undefined);
});

describe("useBinaryEditor bookmarks", () => {
  it("marks the editor dirty on a bookmark change, persists it on save, and swallows the seeding echo", async () => {
    const { result } = renderHook(() => useBinaryEditor({ autoSaveInterval: 0 }));
    const doc = sampleDocument();

    act(() => {
      result.current.loadDocument(doc);
    });
    expect(result.current.isDirty).toBe(false);

    // Seeding echo: replaying the document's own (empty) bookmark list must
    // not mark the editor dirty.
    act(() => {
      result.current.updateBookmarks([]);
    });
    expect(result.current.isDirty).toBe(false);

    const bookmark = { id: "b1", offset: 2, name: "IRQ vector", createdAt: 1 };
    act(() => {
      result.current.updateBookmarks([bookmark]);
    });
    expect(result.current.isDirty).toBe(true);
    expect(result.current.document?.bookmarks).toEqual([bookmark]);

    await act(async () => {
      await result.current.save();
    });
    expect(result.current.isDirty).toBe(false);
    const saved = mockSaveDocument.mock.calls.at(-1)?.[0];
    expect(saved.bookmarks).toEqual([bookmark]);
  });
});

describe("useBinaryEditor, what counts as saved", () => {
  /** A save that finishes when the test says so. */
  function deferredSave() {
    let finish!: () => void;
    mockSaveDocument.mockImplementationOnce(() => new Promise<void>((resolve) => (finish = resolve)));
    return () => finish();
  }

  function openSample() {
    const hook = renderHook(() => useBinaryEditor({ autoSaveInterval: 0 }));
    act(() => hook.result.current.loadDocument(sampleDocument()));
    return hook;
  }

  it("stays dirty when a byte was changed while the save was still being written", async () => {
    const { result } = openSample();
    act(() => result.current.overwrite(0, new Uint8Array([0xff])));
    const finish = deferredSave();

    let saving!: Promise<void>;
    act(() => {
      saving = result.current.save();
    });
    act(() => result.current.overwrite(1, new Uint8Array([0xee])));
    await act(async () => {
      finish();
      await saving;
    });

    // What was written is the document as it was when Save was pressed.
    expect(Array.from((mockSaveDocument.mock.calls[0]![0] as { data: Uint8Array }).data)).toEqual([0xff, 2, 3, 4]);
    // The second edit is not in it, and the editor says so.
    expect(result.current.isDirty).toBe(true);
  });

  it("stays dirty when a bookmark was added while the save was still being written", async () => {
    const { result } = openSample();
    act(() => result.current.overwrite(0, new Uint8Array([0xff])));
    const finish = deferredSave();

    let saving!: Promise<void>;
    act(() => {
      saving = result.current.save();
    });
    act(() => result.current.updateBookmarks([{ id: "b1", offset: 2, name: "IRQ vector", createdAt: 1 }]));
    await act(async () => {
      finish();
      await saving;
    });

    expect((mockSaveDocument.mock.calls[0]![0] as { bookmarks: unknown[] }).bookmarks).toEqual([]);
    expect(result.current.isDirty).toBe(true);
  });

  it("is dirty after undoing past a save, so the save on leaving writes what is on screen", async () => {
    const { result, unmount } = renderHook(() => useBinaryEditor({ autoSaveInterval: 60_000 }));
    act(() => result.current.loadDocument(sampleDocument()));
    act(() => result.current.overwrite(0, new Uint8Array([0xff])));
    await act(async () => {
      await result.current.save();
    });
    expect(result.current.isDirty).toBe(false);
    mockSaveDocument.mockClear();

    act(() => result.current.undo());
    expect(result.current.isDirty).toBe(true);

    unmount();

    expect(mockSaveDocument).toHaveBeenCalledTimes(1);
    expect(Array.from((mockSaveDocument.mock.calls[0]![0] as { data: Uint8Array }).data)).toEqual([1, 2, 3, 4]);
  });

  it("keeps the document's bytes in step with a jump along the history", () => {
    const { result } = openSample();
    act(() => result.current.overwrite(0, new Uint8Array([0xff])));
    expect(Array.from(result.current.document!.data)).toEqual([0xff, 2, 3, 4]);

    act(() => result.current.jumpToHistory(0));

    expect(Array.from(result.current.document!.data)).toEqual([1, 2, 3, 4]);
  });

  it("replaces the bytes as one edit that can be undone, and is not saved by doing so", () => {
    // Restoring a snapshot loaded the document afresh: the history was gone,
    // and the editor called the restored bytes saved when no store held them.
    const { result } = openSample();
    act(() => result.current.overwrite(0, new Uint8Array([0xff])));

    act(() => result.current.replaceData(new Uint8Array([7, 7]), "Restore snapshot"));

    expect(Array.from(result.current.data)).toEqual([7, 7]);
    expect(result.current.document?.metadata.fileSize).toBe(2);
    expect(result.current.isDirty).toBe(true);
    expect(mockSaveDocument).not.toHaveBeenCalled();

    act(() => result.current.undo());
    expect(Array.from(result.current.data)).toEqual([0xff, 2, 3, 4]);
    expect(result.current.canUndo).toBe(true);
  });
});

describe("useBinaryEditor, Reset to the last saved version", () => {
  function openSample(autoSaveInterval = 0) {
    const hook = renderHook(() => useBinaryEditor({ autoSaveInterval }));
    act(() => hook.result.current.loadDocument(sampleDocument()));
    return hook;
  }
  const bytes = (result: { current: { data: Uint8Array } }) => Array.from(result.current.data);

  it("goes back to what Save wrote, not to what was opened", async () => {
    // Reset kept the document as it was when the page loaded. After a save it
    // "reset" to bytes older than the stored ones - which came back on reload.
    const { result } = openSample();
    act(() => result.current.overwrite(0, new Uint8Array([0xaa])));
    await act(async () => {
      await result.current.save();
    });
    act(() => result.current.overwrite(1, new Uint8Array([0xbb])));

    let reverted: unknown;
    act(() => {
      reverted = result.current.revertToSaved();
    });

    expect(bytes(result)).toEqual([0xaa, 2, 3, 4]);
    expect(result.current.isDirty).toBe(false);
    // Reset is not an edit: there is nothing to undo back into.
    expect(result.current.canUndo).toBe(false);
    expect(reverted).toMatchObject({ id: result.current.document?.id });
  });

  it("goes back to what auto-save wrote", async () => {
    jest.useFakeTimers();
    try {
      const { result } = openSample(1000);
      act(() => result.current.overwrite(0, new Uint8Array([0xaa])));
      await act(async () => {
        jest.advanceTimersByTime(1500);
      });
      expect(mockSaveDocument).toHaveBeenCalledTimes(1);
      act(() => result.current.overwrite(1, new Uint8Array([0xbb])));

      act(() => {
        result.current.revertToSaved();
      });

      expect(bytes(result)).toEqual([0xaa, 2, 3, 4]);
    } finally {
      jest.useRealTimers();
    }
  });

  it("goes back to the document as opened when it has not been saved since", () => {
    const { result } = openSample();
    act(() => result.current.overwrite(0, new Uint8Array([0xaa])));

    act(() => {
      result.current.revertToSaved();
    });

    expect(bytes(result)).toEqual([1, 2, 3, 4]);
  });

  it("stays on a file opened in place of the document, with that file's bytes", async () => {
    // After Open File, Reset put the previous document back.
    const { result } = openSample();
    const first = result.current.document!.id;
    await act(async () => {
      await result.current.loadFile(new File([new Uint8Array([9, 8, 7])], "other.bin"));
    });
    const opened = result.current.document!.id;
    expect(opened).not.toBe(first);
    act(() => result.current.overwrite(0, new Uint8Array([0xaa])));

    act(() => {
      result.current.revertToSaved();
    });

    expect(result.current.document?.id).toBe(opened);
    expect(bytes(result)).toEqual([9, 8, 7]);
  });

  it("brings back the bookmarks and the details that were saved", async () => {
    const { result } = openSample();
    const bookmark = { id: "b1", offset: 2, name: "IRQ vector", createdAt: 1 };
    act(() => result.current.updateBookmarks([bookmark]));
    await act(async () => {
      await result.current.save({ name: "Renamed", metadata: { ...result.current.document!.metadata, name: "Renamed" } });
    });
    act(() => result.current.updateMetadata({ ...result.current.document!.metadata, name: "Renamed" }));
    act(() => result.current.updateBookmarks([]));

    let reverted: { bookmarks: unknown[] } | null = null;
    act(() => {
      reverted = result.current.revertToSaved();
    });

    expect(reverted!.bookmarks).toEqual([bookmark]);
    expect(result.current.document).toMatchObject({ name: "Renamed", bookmarks: [bookmark] });
    expect(result.current.isDirty).toBe(false);
  });

  it("answers null with no document open", () => {
    const { result } = renderHook(() => useBinaryEditor({ autoSaveInterval: 0 }));

    expect(result.current.revertToSaved()).toBeNull();
  });
});

describe("useBinaryEditor, an auto-save that fails", () => {
  // It reached the console and nowhere else. The editor went on looking as
  // if its 30 second auto-save were keeping up.
  function openWithEdit() {
    const hook = renderHook(() => useBinaryEditor({ autoSaveInterval: 1000 }));
    act(() => hook.result.current.loadDocument(sampleDocument()));
    act(() => hook.result.current.overwrite(0, new Uint8Array([0xff])));
    return hook;
  }
  const tick = () =>
    act(async () => {
      jest.advanceTimersByTime(1500);
    });

  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it("says so, with the reason, and stays unsaved", async () => {
    mockSaveDocument.mockRejectedValue(new Error("The storage is full."));
    const quiet = jest.spyOn(console, "error").mockImplementation(() => undefined);
    const { result } = openWithEdit();
    expect(result.current.autoSaveError).toBeNull();

    await tick();

    expect(result.current.autoSaveError).toBe("The storage is full.");
    expect(result.current.isDirty).toBe(true);
    // Still in the console, for whoever is looking there.
    expect(quiet).toHaveBeenCalledWith("[binary-editor] auto-save failed:", expect.any(Error));
    quiet.mockRestore();
  });

  it("stops saying so once a save lands, auto or by hand", async () => {
    mockSaveDocument.mockRejectedValueOnce(new Error("The storage is full."));
    const quiet = jest.spyOn(console, "error").mockImplementation(() => undefined);
    const { result } = openWithEdit();
    await tick();
    expect(result.current.autoSaveError).not.toBeNull();

    await act(async () => {
      await result.current.save();
    });

    expect(result.current.autoSaveError).toBeNull();
    quiet.mockRestore();
  });

  it("does not carry one document's failure over to the next one opened", async () => {
    mockSaveDocument.mockRejectedValue(new Error("The storage is full."));
    const quiet = jest.spyOn(console, "error").mockImplementation(() => undefined);
    const { result } = openWithEdit();
    await tick();

    act(() => result.current.loadDocument(sampleDocument()));

    expect(result.current.autoSaveError).toBeNull();
    quiet.mockRestore();
  });
});

describe("useBinaryEditor persistence on exit", () => {
  it("flushes unsaved edits when the editor unmounts", () => {
    const { result, unmount } = renderHook(() => useBinaryEditor({ autoSaveInterval: 60_000 }));
    act(() => {
      result.current.loadDocument(sampleDocument());
    });
    act(() => {
      result.current.overwrite(0, new Uint8Array([0xff]));
    });
    expect(result.current.isDirty).toBe(true);
    expect(mockSaveDocument).not.toHaveBeenCalled();

    unmount();

    expect(mockSaveDocument).toHaveBeenCalledTimes(1);
    const saved = mockSaveDocument.mock.calls[0][0] as { data: Uint8Array };
    expect(Array.from(saved.data)).toEqual([0xff, 2, 3, 4]);
  });

  // The save on leaving is the one the leave dialog promises. When it failed,
  // the console heard of it and the user, on the next page by then, did not.
  it("tells its page when the save on leaving fails, with the document and the reason", async () => {
    mockSaveDocument.mockRejectedValue(new Error("The storage is full."));
    const quiet = jest.spyOn(console, "error").mockImplementation(() => undefined);
    const onExitSaveError = jest.fn();
    const { result, unmount } = renderHook(() => useBinaryEditor({ autoSaveInterval: 60_000, onExitSaveError }));
    act(() => result.current.loadDocument(sampleDocument()));
    act(() => result.current.overwrite(0, new Uint8Array([0xff])));
    const name = result.current.document!.name;

    unmount();
    await act(async () => {});

    expect(onExitSaveError).toHaveBeenCalledTimes(1);
    expect(onExitSaveError).toHaveBeenCalledWith(expect.objectContaining({ name }), "The storage is full.");
    // Still in the console, for whoever is looking there.
    expect(quiet).toHaveBeenCalledWith("[binary-editor] the save on leaving the editor failed:", expect.any(Error));
    quiet.mockRestore();
  });

  it("tells its page nothing when the save on leaving lands", async () => {
    mockSaveDocument.mockResolvedValue(undefined);
    const onExitSaveError = jest.fn();
    const { result, unmount } = renderHook(() => useBinaryEditor({ autoSaveInterval: 60_000, onExitSaveError }));
    act(() => result.current.loadDocument(sampleDocument()));
    act(() => result.current.overwrite(0, new Uint8Array([0xff])));

    unmount();
    await act(async () => {});

    expect(mockSaveDocument).toHaveBeenCalledTimes(1);
    expect(onExitSaveError).not.toHaveBeenCalled();
  });

  it("writes nothing on unmount when there are no unsaved edits", () => {
    const { result, unmount } = renderHook(() => useBinaryEditor({ autoSaveInterval: 60_000 }));
    act(() => {
      result.current.loadDocument(sampleDocument());
    });

    unmount();

    expect(mockSaveDocument).not.toHaveBeenCalled();
  });

  /*
   * The grid has always drawn a byte it is told is modified in amber, and
   * nobody told it: the editor kept no account of which bytes a save would write.
   */
  it("knows which bytes are not the saved ones, until they are saved or undone", async () => {
    const { result } = renderHook(() => useBinaryEditor({ autoSaveInterval: 0 }));
    await act(async () => {
      await result.current.loadFile(new File([new Uint8Array([1, 2, 3, 4])], "rom.bin"));
    });
    expect(result.current.modifiedOffsets.size).toBe(0);

    act(() => result.current.overwrite(1, new Uint8Array([0xaa])));
    act(() => result.current.overwrite(3, new Uint8Array([0xbb])));
    expect(result.current.modifiedOffsets.size).toBe(2);
    expect([0, 1, 2, 3].map((offset) => result.current.modifiedOffsets.has(offset))).toEqual([false, true, false, true]);

    // Back onto the saved bytes by undo: nothing is modified, as nothing is unsaved.
    act(() => result.current.undo());
    act(() => result.current.undo());
    expect(result.current.modifiedOffsets.size).toBe(0);

    act(() => result.current.overwrite(0, new Uint8Array([0xcc])));
    expect(result.current.modifiedOffsets.size).toBe(1);
    await act(async () => {
      await result.current.save();
    });
    expect(result.current.modifiedOffsets.size).toBe(0);
  });

  /*
   * A document has regions: stored with it, drawn in the grid, counted in
   * File Info. Nothing could set them, so there never were any.
   */
  it("marks the regions of a file its header identifies, when the file is opened", async () => {
    const { result } = renderHook(() => useBinaryEditor({ autoSaveInterval: 0 }));
    const ines = new Uint8Array(80);
    ines.set([0x4e, 0x45, 0x53, 0x1a]);

    await act(async () => {
      await result.current.loadFile(new File([ines], "game.nes"));
    });

    expect(result.current.document?.regions.map(({ name, start, end }) => ({ name, start, end }))).toEqual([{ name: "Header", start: 0, end: 15 }]);
    // They came with the file: there is nothing unsaved about them.
    expect(result.current.isDirty).toBe(false);
  });

  it("replaces the document's regions, which a save then writes with it", async () => {
    const { result } = renderHook(() => useBinaryEditor({ autoSaveInterval: 0 }));
    await act(async () => {
      await result.current.loadFile(new File([new Uint8Array(64)], "rom.bin"));
    });
    expect(result.current.document?.regions).toEqual([]);
    const regions = [{ id: "r1", name: "Vectors", start: 60, end: 63, color: "#ffb800", type: "data" as const }];

    act(() => result.current.updateRegions(regions));

    expect(result.current.document?.regions).toEqual(regions);
    expect(result.current.isDirty).toBe(true);

    await act(async () => {
      await result.current.save();
    });
    expect(result.current.isDirty).toBe(false);
    expect(mockSaveDocument.mock.calls.at(-1)?.[0].regions).toEqual(regions);

    // The same regions again are no change.
    act(() => result.current.updateRegions(regions));
    expect(result.current.isDirty).toBe(false);
    // Reset goes back to what was saved, regions included.
    act(() => result.current.updateRegions([]));
    expect(result.current.isDirty).toBe(true);
    act(() => {
      result.current.revertToSaved();
    });
    expect(result.current.document?.regions).toEqual(regions);
    expect(result.current.isDirty).toBe(false);
  });

  it("keeps the address an Intel HEX file gives its bytes, with the document", async () => {
    const { result } = renderHook(() => useBinaryEditor({ autoSaveInterval: 0 }));

    await act(async () => {
      await result.current.loadFile(new File([":04C00000DEADBEEF04\n:00000001FF\n"], "kernal.hex"));
    });

    expect(Array.from(result.current.data)).toEqual([0xde, 0xad, 0xbe, 0xef]);
    expect(result.current.document?.metadata.baseAddress).toBe(0xc000);
  });

  it("still loads the file when recording it as recent fails", async () => {
    mockAddRecentFile.mockRejectedValueOnce(new Error("QuotaExceededError"));
    const warn = jest.spyOn(console, "warn").mockImplementation(() => undefined);
    const { result } = renderHook(() => useBinaryEditor({ autoSaveInterval: 0 }));
    const bytes = new Uint8Array([9, 8, 7]);

    await act(async () => {
      await result.current.loadFile(new File([bytes], "rom.bin"));
    });
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 0));
    });

    // createDocumentFromFile names the document after the file, minus its extension.
    expect(result.current.document?.name).toBe("rom");
    expect(warn).toHaveBeenCalledWith(expect.stringMatching(/recent/i), expect.any(Error));
    warn.mockRestore();
  });
});

describe("useBinaryEditor storage injection", () => {
  it("saves through the injected document storage instead of the module default", async () => {
    const saveDocument = jest.fn().mockResolvedValue(undefined);
    const { result } = renderHook(() => useBinaryEditor({ autoSaveInterval: 0, documentStorage: { saveDocument } }));
    act(() => {
      result.current.loadDocument(sampleDocument());
    });
    act(() => {
      result.current.overwrite(0, new Uint8Array([0xaa]));
    });

    await act(async () => {
      await result.current.save();
    });

    expect(saveDocument).toHaveBeenCalledTimes(1);
    expect(mockSaveDocument).not.toHaveBeenCalled();
    expect(result.current.isDirty).toBe(false);
  });

  it("reads and writes display settings through the injected settings storage", async () => {
    const settingsStorage = {
      getDisplaySettings: jest.fn().mockResolvedValue(null),
      setDisplaySettings: jest.fn().mockResolvedValue(undefined),
      addRecentFile: jest.fn().mockResolvedValue(undefined),
    };
    const { result } = renderHook(() => useBinaryEditor({ autoSaveInterval: 0, settingsStorage }));
    await act(async () => {
      await Promise.resolve();
    });
    expect(settingsStorage.getDisplaySettings).toHaveBeenCalledTimes(1);

    act(() => {
      result.current.setDisplaySettings({});
    });

    expect(settingsStorage.setDisplaySettings).toHaveBeenCalledTimes(1);
  });
});

describe("useBinaryEditor when its display settings cannot be stored", () => {
  it("opens with the defaults and says why, instead of leaving a rejection unhandled", async () => {
    const warn = jest.spyOn(console, "warn").mockImplementation(() => {});
    const settingsStorage = {
      getDisplaySettings: jest.fn().mockRejectedValue(new DOMException("denied", "SecurityError")),
      setDisplaySettings: jest.fn().mockRejectedValue(new DOMException("full", "QuotaExceededError")),
      addRecentFile: jest.fn().mockResolvedValue(undefined),
    };

    const { result } = renderHook(() => useBinaryEditor({ autoSaveInterval: 0, settingsStorage }));
    await act(async () => {
      await Promise.resolve();
    });
    act(() => {
      result.current.setDisplaySettings({ bytesPerRow: 8 });
    });
    await act(async () => {
      await Promise.resolve();
    });

    // The setting applies for this session even though it could not be kept.
    expect(result.current.displaySettings.bytesPerRow).toBe(8);
    expect(warn).toHaveBeenCalledTimes(2);
    expect(String(warn.mock.calls[0][0])).toMatch(/display settings/i);
    warn.mockRestore();
  });

  it("writes a changed setting once", () => {
    // The write sat inside the state updater, which React may run twice.
    const settingsStorage = {
      getDisplaySettings: jest.fn().mockResolvedValue(null),
      setDisplaySettings: jest.fn().mockResolvedValue(undefined),
      addRecentFile: jest.fn().mockResolvedValue(undefined),
    };
    const { result } = renderHook(() => useBinaryEditor({ autoSaveInterval: 0, settingsStorage }), {
      wrapper: StrictMode,
    });

    act(() => {
      result.current.setDisplaySettings({ bytesPerRow: 8 });
    });

    expect(settingsStorage.setDisplaySettings).toHaveBeenCalledTimes(1);
    expect(settingsStorage.setDisplaySettings).toHaveBeenCalledWith(expect.objectContaining({ bytesPerRow: 8 }));
  });
});

describe("useBinaryEditor paste and cut with given bytes", () => {
  function loaded() {
    const hook = renderHook(() => useBinaryEditor({ autoSaveInterval: 0 }));
    act(() => {
      hook.result.current.loadDocument(sampleDocument());
    });
    return hook;
  }

  it("pastes over the bytes at the cursor, and selects what it pasted", () => {
    const { result } = loaded();
    act(() => result.current.setCursorOffset(1));
    act(() => result.current.pasteData(new Uint8Array([9, 9])));
    expect([...result.current.data]).toEqual([1, 9, 9, 4]);
    expect(result.current.selection).toMatchObject({ start: 1, end: 2 });
    expect(result.current.history.at(-1)?.label).toBe("Paste");
  });

  it("says how much of a paste did not fit before the end of the document", () => {
    const { result } = loaded();
    act(() => result.current.setCursorOffset(3));
    let outcome: ReturnType<typeof result.current.pasteData> | undefined;
    act(() => {
      outcome = result.current.pasteData(new Uint8Array([9, 8, 7]));
    });

    expect(outcome).toEqual({ written: 1, dropped: 2 });
    expect([...result.current.data]).toEqual([1, 2, 3, 9]);
  });

  it("says that all of a paste fits, at the cursor and over a selection", () => {
    const { result } = loaded();
    let atCursor: ReturnType<typeof result.current.pasteData> | undefined;
    act(() => {
      atCursor = result.current.pasteData(new Uint8Array([9, 9]));
    });
    expect(atCursor).toEqual({ written: 2, dropped: 0 });

    act(() => result.current.selectRange(3, 3));
    let overSelection: ReturnType<typeof result.current.pasteData> | undefined;
    act(() => {
      overSelection = result.current.pasteData(new Uint8Array([7, 7, 7]));
    });
    // Over a selection the paste replaces it whole, so nothing is dropped: the document grows.
    expect(overSelection).toEqual({ written: 3, dropped: 0 });
    expect(result.current.data).toHaveLength(6);
  });

  it("pastes nothing into an empty document, and leaves it clean with nothing to undo", () => {
    const hook = renderHook(() => useBinaryEditor({ autoSaveInterval: 0 }));
    act(() => {
      hook.result.current.loadDocument(createDocumentFromFile(new File([], "empty.bin"), new Uint8Array(0)));
    });
    let outcome: ReturnType<typeof hook.result.current.pasteData> | undefined;
    act(() => {
      outcome = hook.result.current.pasteData(new Uint8Array([1, 2, 3]));
    });

    expect(outcome).toEqual({ written: 0, dropped: 3 });
    expect(hook.result.current.isDirty).toBe(false);
    expect(hook.result.current.canUndo).toBe(false);
  });

  it("replaces the selection, however long, as one undoable step", () => {
    const { result } = loaded();
    act(() => result.current.selectRange(1, 2));
    act(() => result.current.pasteData(new Uint8Array([7, 7, 7])));
    expect([...result.current.data]).toEqual([1, 7, 7, 7, 4]);
    act(() => result.current.undo());
    expect([...result.current.data]).toEqual([1, 2, 3, 4]);
  });

  // Paste Insert read the clipboard itself, so nothing that holds the bytes already could call it.
  it("inserts pasted bytes at the cursor, growing the document by one undoable step, and selects them", () => {
    const { result } = loaded();
    act(() => result.current.setCursorOffset(1));

    let outcome!: { inserted: number; offset: number };
    act(() => {
      outcome = result.current.pasteInsertData(new Uint8Array([7, 8]));
    });

    expect(outcome).toEqual({ inserted: 2, offset: 1 });
    expect([...result.current.data]).toEqual([1, 7, 8, 2, 3, 4]);
    expect(result.current.selection).toMatchObject({ start: 1, end: 2 });
    act(() => result.current.undo());
    expect([...result.current.data]).toEqual([1, 2, 3, 4]);
  });

  it("inserts before the selection where there is one, and nothing for no bytes", () => {
    const { result } = loaded();
    act(() => result.current.selectRange(3, 2));

    act(() => {
      expect(result.current.pasteInsertData(new Uint8Array([9]))).toEqual({ inserted: 1, offset: 2 });
    });
    expect([...result.current.data]).toEqual([1, 2, 9, 3, 4]);
    act(() => {
      expect(result.current.pasteInsertData(new Uint8Array(0))).toEqual({ inserted: 0, offset: 2 });
    });
    expect(result.current.data).toHaveLength(5);
  });

  it("cuts the selection, returning the bytes removed", () => {
    const { result } = loaded();
    act(() => result.current.selectRange(0, 1));
    let removed!: Uint8Array;
    act(() => {
      removed = result.current.cutSelection();
    });
    expect([...removed]).toEqual([1, 2]);
    expect([...result.current.data]).toEqual([3, 4]);
    expect(result.current.selection).toBeNull();
  });

  it("cuts nothing without a selection", () => {
    const { result } = loaded();
    let removed!: Uint8Array;
    act(() => {
      removed = result.current.cutSelection();
    });
    expect(removed).toHaveLength(0);
    expect(result.current.data).toHaveLength(4);
  });
});
