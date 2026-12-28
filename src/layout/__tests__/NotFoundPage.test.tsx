/**
 * The page for an address the site has no page at.
 *
 * There was none: an unknown address got the framework's own "404 | This
 * page could not be found.", white on black with no header, no navigation and
 * no link, on a site whose every page links into the others.
 */
const mockPathname: string | null = "/tools/character-rom-editor/no-such-page/";
jest.mock("next/navigation", () => ({ ...jest.requireActual("next/navigation"), usePathname: () => mockPathname }));
jest.mock("@/layout/views/Header", () => ({ Header: () => <header data-testid="site-header" /> }));
jest.mock("@/layout/views/Footer", () => ({ Footer: () => <footer data-testid="site-footer" /> }));

import { render, screen, within } from "@testing-library/react";
import { NotFoundPage } from "@/layout/NotFoundPage";
import NotFound, { metadata } from "@/app/not-found";

const main = () => within(screen.getByRole("main"));

describe("the page for an address with no page", () => {
  it("stands in the site's frame and says what happened", () => {
    render(<NotFoundPage />);

    expect(screen.getByTestId("site-header")).toBeInTheDocument();
    expect(screen.getByTestId("site-footer")).toBeInTheDocument();
    expect(main().getByRole("heading", { level: 1, name: "Page Not Found" })).toBeInTheDocument();
    expect(main().getByText(/There is no page at this address/)).toBeInTheDocument();
  });

  it("leads back into the site: home, the three hubs and the files", () => {
    render(<NotFoundPage />);

    const links = within(main().getByRole("list", { name: "Where to go from here" })).getAllByRole("link");
    expect(links.map((link) => [link.textContent, link.getAttribute("href")])).toEqual([
      ["Home", "/"],
      ["Systems", "/systems"],
      ["Tools", "/tools"],
      ["Resources", "/resources"],
      ["Files", "/tools/files"],
    ]);
  });

  it("offers a report of the broken link, with the address that led nowhere filled in", () => {
    render(<NotFoundPage />);

    const link = main().getByRole("link", { name: "Report a Broken Link (opens in a new tab)" });
    const report = new URL(link.getAttribute("href")!);
    expect(`${report.origin}${report.pathname}`).toBe("https://github.com/RetroStack/retrostack.github.io/issues/new");
    expect(report.searchParams.get("url")).toBe(`${window.location.origin}/tools/character-rom-editor/no-such-page/`);
    // The tool whose route the address was under: that is whose link is broken.
    expect(report.searchParams.get("tool")).toBe("Character ROM Editor");
    expect(link).toHaveAttribute("target", "_blank");
    expect(link).toHaveAttribute("rel", "noopener noreferrer");
  });
});

describe("the route for an address with no page", () => {
  it("is this page, under its own title", () => {
    render(<NotFound />);

    expect(screen.getByRole("heading", { level: 1, name: "Page Not Found" })).toBeInTheDocument();
    expect(metadata.title).toBe("Page Not Found");
  });
});
