/**
 * The home page's composition: which sections it shows, in which order, and
 * that a section the navigation has switched off is left out. This was in the
 * route file, where nothing rendered it.
 */
import { render, screen } from "@testing-library/react";

jest.mock("@/layout/views/Header", () => ({ Header: () => <header data-testid="site-header" /> }));
jest.mock("@/layout/views/Footer", () => ({ Footer: () => <footer data-testid="site-footer" /> }));
jest.mock("@/home/components/Hero", () => ({ Hero: () => <section data-testid="hero" /> }));
jest.mock("@/home/components/SystemsPreview", () => ({ SystemsPreview: () => <section data-testid="systems" /> }));
jest.mock("@/home/components/ToolsPreview", () => ({ ToolsPreview: () => <section data-testid="tools" /> }));
jest.mock("@/home/components/CallToAction", () => ({ CallToAction: () => <section data-testid="call-to-action" /> }));

const sections = () => [...screen.getByRole("main").children].map((child) => child.getAttribute("data-testid"));

/** The page with one navigation section switched off. */
async function pageWithout(label: string) {
  let Page!: () => React.ReactElement;
  await jest.isolateModulesAsync(async () => {
    jest.doMock("@/core/lib/constants", () => {
      const actual = jest.requireActual<typeof import("@/core/lib/constants")>("@/core/lib/constants");
      return { ...actual, NAV_ITEMS: actual.NAV_ITEMS.map((item) => (item.label === label ? { ...item, enabled: false } : item)) };
    });
    ({ Page } = await import("../Page"));
  });
  return Page;
}

describe("the home page", () => {
  it("shows the hero, the systems, the tools and the call to action, in that order, between the header and the footer", async () => {
    const { Page } = await import("../Page");

    const { container } = render(<Page />);

    expect(sections()).toEqual(["hero", "systems", "tools", "call-to-action"]);
    expect(screen.getByRole("main")).toHaveAttribute("id", "main-content");
    expect([...container.children].map((child) => child.tagName)).toEqual(["HEADER", "MAIN", "FOOTER"]);
  });

  it("leaves the systems out while the Systems section is switched off", async () => {
    const Page = await pageWithout("Systems");

    render(<Page />);

    expect(sections()).toEqual(["hero", "tools", "call-to-action"]);
  });

  it("leaves the tools out while the Tools section is switched off", async () => {
    const Page = await pageWithout("Tools");

    render(<Page />);

    expect(sections()).toEqual(["hero", "systems", "call-to-action"]);
  });
});
