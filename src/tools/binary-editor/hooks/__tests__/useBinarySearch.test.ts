/**
 * The binary editor's search state.
 *
 * The matching itself is pure and already covered
 * (`lib/search/__tests__/{hexSearch,textSearch,wildcard}.test.ts`); what lives
 * here is everything around it — the query, the deferred run, the match cursor
 * and its wrap behaviour, and the two stateless lookups the grid uses.
 *
 * `search()` defers its work through `setTimeout(…, 0)` so the UI can paint
 * first, which means its `setState` calls land outside the synchronous act
 * scope. Every assertion on results therefore goes through `waitFor` on real
 * timers rather than a bare read after the call.
 */
import { act, renderHook, waitFor } from "@testing-library/react";
import { useBinarySearch } from "../useBinarySearch";
import type { SearchMatch, SearchQuery, SearchResults } from "@/tools/binary-editor/lib/types";

/** "AB" appears at 0 and 8; "CD" only at 4. */
const DATA = new Uint8Array([
  0x41, 0x42, 0x00, 0x00, 0x43, 0x44, 0x00, 0x00, 0x41, 0x42, 0x00, 0x00,
]);

function mount(data: Uint8Array = DATA, options: Partial<Parameters<typeof useBinarySearch>[0]> = {}) {
  return renderHook((props: { data: Uint8Array }) => useBinarySearch({ data: props.data, ...options }), {
    initialProps: { data },
  });
}

/** Set a pattern and run the search, settling the deferred work. */
async function run(
  result: { current: ReturnType<typeof useBinarySearch> },
  pattern: string,
  type: "hex" | "text" | "wildcard" = "hex",
) {
  act(() => {
    result.current.setType(type);
    result.current.setPattern(pattern);
  });
  act(() => {
    result.current.search();
  });
  await waitFor(() => expect(result.current.isSearching).toBe(false));
}

describe("the query", () => {
  it("starts on an empty hex pattern that wraps", () => {
    const { result } = mount();
    expect(result.current.query).toMatchObject({
      type: "hex",
      pattern: "",
      wrap: true,
      caseSensitive: false,
      wholeWord: false,
    });
  });

  it("treats an empty pattern as invalid", () => {
    const { result } = mount();
    expect(result.current.isValidPattern).toBe(false);
    act(() => result.current.setPattern("   "));
    expect(result.current.isValidPattern).toBe(false);
  });

  it.each([
    ["hex", "41 42", true],
    ["hex", "ZZ", false],
    ["text", "AB", true],
    ["wildcard", "41 ??", true],
  ] as const)("validates a %s pattern %s as %s", (type, pattern, valid) => {
    const { result } = mount();
    act(() => {
      result.current.setType(type);
      result.current.setPattern(pattern);
    });
    expect(result.current.isValidPattern).toBe(valid);
  });

  it("merges a partial update rather than replacing the query", () => {
    const { result } = mount();
    act(() => result.current.setQuery({ pattern: "41" }));
    expect(result.current.query).toMatchObject({ pattern: "41", type: "hex", wrap: true });
  });

  it("toggles case sensitivity and whole-word", () => {
    const { result } = mount();
    act(() => result.current.toggleCaseSensitive());
    expect(result.current.query.caseSensitive).toBe(true);
    act(() => result.current.toggleWholeWord());
    expect(result.current.query.wholeWord).toBe(true);
    act(() => result.current.toggleCaseSensitive());
    expect(result.current.query.caseSensitive).toBe(false);
  });
});

describe("running a search", () => {
  it("finds every occurrence of a hex pattern", async () => {
    const { result } = mount();
    await run(result, "41 42");

    expect(result.current.matchCount).toBe(2);
    expect(result.current.results?.matches.map((m: SearchMatch) => m.offset)).toEqual([0, 8]);
  });

  it("selects the first match", async () => {
    const { result } = mount();
    await run(result, "41 42");

    expect(result.current.currentIndex).toBe(0);
    expect(result.current.currentMatch?.offset).toBe(0);
  });

  it("finds text", async () => {
    const { result } = mount();
    await run(result, "CD", "text");

    expect(result.current.matchCount).toBe(1);
    expect(result.current.currentMatch?.offset).toBe(4);
  });

  it("finds a wildcard pattern", async () => {
    const { result } = mount();
    await run(result, "41 ??", "wildcard");

    expect(result.current.matchCount).toBe(2);
  });

  it("reports no matches without failing", async () => {
    const { result } = mount();
    await run(result, "99 99");

    expect(result.current.matchCount).toBe(0);
    expect(result.current.currentIndex).toBe(-1);
    expect(result.current.currentMatch).toBeNull();
  });

  it("clears the results for an invalid pattern instead of searching", async () => {
    const { result } = mount();
    await run(result, "41 42");
    expect(result.current.matchCount).toBe(2);

    act(() => result.current.setPattern("ZZ"));
    act(() => result.current.search());

    expect(result.current.results).toBeNull();
    expect(result.current.currentIndex).toBe(-1);
  });

  it("caps the results at maxResults", async () => {
    const { result } = mount(new Uint8Array(64).fill(0), { maxResults: 3 });
    await run(result, "00");

    expect(result.current.matchCount).toBe(3);
    // And says that it stopped short: there were 61 more.
    expect(result.current.results?.truncated).toBe(true);
  });

  // The page drew its "+" for exactly 10,000 matches, more or not.
  it("does not call the results cut short when there are exactly as many matches as the limit", async () => {
    const { result } = mount(new Uint8Array([0, 1, 0, 1, 0, 1]), { maxResults: 3 });
    await run(result, "00");

    expect(result.current.matchCount).toBe(3);
    expect(result.current.results?.truncated).toBe(false);
  });

  it("does not call them cut short when there are fewer", async () => {
    const { result } = mount();
    await run(result, "41 42");

    expect(result.current.matchCount).toBe(2);
    expect(result.current.results?.truncated).toBe(false);
  });

  it("announces completion with the results", async () => {
    const onSearchComplete = jest.fn();
    const { result } = mount(DATA, { onSearchComplete });
    await run(result, "41 42");

    await waitFor(() => expect(onSearchComplete).toHaveBeenCalledTimes(1));
    expect((onSearchComplete.mock.calls[0][0] as SearchResults).matches).toHaveLength(2);
  });

  it("searches the data it has now, not the data it started with", async () => {
    // `dataRef` exists because the search body runs a tick later; a document
    // edited in between must not be searched in its previous state.
    const { result, rerender } = mount(DATA);
    rerender({ data: new Uint8Array([0x41, 0x42]) });
    await run(result, "41 42");

    expect(result.current.matchCount).toBe(1);
  });

  it("clears back to the default query", async () => {
    const { result } = mount();
    await run(result, "41 42");

    act(() => result.current.clear());

    expect(result.current.results).toBeNull();
    expect(result.current.currentIndex).toBe(-1);
    expect(result.current.query.pattern).toBe("");
  });
});

/*
 * Results are offsets into the bytes that were searched. They were kept when
 * the bytes changed: after Open File the new document showed the old one's
 * matches highlighted and Next jumped to them, and after an edit or an undo
 * the highlights sat on bytes that no longer matched.
 */
describe("results, once the data is no longer what was searched", () => {
  it("are gone when another document's bytes arrive, and the query stays", async () => {
    const onNavigateToMatch = jest.fn();
    const { result, rerender } = mount(DATA, { onNavigateToMatch });
    await run(result, "41 42");
    expect(result.current.matchCount).toBe(2);
    onNavigateToMatch.mockClear();

    rerender({ data: new Uint8Array([0x00, 0x00, 0x41, 0x42]) });

    expect(result.current.results).toBeNull();
    expect(result.current.matchCount).toBe(0);
    expect(result.current.currentIndex).toBe(-1);
    expect(result.current.currentMatch).toBeNull();
    // The query is what the user typed; only what it found is stale.
    expect(result.current.query.pattern).toBe("41 42");

    // Next has nowhere to go until the search is run again.
    act(() => result.current.nextMatch());
    expect(onNavigateToMatch).not.toHaveBeenCalled();
  });

  it("are gone after an edit to the bytes, even one that leaves the length alone", async () => {
    const { result, rerender } = mount(DATA);
    await run(result, "41 42");
    const edited = new Uint8Array(DATA);
    edited[0] = 0xff;

    rerender({ data: edited });

    expect(result.current.results).toBeNull();
  });

  it("come back when the search is run again, over the new bytes", async () => {
    const { result, rerender } = mount(DATA);
    await run(result, "41 42");
    rerender({ data: new Uint8Array([0x00, 0x00, 0x41, 0x42]) });

    act(() => {
      result.current.search();
    });
    await waitFor(() => expect(result.current.matchCount).toBe(1));

    expect(result.current.results?.matches[0]).toMatchObject({ offset: 2 });
    expect(result.current.currentIndex).toBe(0);
  });

  it("stand for as long as the bytes are the ones searched, whatever else renders", async () => {
    const { result, rerender } = mount(DATA);
    await run(result, "41 42");
    act(() => result.current.nextMatch());

    rerender({ data: DATA });

    expect(result.current.matchCount).toBe(2);
    expect(result.current.currentIndex).toBe(1);
  });
});

describe("moving between matches", () => {
  it("steps forward and back", async () => {
    const { result } = mount();
    await run(result, "41 42");

    act(() => result.current.nextMatch());
    expect(result.current.currentIndex).toBe(1);
    act(() => result.current.previousMatch());
    expect(result.current.currentIndex).toBe(0);
  });

  it("wraps past the last match and before the first", async () => {
    const { result } = mount();
    await run(result, "41 42");

    act(() => result.current.nextMatch());
    act(() => result.current.nextMatch());
    expect(result.current.currentIndex).toBe(0);

    act(() => result.current.previousMatch());
    expect(result.current.currentIndex).toBe(1);
  });

  it("stops at the ends when wrapping is off", async () => {
    // The branch a test that only ever uses the default would miss entirely.
    const { result } = mount();
    act(() => result.current.setQuery({ wrap: false }));
    await run(result, "41 42");

    act(() => result.current.nextMatch());
    act(() => result.current.nextMatch());
    expect(result.current.currentIndex).toBe(1);

    act(() => result.current.previousMatch());
    act(() => result.current.previousMatch());
    expect(result.current.currentIndex).toBe(0);
  });

  it("announces each move", async () => {
    const onNavigateToMatch = jest.fn();
    const { result } = mount(DATA, { onNavigateToMatch });
    await run(result, "41 42");
    onNavigateToMatch.mockClear();

    act(() => result.current.nextMatch());

    expect(onNavigateToMatch).toHaveBeenCalledWith(expect.objectContaining({ offset: 8 }), 1);
  });

  it("jumps to a match by index and ignores one out of range", async () => {
    const { result } = mount();
    await run(result, "41 42");

    act(() => result.current.goToMatch(1));
    expect(result.current.currentIndex).toBe(1);

    act(() => result.current.goToMatch(99));
    expect(result.current.currentIndex).toBe(1);
    act(() => result.current.goToMatch(-1));
    expect(result.current.currentIndex).toBe(1);
  });

  it("does nothing without results", () => {
    const { result } = mount();
    act(() => {
      result.current.nextMatch();
      result.current.previousMatch();
    });
    expect(result.current.currentIndex).toBe(-1);
  });
});

describe("the stateless lookups", () => {
  it("finds the next match after an offset without moving the cursor", async () => {
    const { result } = mount();
    await run(result, "41 42");

    const match = result.current.findNext(1);

    expect(match?.offset).toBe(8);
    expect(result.current.currentIndex).toBe(0);
  });

  it("searches backward from an offset, inclusive of it", async () => {
    const { result } = mount();
    await run(result, "41 42");

    // 8 is itself a match, and the backward search starts there rather than
    // below it.
    expect(result.current.findPrevious(8)?.offset).toBe(8);
    expect(result.current.findPrevious(7)?.offset).toBe(0);
  });

  it("wraps past the ends, because the query wraps", async () => {
    const { result } = mount();
    await run(result, "41 42");

    // Both lookups pass `query.wrap` through, which defaults to true — so past
    // the end is the beginning, not nothing.
    expect(result.current.findNext(100)?.offset).toBe(0);
    // Backward from 0 finds 0 itself, the same inclusivity as above.
    expect(result.current.findPrevious(0)?.offset).toBe(0);
  });

  it("returns null past the ends when the query does not wrap", async () => {
    const { result } = mount();
    act(() => result.current.setQuery({ wrap: false }));
    await run(result, "41 42");

    expect(result.current.findNext(100)).toBeNull();
  });

  it("returns null with no results at all", () => {
    const { result } = mount();
    expect(result.current.findNext(0)).toBeNull();
    expect(result.current.findPrevious(0)).toBeNull();
  });

  /*
   * Both lookups switch on `query.type` and rebuild the search options by hand,
   * once per type per direction - six near-identical blocks. Only the hex ones
   * are exercised above, so a typo in any of the other four (a dropped `wrap`,
   * a `direction` copied from the block above) would be invisible.
   */
  it("searches text in both directions, passing the case flag through", async () => {
    const { result } = mount();
    // Lower case against upper-case bytes: matching at all is the assertion,
    // because `caseSensitive` defaults to false and has to reach the searcher.
    await run(result, "ab", "text");

    expect(result.current.findNext(1)?.offset).toBe(8);
    expect(result.current.findPrevious(7)?.offset).toBe(0);
  });

  it("finds nothing for text of the wrong case once the flag is set", async () => {
    const { result } = mount();
    act(() => result.current.toggleCaseSensitive());
    await run(result, "ab", "text");

    expect(result.current.findNext(0)).toBeNull();
    expect(result.current.findPrevious(11)).toBeNull();
  });

  it("searches wildcards in both directions", async () => {
    const { result } = mount();
    await run(result, "41 ??", "wildcard");

    expect(result.current.findNext(1)?.offset).toBe(8);
    expect(result.current.findPrevious(7)?.offset).toBe(0);
  });
});

/*
 * A search that threw was reported as a search that found nothing: the catch
 * emptied the results and said no more. A defect in a searcher read as "no
 * matches".
 */
describe("a search that throws", () => {
  it("still ends with no matches, and logs what kind of search failed and why", async () => {
    const error = jest.spyOn(console, "error").mockImplementation(() => {});
    // A document whose bytes cannot be read: the searcher throws on the first.
    const unreadable = new Proxy(new Uint8Array(4), {
      get(target, key) {
        if (typeof key === "string" && /^[0-9]+$/.test(key)) throw new Error("The bytes cannot be read.");
        const value = Reflect.get(target, key);
        return typeof value === "function" ? value.bind(target) : value;
      },
    });
    const { result } = mount(unreadable);

    await run(result, "DE AD");

    expect(result.current.results?.matches).toEqual([]);
    expect(error).toHaveBeenCalledTimes(1);
    expect(error).toHaveBeenCalledWith("[binary-editor] the hex search failed:", expect.objectContaining({ message: "The bytes cannot be read." }));
    error.mockRestore();
  });
});

describe("why a pattern cannot be searched for", () => {
  it("is said beside whether it can, and the two agree", () => {
    const { result } = mount();

    act(() => result.current.setPattern("FF0"));
    expect(result.current.isValidPattern).toBe(false);
    expect(result.current.patternProblem).toBe("Hex needs pairs of digits, such as FF 00 AB.");

    act(() => result.current.setPattern("FF 00"));
    expect(result.current.isValidPattern).toBe(true);
    expect(result.current.patternProblem).toBeNull();
  });

  it("is nothing for an empty pattern, which still cannot be searched for", () => {
    const { result } = mount();

    expect(result.current.isValidPattern).toBe(false);
    expect(result.current.patternProblem).toBeNull();
  });
});

/*
 * A search was made and forgotten: the next visit, and the next opening of
 * the dialog, started from an empty box.
 */
describe("the searches made before", () => {
  function historyStore() {
    let held: SearchQuery[] = [];
    return {
      getSearchHistory: jest.fn(async () => held),
      addSearchHistory: jest.fn(async (query: SearchQuery) => {
        held = [query, ...held.filter((made) => made.type !== query.type || made.pattern !== query.pattern)];
      }),
      clearSearchHistory: jest.fn(async () => {
        held = [];
      }),
    };
  }
  const patterns = (result: { current: ReturnType<typeof useBinarySearch> }) => result.current.history.map((query) => `${query.type} ${query.pattern}`);

  it("are remembered, latest first, and are there again after a reload", async () => {
    const historyStorage = historyStore();
    const first = mount(DATA, { historyStorage });

    await run(first.result, "41 42");
    await run(first.result, "CD", "text");

    await waitFor(() => expect(patterns(first.result)).toEqual(["text CD", "hex 41 42"]));
    first.unmount();

    const second = mount(DATA, { historyStorage });
    await waitFor(() => expect(patterns(second.result)).toEqual(["text CD", "hex 41 42"]));
  });

  it("do not include a pattern that could not be searched for", async () => {
    const historyStorage = historyStore();
    const { result } = mount(DATA, { historyStorage });

    await run(result, "ZZ");
    await run(result, "");

    expect(historyStorage.addSearchHistory).not.toHaveBeenCalled();
    expect(result.current.history).toEqual([]);
  });

  it("are forgotten when cleared", async () => {
    const historyStorage = historyStore();
    const { result } = mount(DATA, { historyStorage });
    await run(result, "41 42");
    await waitFor(() => expect(result.current.history).toHaveLength(1));

    await act(async () => {
      await result.current.clearHistory();
    });

    expect(result.current.history).toEqual([]);
    expect(historyStorage.clearSearchHistory).toHaveBeenCalledTimes(1);
  });

  it("leave the search working when they cannot be kept", async () => {
    const historyStorage = { ...historyStore(), addSearchHistory: jest.fn(async () => Promise.reject(new Error("full"))) };
    const warn = jest.spyOn(console, "warn").mockImplementation(() => {});
    const { result } = mount(DATA, { historyStorage });

    await run(result, "41 42");

    expect(result.current.matchCount).toBe(2);
    await waitFor(() => expect(warn).toHaveBeenCalled());
    warn.mockRestore();
  });
});
