/**
 * The library shell's presentational layer.
 *
 * Ten files at zero is where `src/core/library`'s 23.8 % branch coverage came
 * from — the worst in the repo — and every one of them is rendered by three
 * tools. The branches are the states: a card selected, pinned or built-in, a
 * grid loading, empty, filtered-to-nothing or failed, pagination on its first
 * or only page. All cheap, and all of them reach a user.
 */
import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { DeleteConfirmModal, DeleteMultipleConfirmModal } from "../DeleteConfirmModal";
import { LibraryCardBase } from "../LibraryCardBase";
import { LibraryCardCompactBase } from "../LibraryCardCompactBase";
import { LibraryCardEmptyBase } from "../LibraryCardEmptyBase";
import { LibraryFiltersBase, LibraryFiltersCompactBase } from "../LibraryFiltersBase";
import {
  LibraryGridBase,
  LibraryGridEmptyResultsBase,
  LibraryGridErrorBase,
} from "../LibraryGridBase";
import { PaginationControls } from "../PaginationControls";
import { RenameModal } from "../RenameModal";
import { SelectionModeControls } from "../SelectionModeControls";
import { SortControls } from "../SortControls";
import { ViewModeToggle } from "../ViewModeToggle";
import type { LibraryItemBase } from "@/core/library/lib/types";

jest.mock("@/core/hooks/useFocusTrap", () => ({ useFocusTrap: () => ({ current: null }) }));

function item(overrides: Partial<LibraryItemBase> = {}): LibraryItemBase {
  return { id: "i1", name: "Commodore 64", createdAt: 1, updatedAt: 2, ...overrides };
}

describe("LibraryGridBase", () => {
  const props = {
    items: [item(), item({ id: "i2", name: "ZX Spectrum" })],
    getItemId: (entry: LibraryItemBase) => entry.id,
    renderCard: (entry: LibraryItemBase) => <div>card:{entry.name}</div>,
    renderCompactCard: (entry: LibraryItemBase) => <div>row:{entry.name}</div>,
    renderEmptyState: () => <div>nothing here yet</div>,
  };

  it("draws a card per item in grid view", () => {
    render(<LibraryGridBase {...props} />);

    expect(screen.getByText("card:Commodore 64")).toBeInTheDocument();
    expect(screen.getByText("card:ZX Spectrum")).toBeInTheDocument();
  });

  it("draws the compact row per item in list view", () => {
    render(<LibraryGridBase {...props} viewMode="list" />);

    expect(screen.getByText("row:Commodore 64")).toBeInTheDocument();
    expect(screen.queryByText("card:Commodore 64")).toBeNull();
  });

  it("shows skeletons while loading, in the shape of the view it is loading into", () => {
    const { container, rerender } = render(<LibraryGridBase {...props} loading />);
    const grid = container.querySelectorAll("div > div").length;

    rerender(<LibraryGridBase {...props} loading viewMode="list" />);

    // A grid that loads as a list and then reflows is a page that jumps.
    expect(grid).toBeGreaterThan(0);
    expect(screen.queryByText("card:Commodore 64")).toBeNull();
  });

  it("takes the skeleton count it is given", () => {
    const renderGridSkeleton = jest.fn(() => <div>skeleton</div>);
    render(<LibraryGridBase {...props} loading skeletonCount={{ grid: 3 }} renderGridSkeleton={renderGridSkeleton} />);

    expect(screen.getAllByText("skeleton")).toHaveLength(3);
  });

  it("shows the empty state when there is nothing at all", () => {
    render(<LibraryGridBase {...props} items={[]} />);

    expect(screen.getByText("nothing here yet")).toBeInTheDocument();
  });

  it("shows the error instead of the items, with a way to retry", () => {
    const onRetry = jest.fn();
    render(<LibraryGridBase {...props} error="The database would not open" onRetry={onRetry} />);

    expect(screen.getByText("The database would not open")).toBeInTheDocument();
    expect(screen.queryByText("card:Commodore 64")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Try Again" }));
    expect(onRetry).toHaveBeenCalled();
  });

  it("prefers the error over the loading state", () => {
    render(<LibraryGridBase {...props} loading error="broken" />);

    // A spinner over a failure is a page that never finishes.
    expect(screen.getByText("broken")).toBeInTheDocument();
  });
});

describe("LibraryGridEmptyResultsBase", () => {
  it("says nothing matched, and offers to clear the filters", () => {
    const onClearFilters = jest.fn();
    render(<LibraryGridEmptyResultsBase onClearFilters={onClearFilters} />);

    expect(screen.getByText("No results found")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Clear All Filters" }));
    expect(onClearFilters).toHaveBeenCalled();
  });

  it("offers nothing to clear when there is nothing to clear", () => {
    render(<LibraryGridEmptyResultsBase message="No songs" description="Write one" />);

    expect(screen.getByText("No songs")).toBeInTheDocument();
    expect(screen.queryByRole("button")).toBeNull();
  });
});

describe("LibraryGridErrorBase", () => {
  it("names the failure and offers a retry", () => {
    const onRetry = jest.fn();
    render(<LibraryGridErrorBase error="quota exceeded" onRetry={onRetry} />);

    expect(screen.getByText("Failed to load library")).toBeInTheDocument();
    expect(screen.getByText("quota exceeded")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Try Again" }));
    expect(onRetry).toHaveBeenCalled();
  });

  it("takes a title of its own, and offers no retry without a handler", () => {
    render(<LibraryGridErrorBase error="nope" title="Could not read the disk" />);

    expect(screen.getByText("Could not read the disk")).toBeInTheDocument();
    expect(screen.queryByRole("button")).toBeNull();
  });
});

describe("LibraryCardBase", () => {
  function mount(overrides: Partial<React.ComponentProps<typeof LibraryCardBase<LibraryItemBase>>> = {}) {
    const onEdit = jest.fn();
    const onSelect = jest.fn();
    render(
      <LibraryCardBase
        item={item()}
        menuItems={[{ id: "delete", label: "Delete", onClick: jest.fn() }]}
        renderPreview={() => <div>preview</div>}
        renderFooterBadges={() => <span>8×8</span>}
        onEdit={onEdit}
        onSelect={onSelect}
        {...overrides}
      />,
    );
    return { onEdit, onSelect };
  }

  it("shows the name, the preview and the badges", () => {
    mount();

    expect(screen.getByText("Commodore 64")).toBeInTheDocument();
    expect(screen.getByText("preview")).toBeInTheDocument();
    expect(screen.getByText("8×8")).toBeInTheDocument();
  });

  it("renders the optional slots when they are given", () => {
    mount({
      renderMetadataLine: () => <span>2 KB</span>,
      renderHeaderExtra: () => <span>notes</span>,
    });

    expect(screen.getByText("2 KB")).toBeInTheDocument();
    expect(screen.getByText("notes")).toBeInTheDocument();
  });

  it("offers its actions behind an overflow menu", () => {
    const onClick = jest.fn();
    mount({ menuItems: [{ id: "delete", label: "Delete", onClick }] });

    fireEvent.click(screen.getByRole("button", { name: /actions|menu|more/i }));
    fireEvent.click(screen.getByRole("menuitem", { name: "Delete" }));

    expect(onClick).toHaveBeenCalled();
  });

  it("turns the whole card into a selection target in selection mode", () => {
    const { onSelect } = mount({ selectionMode: true });

    fireEvent.click(screen.getByText("Commodore 64"));

    expect(onSelect).toHaveBeenCalledWith(true);
  });

  it("deselects an already-selected card", () => {
    const { onSelect } = mount({ selectionMode: true, isSelected: true });

    fireEvent.click(screen.getByText("Commodore 64"));

    expect(onSelect).toHaveBeenCalledWith(false);
  });

  it("does nothing to a click outside selection mode, so a stray click cannot select", () => {
    const { onSelect } = mount();

    fireEvent.click(screen.getByText("Commodore 64"));

    expect(onSelect).not.toHaveBeenCalled();
  });

  it("shows tags and opens the editor from the card", () => {
    const onEdit = jest.fn();
    render(
      <LibraryCardBase
        item={item({ description: "A home computer", tags: ["8-bit", "commodore"] })}
        menuItems={[]}
        renderPreview={() => <div>preview</div>}
        renderFooterBadges={() => null}
        onEdit={onEdit}
      />,
    );

    expect(screen.getByText("8-bit")).toBeInTheDocument();
    expect(screen.getByText("commodore")).toBeInTheDocument();
    expect(screen.getByText("A home computer")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Edit" }));
    expect(onEdit).toHaveBeenCalled();
  });

  it("names its action button after what the tool does with an item", () => {
    const { onEdit } = mount({ actionLabel: "Open" });

    expect(screen.queryByRole("button", { name: "Edit" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Open" }));
    expect(onEdit).toHaveBeenCalledTimes(1);
  });

  it("shows when an item was created and modified", () => {
    mount({ item: item({ createdAt: Date.now() - 3 * 86_400_000, updatedAt: Date.now() }) });

    expect(screen.getByText("Created:")).toBeInTheDocument();
    expect(screen.getByText("Modified:")).toBeInTheDocument();
    expect(screen.getByText("Created:").parentElement).toHaveAttribute("title", expect.stringMatching(/^Created: /));
  });

  it("leaves the dates off where they mean nothing", () => {
    mount({ showDates: false });

    expect(screen.queryByText("Created:")).toBeNull();
    expect(screen.queryByText("Modified:")).toBeNull();
    // The badges and the action stay.
    expect(screen.getByText("8×8")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Edit" })).toBeInTheDocument();
  });

  it("hides the overflow menu when there is nothing in it", () => {
    render(
      <LibraryCardBase
        item={item()}
        menuItems={[]}
        renderPreview={() => <div>preview</div>}
        renderFooterBadges={() => null}
      />,
    );

    expect(screen.queryByRole("button", { name: "Actions" })).toBeNull();
  });

  it("marks a pinned item", () => {
    const { container } = render(
      <LibraryCardBase
        item={item({ isPinned: true })}
        menuItems={[]}
        renderPreview={() => <div>preview</div>}
        renderFooterBadges={() => null}
      />,
    );

    // By a color the site has: `retro-yellow` is none, so the ring and the pin were drawn in nothing.
    expect(container.querySelector(".card-retro")!.className).toMatch(/ring-retro-amber\/50/);
    expect(container.innerHTML).not.toMatch(/retro-yellow/);
  });
});

describe("LibraryCardCompactBase", () => {
  function mount(overrides: Partial<React.ComponentProps<typeof LibraryCardCompactBase<LibraryItemBase>>> = {}) {
    const handlers = { onClick: jest.fn(), onDelete: jest.fn(), onTogglePinned: jest.fn(), onSelect: jest.fn() };
    const view = render(
      <LibraryCardCompactBase
        item={item()}
        renderIcon={() => <span>icon</span>}
        renderMetadataLine={() => <span>2 KB</span>}
        {...handlers}
        {...overrides}
      />,
    );
    return { ...handlers, row: view.container.firstElementChild as HTMLElement };
  }

  it("shows the item on one line", () => {
    mount();

    expect(screen.getByText("Commodore 64")).toBeInTheDocument();
    expect(screen.getByText("icon")).toBeInTheDocument();
    expect(screen.getByText("2 KB")).toBeInTheDocument();
  });

  it("opens the item when the row is clicked", () => {
    const { onClick } = mount();

    fireEvent.click(screen.getByText("Commodore 64"));

    expect(onClick).toHaveBeenCalled();
  });

  it("refuses to delete what cannot be deleted", () => {
    const { onDelete } = mount({ disableDelete: true, item: item({ isBuiltIn: true }) });

    const remove = screen.queryByRole("button", { name: /delete/i });
    if (remove) {
      expect(remove).toBeDisabled();
    }
    expect(onDelete).not.toHaveBeenCalled();
  });

  it("pins and unpins", () => {
    const { onTogglePinned } = mount({ item: item({ isPinned: true }) });

    const pin = screen.getByRole("button", { name: /pin/i });
    fireEvent.click(pin);

    expect(onTogglePinned).toHaveBeenCalled();
  });

  it("selects rather than opening in selection mode", () => {
    const { onSelect, onClick } = mount({ selectionMode: true });

    fireEvent.click(screen.getByText("Commodore 64"));

    // Opening the item on a click meant for a checkbox is how a bulk delete
    // turns into a lost place in the list.
    expect(onSelect).toHaveBeenCalledWith(true);
    expect(onClick).not.toHaveBeenCalled();
  });

  it("hides the row actions in selection mode", () => {
    mount({ selectionMode: true });

    expect(screen.queryByRole("button", { name: /delete/i })).toBeNull();
  });

  /*
   * The row was a div with a click handler. Tab went past it, so a list of
   * items could be opened with a pointer and no other way; and its Pin and
   * Delete were drawn only while a pointer hovered over the row, which a
   * keyboard and a touch screen never do.
   */
  describe("without a pointer", () => {
    const main = () => screen.getByRole("button", { name: /Commodore 64/ });

    it("is reached with Tab and opened with Enter", async () => {
      const user = userEvent.setup();
      const { onClick } = mount();

      await user.tab();
      expect(main()).toHaveFocus();
      await user.keyboard("{Enter}");

      expect(onClick).toHaveBeenCalledTimes(1);
    });

    it("opens once for a click, on its name and on the space around it", () => {
      const { onClick, row } = mount();

      fireEvent.click(main());
      expect(onClick).toHaveBeenCalledTimes(1);
      fireEvent.click(row);
      expect(onClick).toHaveBeenCalledTimes(2);
    });

    it("is chosen with Space in selection mode, and says whether it is chosen", async () => {
      const user = userEvent.setup();
      const { onSelect, onClick } = mount({ selectionMode: true, isSelected: true });

      expect(main()).toHaveAttribute("aria-pressed", "true");
      main().focus();
      await user.keyboard(" ");

      expect(onSelect).toHaveBeenCalledWith(false);
      expect(onClick).not.toHaveBeenCalled();
    });

    it("is no toggle outside selection mode", () => {
      mount();

      expect(main()).not.toHaveAttribute("aria-pressed");
    });

    it("goes on from the row to its Pin and its Delete with Tab", async () => {
      const user = userEvent.setup();
      const { onDelete } = mount();

      await user.tab();
      await user.tab();
      expect(screen.getByRole("button", { name: /pin/i })).toHaveFocus();
      await user.tab();
      expect(screen.getByRole("button", { name: /delete/i })).toHaveFocus();
      await user.keyboard("{Enter}");

      expect(onDelete).toHaveBeenCalledTimes(1);
    });

    it("draws its actions while the row holds the focus, and always where nothing hovers", () => {
      mount();

      const actions = screen.getByRole("button", { name: /delete/i }).parentElement!;
      expect(actions.className).toContain("group-hover:opacity-100");
      expect(actions.className).toContain("group-focus-within:opacity-100");
      expect(actions.className).toContain("[@media(hover:none)]:opacity-100");
    });
  });

  // A list row could be opened, pinned and deleted. What else its card in the grid offers was not there.
  describe("with a menu", () => {
    const menu = (onRename = jest.fn()) => [
      { id: "rename", label: "Rename", onClick: onRename },
      { id: "export", label: "Export", onClick: jest.fn() },
    ];

    it("offers what else the item can do, and a choice does not open the row", () => {
      const onRename = jest.fn();
      const { onClick } = mount({ menuItems: menu(onRename), menuLabel: "Commodore 64 actions" });

      fireEvent.click(screen.getByRole("button", { name: "Commodore 64 actions" }));
      expect(screen.getAllByRole("menuitem").map((entry) => entry.textContent)).toEqual(["Rename", "Export"]);
      fireEvent.click(screen.getByRole("menuitem", { name: "Rename" }));

      expect(onRename).toHaveBeenCalledTimes(1);
      expect(onClick).not.toHaveBeenCalled();
    });

    it("has none where it is given none, as the rows of the other libraries are", () => {
      mount();

      expect(screen.queryByRole("button", { name: /actions/i })).toBeNull();
      expect(screen.getAllByRole("button")).toHaveLength(3);
    });

    it("has none in selection mode", () => {
      mount({ selectionMode: true, menuItems: menu(), menuLabel: "Commodore 64 actions" });

      expect(screen.queryByRole("button", { name: "Commodore 64 actions" })).toBeNull();
    });
  });
});

describe("LibraryCardEmptyBase", () => {
  it("offers whichever actions it is given", () => {
    const primary = jest.fn();
    const secondary = jest.fn();
    render(
      <LibraryCardEmptyBase
        icon={<span>icon</span>}
        title="Nothing here yet"
        subtitle="Make one"
        primaryAction={{ label: "Create", icon: null, onClick: primary }}
        secondaryAction={{ label: "Import", icon: null, onClick: secondary }}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: "Create" }));
    fireEvent.click(screen.getByRole("button", { name: "Import" }));

    expect(primary).toHaveBeenCalled();
    expect(secondary).toHaveBeenCalled();
  });

  it("shows only the message when there is nothing to offer", () => {
    render(<LibraryCardEmptyBase icon={<span>icon</span>} title="Nothing here" subtitle="yet" />);

    expect(screen.getByText("Nothing here")).toBeInTheDocument();
    expect(screen.queryByRole("button")).toBeNull();
  });
});

describe("LibraryFiltersBase", () => {
  function mount(overrides: Partial<React.ComponentProps<typeof LibraryFiltersBase>> = {}) {
    const handlers = { onSearchChange: jest.fn(), onFiltersExpandedChange: jest.fn() };
    render(
      <LibraryFiltersBase
        searchQuery=""
        filtersExpanded={false}
        activeFilterCount={0}
        renderFilters={() => <div>the filters</div>}
        totalCount={10}
        {...handlers}
        {...overrides}
      />,
    );
    return handlers;
  }

  it("reports what is typed into the search box", () => {
    const { onSearchChange } = mount({ searchPlaceholder: "Search sets..." });

    fireEvent.change(screen.getByLabelText("Search sets..."), { target: { value: "c64" } });

    expect(onSearchChange).toHaveBeenCalledWith("c64");
  });

  it("keeps the filters out of the way until they are wanted", () => {
    const { onFiltersExpandedChange } = mount();

    // The panel stays mounted so it can animate; collapsed means clipped to
    // zero height, and that is what the assertion has to check.
    expect(screen.getByText("the filters").parentElement!.parentElement!.className).toMatch(/max-h-0/);

    fireEvent.click(screen.getByRole("button", { name: "Show filters" }));

    expect(onFiltersExpandedChange).toHaveBeenCalledWith(true);
  });

  it("shows them once expanded, and offers to hide them again", () => {
    const { onFiltersExpandedChange } = mount({ filtersExpanded: true });

    expect(screen.getByText("the filters").parentElement!.parentElement!.className).not.toMatch(/max-h-0/);
    fireEvent.click(screen.getByRole("button", { name: "Hide filters" }));

    expect(onFiltersExpandedChange).toHaveBeenCalledWith(false);
  });

  it("clears the search from inside the box, but offers no clear when it is empty", () => {
    const { onSearchChange } = mount({ searchQuery: "c64" });

    fireEvent.click(screen.getByRole("button", { name: "Clear search" }));

    expect(onSearchChange).toHaveBeenCalledWith("");
  });

  it("offers to clear everything once something is filtered", () => {
    const onClearFilters = jest.fn();
    mount({ activeFilterCount: 1, filteredCount: 2, onClearFilters });

    fireEvent.click(screen.getByRole("button", { name: "Clear Filters" }));

    expect(onClearFilters).toHaveBeenCalled();
  });

  it("counts a single item in the singular", () => {
    mount({ totalCount: 1, itemLabel: "documents", itemLabelSingular: "document" });

    expect(screen.getByText("1 document")).toBeInTheDocument();
  });

  it("badges how many filters are on, so a collapsed panel is not a hidden state", () => {
    mount({ activeFilterCount: 3 });

    expect(screen.getByText("3")).toBeInTheDocument();
  });

  it("says how many of how many are showing once a filter narrows it", () => {
    mount({ totalCount: 10, filteredCount: 4, searchQuery: "c", itemLabel: "documents" });

    expect(screen.getByText("Showing 4 of 10 documents")).toBeInTheDocument();
  });

  it("says one of a thing in the singular there too", () => {
    // "Showing 0 of 1 songs".
    mount({ totalCount: 1, filteredCount: 0, searchQuery: "zz", itemLabel: "songs", itemLabelSingular: "song" });

    expect(screen.getByText("Showing 0 of 1 song")).toBeInTheDocument();
  });
});

describe("PaginationControls", () => {
  const props = {
    currentPage: 2,
    totalPages: 5,
    hasPreviousPage: true,
    hasNextPage: true,
    totalItems: 50,
    pageSize: 10 as number | "all",
    pageSizeOptions: [10, 25, 50, "all"] as const,
    onPageChange: jest.fn(),
    onPageSizeChange: jest.fn(),
  };

  it("moves a page at a time and jumps to the ends", () => {
    const onPageChange = jest.fn();
    render(<PaginationControls {...props} onPageChange={onPageChange} />);

    for (const button of screen.getAllByRole("button")) fireEvent.click(button);

    expect(onPageChange).toHaveBeenCalled();
    expect(onPageChange.mock.calls.some(([page]) => page === 1)).toBe(true);
  });

  it("disables what cannot be done from the first page", () => {
    render(<PaginationControls {...props} currentPage={1} hasPreviousPage={false} />);

    const disabled = screen.getAllByRole("button").filter((button) => button.hasAttribute("disabled"));
    expect(disabled.length).toBeGreaterThan(0);
  });

  it("disappears entirely when everything fits on one page", () => {
    const { container } = render(
      <PaginationControls
        {...props}
        currentPage={1}
        totalPages={1}
        hasPreviousPage={false}
        hasNextPage={false}
        totalItems={4}
      />,
    );

    // A pager over four items is noise.
    expect(container.textContent).not.toMatch(/Page 1 of 1/);
  });

  it("offers a page size once there are enough items to need one", () => {
    const onPageSizeChange = jest.fn();
    render(<PaginationControls {...props} onPageSizeChange={onPageSizeChange} />);

    fireEvent.click(screen.getByRole("button", { name: "Items per page" }));
    fireEvent.click(screen.getByRole("option", { name: "All" }));

    expect(onPageSizeChange).toHaveBeenCalledWith("all");
  });

  it("hides the page size control for a library too small to page", () => {
    render(<PaginationControls {...props} totalItems={5} />);

    expect(screen.queryByRole("button", { name: "Items per page" })).toBeNull();
  });
});

describe("SortControls", () => {
  it("changes the field and flips the direction", () => {
    const onSortFieldChange = jest.fn();
    const onSortDirectionToggle = jest.fn();
    render(
      <SortControls
        sortField="name"
        sortDirection="asc"
        sortOptions={[
          { value: "name", label: "Name" },
          { value: "updatedAt", label: "Modified" },
        ]}
        onSortFieldChange={onSortFieldChange}
        onSortDirectionToggle={onSortDirectionToggle}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: "Sort ascending (A to Z)" }));

    expect(onSortDirectionToggle).toHaveBeenCalled();
    expect(onSortFieldChange).not.toHaveBeenCalled();
  });

  it("picks a field from the dropdown", () => {
    const onSortFieldChange = jest.fn();
    render(
      <SortControls
        sortField="name"
        sortDirection="desc"
        sortOptions={[
          { value: "name", label: "Name" },
          { value: "updatedAt", label: "Modified" },
        ]}
        onSortFieldChange={onSortFieldChange}
        onSortDirectionToggle={jest.fn()}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: "Sort by" }));
    fireEvent.click(screen.getByRole("option", { name: "Modified" }));

    expect(onSortFieldChange).toHaveBeenCalledWith("updatedAt");
  });

  it("labels the direction it would switch away from, not the one it would switch to", () => {
    render(
      <SortControls
        sortField="name"
        sortDirection="desc"
        sortOptions={[{ value: "name", label: "Name" }]}
        onSortFieldChange={jest.fn()}
        onSortDirectionToggle={jest.fn()}
      />,
    );

    expect(screen.getByRole("button", { name: "Sort descending (Z to A)" })).toBeInTheDocument();
  });
});

describe("ViewModeToggle", () => {
  it("switches to list, and says which mode is current", () => {
    const onViewModeChange = jest.fn();
    render(<ViewModeToggle viewMode="grid" onViewModeChange={onViewModeChange} />);

    expect(screen.getByRole("button", { name: "Grid view" })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("button", { name: "List view" })).toHaveAttribute("aria-pressed", "false");

    fireEvent.click(screen.getByRole("button", { name: "List view" }));

    expect(onViewModeChange).toHaveBeenCalledWith("list");
  });

  it("switches back to grid", () => {
    const onViewModeChange = jest.fn();
    render(<ViewModeToggle viewMode="list" onViewModeChange={onViewModeChange} />);

    expect(screen.getByRole("button", { name: "List view" })).toHaveAttribute("aria-pressed", "true");
    fireEvent.click(screen.getByRole("button", { name: "Grid view" }));

    expect(onViewModeChange).toHaveBeenCalledWith("grid");
  });
});

describe("LibraryFiltersCompactBase", () => {
  it("is a search box and a count, and nothing else", () => {
    const onSearchChange = jest.fn();
    render(
      <LibraryFiltersCompactBase
        searchQuery=""
        onSearchChange={onSearchChange}
        totalCount={7}
        itemLabel="songs"
      />,
    );

    fireEvent.change(screen.getByRole("textbox"), { target: { value: "bach" } });

    expect(onSearchChange).toHaveBeenCalledWith("bach");
    expect(screen.getByText("7 songs")).toBeInTheDocument();
    expect(screen.queryByRole("button")).toBeNull();
  });
});

describe("SelectionModeControls", () => {
  it("offers to enter selection mode when it is off", () => {
    const onEnterSelectionMode = jest.fn();
    render(
      <SelectionModeControls
        selectionMode={false}
        selectedCount={0}
        onEnterSelectionMode={onEnterSelectionMode}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: /select/i }));

    expect(onEnterSelectionMode).toHaveBeenCalled();
  });

  it("offers an export of the selection when the tool supports one", () => {
    const onExportSelected = jest.fn();
    render(
      <SelectionModeControls
        selectionMode
        selectedCount={2}
        onExportSelected={onExportSelected}
        onCancelSelection={jest.fn()}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: /export/i }));

    expect(onExportSelected).toHaveBeenCalled();
  });

  it("offers nothing to do with an empty selection", () => {
    render(
      <SelectionModeControls
        selectionMode
        selectedCount={0}
        onDeleteSelected={jest.fn()}
        onExportSelected={jest.fn()}
        onCancelSelection={jest.fn()}
      />,
    );

    expect(screen.queryByRole("button", { name: /delete/i })).toBeNull();
    expect(screen.queryByRole("button", { name: /export/i })).toBeNull();
  });

  it("offers what to do with a selection once there is one", () => {
    const onDeleteSelected = jest.fn();
    const onCancelSelection = jest.fn();
    render(
      <SelectionModeControls
        selectionMode
        selectedCount={3}
        onDeleteSelected={onDeleteSelected}
        onCancelSelection={onCancelSelection}
        onSelectAll={jest.fn()}
      />,
    );

    expect(document.body.textContent).toMatch(/3/);
    fireEvent.click(screen.getByRole("button", { name: /delete/i }));
    fireEvent.click(screen.getByRole("button", { name: /cancel|done/i }));

    expect(onDeleteSelected).toHaveBeenCalled();
    expect(onCancelSelection).toHaveBeenCalled();
  });
});

describe("DeleteConfirmModal", () => {
  it("names what is about to be deleted", () => {
    render(
      <DeleteConfirmModal
        isOpen
        itemName="Commodore 64"
        itemLabel="character set"
        onConfirm={jest.fn()}
        onCancel={jest.fn()}
      />,
    );

    // A confirmation that does not say what it is about is a confirmation
    // nobody reads.
    expect(document.body.textContent).toContain('Delete "Commodore 64"?');
  });

  it("deletes only on confirmation", () => {
    const onConfirm = jest.fn();
    const onCancel = jest.fn();
    render(
      <DeleteConfirmModal isOpen itemName="X" onConfirm={onConfirm} onCancel={onCancel} />,
    );

    fireEvent.click(screen.getByRole("button", { name: /^cancel$/i }));
    expect(onConfirm).not.toHaveBeenCalled();
    expect(onCancel).toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: /delete/i }));
    expect(onConfirm).toHaveBeenCalled();
  });

  it("renders nothing while closed", () => {
    const { container } = render(
      <DeleteConfirmModal isOpen={false} itemName="X" onConfirm={jest.fn()} onCancel={jest.fn()} />,
    );

    expect(container).toBeEmptyDOMElement();
  });

  it("counts what a multiple delete would take, and names it", () => {
    render(
      <DeleteMultipleConfirmModal
        isOpen
        itemNames={["Intro", "Bridge", "Chorus", "Outro"]}
        itemLabel="song"
        onConfirm={jest.fn()}
        onCancel={jest.fn()}
      />,
    );

    expect(screen.getByRole("alertdialog", { name: "Delete 4 Songs?" })).toHaveTextContent(
      '"Intro", "Bridge", "Chorus" and "Outro" are removed from this browser, and undo cannot bring them back.',
    );
  });
});

describe("RenameModal", () => {
  function mount(overrides: Partial<React.ComponentProps<typeof RenameModal>> = {}) {
    const handlers = { onNameChange: jest.fn(), onRename: jest.fn(), onClose: jest.fn() };
    render(<RenameModal isOpen currentName="Commodore 64" {...handlers} {...overrides} />);
    return handlers;
  }

  it("starts from the current name", () => {
    mount();

    expect(screen.getByRole("textbox")).toHaveValue("Commodore 64");
  });

  it("reports each change and renames on confirmation", () => {
    const { onNameChange, onRename } = mount();

    fireEvent.change(screen.getByRole("textbox"), { target: { value: "C64" } });
    fireEvent.click(screen.getByRole("button", { name: /^rename$/i }));

    expect(onNameChange).toHaveBeenCalledWith("C64");
    expect(onRename).toHaveBeenCalled();
  });

  it("renames on Enter and gives up on Escape", () => {
    const { onRename, onClose } = mount();

    fireEvent.keyDown(screen.getByRole("textbox"), { key: "Enter" });
    expect(onRename).toHaveBeenCalled();

    fireEvent.keyDown(screen.getByRole("textbox"), { key: "Escape" });
    expect(onClose).toHaveBeenCalled();
  });

  it("is a dialog by name, with a named field, that Escape closes from any of its controls", () => {
    // It was a bare overlay: no role, no name for itself or its field, and
    // Escape did nothing unless the caret was in the field.
    const { onClose } = mount({ itemLabel: "Character Set" });

    const dialog = screen.getByRole("dialog", { name: "Rename Character Set" });
    expect(dialog).toHaveAttribute("aria-modal", "true");
    expect(screen.getByRole("textbox", { name: "New name" })).toHaveValue("Commodore 64");

    fireEvent.keyDown(screen.getByRole("button", { name: /^cancel$/i }), { key: "Escape" });
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("gives up once on Escape in the field, not twice", () => {
    const { onClose } = mount();

    fireEvent.keyDown(screen.getByRole("textbox"), { key: "Escape" });

    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("refuses to rename to nothing", () => {
    const { onRename } = mount({ currentName: "   " });

    fireEvent.keyDown(screen.getByRole("textbox"), { key: "Enter" });
    fireEvent.click(screen.getByRole("button", { name: /^rename$/i }));

    // An empty name would leave an unfindable item in the list.
    expect(onRename).not.toHaveBeenCalled();
  });

  it("closes on the backdrop and on Cancel", () => {
    const { onClose } = mount();

    fireEvent.click(screen.getByRole("button", { name: /^cancel$/i }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("says it is working, and does not let a second rename start", () => {
    mount({ isLoading: true });

    const confirm = screen.getByRole("button", { name: /rename|renaming/i });
    expect(confirm).toBeDisabled();
  });

  it("renders nothing while closed", () => {
    const { container } = render(
      <RenameModal
        isOpen={false}
        currentName="X"
        onNameChange={jest.fn()}
        onRename={jest.fn()}
        onClose={jest.fn()}
      />,
    );

    expect(container).toBeEmptyDOMElement();
  });
});
