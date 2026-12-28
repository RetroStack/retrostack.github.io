/**
 * What a route shows while its page is not there yet.
 *
 * A route whose page reads the address is written into the static export as
 * its fallback and nothing else, and fourteen routes had none: their built
 * pages were a skip link over an empty document until the script ran.
 */
jest.mock("@/layout/views/Header", () => ({ Header: () => <header data-testid="site-header" /> }));

import { render, screen } from "@testing-library/react";
import { RouteFallback } from "@/layout/RouteFallback";

it("is the site's header over a page that says it is loading", () => {
  render(<RouteFallback />);

  expect(screen.getByTestId("site-header")).toBeInTheDocument();
  expect(screen.getByRole("status")).toHaveTextContent("Loading…");
  expect(screen.getByRole("main")).toContainElement(screen.getByRole("status"));
});

it("is where the skip link lands, as a page is", () => {
  render(<RouteFallback />);

  expect(screen.getByRole("main")).toHaveAttribute("id", "main-content");
});
