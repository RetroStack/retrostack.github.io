/**
 * Bookmarks.
 *
 * Unusually for this tool, there is no pure module underneath — sorting, the
 * cap, the toggle, the next/previous cursor and the import merge are all
 * implemented in the hook, so this is the only place they can be tested.
 */
import { act, renderHook } from "@testing-library/react";
import { useBookmarks } from "../useBookmarks";
import { createBookmark, type Bookmark } from "@/tools/binary-editor/lib/types";

/** A bookmark with a controlled creation time, so `created` sorting is stable. */
function at(offset: number, name: string, createdAt = offset): Bookmark {
  return { ...createBookmark(offset, name, "#ff0000"), createdAt };
}

function mount(options: Parameters<typeof useBookmarks>[0] = {}) {
  return renderHook(() => useBookmarks(options));
}

describe("adding and removing", () => {
  it("starts empty", () => {
    const { result } = mount();
    expect(result.current.bookmarks).toEqual([]);
    expect(result.current.count).toBe(0);
    expect(result.current.isMaxReached).toBe(false);
  });

  it("adds a bookmark and returns it", () => {
    const { result } = mount();
    let added: Bookmark | null = null;
    act(() => {
      added = result.current.addBookmark(0x10, "header");
    });

    expect(added).toMatchObject({ offset: 0x10, name: "header" });
    expect(result.current.count).toBe(1);
  });

  it("takes a colour and a note", () => {
    const { result } = mount();
    act(() => {
      result.current.addBookmark(0, "tagged", "#00ff00", "a note");
    });
    expect(result.current.bookmarks[0]).toMatchObject({ color: "#00ff00" });
  });

  it("edits a bookmark in place", () => {
    const { result } = mount({ initialBookmarks: [at(4, "old")] });
    const id = result.current.bookmarks[0].id;

    act(() => result.current.updateBookmark(id, { name: "new" }));

    expect(result.current.bookmarks[0]).toMatchObject({ offset: 4, name: "new" });
  });

  it("removes one and clears them all", () => {
    const { result } = mount({ initialBookmarks: [at(0, "a"), at(4, "b")] });
    const id = result.current.bookmarks[0].id;

    act(() => result.current.removeBookmark(id));
    expect(result.current.count).toBe(1);

    act(() => result.current.clearBookmarks());
    expect(result.current.count).toBe(0);
  });

  it("removes several at once, as one change", () => {
    // One after another in the same pass, each removal started from the same list.
    const onChange = jest.fn();
    const { result } = mount({ initialBookmarks: [at(0, "a"), at(4, "b"), at(8, "c")], onChange });
    const [first, second] = result.current.bookmarks;

    act(() => result.current.removeBookmarks([first.id, second.id]));

    expect(result.current.bookmarks.map((bookmark) => bookmark.name)).toEqual(["c"]);
    expect(onChange).toHaveBeenCalledTimes(1);
  });

  it("announces every change", () => {
    const onChange = jest.fn();
    const { result } = mount({ onChange });

    act(() => {
      result.current.addBookmark(0, "a");
    });
    expect(onChange).toHaveBeenCalledTimes(1);

    act(() => result.current.clearBookmarks());
    expect(onChange).toHaveBeenCalledTimes(2);
  });
});

describe("the cap", () => {
  it("refuses past the maximum by returning null rather than throwing", () => {
    // One `act` per add: `addBookmark` closes over `bookmarks`, so two calls
    // in one batch both read the pre-batch list and the second overwrites the
    // first — the cap would never be reached.
    const { result } = mount({ maxBookmarks: 2 });
    act(() => {
      result.current.addBookmark(0, "a");
    });
    act(() => {
      result.current.addBookmark(4, "b");
    });

    let refused: Bookmark | null = at(8, "c");
    act(() => {
      refused = result.current.addBookmark(8, "c");
    });

    expect(refused).toBeNull();
    expect(result.current.count).toBe(2);
    expect(result.current.isMaxReached).toBe(true);
  });

  it("defaults to a hundred", () => {
    const many = Array.from({ length: 100 }, (_, i) => at(i, `b${i}`));
    const { result } = mount({ initialBookmarks: many });
    expect(result.current.isMaxReached).toBe(true);
  });
});

describe("sorting", () => {
  const unsorted = [at(0x20, "zeta", 300), at(0x00, "alpha", 100), at(0x10, "mid", 200)];

  it("sorts by offset by default", () => {
    const { result } = mount({ initialBookmarks: unsorted });
    expect(result.current.sortBy).toBe("offset");
    expect(result.current.sortedBookmarks.map((b) => b.offset)).toEqual([0x00, 0x10, 0x20]);
  });

  it("sorts by name", () => {
    const { result } = mount({ initialBookmarks: unsorted });
    act(() => result.current.setSortBy("name"));
    expect(result.current.sortedBookmarks.map((b) => b.name)).toEqual(["alpha", "mid", "zeta"]);
  });

  it("sorts by creation time newest first", () => {
    // Descending, unlike the other two — worth stating, because a reader would
    // reasonably expect all three to run the same way.
    const { result } = mount({ initialBookmarks: unsorted });
    act(() => result.current.setSortBy("created"));
    expect(result.current.sortedBookmarks.map((b) => b.createdAt)).toEqual([300, 200, 100]);
  });

  it("leaves the underlying list alone", () => {
    const { result } = mount({ initialBookmarks: unsorted });
    act(() => result.current.setSortBy("name"));
    expect(result.current.bookmarks.map((b) => b.offset)).toEqual([0x20, 0x00, 0x10]);
  });
});

describe("looking one up", () => {
  const marks = [at(0x00, "a"), at(0x10, "b"), at(0x20, "c")];

  it("finds one at an exact offset", () => {
    const { result } = mount({ initialBookmarks: marks });
    expect(result.current.getBookmarkAtOffset(0x10)?.name).toBe("b");
    expect(result.current.getBookmarkAtOffset(0x11)).toBeUndefined();
  });

  it("reports whether an offset is bookmarked", () => {
    const { result } = mount({ initialBookmarks: marks });
    expect(result.current.hasBookmarkAt(0x10)).toBe(true);
    expect(result.current.hasBookmarkAt(0x11)).toBe(false);
  });

  it("finds one by id", () => {
    const { result } = mount({ initialBookmarks: marks });
    const id = result.current.bookmarks[1].id;
    expect(result.current.getBookmarkById(id)?.offset).toBe(0x10);
  });
});

describe("the toggle", () => {
  it("adds when there is none", () => {
    const { result } = mount();
    act(() => {
      result.current.toggleBookmark(0x10);
    });
    expect(result.current.count).toBe(1);
  });

  it("loses one of two adds batched into a single update", () => {
    // The consequence of the closure above, stated rather than worked around:
    // two adds in one tick both read the pre-tick list, so the second replaces
    // the first. Current behaviour; the UI only ever adds one at a time.
    const { result } = mount();
    act(() => {
      result.current.addBookmark(0, "a");
      result.current.addBookmark(4, "b");
    });

    expect(result.current.count).toBe(1);
  });

  it("names an untitled bookmark after its address", () => {
    const { result } = mount();
    act(() => {
      result.current.toggleBookmark(0x1f);
    });
    expect(result.current.bookmarks[0].name).toBe("Bookmark at 0x1F");
  });

  it("removes an existing one and reports null", () => {
    const { result } = mount({ initialBookmarks: [at(0x10, "b")] });
    let outcome: Bookmark | null = at(0, "x");
    act(() => {
      outcome = result.current.toggleBookmark(0x10);
    });

    expect(outcome).toBeNull();
    expect(result.current.count).toBe(0);
  });
});

describe("stepping between bookmarks", () => {
  const marks = [at(0x00, "a"), at(0x10, "b"), at(0x20, "c")];

  it("finds the next one strictly after the offset", () => {
    // Strict, so standing on a bookmark moves off it rather than finding
    // itself and stalling.
    const { result } = mount({ initialBookmarks: marks });
    expect(result.current.getNextBookmark(0x10)?.offset).toBe(0x20);
    expect(result.current.getNextBookmark(0x0f)?.offset).toBe(0x10);
  });

  it("finds the previous one strictly before the offset", () => {
    const { result } = mount({ initialBookmarks: marks });
    expect(result.current.getPrevBookmark(0x10)?.offset).toBe(0x00);
  });

  it("returns nothing past either end", () => {
    const { result } = mount({ initialBookmarks: marks });
    expect(result.current.getNextBookmark(0x20)).toBeUndefined();
    expect(result.current.getPrevBookmark(0x00)).toBeUndefined();
  });

  it("works regardless of the order they were added in", () => {
    const { result } = mount({ initialBookmarks: [at(0x20, "c"), at(0x00, "a")] });
    expect(result.current.getNextBookmark(0x00)?.offset).toBe(0x20);
  });
});

describe("import and export", () => {
  it("merges without duplicating an offset already bookmarked", () => {
    const { result } = mount({ initialBookmarks: [at(0x00, "mine")] });

    act(() => result.current.importBookmarks([at(0x00, "theirs"), at(0x10, "new")]));

    expect(result.current.count).toBe(2);
    expect(result.current.getBookmarkAtOffset(0x00)?.name).toBe("mine");
  });

  it("replaces the whole set when asked", () => {
    const { result } = mount({ initialBookmarks: [at(0x00, "mine")] });

    act(() => result.current.importBookmarks([at(0x10, "theirs")], true));

    expect(result.current.bookmarks.map((b) => b.name)).toEqual(["theirs"]);
  });

  it("truncates an import to the cap, on both paths", () => {
    const incoming = Array.from({ length: 5 }, (_, i) => at(i * 4, `b${i}`));

    const merge = mount({ maxBookmarks: 3 });
    act(() => merge.result.current.importBookmarks(incoming));
    expect(merge.result.current.count).toBe(3);

    const replace = mount({ maxBookmarks: 3 });
    act(() => replace.result.current.importBookmarks(incoming, true));
    expect(replace.result.current.count).toBe(3);
  });

  it("exports a copy, not the live list", () => {
    const { result } = mount({ initialBookmarks: [at(0x00, "a")] });
    const exported = result.current.exportBookmarks();

    exported.push(at(0x10, "b"));

    expect(result.current.count).toBe(1);
  });
});
