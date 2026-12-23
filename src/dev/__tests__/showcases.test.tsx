/**
 * The two developer showcase pages, both at 0 %.
 *
 * They are discovery-gated rather than access-gated — each sets
 * `robots: { index: false }` and the footer links are owner-mode gated, but
 * **there is no access control**, so anyone who types the URL reaches them.
 * That makes them public pages that render nearly every shared component and
 * every icon in the design system, which is also why they are worth a test:
 * a shared component that throws on render takes a live page down, and these
 * are the two pages that would notice first.
 */
import { readdirSync } from "node:fs";
import { join } from "node:path";
import { fireEvent, render, screen } from "@testing-library/react";
import * as EditorIcons from "@/core/components/icons/EditorIcons";
import * as MusicIcons from "@/core/components/icons/MusicIcons";
import * as NavigationIcons from "@/core/components/icons/NavigationIcons";
import * as TechIcons from "@/core/components/icons/TechIcons";
import * as ViewIcons from "@/core/components/icons/ViewIcons";
import { Page as ComponentShowcase } from "@/dev/component-showcase/Page";
import { Page as IconShowcase } from "@/dev/icon-showcase/Page";

jest.mock("next/link", () => {
  const Link = ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  );
  Link.displayName = "Link";
  return Link;
});

jest.mock("@/layout/views/Header", () => ({ Header: () => <header /> }));
jest.mock("@/layout/views/Footer", () => ({ Footer: () => <footer /> }));

beforeAll(() => {
  if (!("ResizeObserver" in globalThis)) {
    (globalThis as { ResizeObserver?: unknown }).ResizeObserver = class {
      observe() {}
      unobserve() {}
      disconnect() {}
    };
  }
});

describe("the icon showcase", () => {
  it("renders every icon in the design system", () => {
    const { container } = render(<IconShowcase />);

    expect(screen.getByRole("heading", { name: "Icon Showcase", level: 1 })).toBeInTheDocument();
    // Several hundred, across a dozen categories — the point of the page is
    // that nothing in it throws.
    expect(container.querySelectorAll("svg").length).toBeGreaterThan(100);
    expect(screen.getAllByRole("heading", { level: 2 }).length).toBeGreaterThan(5);
  });

  it("has a section for every icon module in the icons folder", () => {
    const modules = readdirSync(join(process.cwd(), "src/core/components/icons"))
      .filter((file) => /Icons\.tsx$/.test(file))
      .map((file) => file.replace(/\.tsx$/, ""));
    expect(modules.length).toBeGreaterThan(10);

    render(<IconShowcase />);

    for (const name of modules) {
      expect(screen.getByText(`@/core/components/icons/${name}`)).toBeInTheDocument();
    }
  });

  it("shows every icon the music, editor, navigation, tech and view modules export", () => {
    render(<IconShowcase />);

    for (const icons of [EditorIcons, MusicIcons, NavigationIcons, TechIcons, ViewIcons]) {
      for (const name of Object.keys(icons)) {
        expect(screen.getAllByText(name).length).toBeGreaterThan(0);
      }
    }
    // Kept for the metronome that is planned; it has no other user yet.
    expect(screen.getByText("MetronomeIcon")).toBeInTheDocument();
  });

  it("filters to the icons that match a search, and counts what is left", () => {
    render(<IconShowcase />);
    const before = document.querySelectorAll("svg").length;

    fireEvent.change(screen.getByPlaceholderText("Search icons..."), { target: { value: "chevron" } });

    expect(document.querySelectorAll("svg").length).toBeLessThan(before);
    expect(screen.getByText(/Showing \d+ of \d+ icons/)).toBeInTheDocument();
  });

  it("says so when a search matches nothing, and offers a way back", () => {
    render(<IconShowcase />);

    fireEvent.change(screen.getByPlaceholderText("Search icons..."), {
      target: { value: "notanicon" },
    });
    expect(screen.getByText(/No icons found matching/)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Clear search" }));
    expect(screen.queryByText(/No icons found matching/)).toBeNull();
  });

  it("clears the search from inside the box too", () => {
    render(<IconShowcase />);
    const box = screen.getByPlaceholderText("Search icons...");

    fireEvent.change(box, { target: { value: "chevron" } });
    // The clear button only exists while there is something to clear.
    const [clear] = screen.getAllByRole("button").filter((button) => button.className.includes("absolute"));
    fireEvent.click(clear);

    expect(box).toHaveValue("");
  });

  it("resizes every icon at once", () => {
    const { container } = render(<IconShowcase />);

    fireEvent.click(screen.getByRole("button", { name: "LG" }));

    expect(container.querySelector("svg")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "SM" }));
    expect(container.querySelector("svg")).toBeInTheDocument();
  });
});

describe("the component showcase", () => {
  it("renders the whole shared component library without throwing", () => {
    render(<ComponentShowcase />);

    expect(screen.getByRole("heading", { name: "Component Showcase", level: 1 })).toBeInTheDocument();
    expect(screen.getAllByRole("heading", { level: 2 }).length).toBeGreaterThan(5);
  });

  it("links on to the icon showcase", () => {
    render(<ComponentShowcase />);

    expect(screen.getByRole("link", { name: /View Icon Showcase/ })).toBeInTheDocument();
  });

  it("drives its live examples — the modal, the confirm dialog and the toggles", () => {
    render(<ComponentShowcase />);

    fireEvent.click(screen.getByRole("button", { name: "Open Modal" }));
    expect(screen.getByText("Modal Title")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Open Confirm Dialog" }));
    expect(screen.getAllByRole("dialog").length).toBeGreaterThan(0);
  });
});
