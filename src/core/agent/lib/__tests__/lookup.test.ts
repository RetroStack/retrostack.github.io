/**
 * resolveByIdOrName, orNull and watchForNewEntry: what the tools' bindings
 * each wrote out for themselves.
 */
import { AgentToolError } from "@/core/agent/lib/registry";
import { orNull, resolveByIdOrName, watchForNewEntry } from "../lookup";

interface Song {
  id: string;
  name: string;
}

const SONGS: Song[] = [
  { id: "s1", name: "Overture" },
  { id: "s2", name: "Finale" },
  { id: "s3", name: "finale " },
  { id: "Overture", name: "Named like another's id" },
];
const WORDS = { id: (song: Song) => song.id, name: (song: Song) => song.name, one: "song", many: "songs", listTool: "chiptune_list_songs" };
const find = (ref: string) => resolveByIdOrName(SONGS, ref, WORDS);

/** The error a call throws, to assert on its code and message together. */
function thrown(run: () => unknown): { code: string; message: string } {
  try {
    run();
  } catch (error) {
    if (error instanceof AgentToolError) return { code: error.code, message: error.message };
    throw error;
  }
  throw new Error("nothing was thrown");
}

describe("resolveByIdOrName", () => {
  it("finds an item by its id", () => {
    expect(find("s2")).toBe(SONGS[1]);
  });

  it("takes an id before a name: a name that is another item's id does not shadow it", () => {
    expect(find("Overture")).toBe(SONGS[3]);
  });

  it("finds an item by its name when one item has it, whatever the case and the spaces around it", () => {
    expect(find("  named LIKE another's id ")).toBe(SONGS[3]);
  });

  it("asks for an id when several items have the name, and lists theirs", () => {
    expect(thrown(() => find("Finale"))).toEqual({
      code: "invalid-input",
      message: '2 songs are named "Finale"; give one of their ids: s2, s3.',
    });
  });

  it("says nothing has that id or name, and which tool lists them", () => {
    expect(thrown(() => find("Intermezzo"))).toEqual({
      code: "not-found",
      message: 'No song has the id or name "Intermezzo" (see chiptune_list_songs).',
    });
  });

  it("uses a tool's own words for a missing item where it has them", () => {
    const missing = (ref: string) => `No document to copy has the id or name "${ref}" (see binrom_list_copy_sources).`;

    expect(thrown(() => resolveByIdOrName(SONGS, "nope", { ...WORDS, missing }))).toEqual({
      code: "not-found",
      message: 'No document to copy has the id or name "nope" (see binrom_list_copy_sources).',
    });
  });

  it("finds nothing in an empty list", () => {
    expect(thrown(() => resolveByIdOrName([], "s1", WORDS)).code).toBe("not-found");
  });
});

describe("orNull", () => {
  it("gives what the lookup gives", () => {
    expect(orNull(() => find("s1"))).toBe(SONGS[0]);
  });

  it("gives null where the lookup refuses, for a caller that only asks whether there is one", () => {
    expect(orNull(() => find("Intermezzo"))).toBeNull();
    expect(orNull(() => find("Finale"))).toBeNull();
  });
});

describe("watchForNewEntry", () => {
  it("waits for the entry that was not there when the watch began, and gives it", async () => {
    let list: Song[] = [{ id: "a", name: "Before" }];
    const waited: { what?: string }[] = [];
    const ctx = {
      // The page's state catches up a moment after the action; the predicate is polled until it holds.
      waitFor: async (predicate: () => boolean, options?: { what?: string }) => {
        waited.push(options ?? {});
        expect(predicate()).toBe(false);
        list = [{ id: "b", name: "Before" }, ...list];
        expect(predicate()).toBe(true);
      },
    };

    const added = watchForNewEntry(() => list);
    const created = await added(ctx, "the new snapshot");

    // By its id, not its name: an older entry has the same name.
    expect(created).toEqual({ id: "b", name: "Before" });
    expect(waited).toEqual([{ what: "the new snapshot" }]);
  });

  it("does not take an entry that was already there for the new one", async () => {
    let list: Song[] = [{ id: "a", name: "One" }];
    const added = watchForNewEntry(() => list);
    list = [...list, { id: "c", name: "Two" }];

    const created = await added({ waitFor: async (predicate) => void expect(predicate()).toBe(true) }, "the new note");

    expect(created.id).toBe("c");
  });
});
