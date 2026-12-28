import { render, screen, within } from "@testing-library/react";
import { ToastProvider } from "@/core/components/toast/ToastProvider";
import type { ListedBoard } from "@/systems/trs80-model-i/lib/boards";
import { Page } from "@/systems/trs80-model-i/views/Page";

jest.mock("next/navigation", () => jest.requireActual("@/core/lib/__tests__/moduleMocks").navigationModule("/systems/computers/trs80-model-i"));

const BOARDS: ListedBoard[] = [
  {
    board: { projectId: "trs80-model-i-a-e1", role: "Main board" },
    project: {
      id: "trs80-model-i-a-e1",
      title: "TRS-80 Model I Rev A",
      revision: "E1A-A",
      statsLine: "21 sheets · 221 parts · 375 nets · 221 footprints",
      source: { label: "RetroStack/TRS-80-Model-I-A-E1 @ 6edea7c", href: "https://github.com/RetroStack/TRS-80-Model-I-A-E1/tree/6edea7c/KiCAD" },
    },
  },
  {
    board: { projectId: "trs80-model-i-g-e1", role: "Main board", preferred: true },
    project: {
      id: "trs80-model-i-g-e1",
      title: "TRS-80 Model I Rev G",
      revision: "E1C",
      statsLine: "21 sheets · 230 parts · 373 nets · 230 footprints",
      source: { label: "RetroStack/TRS-80-Model-I-G-E1 @ 4f668f4", href: "https://github.com/RetroStack/TRS-80-Model-I-G-E1/tree/4f668f4/KiCAD" },
    },
  },
];

const section = (name: string) => screen.getByRole("region", { name });

/** The page as the site shows it; its footer needs the toast provider. */
const renderPage = () =>
  render(
    <ToastProvider>
      <Page boards={BOARDS} />
    </ToastProvider>,
  );

describe("the TRS-80 Model I page", () => {
  it("heads its chips by the component catalog, in the site's spelling", () => {
    renderPage();
    expect(screen.getByText("Key chips in the component catalog")).toBeInTheDocument();
  });

  // Seven long sections had ids and nothing that led to them: the page was read from the top or scrolled.
  it("lists its sections at the top, each a link to the section it names, and leaves none out", () => {
    const { container } = renderPage();

    const contents = within(screen.getByRole("navigation", { name: "On this page" })).getAllByRole("link");
    const headings = [...container.querySelectorAll("section > h2[id]")];
    expect(headings).toHaveLength(7);
    expect(contents.map((link) => [link.getAttribute("href"), link.textContent])).toEqual(headings.map((heading) => [`#${heading.id}`, heading.textContent]));
  });

  it("opens every link off the site in a new tab, without handing it this page", () => {
    renderPage();
    const external = screen.getAllByRole("link").filter((link) => /^https:/.test(link.getAttribute("href") ?? ""));
    expect(external.length).toBeGreaterThan(40);
    for (const link of external) {
      expect(link).toHaveAttribute("target", "_blank");
      expect(link).toHaveAttribute("rel", "noopener noreferrer");
    }
  });

  it("shows each board with its size, its source at the imported commit and the way into the viewer", () => {
    renderPage();
    const cards = within(section("Schematics and PCBs")).getAllByRole("article");
    expect(cards).toHaveLength(2);
    const revG = within(cards[1]!);
    expect(revG.getByRole("heading", { name: "TRS-80 Model I Rev G" })).toBeInTheDocument();
    expect(revG.getByText("Rev E1C")).toBeInTheDocument();
    expect(revG.getByText("21 sheets · 230 parts · 373 nets · 230 footprints")).toBeInTheDocument();
    expect(revG.getByRole("link", { name: /RetroStack\/TRS-80-Model-I-G-E1 @ 4f668f4/ })).toHaveAttribute("href", BOARDS[1]!.project.source.href);
    expect(revG.getByRole("link", { name: "Open in the KiCad Viewer: TRS-80 Model I Rev G" }).getAttribute("href")).toMatch(/^\/tools\/schematics\/trs80-model-i-g-e1\/?$/);
  });

  it("marks only the preferred builds", () => {
    renderPage();
    const [revA, revG] = within(section("Schematics and PCBs")).getAllByRole("article");
    expect(within(revA!).queryByText("Preferred")).not.toBeInTheDocument();
    expect(within(revG!).getByText("Preferred")).toBeInTheDocument();
  });

  it("links each revision to its boards in the viewer, by their titles", () => {
    renderPage();
    const revisions = within(section("Board revisions"));
    expect(revisions.getByRole("link", { name: "TRS-80 Model I Rev A" }).getAttribute("href")).toMatch(/^\/tools\/schematics\/trs80-model-i-a-e1\/?$/);
    expect(revisions.getByRole("link", { name: "TRS-80 Model I Rev G" }).getAttribute("href")).toMatch(/^\/tools\/schematics\/trs80-model-i-g-e1\/?$/);
  });

  it("tabulates the nine differences between the US boards", () => {
    renderPage();
    const table = within(section("Board revisions")).getByRole("table", { name: /nine differences/ });
    expect(within(table).getAllByRole("row")).toHaveLength(10);
    expect(within(table).getByRole("rowheader", { name: "ROM select" })).toBeInTheDocument();
  });

  it("prints the maps' addresses in hexadecimal, a single port once", () => {
    renderPage();
    const maps = within(section("Memory and I/O map"));
    expect(maps.getByRole("rowheader", { name: "0000–2FFF" })).toBeInTheDocument();
    expect(maps.getByRole("rowheader", { name: "FF" })).toBeInTheDocument();
  });

  it("cites a source for every fact at a glance", () => {
    renderPage();
    const facts = within(section("At a glance"));
    const sources = facts.getAllByText(/^Sources?:/);
    expect(sources).toHaveLength(7);
    for (const source of sources) expect(within(source).getAllByRole("link").length).toBeGreaterThan(0);
  });

  it("credits the reference under its licence, and names the trademarks", () => {
    renderPage();
    const credits = within(section("Credits"));
    expect(credits.getByText(/Copyright \(c\) 2026 RetroStack \(Marcel Erz\)/)).toBeInTheDocument();
    expect(credits.getByRole("link", { name: /MIT licence/ })).toHaveAttribute("href", "https://github.com/RetroStack/TRS-80-Model-I-Info/blob/main/LICENSE");
    expect(credits.getByText(/trademarks of their respective owners/)).toBeInTheDocument();
  });
});
