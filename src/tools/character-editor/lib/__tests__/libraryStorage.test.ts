/**
 * The in-memory library that page suites run the real hook over.
 */
import { createMockCharacterSet, createMockSerializedCharacterSet } from "./testUtils";
import { libraryStorage, listInStoredOrder, removeStoredSet, resetLibraryStorage, storeSet } from "./libraryStorage";

const listed = async () => (await libraryStorage.current.getAll()).map((set) => set.metadata.name);

beforeEach(() => {
  resetLibraryStorage();
});
afterEach(() => {
  jest.restoreAllMocks();
});

/*
 * The store lists the newest first, and a seeded set is stamped by the clock.
 * Three sets stored in one millisecond listed in the order stored; a
 * millisecond apart they listed backwards, and a suite that named the order
 * failed once in a while.
 */
describe("the order seeded sets are listed in", () => {
  /** A clock that moves on between any two readings, as a slow machine's does. */
  const tickingClock = () => {
    let now = 1_700_000_000_000;
    jest.spyOn(Date, "now").mockImplementation(() => (now += 7));
  };

  it("is the order they were stored in, whatever the clock said in between", async () => {
    tickingClock();

    for (const name of ["Alpha", "Beta", "Gamma"]) storeSet(createMockCharacterSet({ metadata: { id: name.toLowerCase(), name } }));

    expect(await listed()).toEqual(["Alpha", "Beta", "Gamma"]);
  });

  it("is that order for sets pushed into the store as stored records, once asked", async () => {
    tickingClock();
    libraryStorage.current.sets.push(
      createMockSerializedCharacterSet({ metadata: { id: "alpha", name: "Alpha" } }),
      createMockSerializedCharacterSet({ metadata: { id: "beta", name: "Beta" } }),
    );

    listInStoredOrder();

    expect(await listed()).toEqual(["Alpha", "Beta"]);
  });

  it("puts a set the page saves afterwards first, as the newest", async () => {
    storeSet(createMockCharacterSet({ metadata: { id: "alpha", name: "Alpha" } }));

    await libraryStorage.current.save(createMockSerializedCharacterSet({ metadata: { id: "new", name: "Saved just now", updatedAt: Date.now() } }));

    expect(await listed()).toEqual(["Saved just now", "Alpha"]);
  });
});

describe("storeSet and removeStoredSet", () => {
  it("replaces the set that has the id, and takes one out", async () => {
    storeSet(createMockCharacterSet({ metadata: { id: "a", name: "Alpha" } }));
    storeSet(createMockCharacterSet({ metadata: { id: "b", name: "Beta" } }));

    storeSet(createMockCharacterSet({ metadata: { id: "a", name: "Alpha, again" } }));
    expect(await listed()).toEqual(["Alpha, again", "Beta"]);

    removeStoredSet("a");
    expect(await listed()).toEqual(["Beta"]);
  });
});
