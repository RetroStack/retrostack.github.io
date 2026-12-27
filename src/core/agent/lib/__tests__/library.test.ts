/**
 * What the four libraries' list and view bindings each wrote out.
 */
import { describeEntityDetails, filtersTouched, listPage, pinnedFiltersFrom, setLibraryView, type LibraryViewSetters } from "../library";

describe("filtersTouched", () => {
  interface Query {
    search?: string;
    tags?: string[];
    pinned?: string;
    sort?: string;
    page?: number;
  }
  const FIELDS = ["search", "tags", "pinned"] as const;
  const touched = (query: Query) => filtersTouched(query, FIELDS);

  it("is true when the input names a filter, even to empty it", () => {
    expect(touched({ search: "c64" })).toBe(true);
    expect(touched({ tags: [] })).toBe(true);
    expect(touched({ search: "" })).toBe(true);
  });

  it("is false for a call that only sorts, pages or switches the view", () => {
    expect(touched({ sort: "name", page: 2 })).toBe(false);
    expect(touched({ search: undefined })).toBe(false);
  });
});

describe("pinnedFiltersFrom", () => {
  type Pinned = "pinned" | "not-pinned";
  const current: Pinned[] = ["pinned"];

  it("leaves the page's filter alone when the query says nothing", () => {
    expect(pinnedFiltersFrom(undefined, current)).toEqual(["pinned"]);
  });

  it("clears the filter for 'any', and sets it to the one value otherwise", () => {
    expect(pinnedFiltersFrom("any", current)).toEqual([]);
    expect(pinnedFiltersFrom("not-pinned", current)).toEqual(["not-pinned"]);
  });
});

describe("listPage", () => {
  const all = Array.from({ length: 120 }, (_, i) => ({ id: `s${i}` }));
  const matched = all.slice(0, 80);
  const describeItem = (item: { id: string }) => item.id;

  it("gives the first fifty of what matched, with the counts, unless asked otherwise", () => {
    const page = listPage(all, matched, {}, describeItem);

    expect(page).toMatchObject({ total: 120, matched: 80, offset: 0 });
    expect(page.items).toHaveLength(50);
    expect(page.items[0]).toBe("s0");
  });

  it("starts at the offset and stops at the limit", () => {
    const page = listPage(all, matched, { offset: 70, limit: 20 }, describeItem);

    expect(page).toMatchObject({ total: 120, matched: 80, offset: 70 });
    expect(page.items).toEqual(["s70", "s71", "s72", "s73", "s74", "s75", "s76", "s77", "s78", "s79"]);
  });

  it("lists its counts before its items, the order a caller reads them in", () => {
    expect(Object.keys(listPage(all, matched, {}, describeItem))).toEqual(["total", "matched", "offset", "nextOffset", "items"]);
  });

  /*
   * A caller had the counts and had to work out where the next page began,
   * and whether there was one. The text tools already say: `nextOffset`.
   */
  it("says where the next page starts, and that there is none after the last", () => {
    expect(listPage(all, matched, {}, describeItem).nextOffset).toBe(50);
    expect(listPage(all, matched, { offset: 50, limit: 20 }, describeItem).nextOffset).toBe(70);
    // The last ten of the eighty that matched: nothing follows, though forty more are in the library.
    expect(listPage(all, matched, { offset: 70, limit: 20 }, describeItem).nextOffset).toBeNull();
    expect(listPage(all, matched, { offset: 30, limit: 50 }, describeItem).nextOffset).toBeNull();
  });

  it("has no next page for a start past the end, or for a list of nothing", () => {
    expect(listPage(all, matched, { offset: 200 }, describeItem)).toMatchObject({ nextOffset: null, items: [] });
    expect(listPage(all, [], {}, describeItem)).toMatchObject({ matched: 0, nextOffset: null, items: [] });
  });

  it("reads the whole of what matched when each page is asked for at the last one's nextOffset", () => {
    const read: string[] = [];
    let offset: number | null = 0;
    while (offset !== null) {
      const page: { items: string[]; nextOffset: number | null } = listPage(all, matched, { offset, limit: 30 }, describeItem);
      read.push(...page.items);
      offset = page.nextOffset;
    }

    expect(read).toEqual(matched.map(describeItem));
  });
});

describe("setLibraryView", () => {
  function page() {
    const calls: string[] = [];
    const setters: LibraryViewSetters = {
      applyFilters: () => calls.push("filters"),
      setSortField: (field) => calls.push(`sort ${field}`),
      setSortDirection: (direction) => calls.push(`direction ${direction}`),
      setViewMode: (view) => calls.push(`view ${view}`),
      setPageSize: (size) => calls.push(`pageSize ${JSON.stringify(size)}`),
      setCurrentPage: (number) => calls.push(`page ${number}`),
    };
    // Each commit is a render of its own: the page number is set in a second one.
    const ctx = { commit: <T,>(fn: () => T) => (calls.push("commit"), fn()) };
    return { calls, setters, ctx };
  }

  it("sets what the call names and nothing else, in one commit", () => {
    const { calls, setters, ctx } = page();

    setLibraryView({ sort: "name", direction: "desc", view: "list", pageSize: "50" }, ctx, { filtersChanged: false, resetsPage: true, page: () => setters });

    expect(calls).toEqual(["commit", "sort name", "direction desc", "view list", "pageSize 50"]);
  });

  it("takes 'all' and a number for the page size, as the page's own picker gives them", () => {
    const { calls, setters, ctx } = page();

    setLibraryView({ pageSize: "all" }, ctx, { filtersChanged: false, resetsPage: true, page: () => setters });
    setLibraryView({ pageSize: "100" }, ctx, { filtersChanged: false, resetsPage: true, page: () => setters });

    expect(calls.filter((call) => call.startsWith("pageSize"))).toEqual(['pageSize "all"', "pageSize 100"]);
  });

  it("applies new filters, then goes to the page asked for, in a commit after them", () => {
    // A new filter sends the page back to the first one; a page set with it would be undone.
    const { calls, setters, ctx } = page();

    setLibraryView({ page: 3 }, ctx, { filtersChanged: true, resetsPage: true, page: () => setters });

    expect(calls).toEqual(["commit", "filters", "commit", "page 3"]);
  });

  it("goes back to the first page when filters change and no page is asked for", () => {
    const { calls, setters, ctx } = page();

    setLibraryView({}, ctx, { filtersChanged: true, resetsPage: true, page: () => setters });

    expect(calls).toEqual(["commit", "filters", "commit", "page 1"]);
  });

  it("leaves the reset to a page that does it itself", () => {
    const { calls, setters, ctx } = page();

    setLibraryView({}, ctx, { filtersChanged: true, resetsPage: false, page: () => setters });
    expect(calls).toEqual(["commit", "filters"]);

    setLibraryView({ page: 2 }, ctx, { filtersChanged: true, resetsPage: false, page: () => setters });
    expect(calls.slice(2)).toEqual(["commit", "filters", "commit", "page 2"]);
  });

  it("reads the page's setters anew in each commit, since the first changes them", () => {
    const { ctx } = page();
    let reads = 0;
    const setters = (): LibraryViewSetters => {
      reads++;
      return { applyFilters() {}, setSortField() {}, setSortDirection() {}, setViewMode() {}, setPageSize() {}, setCurrentPage() {} };
    };

    setLibraryView({ page: 2 }, ctx, { filtersChanged: true, resetsPage: true, page: setters });

    expect(reads).toBe(2);
  });
});

/*
 * The details a library item may carry were spread into four results, seven
 * lines each. An agent reads a result as JSON, so the order is published.
 */
describe("describeEntityDetails", () => {
  it("gives the details that are set, in the published order", () => {
    const details = describeEntityDetails({
      tags: ["rom"],
      source: "a dump",
      locale: "US",
      chip: "MCM6670",
      system: "TRS-80 Model I",
      manufacturer: "Tandy",
      description: "The first one",
    });

    expect(Object.keys(details)).toEqual(["description", "manufacturer", "system", "chip", "locale", "source", "tags"]);
    expect(details).toEqual({ description: "The first one", manufacturer: "Tandy", system: "TRS-80 Model I", chip: "MCM6670", locale: "US", source: "a dump", tags: ["rom"] });
  });

  it("leaves out what is blank or missing, an empty list of tags included", () => {
    expect(describeEntityDetails({ description: "", manufacturer: "Tandy", tags: [] })).toEqual({ manufacturer: "Tandy" });
    expect(describeEntityDetails({})).toEqual({});
  });

  it("goes into a result where the seven lines were, and keeps the fields around it in place", () => {
    const result = { id: "a", ...describeEntityDetails({ system: "Apple II", description: "x" }), updated: "now" };

    expect(Object.keys(result)).toEqual(["id", "description", "system", "updated"]);
  });
});
