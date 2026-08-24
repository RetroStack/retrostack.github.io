import { render, screen, fireEvent } from "@testing-library/react";
import { Page } from "../Page";

jest.mock("next/navigation", () => ({
  useRouter: () => ({ push: jest.fn(), back: jest.fn() }),
  usePathname: () => "/resources/components",
}));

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
