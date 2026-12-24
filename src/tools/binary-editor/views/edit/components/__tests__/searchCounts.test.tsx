/*
 * How a search's results are counted on the page. One match was "1 matches"
 * and a one-byte match "1 bytes"; and the "+" that says more matches exist
 * than are listed was drawn whenever exactly 10,000 were, whether or not
 * there were more, and never for a search capped at any other number.
 */
import { render, screen } from "@testing-library/react";
import { SearchResultsPanel } from "../SearchResultsPanel";
import { SearchModal } from "@/tools/binary-editor/views/edit/modals/SearchModal";
import { DEFAULT_SEARCH_QUERY, type SearchMatch, type SearchResults } from "@/tools/binary-editor/lib/types";

const results = (matches: SearchMatch[], truncated = false): SearchResults => ({
  query: { ...DEFAULT_SEARCH_QUERY, pattern: "AA" },
  matches,
  currentIndex: 0,
  searchTime: 1,
  truncated,
});
const many = (count: number, length = 2): SearchMatch[] => Array.from({ length: count }, (_, index) => ({ offset: index * 4, length }));

const panel = (found: SearchResults) =>
  render(<SearchResultsPanel results={found} currentIndex={0} onNext={() => {}} onPrevious={() => {}} onGoToMatch={() => {}} onClose={() => {}} variant="sidebar" />);
const modal = (found: SearchResults) =>
  render(<SearchModal isOpen onClose={() => {}} query={found.query} onQueryChange={() => {}} onSearch={() => {}} results={found} isSearching={false} isValidPattern patternProblem={null} />);

describe("the search results panel's counts", () => {
  it("says 1 match, of 1 byte, and not 1 matches of 1 bytes", () => {
    const { container } = panel(results(many(1, 1)));

    expect(container).toHaveTextContent("1 match");
    expect(container).not.toHaveTextContent("1 matches");
    expect(container).toHaveTextContent("1 byte");
    expect(container).not.toHaveTextContent("1 bytes");
  });

  it("keeps the plural for more than one", () => {
    const { container } = panel(results(many(3)));

    expect(container).toHaveTextContent("3 matches");
    expect(container).toHaveTextContent("2 bytes");
  });

  it("marks the count with a plus when the search stopped at its limit with more to find, and only then", () => {
    expect(panel(results(many(5), true)).container).toHaveTextContent("5+ matches");
    expect(panel(results(many(5), false)).container).not.toHaveTextContent("5+");
  });
});

describe("the search dialog's count", () => {
  it("says Found 1 match", () => {
    modal(results(many(1)));

    expect(screen.getByText(/^Found/)).toHaveTextContent("Found 1 match");
    expect(screen.getByText(/^Found/)).not.toHaveTextContent("matches");
  });

  it("marks the count with a plus only when there were more to find", () => {
    modal(results(many(4), true));

    expect(screen.getByText(/^Found/)).toHaveTextContent("Found 4+ matches");
  });
});

describe("the search dialog, over a pattern it cannot search for", () => {
  it("says what is wrong with it, where it said Invalid pattern format", () => {
    const found = results([]);
    render(
      <SearchModal
        isOpen
        onClose={() => {}}
        query={{ ...found.query, pattern: "FF0" }}
        onQueryChange={() => {}}
        onSearch={() => {}}
        results={null}
        isSearching={false}
        isValidPattern={false}
        patternProblem="Hex needs pairs of digits, such as FF 00 AB."
      />,
    );

    expect(screen.getByText("Hex needs pairs of digits, such as FF 00 AB.")).toBeInTheDocument();
    expect(screen.queryByText("Invalid pattern format")).toBeNull();
  });
});
