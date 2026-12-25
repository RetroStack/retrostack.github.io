/**
 * The last two hooks in the tool with no tests at all: notes attached to a
 * character set, and the state shared by all six import wizards.
 *
 * `useNotes` takes a `storage` option, so it gets the real in-memory store and
 * the assertions run against actual persistence. `useImportWizardState` does
 * not - it calls `useCharacterLibrary()` bare - so its collaborators are
 * mocked, and what is asserted is the metadata record it builds and where it
 * navigates afterwards, which is the part it owns.
 */
const push = jest.fn();
let editorReturnParams = "";
const save = jest.fn();
const takenNames = new Set<string>();
const nameExists = jest.fn(async (name: string) => takenNames.has(name));

jest.mock("next/navigation", () => ({
  useRouter: () => ({ push, replace: jest.fn(), back: jest.fn() }),
}));
jest.mock("@/tools/character-editor/hooks/useCharacterLibrary", () => ({
  useCharacterLibrary: () => ({ save, nameExists }),
}));
jest.mock("@/core/hooks/useToolContext", () => ({
  useToolEditorReturn: () => ({ buildEditorReturnParams: () => editorReturnParams }),
}));

import { act, renderHook, waitFor } from "@testing-library/react";
import { createMockCharacterSetStorage } from "@/tools/character-editor/lib/__tests__/memoryStorage";
import {
  createMockCharacters,
  createMockConfig,
  createMockSerializedCharacterSet,
} from "@/tools/character-editor/lib/__tests__/testUtils";
import type { ICharacterSetStorage } from "@/tools/character-editor/lib/storage/interfaces";
import { useNotes } from "../useNotes";
import { useImportWizardState } from "../useImportWizardState";

describe("useNotes", () => {
  let storage: ReturnType<typeof createMockCharacterSetStorage>;

  async function withSet(id = "set-1") {
    await storage.save(createMockSerializedCharacterSet({ metadata: { id, name: "Alpha" } }));
    return id;
  }

  function mount(characterSetId: string | null, options?: { enabled?: boolean; storage?: ICharacterSetStorage }) {
    return renderHook(() =>
      useNotes({ characterSetId, storage: options?.storage ?? storage, enabled: options?.enabled }),
    );
  }

  beforeEach(() => {
    storage = createMockCharacterSetStorage();
  });

  it("starts empty for a set with no notes", async () => {
    const id = await withSet();
    const { result } = mount(id);
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current).toMatchObject({ notes: [], hasNotes: false, loadError: null, actionError: null });
  });

  it("adds a note and reports that there are notes", async () => {
    const id = await withSet();
    const { result } = mount(id);
    await waitFor(() => expect(result.current.loading).toBe(false));

    let added = false;
    await act(async () => {
      added = await result.current.addNote("Bit 7 is unused");
    });

    expect(added).toBe(true);
    expect(result.current.notes.map((note) => note.text)).toEqual(["Bit 7 is unused"]);
    expect(result.current.hasNotes).toBe(true);
  });

  it("trims the text before storing it", async () => {
    const id = await withSet();
    const { result } = mount(id);
    await waitFor(() => expect(result.current.loading).toBe(false));

    await act(async () => {
      await result.current.addNote("   padded   ");
    });

    expect(result.current.notes[0].text).toBe("padded");
  });

  it("refuses a note that is only whitespace", async () => {
    const id = await withSet();
    const { result } = mount(id);
    await waitFor(() => expect(result.current.loading).toBe(false));

    let added = true;
    await act(async () => {
      added = await result.current.addNote("   ");
    });

    expect(added).toBe(false);
    expect(result.current.actionError).toBe("Note text cannot be empty");
    expect(result.current.notes).toEqual([]);
  });

  it("shows the newest note first", async () => {
    const id = await withSet();
    // Written directly so the timestamps are controlled: two notes added
    // through the hook in the same millisecond would sort arbitrarily.
    await storage.addNote(id, "older");
    await storage.addNote(id, "newer");
    const notes = await storage.getNotes(id);
    notes[0].createdAt = 1_000;
    notes[1].createdAt = 2_000;

    const { result } = mount(id);
    await waitFor(() => expect(result.current.notes).toHaveLength(2));

    expect(result.current.notes.map((note) => note.text)).toEqual(["newer", "older"]);
  });

  it("edits a note's text", async () => {
    const id = await withSet();
    const { result } = mount(id);
    await waitFor(() => expect(result.current.loading).toBe(false));
    await act(async () => {
      await result.current.addNote("first draft");
    });
    const noteId = result.current.notes[0].id;

    let updated = false;
    await act(async () => {
      updated = await result.current.updateNote(noteId, "second draft");
    });

    expect(updated).toBe(true);
    expect(result.current.notes[0].text).toBe("second draft");
  });

  it("refuses to blank a note by editing", async () => {
    const id = await withSet();
    const { result } = mount(id);
    await waitFor(() => expect(result.current.loading).toBe(false));
    await act(async () => {
      await result.current.addNote("keep me");
    });

    let updated = true;
    await act(async () => {
      updated = await result.current.updateNote(result.current.notes[0].id, "  ");
    });

    expect(updated).toBe(false);
    expect(result.current.notes[0].text).toBe("keep me");
  });

  it("deletes a note", async () => {
    const id = await withSet();
    const { result } = mount(id);
    await waitFor(() => expect(result.current.loading).toBe(false));
    await act(async () => {
      await result.current.addNote("temporary");
    });

    let deleted = false;
    await act(async () => {
      deleted = await result.current.deleteNote(result.current.notes[0].id);
    });

    expect(deleted).toBe(true);
    expect(result.current.hasNotes).toBe(false);
  });

  it("does nothing at all without a character set", async () => {
    const { result } = mount(null);
    await waitFor(() => expect(result.current.loading).toBe(false));

    let added = true;
    await act(async () => {
      added = await result.current.addNote("orphan");
    });

    expect(added).toBe(false);
    expect(result.current.actionError).toBe("No character set is open.");
  });

  it("declines to edit or delete without a character set", async () => {
    const { result } = mount(null);
    await waitFor(() => expect(result.current.loading).toBe(false));

    let outcomes: boolean[] = [];
    await act(async () => {
      outcomes = [
        await result.current.updateNote("note-1", "text"),
        await result.current.deleteNote("note-1"),
      ];
    });

    expect(outcomes).toEqual([false, false]);
  });

  it("holds off while disabled", async () => {
    const id = await withSet();
    await storage.addNote(id, "hidden");

    const { result } = mount(id, { enabled: false });
    await waitFor(() => expect(result.current.loading).toBe(false));

    // The notes panel is collapsed: reading them would be work nobody asked for.
    expect(result.current.notes).toEqual([]);
  });

  it("loads the other set's notes when the id changes", async () => {
    await withSet("set-1");
    await withSet("set-2");
    await storage.addNote("set-2", "belongs to two");

    const view = renderHook(({ id }: { id: string }) => useNotes({ characterSetId: id, storage }), {
      initialProps: { id: "set-1" },
    });
    await waitFor(() => expect(view.result.current.loading).toBe(false));
    expect(view.result.current.notes).toEqual([]);

    view.rerender({ id: "set-2" });

    await waitFor(() => expect(view.result.current.notes.map((n) => n.text)).toEqual(["belongs to two"]));
  });

  it("reports a read that fails and shows no stale notes", async () => {
    const failed = jest.spyOn(console, "error").mockImplementation(() => {});
    const id = await withSet();
    await storage.addNote(id, "readable");
    const broken = Object.assign(Object.create(Object.getPrototypeOf(storage)), storage, {
      getNotes: async () => {
        throw new Error("store is unavailable");
      },
    }) as ICharacterSetStorage;

    const { result } = mount(id, { storage: broken });

    await waitFor(() => expect(result.current.loadError).toBe("Could not load the notes: store is unavailable"));
    expect(result.current.actionError).toBeNull();
    expect(result.current.notes).toEqual([]);
    expect(result.current.loading).toBe(false);
    failed.mockRestore();
  });

  it.each([
    ["addNote", (r: ReturnType<typeof useNotes>) => r.addNote("text")],
    ["updateNote", (r: ReturnType<typeof useNotes>) => r.updateNote("note-1", "text")],
    ["deleteNote", (r: ReturnType<typeof useNotes>) => r.deleteNote("note-1")],
  ] as const)("reports a failing %s rather than throwing at the caller", async (method, call) => {
    const failed = jest.spyOn(console, "error").mockImplementation(() => {});
    const id = await withSet();
    const broken = Object.assign(Object.create(Object.getPrototypeOf(storage)), storage, {
      [method]: async () => {
        throw new Error(`${method} refused`);
      },
    }) as ICharacterSetStorage;

    const { result } = mount(id, { storage: broken });
    await waitFor(() => expect(result.current.loading).toBe(false));

    let outcome = true;
    await act(async () => {
      outcome = await call(result.current);
    });

    expect(outcome).toBe(false);
    expect(result.current.actionError).toBe(`${method} refused`);
    // Not a failed load: the dialog showed "Failed to load notes" for this, with the list gone and Add locked.
    expect(result.current.loadError).toBeNull();
    failed.mockRestore();
  });

  it.each([
    ["addNote", "Could not add the note.", (r: ReturnType<typeof useNotes>) => r.addNote("text")],
    ["updateNote", "Could not update the note.", (r: ReturnType<typeof useNotes>) => r.updateNote("note-1", "text")],
    ["deleteNote", "Could not delete the note.", (r: ReturnType<typeof useNotes>) => r.deleteNote("note-1")],
  ] as const)("says what could not be done when a failing %s gives no reason, and logs what was thrown", async (method, said, call) => {
    // "Failed to add note", where every other failure in the editor reads "Could not"; and logged under no name.
    const logged = jest.spyOn(console, "error").mockImplementation(() => {});
    const id = await withSet();
    const broken = Object.assign(Object.create(Object.getPrototypeOf(storage)), storage, {
      [method]: async () => {
        throw "nothing to go by";
      },
    }) as ICharacterSetStorage;
    const { result } = mount(id, { storage: broken });
    await waitFor(() => expect(result.current.loading).toBe(false));

    await act(async () => {
      await call(result.current);
    });

    expect(result.current.actionError).toBe(said);
    expect(logged).toHaveBeenCalledWith(expect.stringMatching(/^\[character-editor\] /), "nothing to go by");
    logged.mockRestore();
  });

  it("re-reads on demand", async () => {
    const id = await withSet();
    const { result } = mount(id);
    await waitFor(() => expect(result.current.loading).toBe(false));

    await storage.addNote(id, "added behind the hook's back");
    await act(async () => {
      await result.current.refresh();
    });

    expect(result.current.notes).toHaveLength(1);
  });
});

describe("useImportWizardState", () => {
  const characters = createMockCharacters(2, 8, 8);
  const config = createMockConfig();

  beforeEach(() => {
    push.mockReset();
    // The library stores a new set under an id of its own, which is the one to open.
    save.mockReset().mockResolvedValue("stored-1");
    takenNames.clear();
    editorReturnParams = "";
  });

  function mount(options?: Partial<Parameters<typeof useImportWizardState>[0]>) {
    return renderHook(() => useImportWizardState({ origin: "binary", ...options }));
  }

  it("starts on the first step with an empty, invalid name", () => {
    const { result } = mount();
    expect(result.current.step).toBe(1);
    expect(result.current.metadata.name).toBe("");
    expect(result.current.isMetadataValid).toBe(false);
  });

  it("accepts a name supplied by the importer", () => {
    const { result } = mount({ initialName: "From the file" });
    expect(result.current.metadata.name).toBe("From the file");
    expect(result.current.isMetadataValid).toBe(true);
  });

  it("treats a whitespace-only name as no name", () => {
    const { result } = mount();
    act(() => result.current.setName("   "));
    expect(result.current.isMetadataValid).toBe(false);
  });

  it("walks forward and back and stops at both ends", () => {
    const { result } = mount();

    act(() => result.current.handleBack());
    expect(result.current.step).toBe(1);

    act(() => result.current.handleNext());
    act(() => result.current.handleNext());
    act(() => result.current.handleNext());
    expect(result.current.step).toBe(3);

    act(() => result.current.handleBack());
    expect(result.current.step).toBe(2);
  });

  it("honours a shorter wizard", () => {
    const { result } = mount({ totalSteps: 2 });
    act(() => result.current.handleNext());
    act(() => result.current.handleNext());
    expect(result.current.step).toBe(2);
  });

  it("jumps straight to a step", () => {
    const { result } = mount();
    act(() => result.current.setStep(3));
    expect(result.current.step).toBe(3);
  });

  it("collects every metadata field", () => {
    const { result } = mount();

    act(() => {
      result.current.setName("Alpha");
      result.current.setDescription("A set");
      result.current.setManufacturer("Tandy");
      result.current.setSystem("TRS-80");
      result.current.setChip("MCM6670");
      result.current.setLocale("en-US");
      result.current.setSource("A scan");
      result.current.setTags(["8x8", "uppercase"]);
    });

    expect(result.current.metadata).toEqual({
      name: "Alpha",
      description: "A set",
      manufacturer: "Tandy",
      system: "TRS-80",
      chip: "MCM6670",
      locale: "en-US",
      source: "A scan",
      tags: ["8x8", "uppercase"],
    });
  });

  it("saves a complete record and returns to the library", async () => {
    const { result } = mount();
    act(() => {
      result.current.setName("  Alpha  ");
      result.current.setDescription("  A set  ");
      result.current.setManufacturer(" Tandy ");
      result.current.setTags(["8x8"]);
    });

    await act(async () => {
      await result.current.handleSave(characters, config);
    });

    const saved = save.mock.calls[0][0];
    expect(saved.metadata).toMatchObject({
      name: "Alpha",
      description: "A set",
      manufacturer: "Tandy",
      tags: ["8x8"],
      isBuiltIn: false,
      origin: "binary",
    });
    expect(saved.characters).toBe(characters);
    expect(push).toHaveBeenCalledWith("/tools/character-rom-editor");
  });

  it("attributes an unnamed source to the user", async () => {
    const { result } = mount({ initialName: "Alpha" });

    await act(async () => {
      await result.current.handleSave(characters, config);
    });

    // "yourself" is what the library shows for a set the user made, as opposed
    // to one that shipped with the app.
    expect(save.mock.calls[0][0].metadata.source).toBe("yourself");
  });

  it("stamps created and updated with the same moment", async () => {
    const { result } = mount({ initialName: "Alpha" });

    await act(async () => {
      await result.current.handleSave(characters, config);
    });

    const { createdAt, updatedAt } = save.mock.calls[0][0].metadata;
    expect(createdAt).toBe(updatedAt);
  });

  it("opens the editor on the new set when asked", async () => {
    const { result } = mount({ initialName: "Alpha" });

    await act(async () => {
      await result.current.handleSave(characters, config, true);
    });

    expect(save.mock.calls[0][0].metadata.id).not.toBe("stored-1");
    expect(push).toHaveBeenCalledWith("/tools/character-rom-editor/edit?id=stored-1");
  });

  it("saves under a free name when the library already has one by that name", async () => {
    takenNames.add("Alpha").add("Alpha (2)");
    const { result } = mount({ initialName: "Alpha" });

    await act(async () => {
      await result.current.handleSave(characters, config);
    });

    expect(save.mock.calls[0][0].metadata.name).toBe("Alpha (3)");
  });

  it("will not save without a name", async () => {
    const { result } = mount();

    await act(async () => {
      await result.current.handleSave(characters, config);
    });

    expect(save).not.toHaveBeenCalled();
    expect(result.current.saveError).toBe("A character set needs a name.");
  });

  it("will not save an empty set", async () => {
    const { result } = mount({ initialName: "Alpha" });

    await act(async () => {
      await result.current.handleSave([], config);
    });

    expect(save).not.toHaveBeenCalled();
    expect(result.current.saveError).toBe("No characters to save");
  });

  it("surfaces a failed save and stays put", async () => {
    save.mockRejectedValue(new Error("quota exceeded"));
    const { result } = mount({ initialName: "Alpha" });

    await act(async () => {
      await result.current.handleSave(characters, config);
    });

    expect(result.current.saveError).toBe("quota exceeded");
    expect(result.current.saving).toBe(false);
    expect(push).not.toHaveBeenCalled();
  });

  it("clears a previous error on the next attempt", async () => {
    save.mockRejectedValueOnce(new Error("quota exceeded"));
    const { result } = mount({ initialName: "Alpha" });
    await act(async () => {
      await result.current.handleSave(characters, config);
    });
    expect(result.current.saveError).toBe("quota exceeded");

    await act(async () => {
      await result.current.handleSave(characters, config);
    });

    expect(result.current.saveError).toBeNull();
  });

  it("lets the caller dismiss an error", async () => {
    const { result } = mount();
    await act(async () => {
      await result.current.handleSave(characters, config);
    });

    act(() => result.current.setSaveError(null));

    expect(result.current.saveError).toBeNull();
  });

  it("links back to the plain import hub", () => {
    const { result } = mount();
    expect(result.current.importHubUrl).toBe("/tools/character-rom-editor/import");
  });

  it("carries the editor's return parameters back to the hub", () => {
    // Arriving from an open editor, the hub link has to preserve the way back
    // or the user loses the document they were editing.
    editorReturnParams = "returnTo=edit&id=abc";
    const { result } = mount();
    expect(result.current.importHubUrl).toBe(
      "/tools/character-rom-editor/import?returnTo=edit&id=abc",
    );
  });
});
