/**
 * The scope's and the editor's preferences, remembered per browser.
 *
 * Both keys were declared with their purpose written beside them, and nothing
 * read or wrote either: the scope's colour and the roll's snap and note
 * length went back to their defaults on every visit.
 */
import {
  DEFAULT_EDITOR_PREFERENCES,
  DEFAULT_SCOPE_PREFERENCE,
  readEditorPreferences,
  readScopePreference,
  writeEditorPreferences,
  writeScopePreference,
} from "../preferences";
import { CHIPTUNE_STORAGE_KEY_EDITOR_PREFS, CHIPTUNE_STORAGE_KEY_SCOPE_PRESET } from "../keys";

/** A store in memory, with the two calls the preferences make. */
function memory(initial: Record<string, string> = {}) {
  const items = new Map(Object.entries(initial));
  return {
    getItem: (key: string) => items.get(key) ?? null,
    setItem: (key: string, value: string) => void items.set(key, value),
    items,
  };
}

const broken = {
  getItem: (): string | null => {
    throw new Error("storage is off");
  },
  setItem: (): void => {
    throw new Error("storage is full");
  },
};

describe("the scope's preference", () => {
  it("is the waveform in green phosphor until one is chosen", () => {
    expect(DEFAULT_SCOPE_PREFERENCE).toEqual({ mode: "wave", phosphorId: "green" });
    expect(readScopePreference(memory())).toEqual(DEFAULT_SCOPE_PREFERENCE);
  });

  it("comes back as it was written, under the scope's key", () => {
    const store = memory();

    writeScopePreference({ mode: "spectrum", phosphorId: "amber" }, store);

    expect([...store.items.keys()]).toEqual([CHIPTUNE_STORAGE_KEY_SCOPE_PRESET]);
    expect(readScopePreference(store)).toEqual({ mode: "spectrum", phosphorId: "amber" });
  });

  it("takes each part by itself: a colour the palette no longer has does not lose the mode", () => {
    const store = memory({ [CHIPTUNE_STORAGE_KEY_SCOPE_PRESET]: JSON.stringify({ mode: "spectrum", phosphorId: "plasma" }) });

    expect(readScopePreference(store)).toEqual({ mode: "spectrum", phosphorId: "green" });
  });

  it.each([
    ["text that is not JSON", "{not json"],
    ["a value that is not an object", JSON.stringify("amber")],
    ["null", "null"],
    ["parts of the wrong kind", JSON.stringify({ mode: 3, phosphorId: ["amber"] })],
  ])("falls back to the default for %s", (_, stored) => {
    expect(readScopePreference(memory({ [CHIPTUNE_STORAGE_KEY_SCOPE_PRESET]: stored }))).toEqual(DEFAULT_SCOPE_PREFERENCE);
  });

  it("is the default, and no failure, where the browser's storage is off", () => {
    expect(readScopePreference(broken)).toEqual(DEFAULT_SCOPE_PREFERENCE);
    expect(() => writeScopePreference({ mode: "spectrum", phosphorId: "amber" }, broken)).not.toThrow();
  });
});

describe("the editor's preferences", () => {
  it("are a snap of four rows and notes four rows long until others are chosen", () => {
    expect(DEFAULT_EDITOR_PREFERENCES).toEqual({ snapDivision: 4, defaultNoteLength: 4 });
    expect(readEditorPreferences(memory())).toEqual(DEFAULT_EDITOR_PREFERENCES);
  });

  it("come back as they were written, under the editor's key", () => {
    const store = memory();

    writeEditorPreferences({ snapDivision: 0, defaultNoteLength: 12 }, store);

    expect([...store.items.keys()]).toEqual([CHIPTUNE_STORAGE_KEY_EDITOR_PREFS]);
    // Snap off is a choice like any other, and a note takes the length of the last one drawn, whatever it was.
    expect(readEditorPreferences(store)).toEqual({ snapDivision: 0, defaultNoteLength: 12 });
  });

  it.each([
    ["a snap the status bar does not offer", { snapDivision: 3, defaultNoteLength: 8 }, { snapDivision: 4, defaultNoteLength: 8 }],
    ["a note of no length", { snapDivision: 8, defaultNoteLength: 0 }, { snapDivision: 8, defaultNoteLength: 4 }],
    ["a note of part of a row", { snapDivision: 8, defaultNoteLength: 2.5 }, { snapDivision: 8, defaultNoteLength: 4 }],
    ["a note longer than a pattern can be", { snapDivision: 8, defaultNoteLength: 100_001 }, { snapDivision: 8, defaultNoteLength: 4 }],
    ["numbers written as text", { snapDivision: "8", defaultNoteLength: "8" }, DEFAULT_EDITOR_PREFERENCES],
  ])("take the default for %s, and keep the part that is good", (_, stored, expected) => {
    const store = memory({ [CHIPTUNE_STORAGE_KEY_EDITOR_PREFS]: JSON.stringify(stored) });

    expect(readEditorPreferences(store)).toEqual(expected);
  });

  it("fall back to the defaults for text that is not JSON", () => {
    expect(readEditorPreferences(memory({ [CHIPTUNE_STORAGE_KEY_EDITOR_PREFS]: "4,4" }))).toEqual(DEFAULT_EDITOR_PREFERENCES);
  });

  it("are the defaults, and no failure, where the browser's storage is off", () => {
    expect(readEditorPreferences(broken)).toEqual(DEFAULT_EDITOR_PREFERENCES);
    expect(() => writeEditorPreferences({ snapDivision: 8, defaultNoteLength: 8 }, broken)).not.toThrow();
  });
});
