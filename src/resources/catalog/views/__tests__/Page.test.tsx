import { render, screen, fireEvent } from "@testing-library/react";
import { Page } from "../Page";

jest.mock("next/navigation", () => jest.requireActual("@/core/lib/__tests__/moduleMocks").navigationModule("/resources/components"));

jest.mock("@/layout/PageLayout", () => ({
  PageLayout: ({ title, children }: { title: string; children: React.ReactNode }) => (
    <div>
      <h1>{title}</h1>
      {children}
    </div>
  ),
}));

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

  // The same flag read "Unverified" on a card and "Unconfirmed" on the part's own page.
  it("calls an entry that is not confirmed what its own page calls it", () => {
    render(<Page />);

    expect(screen.getAllByText("Unconfirmed").length).toBeGreaterThan(400);
    expect(screen.queryByText("Unverified")).toBeNull();
    expect(screen.getByRole("switch", { name: "Show only unconfirmed entries" })).toBeInTheDocument();
    expect(screen.getByText("Unconfirmed only")).toBeInTheDocument();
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
