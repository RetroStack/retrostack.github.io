/**
 * The catalogue's filters as the query of its address.
 */
import { NO_FILTERS, filtersFromSearch, searchFromFilters } from "../filterParams";

const KNOWN = { categories: ["memory", "logic-74ls"] as never[], technologies: ["NMOS", "CMOS"] };

describe("the catalogue's filters in the address", () => {
  it("are nothing at all on the plain address", () => {
    expect(filtersFromSearch("", KNOWN)).toEqual(NO_FILTERS);
    expect(searchFromFilters(NO_FILTERS)).toBe("");
  });

  it("go into the query and come back out of it the same", () => {
    const filters = { query: "74LS138 decoder", category: "logic-74ls" as never, technology: "NMOS", kind: "part" as const, unverifiedOnly: true };

    const search = searchFromFilters(filters);

    expect(search).toBe("?q=74LS138+decoder&category=logic-74ls&tech=NMOS&kind=part&unverified=1");
    expect(filtersFromSearch(search, KNOWN)).toEqual(filters);
  });

  it("name only the filters that are set", () => {
    expect(searchFromFilters({ ...NO_FILTERS, kind: "family" })).toBe("?kind=family");
  });

  // A link from an older build, or a mistyped one, shows the whole list rather than an empty one.
  it("leave out a value the catalogue does not know", () => {
    expect(filtersFromSearch("?category=nonsense&tech=ECL&kind=board&unverified=yes", KNOWN)).toEqual(NO_FILTERS);
    expect(filtersFromSearch("?category=memory&tech=nonsense", KNOWN)).toEqual({ ...NO_FILTERS, category: "memory" });
  });

  it("keep what else is in the address out of the filters", () => {
    expect(filtersFromSearch("?utm_source=forum&q=6502", KNOWN)).toEqual({ ...NO_FILTERS, query: "6502" });
  });
});
