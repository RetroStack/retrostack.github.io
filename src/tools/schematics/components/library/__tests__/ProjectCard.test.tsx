import { fireEvent, render, screen } from "@testing-library/react";
import { ProjectCard, ProjectCardCompact } from "@/tools/schematics/components/library/ProjectCard";
import { ProjectGrid } from "@/tools/schematics/components/library/ProjectGrid";
import type { ProjectListItem } from "@/tools/schematics/lib/library/projectItems";

jest.mock("@/core/hooks/useFocusTrap", () => ({ useFocusTrap: () => ({ current: null }) }));

const REV_G: ProjectListItem = {
  id: "n1", name: "TRS-80 Model I Rev G", path: "/KiCad Projects/TRS-80 Model I Rev G.kicad.json", isPinned: false, isBuiltIn: true, createdAt: 1, updatedAt: 2,
  origin: "built-in", projectId: "trs80-model-i-g-e1", projectName: "TRS80_Model_I_G_E1", title: "TRS-80 Model I Rev G", revision: "E1C",
  source: { kind: "git", repository: "RetroStack/TRS-80-Model-I-G-E1", commit: "4f668f433abf0a06fecc2df054064d2e61a5aa2a", path: "KiCAD" },
  stats: { sheets: 21, parts: 230, nets: 373, footprints: 230 }, hasBoard: true, href: "/tools/schematics/trs80-model-i-g-e1/",
};
const MINE: ProjectListItem = {
  ...REV_G, id: "n2", name: "My keyboard", path: "/KiCad Projects/My keyboard.kicad.json", isBuiltIn: false, origin: "imported", projectId: "kbd", projectName: "kbd",
  title: "Keyboard", revision: "2", source: { kind: "directory", name: "kbd.zip" }, stats: { sheets: 1, parts: 60, nets: 25, footprints: 0 }, hasBoard: false,
  href: "/tools/schematics/view/?file=n2", createdAt: Date.now() - 86_400_000, updatedAt: Date.now(),
};

/** The overflow menu's entries, by label. */
function menuEntries(): string[] {
  fireEvent.click(screen.getByRole("button", { name: "Project actions" }));
  return screen.getAllByRole("menuitem").map((entry) => entry.textContent ?? "");
}

describe("a built-in project's card", () => {
  it("shows what the design is, how big it is, and where it came from", () => {
    render(<ProjectCard item={REV_G} onOpen={jest.fn()} />);
    expect(screen.getByRole("heading", { name: "TRS-80 Model I Rev G" })).toBeInTheDocument();
    // The title is the file's name already, so only the revision is added.
    expect(screen.getByText("Rev E1C")).toBeInTheDocument();
    expect(screen.getByText("21 sheets · 230 parts · 373 nets · 230 footprints")).toBeInTheDocument();
    const source = screen.getByRole("link", { name: "RetroStack/TRS-80-Model-I-G-E1 @ 4f668f4 (opens in a new tab)" });
    expect(source).toHaveAttribute("href", "https://github.com/RetroStack/TRS-80-Model-I-G-E1/tree/4f668f433abf0a06fecc2df054064d2e61a5aa2a/KiCAD");
    expect(source).toHaveAttribute("target", "_blank");
    expect(source).toHaveAttribute("rel", expect.stringContaining("noopener"));
    expect(screen.getByText("Schematic + PCB")).toBeInTheDocument();
    expect(screen.getByText("Built-in")).toBeInTheDocument();
  });

  it("says what licence the design is under, where the bundle records one", () => {
    const { unmount } = render(<ProjectCard item={{ ...REV_G, source: { ...REV_G.source!, license: "MIT" } as ProjectListItem["source"] }} onOpen={jest.fn()} />);
    expect(screen.getByText("MIT license")).toBeInTheDocument();
    // Beside the link to the design, and no part of it.
    expect(screen.getByRole("link", { name: "RetroStack/TRS-80-Model-I-G-E1 @ 4f668f4 (opens in a new tab)" })).not.toHaveTextContent("MIT");
    unmount();

    // A bundle that records none says nothing, and neither does one whose licence is not one.
    render(<ProjectCard item={REV_G} onOpen={jest.fn()} />);
    expect(screen.queryByText(/license/)).toBeNull();
    render(<ProjectCard item={{ ...REV_G, id: "n9", source: { ...REV_G.source!, license: "<img src=x>" } as ProjectListItem["source"] }} onOpen={jest.fn()} />);
    expect(screen.queryByText(/license/)).toBeNull();
  });

  it("opens rather than edits, and shows no dates, which would only say when it was seeded", () => {
    const onOpen = jest.fn();
    render(<ProjectCard item={REV_G} onOpen={onOpen} />);
    fireEvent.click(screen.getByRole("button", { name: "Open" }));
    expect(onOpen).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole("button", { name: "Edit" })).toBeNull();
    expect(screen.queryByText("Created:")).toBeNull();
  });

  it("can be pinned and opened, but not renamed or deleted", () => {
    render(<ProjectCard item={REV_G} onOpen={jest.fn()} onRename={jest.fn()} onDelete={jest.fn()} onTogglePinned={jest.fn()} />);
    expect(menuEntries()).toEqual(["Pin to top", "Open"]);
  });

  it("says its details are still to come while the hosted list is loading", () => {
    render(<ProjectCard item={{ ...REV_G, stats: undefined, source: undefined, hasBoard: false }} />);
    expect(screen.getByText("Details appear once the list of hosted projects loads")).toBeInTheDocument();
    expect(screen.queryByRole("link")).toBeNull();
  });
});

describe("an imported project's card", () => {
  it("names the design when the file is named something else, and shows its dates", () => {
    render(<ProjectCard item={MINE} onOpen={jest.fn()} />);
    expect(screen.getByText("Keyboard · Rev 2")).toBeInTheDocument();
    expect(screen.getByText("1 sheet · 60 parts · 25 nets")).toBeInTheDocument();
    // A local import has no page to link to.
    expect(screen.getByText("kbd.zip")).not.toHaveAttribute("href");
    expect(screen.getByText("Schematic")).toBeInTheDocument();
    expect(screen.getByText("Imported")).toBeInTheDocument();
    expect(screen.getByText("Created:")).toBeInTheDocument();
  });

  it("offers its project file for download, locked or not, where a built-in's card does not", () => {
    const onDownload = jest.fn();
    const { unmount } = render(<ProjectCard item={{ ...MINE, isLocked: true }} onOpen={jest.fn()} onDownload={onDownload} />);
    expect(menuEntries()).toEqual(["Open", "Download Project File"]);
    fireEvent.click(screen.getByRole("menuitem", { name: "Download Project File" }));
    expect(onDownload).toHaveBeenCalledTimes(1);
    unmount();

    // A built-in's file is a link to the board the site hosts.
    render(<ProjectCard item={REV_G} onOpen={jest.fn()} onDownload={onDownload} />);
    expect(menuEntries()).toEqual(["Open"]);
  });

  it("can be renamed and deleted", () => {
    const onDelete = jest.fn();
    render(<ProjectCard item={{ ...MINE, isPinned: true }} onOpen={jest.fn()} onRename={jest.fn()} onDelete={onDelete} onTogglePinned={jest.fn()} />);
    expect(menuEntries()).toEqual(["Unpin", "Open", "Rename", "Delete"]);
    fireEvent.click(screen.getByRole("menuitem", { name: "Delete" }));
    expect(onDelete).toHaveBeenCalled();
  });
});

describe("the source link", () => {
  it("does not select the card it sits on", () => {
    const onSelect = jest.fn();
    render(<ProjectCard item={REV_G} selectionMode onSelect={onSelect} />);
    fireEvent.click(screen.getByRole("link"));
    expect(onSelect).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("heading"));
    expect(onSelect).toHaveBeenCalledWith(true);
  });
});

describe("the list view's row", () => {
  it("opens on a click, sums the project up, and offers no delete for a built-in", () => {
    const onOpen = jest.fn();
    const { rerender } = render(<ProjectCardCompact item={REV_G} onOpen={onOpen} onDelete={jest.fn()} onTogglePinned={jest.fn()} />);
    expect(screen.getByText("Rev E1C · 21 sheets · 230 parts · 373 nets · 230 footprints · Built-in")).toBeInTheDocument();
    expect(screen.queryByTitle("Delete")).toBeNull();
    fireEvent.click(screen.getByText("TRS-80 Model I Rev G"));
    expect(onOpen).toHaveBeenCalled();
    rerender(<ProjectCardCompact item={MINE} onOpen={onOpen} onDelete={jest.fn()} />);
    expect(screen.getByTitle("Delete")).toBeInTheDocument();
  });
});

describe("the grid", () => {
  it("lays out cards, or rows in the list view", () => {
    const { rerender } = render(<ProjectGrid projects={[REV_G, MINE]} onOpen={jest.fn()} />);
    expect(screen.getAllByRole("heading").map((heading) => heading.textContent)).toEqual(["TRS-80 Model I Rev G", "My keyboard"]);
    rerender(<ProjectGrid projects={[REV_G, MINE]} viewMode="list" onOpen={jest.fn()} />);
    expect(screen.queryAllByRole("heading")).toHaveLength(0);
    expect(screen.getByText("My keyboard")).toBeInTheDocument();
  });

  it("offers an import when the library is empty", () => {
    const onImport = jest.fn();
    render(<ProjectGrid projects={[]} onImport={onImport} />);
    expect(screen.getByText("No KiCad projects yet")).toBeInTheDocument();
    // The hint left out the .kicad.json the import page also takes.
    expect(screen.getByText(/^Import a KiCad project from a \.zip, a folder or a \.kicad\.json; /)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Import/ }));
    expect(onImport).toHaveBeenCalled();
  });
});

describe("a project's name on its card", () => {
  const LONG: ProjectListItem = { ...REV_G, id: "n3", name: "TRS-80 Model I - Expansion Interface - Rev D - Reproduction A" };

  it("is there in full for a pointer to read, however the card cuts it", () => {
    render(<ProjectCard item={LONG} onOpen={jest.fn()} />);

    expect(screen.getByRole("heading", { name: LONG.name })).toHaveAttribute("title", LONG.name);
  });

  it("may run onto a second line, where two boards' names differ only at the end", () => {
    render(<ProjectCard item={LONG} onOpen={jest.fn()} />);

    const heading = screen.getByRole("heading", { name: LONG.name });
    // One line cut both of two such names at the same place.
    expect(heading.className).not.toMatch(/\btruncate\b/);
    expect(heading.className).toMatch(/\bline-clamp-2\b/);
  });
});

describe("selecting projects in the grid", () => {
  it("takes an import and leaves a built-in alone: only imports can be deleted", () => {
    const onSelect = jest.fn();
    render(<ProjectGrid projects={[REV_G, MINE]} selectionMode onSelect={onSelect} />);
    const card = (name: string) => screen.getByRole("heading", { name }).closest(".card-retro") as HTMLElement;

    fireEvent.click(card(REV_G.name));
    expect(onSelect).not.toHaveBeenCalled();

    fireEvent.click(card(MINE.name));
    expect(onSelect).toHaveBeenCalledWith(MINE.id, true);
  });

  it("leaves a built-in alone in the list view as well", () => {
    const onSelect = jest.fn();
    const onOpen = jest.fn();
    render(<ProjectGrid projects={[REV_G, MINE]} viewMode="list" selectionMode onSelect={onSelect} onOpen={onOpen} />);

    fireEvent.click(screen.getByText(REV_G.name));

    expect(onSelect).not.toHaveBeenCalled();
    // Nor does the tap open it, in the middle of a selection.
    expect(onOpen).not.toHaveBeenCalled();

    fireEvent.click(screen.getByText(MINE.name));
    expect(onSelect).toHaveBeenCalledWith(MINE.id, true);
  });
});
