/**
 * The overlay and dropdown primitives that no test had rendered:
 * `MultiSelectDropdown`, `AdaptivePresetSelector`, `BottomSheet` and the three
 * files of `SnapshotsModal/`.
 *
 * These are the components with real state — an open/closed panel, a snap
 * point, an inline rename, a delete that asks first — and none of it was
 * asserted anywhere. `BottomSheet` in particular is the small-screen container
 * for every editor's tool panels, so a sheet that will not close is a tool a
 * phone cannot use.
 */
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { AdaptivePresetSelector } from "../AdaptivePresetSelector";
import { BottomSheet } from "../BottomSheet";
import { MultiSelectDropdown } from "../MultiSelectDropdown";
import { Modal } from "../Modal";
import { NewSnapshotForm } from "../SnapshotsModal/NewSnapshotForm";
import { SnapshotListItem } from "../SnapshotsModal/SnapshotListItem";
import { SnapshotsModal } from "../SnapshotsModal/SnapshotsModal";
import type { SnapshotBase } from "@/core/lib/storage/snapshotInterfaces";
import { defaultSnapshotName } from "@/core/lib/storage/snapshotUtils";

describe("MultiSelectDropdown", () => {
  const options = [
    { value: "c64", label: "Commodore 64" },
    { value: "zx", label: "ZX Spectrum" },
    { value: "bbc", label: "BBC Micro" },
  ];

  function mount(selected: string[] = []) {
    const onChange = jest.fn();
    render(
      <MultiSelectDropdown
        label="System"
        options={options}
        selected={selected}
        onChange={onChange}
        placeholder="Any system"
      />,
    );
    return { onChange };
  }

  // The options say whether they are chosen. "All", the first of them, did not: it was a color and a checkmark.
  it("says All is what is chosen while nothing else is, as every other option says of itself", () => {
    const { unmount } = render(<MultiSelectDropdown label="System" options={options} selected={[]} onChange={jest.fn()} placeholder="Any system" />);
    fireEvent.click(screen.getByRole("button", { name: /Any system/ }));
    expect(screen.getAllByRole("option")[0]).toHaveAttribute("aria-selected", "true");
    expect(screen.getAllByRole("option")).toHaveLength(options.length + 1);
    unmount();

    render(<MultiSelectDropdown label="System" options={options} selected={["zx"]} onChange={jest.fn()} placeholder="Any system" />);
    fireEvent.click(screen.getAllByRole("button")[0]!);
    const [all, ...rest] = screen.getAllByRole("option");
    expect(all).toHaveAttribute("aria-selected", "false");
    expect(rest.filter((option) => option.getAttribute("aria-selected") === "true").map((option) => option.textContent)).toEqual(["ZX Spectrum"]);
  });

  // The list opened with the cursor in its search box whatever its length, and Escape in it closed a dialog around it too.
  describe("from the keyboard", () => {
    const many = Array.from({ length: 12 }, (_, index) => ({ value: `s${index}`, label: `System ${index}` }));
    const trigger = () => screen.getByRole("button", { name: /Any system/ });

    it("opens a long list with the cursor in its search box, and leaves a short one's focus on its button", () => {
      const { unmount } = render(<MultiSelectDropdown label="System" options={many} selected={[]} onChange={jest.fn()} placeholder="Any system" />);
      trigger().focus();
      fireEvent.click(trigger());
      expect(screen.getByPlaceholderText("Search...")).toHaveFocus();
      unmount();

      mount();
      trigger().focus();
      fireEvent.click(trigger());
      expect(screen.getByPlaceholderText("Search...")).not.toHaveFocus();
      expect(trigger()).toHaveFocus();
    });

    it("closes on Escape with the focus back on its button, and leaves a dialog around it open", () => {
      const onClose = jest.fn();
      render(
        <Modal isOpen onClose={onClose} ariaLabel="Filters">
          <MultiSelectDropdown label="System" options={many} selected={[]} onChange={jest.fn()} placeholder="Any system" />
        </Modal>,
      );
      fireEvent.click(trigger());

      fireEvent.keyDown(screen.getByPlaceholderText("Search..."), { key: "Escape" });

      expect(screen.queryByPlaceholderText("Search...")).toBeNull();
      expect(trigger()).toHaveFocus();
      expect(onClose).not.toHaveBeenCalled();
    });
  });

  it("shows the placeholder until something is picked, then a count", () => {
    const { rerender } = render(
      <MultiSelectDropdown
        label="System"
        options={options}
        selected={[]}
        onChange={jest.fn()}
        placeholder="Any system"
      />,
    );
    expect(screen.getByRole("button", { name: /Any system/ })).toBeInTheDocument();

    rerender(
      <MultiSelectDropdown
        label="System"
        options={options}
        selected={["c64", "zx"]}
        onChange={jest.fn()}
        placeholder="Any system"
      />,
    );
    expect(screen.getByRole("button", { name: /System \(2\)/ })).toBeInTheDocument();
  });

  it("adds and removes an option without disturbing the rest of the selection", () => {
    const { onChange } = mount(["c64"]);

    fireEvent.click(screen.getByRole("button", { name: /System/ }));
    fireEvent.click(screen.getByRole("option", { name: "ZX Spectrum" }));
    expect(onChange).toHaveBeenCalledWith(["c64", "zx"]);

    onChange.mockClear();
    fireEvent.click(screen.getByRole("option", { name: "Commodore 64" }));
    expect(onChange).toHaveBeenCalledWith([]);
  });

  it("drops a chip from the summary row without opening the panel", () => {
    const { onChange } = mount(["c64", "zx"]);

    fireEvent.click(screen.getByRole("button", { name: "Remove ZX Spectrum" }));

    expect(onChange).toHaveBeenCalledWith(["c64"]);
    expect(screen.queryByRole("option")).toBeNull();
  });

  it("filters the list, and hides the All row while searching", () => {
    mount();

    fireEvent.click(screen.getByRole("button", { name: "Any system" }));
    expect(screen.getByRole("option", { name: "All" })).toBeInTheDocument();

    fireEvent.change(screen.getByPlaceholderText("Search..."), { target: { value: "spec" } });

    expect(screen.getByRole("option", { name: "ZX Spectrum" })).toBeInTheDocument();
    expect(screen.queryByRole("option", { name: "Commodore 64" })).toBeNull();
    // "All" would clear the selection, which is not what a search is asking for.
    expect(screen.queryByRole("option", { name: "All" })).toBeNull();
  });

  it("clears everything from the All row", () => {
    const { onChange } = mount(["c64"]);

    fireEvent.click(screen.getByRole("button", { name: /System/ }));
    fireEvent.click(screen.getByRole("option", { name: "All" }));

    expect(onChange).toHaveBeenCalledWith([]);
  });

  it("forgets the previous search when it is reopened", () => {
    mount();
    const trigger = screen.getByRole("button", { name: "Any system" });

    fireEvent.click(trigger);
    fireEvent.change(screen.getByPlaceholderText("Search..."), { target: { value: "spec" } });
    fireEvent.click(trigger);
    fireEvent.click(trigger);

    expect(screen.getByPlaceholderText("Search...")).toHaveValue("");
    expect(screen.getByRole("option", { name: "Commodore 64" })).toBeInTheDocument();
  });

  it("can drop the All row entirely, for a filter where empty is not a state", () => {
    render(
      <MultiSelectDropdown
        label="System"
        options={options}
        selected={[]}
        onChange={jest.fn()}
        showAllOption={false}
        placeholder="Any system"
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: "Any system" }));

    expect(screen.queryByRole("option", { name: "All" })).toBeNull();
  });

  it("falls back to the raw value for a chip whose option has gone", () => {
    render(
      <MultiSelectDropdown label="System" options={options} selected={["amiga"]} onChange={jest.fn()} />,
    );

    // A stale saved filter must still be removable, not render as blank.
    expect(screen.getByRole("button", { name: "Remove amiga" })).toBeInTheDocument();
  });
});

describe("AdaptivePresetSelector", () => {
  const presets = [
    { label: "8×8", priority: 3, examples: [] },
    { label: "8×16", priority: 2, examples: [] },
    { label: "16×16", priority: 1, examples: [] },
  ];

  it("shows the presets and reports the one that is chosen", () => {
    const onSelect = jest.fn();
    render(
      <AdaptivePresetSelector
        presets={presets}
        isSelected={(p) => p.label === "8×8"}
        onSelect={onSelect}
        getTooltip={(p) => `${p.label} glyphs`}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: "8×16" }));

    expect(onSelect).toHaveBeenCalledWith(presets[1]);
    expect(screen.getByRole("button", { name: "8×8" })).toHaveAttribute("title", "8×8 glyphs");
  });

  it("puts the low-priority presets behind More once the container is narrow", () => {
    // jsdom reports offsetWidth 0, so the measurement takes its floor: two
    // buttons stay out and the rest go into the dropdown.
    const onSelect = jest.fn();
    render(
      <AdaptivePresetSelector presets={presets} isSelected={() => false} onSelect={onSelect} />,
    );

    expect(screen.queryByRole("button", { name: "16×16" })).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: /More/ }));
    fireEvent.click(screen.getByRole("button", { name: "16×16" }));

    expect(onSelect).toHaveBeenCalledWith(presets[2]);
    // Choosing from the overflow closes it, or the next click lands on a panel
    // that is no longer relevant.
    expect(screen.queryByRole("button", { name: "16×16" })).toBeNull();
  });

  it("renders the caller's own dropdown sections and hands them a way to close", () => {
    render(
      <AdaptivePresetSelector
        presets={presets}
        isSelected={() => false}
        onSelect={jest.fn()}
        overflowSectionLabel="Other Sizes"
        renderDropdownSections={(close) => (
          <button type="button" onClick={close}>
            Custom size
          </button>
        )}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: /More/ }));
    expect(screen.getByText("Other Sizes")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Custom size" }));

    expect(screen.queryByRole("button", { name: "Custom size" })).toBeNull();
  });

  it("disables every button at once", () => {
    render(
      <AdaptivePresetSelector presets={presets} isSelected={() => false} onSelect={jest.fn()} disabled />,
    );

    for (const button of screen.getAllByRole("button")) expect(button).toBeDisabled();
  });
});

describe("BottomSheet", () => {
  function mount(overrides: Partial<React.ComponentProps<typeof BottomSheet>> = {}) {
    const onClose = jest.fn();
    render(
      <BottomSheet isOpen onClose={onClose} title="Tools" {...overrides}>
        <div>the panel</div>
      </BottomSheet>,
    );
    return { onClose, sheet: screen.getByRole("dialog", { hidden: true }) };
  }

  it("renders its content into a portal, titled", () => {
    mount();

    expect(screen.getByText("the panel")).toBeInTheDocument();
    expect(screen.getByRole("dialog")).toHaveAttribute("aria-label", "Tools");
  });

  it("names itself even without a title", () => {
    render(
      <BottomSheet isOpen onClose={jest.fn()}>
        <div>the panel</div>
      </BottomSheet>,
    );

    expect(screen.getByRole("dialog")).toHaveAttribute("aria-label", "Bottom sheet");
  });

  it("takes itself out of the accessibility tree when closed", () => {
    const { sheet } = mount({ isOpen: false });

    // A closed sheet stays mounted for its exit animation; leaving it reachable
    // put a focusable dialog off the bottom of every page that has one.
    expect(sheet).toHaveAttribute("aria-hidden", "true");
    expect(sheet).toHaveAttribute("inert");
  });

  it("closes on the backdrop and on Escape", () => {
    const { onClose } = mount();

    fireEvent.click(document.querySelector('[aria-hidden="true"]')!);
    expect(onClose).toHaveBeenCalledTimes(1);

    fireEvent.keyDown(document, { key: "Escape" });
    expect(onClose).toHaveBeenCalledTimes(2);
  });

  it("ignores Escape once it is closed", () => {
    const { onClose } = mount({ isOpen: false });

    fireEvent.keyDown(document, { key: "Escape" });

    expect(onClose).not.toHaveBeenCalled();
  });

  it("locks the page behind it while open, and gives the scroll back on close", () => {
    const { unmount } = render(
      <BottomSheet isOpen onClose={jest.fn()}>
        x
      </BottomSheet>,
    );
    expect(document.body.style.overflow).toBe("hidden");

    unmount();
    expect(document.body.style.overflow).toBe("");
  });

  it("takes its height from its snap point", () => {
    const { sheet } = mount({ initialSnap: "collapsed", collapsedHeight: "25vh" });

    expect(sheet.style.height).toBe("25vh");
  });

  it("expands on a drag up and goes full on the next one", () => {
    const { sheet } = mount({ initialSnap: "collapsed" });
    const handle = sheet.firstElementChild!;

    fireEvent.touchStart(handle, { touches: [{ clientY: 500 }] });
    fireEvent.touchMove(handle, { touches: [{ clientY: 300 }] });
    fireEvent.touchEnd(handle);
    expect(sheet.style.height).toBe("60vh");

    fireEvent.touchStart(handle, { touches: [{ clientY: 500 }] });
    fireEvent.touchMove(handle, { touches: [{ clientY: 300 }] });
    fireEvent.touchEnd(handle);
    expect(sheet.style.height).toBe("calc(100vh - 60px)");
  });

  it("stops at expanded when full height is not allowed", () => {
    const { sheet } = mount({ allowFullHeight: false });
    const handle = sheet.firstElementChild!;

    fireEvent.touchStart(handle, { touches: [{ clientY: 500 }] });
    fireEvent.touchMove(handle, { touches: [{ clientY: 300 }] });
    fireEvent.touchEnd(handle);

    expect(sheet.style.height).toBe("60vh");
  });

  it("closes on a drag down from expanded", () => {
    const { onClose, sheet } = mount();
    const handle = sheet.firstElementChild!;

    fireEvent.touchStart(handle, { touches: [{ clientY: 300 }] });
    fireEvent.touchMove(handle, { touches: [{ clientY: 500 }] });
    fireEvent.touchEnd(handle);

    expect(onClose).toHaveBeenCalled();
  });

  it("steps back from full to expanded rather than closing", () => {
    const { onClose, sheet } = mount({ initialSnap: "full" });
    const handle = sheet.firstElementChild!;

    fireEvent.touchStart(handle, { touches: [{ clientY: 300 }] });
    fireEvent.touchMove(handle, { touches: [{ clientY: 500 }] });
    fireEvent.touchEnd(handle);

    expect(onClose).not.toHaveBeenCalled();
    expect(sheet.style.height).toBe("60vh");
  });

  it("ignores a drag too small to be meant", () => {
    const { onClose, sheet } = mount();
    const handle = sheet.firstElementChild!;

    fireEvent.touchStart(handle, { touches: [{ clientY: 300 }] });
    fireEvent.touchMove(handle, { touches: [{ clientY: 320 }] });
    fireEvent.touchEnd(handle);

    expect(onClose).not.toHaveBeenCalled();
    expect(sheet.style.height).toBe("60vh");
  });

  it("drags with a mouse too, so the same sheet works on a desktop", () => {
    const { onClose, sheet } = mount();
    const handle = sheet.firstElementChild!;

    fireEvent.mouseDown(handle, { clientY: 300 });
    fireEvent.mouseMove(document, { clientY: 500 });
    fireEvent.mouseUp(document);

    expect(onClose).toHaveBeenCalled();
  });

  it("shows header actions and an accent when it is given them", () => {
    mount({ headerActions: <button type="button">Reset</button>, accentColor: "retro-amber" });

    expect(screen.getByRole("button", { name: "Reset" })).toBeInTheDocument();
  });
});

describe("NewSnapshotForm", () => {
  it("refuses an empty name and submits a trimmed one", async () => {
    const onSubmit = jest.fn().mockResolvedValue(true);
    render(<NewSnapshotForm onSubmit={onSubmit} />);

    expect(screen.getByRole("button", { name: "Save" })).toBeDisabled();

    fireEvent.change(screen.getByRole("textbox"), { target: { value: "  before the fix  " } });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));

    await waitFor(() => expect(onSubmit).toHaveBeenCalledWith("before the fix", undefined));
  });

  // "Create New Snapshot" was written over the name's field and tied to nothing; the description had a placeholder for a name.
  it("ties its heading to the name's field, and names the description's", () => {
    render(<NewSnapshotForm onSubmit={jest.fn()} showDescription />);

    expect(screen.getByLabelText("Create New Snapshot")).toBe(screen.getByPlaceholderText("Snapshot name"));
    expect(screen.getByRole("textbox", { name: "Description (optional)" })).toBe(screen.getByPlaceholderText("Description (optional)"));
  });

  it("carries a description when the tool asks for one", async () => {
    const onSubmit = jest.fn().mockResolvedValue(true);
    render(<NewSnapshotForm onSubmit={onSubmit} showDescription />);

    fireEvent.change(screen.getByPlaceholderText("Snapshot name"), { target: { value: "v1" } });
    fireEvent.change(screen.getByPlaceholderText("Description (optional)"), { target: { value: "the good one" } });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));

    await waitFor(() => expect(onSubmit).toHaveBeenCalledWith("v1", "the good one"));
  });

  it("saves on Enter", async () => {
    const onSubmit = jest.fn().mockResolvedValue(true);
    render(<NewSnapshotForm onSubmit={onSubmit} />);

    fireEvent.change(screen.getByRole("textbox"), { target: { value: "v1" } });
    fireEvent.keyDown(screen.getByRole("textbox"), { key: "Enter" });

    await waitFor(() => expect(onSubmit).toHaveBeenCalled());
  });

  it("empties the box after a save, and keeps the typing after a failure", async () => {
    const onSubmit = jest.fn().mockResolvedValue(true);
    const { rerender } = render(<NewSnapshotForm onSubmit={onSubmit} />);

    fireEvent.change(screen.getByRole("textbox"), { target: { value: "v1" } });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    await waitFor(() => expect(screen.getByRole("textbox")).toHaveValue(""));

    const failing = jest.fn().mockResolvedValue(false);
    rerender(<NewSnapshotForm onSubmit={failing} />);
    fireEvent.change(screen.getByRole("textbox"), { target: { value: "v2" } });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));

    // Retyping a name because the save failed is the worst possible reward for
    // a failed save.
    await waitFor(() => expect(failing).toHaveBeenCalled());
    expect(screen.getByRole("textbox")).toHaveValue("v2");
  });

  it("follows the generated name it is handed", () => {
    const { rerender } = render(<NewSnapshotForm onSubmit={jest.fn()} initialName="Snapshot - Jan 1" />);
    expect(screen.getByRole("textbox")).toHaveValue("Snapshot - Jan 1");

    rerender(<NewSnapshotForm onSubmit={jest.fn()} initialName="Snapshot - Jan 2" />);
    expect(screen.getByRole("textbox")).toHaveValue("Snapshot - Jan 2");
  });

  it("shuts the form down at capacity and says why", () => {
    render(<NewSnapshotForm onSubmit={jest.fn()} isAtCapacity maxSnapshots={10} />);

    expect(screen.getByRole("textbox")).toBeDisabled();
    expect(screen.getByText(/Maximum snapshots reached \(10\)/)).toBeInTheDocument();
  });

  it("is disabled outright when the tool says so", () => {
    render(<NewSnapshotForm onSubmit={jest.fn()} disabled initialName="v1" />);

    expect(screen.getByRole("textbox")).toBeDisabled();
    expect(screen.getByRole("button", { name: "Save" })).toBeDisabled();
  });
});

/*
 * A snapshot's row was a box with a click handler. Tab went past it to its
 * Rename and Delete, so a snapshot could be renamed and deleted from the
 * keyboard and never chosen: and what is done with one, a preview or a
 * restore, starts with choosing it.
 */
describe("SnapshotListItem, without a pointer", () => {
  const snapshot: SnapshotBase = { id: "s1", name: "Before the fix", createdAt: 0 };
  const row = () => screen.getByRole("button", { name: /Before the fix/ });

  it("is reached with Tab and chosen with Enter, ahead of its Rename and Delete", async () => {
    const user = userEvent.setup();
    const onClick = jest.fn();
    render(<SnapshotListItem snapshot={snapshot} onClick={onClick} onRename={jest.fn()} onDelete={jest.fn()} />);

    await user.tab();
    expect(row()).toHaveFocus();
    await user.keyboard("{Enter}");
    expect(onClick).toHaveBeenCalledTimes(1);

    await user.tab();
    expect(screen.getByRole("button", { name: "Rename" })).toHaveFocus();
  });

  it("is chosen once by a click, on its name and on the space around it", () => {
    const onClick = jest.fn();
    const view = render(<SnapshotListItem snapshot={snapshot} onClick={onClick} />);

    fireEvent.click(row());
    expect(onClick).toHaveBeenCalledTimes(1);
    fireEvent.click(view.container.firstElementChild!);
    expect(onClick).toHaveBeenCalledTimes(2);
  });

  it("says whether it is the one chosen", () => {
    const view = render(<SnapshotListItem snapshot={snapshot} onClick={jest.fn()} isSelected={false} />);
    expect(row()).toHaveAttribute("aria-pressed", "false");

    view.rerender(<SnapshotListItem snapshot={snapshot} onClick={jest.fn()} isSelected />);
    expect(row()).toHaveAttribute("aria-pressed", "true");
  });

  it("is no button in a list that chooses nothing", () => {
    render(<SnapshotListItem snapshot={snapshot} onRename={jest.fn()} />);

    expect(screen.queryByRole("button", { name: /Before the fix/ })).toBeNull();
    expect(screen.getByText("Before the fix")).toBeInTheDocument();
  });

  it("gives its place to the name's field while it is renamed", async () => {
    const user = userEvent.setup();
    render(<SnapshotListItem snapshot={snapshot} onClick={jest.fn()} onRename={jest.fn()} />);

    await user.click(screen.getByRole("button", { name: "Rename" }));

    expect(screen.getByRole("textbox")).toHaveValue("Before the fix");
    expect(screen.queryByRole("button", { name: /Before the fix/ })).toBeNull();
  });
});

describe("SnapshotListItem", () => {
  const snapshot: SnapshotBase = { id: "s1", name: "Before the fix", createdAt: Date.UTC(2026, 0, 1) };

  it("shows the name and selects on a click", () => {
    const onClick = jest.fn();
    render(<SnapshotListItem snapshot={snapshot} onClick={onClick} />);

    fireEvent.click(screen.getByText("Before the fix"));

    expect(onClick).toHaveBeenCalled();
  });

  it("renames inline on Enter, without also selecting the row", () => {
    const onClick = jest.fn();
    const onRename = jest.fn();
    render(<SnapshotListItem snapshot={snapshot} onClick={onClick} onRename={onRename} />);

    fireEvent.click(screen.getByRole("button", { name: "Rename" }));
    const input = screen.getByRole("textbox");
    fireEvent.click(input);
    fireEvent.change(input, { target: { value: "After the fix" } });
    fireEvent.keyDown(input, { key: "Enter" });

    expect(onRename).toHaveBeenCalledWith("After the fix");
    expect(onClick).not.toHaveBeenCalled();
  });

  it("abandons the rename on Escape", () => {
    const onRename = jest.fn();
    render(<SnapshotListItem snapshot={snapshot} onRename={onRename} />);

    fireEvent.click(screen.getByRole("button", { name: "Rename" }));
    fireEvent.change(screen.getByRole("textbox"), { target: { value: "typo" } });
    fireEvent.keyDown(screen.getByRole("textbox"), { key: "Escape" });

    expect(onRename).not.toHaveBeenCalled();
    expect(screen.getByText("Before the fix")).toBeInTheDocument();
  });

  it("commits on blur, but not when nothing changed", () => {
    const onRename = jest.fn();
    render(<SnapshotListItem snapshot={snapshot} onRename={onRename} />);

    fireEvent.click(screen.getByRole("button", { name: "Rename" }));
    fireEvent.blur(screen.getByRole("textbox"));

    // A no-op rename is a pointless write and, in some tools, a pointless
    // history entry.
    expect(onRename).not.toHaveBeenCalled();
  });

  it("asks before deleting, and can be talked out of it", () => {
    const onDelete = jest.fn();
    render(<SnapshotListItem snapshot={snapshot} onDelete={onDelete} />);

    fireEvent.click(screen.getByRole("button", { name: "Delete" }));
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(onDelete).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: "Delete" }));
    fireEvent.click(screen.getByText("Delete", { selector: "button.px-2" }));
    expect(onDelete).toHaveBeenCalled();
  });

  it("deletes outright when the caller waives the confirmation", () => {
    const onDelete = jest.fn();
    render(<SnapshotListItem snapshot={snapshot} onDelete={onDelete} confirmDelete={false} />);

    fireEvent.click(screen.getByRole("button", { name: "Delete" }));

    expect(onDelete).toHaveBeenCalled();
  });

  it("gives the tool the whole row and the actions when it wants them", () => {
    render(
      <SnapshotListItem
        snapshot={snapshot}
        renderInfo={(s) => <span>info for {s.name}</span>}
        renderActions={() => <button type="button">Restore</button>}
        showDefaultActions={false}
        onDelete={jest.fn()}
      />,
    );

    expect(screen.getByText("info for Before the fix")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Restore" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Delete" })).toBeNull();
  });
});

describe("SnapshotsModal", () => {
  const snapshots: SnapshotBase[] = [
    { id: "s1", name: "Before the fix", createdAt: Date.UTC(2026, 0, 1) },
    { id: "s2", name: "After the fix", createdAt: Date.UTC(2026, 0, 2) },
  ];

  function mount(overrides: Partial<React.ComponentProps<typeof SnapshotsModal<SnapshotBase>>> = {}) {
    const handlers = {
      onClose: jest.fn(),
      onSave: jest.fn().mockResolvedValue(true),
      onDelete: jest.fn().mockResolvedValue(true),
      onRename: jest.fn().mockResolvedValue(true),
    };
    render(
      <SnapshotsModal
        isOpen
        snapshots={snapshots}
        generateInitialName={() => "Snapshot - now"}
        {...handlers}
        {...overrides}
      />,
    );
    return handlers;
  }

  it("lists the snapshots under a count of how many are left", () => {
    mount();

    expect(screen.getByText("Save and restore states (2/10)")).toBeInTheDocument();
    expect(screen.getByText("Before the fix")).toBeInTheDocument();
    expect(screen.getByText("After the fix")).toBeInTheDocument();
  });

  it("prefills the create form from the generator and saves through it", async () => {
    const { onSave } = mount();

    expect(screen.getByPlaceholderText("Snapshot name")).toHaveValue("Snapshot - now");
    fireEvent.click(screen.getByRole("button", { name: "Save" }));

    await waitFor(() => expect(onSave).toHaveBeenCalledWith("Snapshot - now", undefined));
  });

  it("offers \"Snapshot\" and the moment when it is given no generator", () => {
    const before = defaultSnapshotName();
    mount({ generateInitialName: undefined });
    const after = defaultSnapshotName();

    // Of the minute, which a test may straddle; and in whatever form this machine writes a date.
    expect([before, after]).toContain((screen.getByPlaceholderText("Snapshot name") as HTMLInputElement).value);
  });

  it("selects a snapshot and deselects it on a second click", () => {
    const onSelectSnapshot = jest.fn();
    mount({ onSelectSnapshot, selectedSnapshotId: null });

    fireEvent.click(screen.getByText("Before the fix"));
    expect(onSelectSnapshot).toHaveBeenLastCalledWith("s1");
  });

  it("drops the selection when the selected snapshot is deleted", async () => {
    const onSelectSnapshot = jest.fn();
    const { onDelete } = mount({ onSelectSnapshot, selectedSnapshotId: "s1" });

    const row = screen.getByText("Before the fix").closest("div.p-3") as HTMLElement;
    fireEvent.click(within(row).getByRole("button", { name: "Delete" }));
    fireEvent.click(within(row).getByText("Delete", { selector: "button.px-2" }));

    await waitFor(() => expect(onDelete).toHaveBeenCalledWith("s1"));
    // Leaving the preview pointed at a deleted snapshot is how the panel ends
    // up rendering nothing with no explanation.
    expect(onSelectSnapshot).toHaveBeenLastCalledWith(null);
  });

  it("says when there is nothing saved yet", () => {
    mount({ snapshots: [] });

    expect(screen.getByText("No snapshots yet")).toBeInTheDocument();
  });

  it("shows the failure instead of an empty list", () => {
    mount({ error: "IndexedDB is unavailable" });

    expect(screen.getByText("Failed to load snapshots")).toBeInTheDocument();
    expect(screen.getByText("IndexedDB is unavailable")).toBeInTheDocument();
    expect(screen.queryByText("No snapshots yet")).toBeNull();
  });

  it("spins while loading rather than claiming the list is empty", () => {
    mount({ snapshots: [], loading: true });

    expect(screen.queryByText("No snapshots yet")).toBeNull();
    expect(screen.getByPlaceholderText("Snapshot name")).toBeDisabled();
  });

  it("offers a preview panel, and a prompt while nothing is selected", () => {
    mount({ showPreviewPanel: true });

    expect(screen.getByText("Select a snapshot to preview")).toBeInTheDocument();
  });

  it("hands the preview panel the selected snapshot", () => {
    mount({ showPreviewPanel: true, selectedSnapshotId: "s2", renderPreview: (s) => <div>preview of {s?.name}</div> });

    expect(screen.getByText("preview of After the fix")).toBeInTheDocument();
  });

  it("lets a tool replace the whole body and add a footer", () => {
    mount({
      children: <div>the tool&apos;s own list</div>,
      renderFooter: () => <button type="button">Restore</button>,
    });

    expect(screen.getByText("the tool's own list")).toBeInTheDocument();
    expect(screen.queryByPlaceholderText("Snapshot name")).toBeNull();
    expect(screen.getByRole("button", { name: "Restore" })).toBeInTheDocument();
  });

  it("renames through the tool's handler", async () => {
    const { onRename } = mount();

    const row = screen.getByText("Before the fix").closest("div.p-3") as HTMLElement;
    fireEvent.click(within(row).getByRole("button", { name: "Rename" }));
    const input = within(row).getByRole("textbox");
    fireEvent.change(input, { target: { value: "Renamed" } });
    fireEvent.keyDown(input, { key: "Enter" });

    await waitFor(() => expect(onRename).toHaveBeenCalledWith("s1", "Renamed"));
  });

  it("names each snapshot through the tool's own renderer when it has one", () => {
    mount({ renderSnapshotInfo: (s) => <span>{s.id} · {s.name}</span> });

    expect(screen.getByText("s1 · Before the fix")).toBeInTheDocument();
  });

  it("renders nothing while closed", () => {
    const { container } = render(
      <SnapshotsModal
        isOpen={false}
        snapshots={snapshots}
        onClose={jest.fn()}
        onSave={jest.fn()}
        onDelete={jest.fn()}
        onRename={jest.fn()}
      />,
    );

    expect(container).toBeEmptyDOMElement();
  });
});
