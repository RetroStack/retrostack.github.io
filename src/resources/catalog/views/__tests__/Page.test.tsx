import { act, render, screen, fireEvent } from "@testing-library/react";
import { Page } from "../Page";
import { CATALOG_INDEX } from "@/resources/catalog/lib/data/index-entries";

const NOT_CONFIRMED_NOTE = "No entry has been checked by hand against its datasheet yet. Every section of a part's page says where it comes from.";

jest.mock("next/navigation", () => jest.requireActual("@/core/lib/__tests__/moduleMocks").navigationModule("/resources/components"));

jest.mock("@/layout/PageLayout", () => ({
  PageLayout: ({ title, children }: { title: string; children: React.ReactNode }) => (
    <div>
      <h1>{title}</h1>
      {children}
    </div>
  ),
}));

const ADDRESS = "/resources/components";
const at = (search = "") => window.history.replaceState(null, "", `${ADDRESS}${search}`);
const searchBox = () => screen.getByRole("searchbox", { name: "Search components" }) as HTMLInputElement;

beforeEach(() => at());

/*
 * The filters lived in the page and nowhere else. Opening a part and coming
 * Back brought the whole catalogue, unfiltered, and a filtered list could not
 * be linked to.
 */
describe("the catalogue's filters and its address", () => {
  afterEach(() => jest.useRealTimers());

  it("opens with the filters its address names", () => {
    at("?q=74LS138");
    render(<Page />);

    expect(screen.getByText(/1 of 423 components/)).toBeInTheDocument();
    expect(searchBox().value).toBe("74LS138");
  });

  it("writes a chosen filter into the address, and comes back to it as it was left", () => {
    const { unmount } = render(<Page />);

    fireEvent.click(screen.getByRole("button", { name: "Filter by kind" }));
    fireEvent.click(screen.getByRole("option", { name: "Families only" }));
    fireEvent.click(screen.getByRole("switch", { name: "Unconfirmed only" }));

    expect(window.location.search).toBe("?kind=family&unverified=1");
    const shown = screen.getByText(/of 423 components/).textContent;
    expect(shown).not.toBe("423 of 423 components");

    // Away to a part's page and Back: the page is drawn anew, from the address.
    unmount();
    render(<Page />);
    expect(screen.getByText(/of 423 components/).textContent).toBe(shown);
    expect(screen.getByRole("button", { name: "Filter by kind" })).toHaveTextContent("Families only");
    expect(screen.getByRole("switch", { name: "Unconfirmed only" })).toHaveAttribute("aria-checked", "true");
  });

  it("filters as it is typed, and writes what was typed into the address after a pause", () => {
    jest.useFakeTimers();
    render(<Page />);

    fireEvent.change(searchBox(), { target: { value: "74LS138" } });

    // At once on the page; not yet in the address, which a browser lets a page change only so often.
    expect(screen.getByText(/1 of 423 components/)).toBeInTheDocument();
    expect(window.location.search).toBe("");

    act(() => jest.advanceTimersByTime(400));
    expect(window.location.search).toBe("?q=74LS138");
  });

  it("shows the whole catalogue for a filter in the address that it does not know", () => {
    at("?category=nonsense");
    render(<Page />);

    expect(screen.getByText("423 of 423 components")).toBeInTheDocument();
  });

  it("offers to clear the filters where nothing matches, and then shows everything at the plain address", () => {
    at("?q=zzzz-no-such-part&kind=family");
    render(<Page />);
    expect(screen.getByText("No components match the current filters.")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Clear Filters" }));

    expect(screen.getByText("423 of 423 components")).toBeInTheDocument();
    expect(searchBox().value).toBe("");
    expect(window.location.search).toBe("");
  });
});

describe("Component Catalog list view", () => {
  it("renders every catalog entry grouped by category", () => {
    render(<Page />);

    expect(screen.getByText("423 of 423 components")).toBeInTheDocument();
    expect(screen.getByText(/74LS Logic/)).toBeInTheDocument();
    expect(screen.getByText(/ROM & EPROM/)).toBeInTheDocument();
    expect(screen.getByText("74LS00")).toBeInTheDocument();
  });

  it("narrows by search query", () => {
    render(<Page />);

    fireEvent.change(screen.getByRole("searchbox", { name: "Search components" }), {
      target: { value: "74LS138" },
    });

    expect(screen.getByText(/1 of 423 components/)).toBeInTheDocument();
    expect(screen.getByText("74LS138")).toBeInTheDocument();
    expect(screen.queryByText("74LS00")).not.toBeInTheDocument();
  });

  /*
   * No entry has been confirmed, so every one of the 423 cards wore the same
   * badge: a mark on everything marks nothing. While that is so the page says
   * it once.
   */
  it("says once that nothing is confirmed yet, in place of a badge on every card", () => {
    render(<Page />);

    expect(screen.getByText(NOT_CONFIRMED_NOTE)).toBeInTheDocument();
    expect(screen.queryByText("Unconfirmed")).toBeNull();
    expect(screen.queryByText("Unverified")).toBeNull();
    // The switch and the count are as they were.
    expect(screen.getByText("Unconfirmed only")).toBeInTheDocument();
    expect(screen.getByText(/423 of 423 components/)).toBeInTheDocument();
  });

  // The same flag read "Unverified" on a card and "Unconfirmed" on the part's own page.
  it("marks the cards that are not confirmed once one entry is, as its own page calls them, and drops the note", () => {
    const first = CATALOG_INDEX[0] as { confirmed: boolean };
    first.confirmed = true;
    try {
      render(<Page />);

      expect(screen.getAllByText("Unconfirmed")).toHaveLength(CATALOG_INDEX.length - 1);
      expect(screen.queryByText(NOT_CONFIRMED_NOTE)).toBeNull();
    } finally {
      first.confirmed = false;
    }
  });

  it("names the switch by the words beside it", () => {
    render(<Page />);

    // Named by the words beside it: it was called "Show only unconfirmed entries", which nobody can see to say.
    expect(screen.getByRole("switch", { name: "Unconfirmed only" })).toBeInTheDocument();
  });

  it("links each card to its detail page by slug", () => {
    render(<Page />);

    fireEvent.change(screen.getByRole("searchbox", { name: "Search components" }), {
      target: { value: "74LS138" },
    });

    const card = screen.getByRole("link", { name: /74LS138/ });
    expect(card).toHaveAttribute("href", "/resources/components/74ls138");
  });

  it("shows the empty state when nothing matches", () => {
    render(<Page />);

    fireEvent.change(screen.getByRole("searchbox", { name: "Search components" }), {
      target: { value: "zzzz-no-such-part" },
    });

    expect(screen.getByText("No components match the current filters.")).toBeInTheDocument();
  });
});
