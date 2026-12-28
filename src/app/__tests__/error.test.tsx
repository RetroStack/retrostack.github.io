import { render, screen, fireEvent } from "@testing-library/react";
import RouteError from "../error";

jest.mock("@/layout/views/Header", () => ({ Header: () => <header data-testid="site-header" /> }));

describe("RouteError", () => {
  beforeEach(() => {
    jest.spyOn(console, "error").mockImplementation(() => undefined);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it("shows the failure and retries on request", () => {
    const retry = jest.fn();
    render(<RouteError error={new Error("IndexedDB is not available")} retry={retry} />);

    expect(screen.getByRole("heading", { name: /something went wrong/i })).toBeInTheDocument();
    expect(screen.getByText("IndexedDB is not available")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /try again/i }));
    expect(retry).toHaveBeenCalledTimes(1);
  });

  it("logs the error once per error instance", () => {
    const error = new Error("boom");
    const { rerender } = render(<RouteError error={error} retry={jest.fn()} />);
    rerender(<RouteError error={error} retry={jest.fn()} />);

    expect(console.error).toHaveBeenCalledTimes(1);
    expect(console.error).toHaveBeenCalledWith("[app] a page failed to render:", error);
  });
});

/*
 * The header and its navigation are drawn by each page, so when a page fails
 * this stands in for all of it. It had a retry and nothing else.
 */
describe("RouteError, as the only thing on the page", () => {
  beforeEach(() => {
    jest.spyOn(console, "error").mockImplementation(() => undefined);
  });
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it("is the page's heading, and offers a reload, the way home and a bug report", () => {
    render(<RouteError error={new Error("boom")} retry={jest.fn()} />);

    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Something Went Wrong");
    expect(screen.getByRole("button", { name: "Try Again" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Reload Page" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Home" })).toHaveAttribute("href", "/");
    expect(screen.getByRole("link", { name: "Report a Bug (opens in a new tab)" })).toBeInTheDocument();
  });

  // The page that failed took the header with it, and the way to every other page of the site.
  it("keeps the site's header over the failure", () => {
    render(<RouteError error={new Error("boom")} retry={jest.fn()} />);

    expect(screen.getByTestId("site-header")).toBeInTheDocument();
    // The failure is still the page's main content, under it.
    expect(screen.getByRole("main")).toContainElement(screen.getByRole("heading", { level: 1 }));
  });

  it("says an update arrived when the page asked for code a deploy removed", () => {
    render(<RouteError error={new TypeError("Failed to fetch dynamically imported module: /_next/static/chunks/a.js")} retry={jest.fn()} />);

    expect(screen.getByRole("heading", { name: "RetroStack Was Updated" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Try Again" })).toBeNull();
  });
});
