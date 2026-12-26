/**
 * What the IDE's menus ask before they write over or throw away something.
 *
 * An agent's call was asked about each of these; a click was not. Save went
 * over a program of the same name, Save State over a slot, Save Layout As
 * over a layout, and Delete and Reset Layout went ahead at once.
 */
import "@/tools/ide/testing/dom-setup";
import { fireEvent, render, screen, within } from "@testing-library/react";
import FloppyDrivePanel from "@/tools/ide/components/emulator/FloppyDrivePanel";
import Toolbar from "@/tools/ide/components/ui/Toolbar";
import ToolbarToolsMenu from "@/tools/ide/components/ui/ToolbarToolsMenu";
import ToolbarViewMenu from "@/tools/ide/components/ui/ToolbarViewMenu";
import { loadNamedSource, saveNamedSource } from "@/tools/ide/lib/persistence";
import { useActionsStore } from "@/tools/ide/store/actions-store";
import { useDiskStore } from "@/tools/ide/store/disk-store";
import { useEditorStore } from "@/tools/ide/store/editor-store";
import { useEmulatorStore } from "@/tools/ide/store/emulator-store";
import { useLayoutStore } from "@/tools/ide/store/layout-store";
import { useToastStore } from "@/tools/ide/store/toast-store";

const MACHINE = "trs80-model1";
const toasts = () => useToastStore.getState().toasts.map((t) => t.message);
const question = () => screen.getByRole("alertdialog");
const answer = (label: string) => fireEvent.click(within(question()).getByRole("button", { name: label }));

/** Type into the name prompt that is open and confirm it. */
function submitPrompt(label: string, value: string) {
  const field = screen.getByLabelText(label);
  fireEvent.change(field, { target: { value } });
  fireEvent.keyDown(field, { key: "Enter" });
}

describe("Save, under a name that is taken", () => {
  function saveAs(name: string) {
    useEditorStore.getState().hydrate();
    useEditorStore.setState({ machineId: MACHINE, source: "; NEW" });
    saveNamedSource("blinker", "; OLD", MACHINE);
    render(<Toolbar />);
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    submitPrompt("Name", name);
  }

  it("asks before writing over the program", () => {
    saveAs("blinker");

    expect(within(question()).getByText('Replace "blinker"?')).toBeInTheDocument();
    expect(loadNamedSource("blinker")?.source).toBe("; OLD");
  });

  it("keeps the old program when the question is cancelled, and says nothing", () => {
    saveAs("blinker");

    answer("Cancel");

    expect(loadNamedSource("blinker")?.source).toBe("; OLD");
    expect(useEditorStore.getState().fileName).toBeNull();
    expect(toasts()).toEqual([]);
  });

  it("writes over it once confirmed, and says so", () => {
    saveAs("blinker");

    answer("Replace");

    expect(loadNamedSource("blinker")?.source).toBe("; NEW");
    expect(useEditorStore.getState().fileName).toBe("blinker");
    expect(toasts()).toEqual(['Saved "blinker".']);
  });

  it("saves under a new name without asking", () => {
    saveAs("another");

    expect(screen.queryByRole("alertdialog")).toBeNull();
    expect(loadNamedSource("another")?.source).toBe("; NEW");
    expect(toasts()).toEqual([]);
  });
});

describe("Save State", () => {
  function saveState(slot: string, known: string[] | null) {
    const send = jest.fn();
    useActionsStore.setState({ send });
    useEmulatorStore.setState({ stateSlots: known });
    render(<ToolbarToolsMenu />);
    fireEvent.click(screen.getByRole("button", { name: "Tools" }));
    fireEvent.click(screen.getByRole("button", { name: "Save State..." }));
    submitPrompt("Slot name", slot);
    return send;
  }

  it("asks before writing over a slot that holds a state", () => {
    const send = saveState("state-1", ["state-1"]);

    expect(within(question()).getByText('Replace the state "state-1"?')).toBeInTheDocument();
    expect(send).not.toHaveBeenCalled();

    answer("Cancel");
    expect(send).not.toHaveBeenCalled();
  });

  it("saves once confirmed", () => {
    const send = saveState("state-1", ["state-1"]);

    answer("Replace");

    expect(send).toHaveBeenCalledWith({ type: "saveState", slotName: "state-1" });
  });

  it("saves into an empty slot without asking", () => {
    const send = saveState("state-2", ["state-1"]);

    expect(screen.queryByRole("alertdialog")).toBeNull();
    expect(send).toHaveBeenCalledWith({ type: "saveState", slotName: "state-2" });
  });

  it("asks while the slots are not known yet: any of them may hold a state", () => {
    const send = saveState("state-1", null);

    expect(question()).toBeInTheDocument();
    expect(send).not.toHaveBeenCalled();
  });
});

describe("Load State", () => {
  // The page knew which slots held a state and asked for a name all the same.
  function openLoadState(known: string[] | null) {
    const send = jest.fn();
    useActionsStore.setState({ send });
    useEmulatorStore.setState({ stateSlots: known });
    render(<ToolbarToolsMenu />);
    fireEvent.click(screen.getByRole("button", { name: "Tools" }));
    fireEvent.click(screen.getByRole("button", { name: "Load State..." }));
    return send;
  }

  it("lists the states saved for the machine, and loads the one that is chosen", () => {
    const send = openLoadState(["before-boss", "state-1"]);
    const saved = screen.getByRole("group", { name: "Saved states" });

    expect(within(saved).getAllByRole("button").map((button) => button.textContent)).toEqual(["before-boss", "state-1"]);

    fireEvent.click(within(saved).getByRole("button", { name: "state-1" }));

    expect(send).toHaveBeenCalledWith({ type: "loadState", slotName: "state-1" });
    expect(screen.queryByRole("heading", { name: "Load State" })).toBeNull();
  });

  it("says there are none, where the machine has none", () => {
    openLoadState([]);

    expect(screen.getByText("No states are saved for this machine yet.")).toBeInTheDocument();
    expect(screen.queryByRole("group", { name: "Saved states" })).toBeNull();
  });

  it("still takes a typed name, which is all there is until the slots are known", () => {
    const send = openLoadState(null);

    expect(screen.queryByRole("group", { name: "Saved states" })).toBeNull();
    expect(screen.queryByText("No states are saved for this machine yet.")).toBeNull();

    submitPrompt("Slot name", "state-9");
    expect(send).toHaveBeenCalledWith({ type: "loadState", slotName: "state-9" });
  });

  it("offers no list when saving: a new state wants a new name", () => {
    useActionsStore.setState({ send: jest.fn() });
    useEmulatorStore.setState({ stateSlots: ["state-1"] });
    render(<ToolbarToolsMenu />);
    fireEvent.click(screen.getByRole("button", { name: "Tools" }));
    fireEvent.click(screen.getByRole("button", { name: "Save State..." }));

    expect(screen.queryByRole("group", { name: "Saved states" })).toBeNull();
  });
});

/*
 * A state could be saved and loaded from the menu, and not deleted: a slot,
 * once used, stayed in the list for good.
 */
describe("Delete State", () => {
  function openDeleteState(known: string[] | null) {
    const send = jest.fn();
    useActionsStore.setState({ send });
    useEmulatorStore.setState({ stateSlots: known });
    render(<ToolbarToolsMenu />);
    fireEvent.click(screen.getByRole("button", { name: "Tools" }));
    fireEvent.click(screen.getByRole("button", { name: "Delete State..." }));
    return send;
  }

  it("lists the machine's states, and asks before it deletes the one that is chosen", () => {
    const send = openDeleteState(["before-boss", "state-1"]);
    const saved = screen.getByRole("group", { name: "Saved states" });
    expect(within(saved).getAllByRole("button").map((button) => button.textContent)).toEqual(["before-boss", "state-1"]);

    fireEvent.click(within(saved).getByRole("button", { name: "before-boss" }));

    expect(within(question()).getByText('Delete the state "before-boss"?')).toBeInTheDocument();
    expect(within(question()).getByText("The saved machine state is deleted for good.")).toBeInTheDocument();
    expect(send).not.toHaveBeenCalled();
  });

  it("keeps the state when the question is cancelled", () => {
    const send = openDeleteState(["state-1"]);
    fireEvent.click(within(screen.getByRole("group", { name: "Saved states" })).getByRole("button", { name: "state-1" }));

    answer("Cancel");

    expect(send).not.toHaveBeenCalled();
    expect(toasts()).toEqual([]);
  });

  it("deletes it once confirmed", () => {
    const send = openDeleteState(["state-1"]);
    fireEvent.click(within(screen.getByRole("group", { name: "Saved states" })).getByRole("button", { name: "state-1" }));

    answer("Delete");

    // The session says "Deleted" when the worker has done it.
    expect(send).toHaveBeenCalledWith({ type: "deleteState", slotName: "state-1" });
    expect(screen.queryByRole("alertdialog")).toBeNull();
  });

  it("says there are none to delete, where the machine has none", () => {
    openDeleteState([]);

    expect(screen.getByText("No states are saved for this machine yet.")).toBeInTheDocument();
  });
});

describe("the layouts in the View menu", () => {
  function openMenu() {
    render(<ToolbarViewMenu />);
    fireEvent.click(screen.getByRole("button", { name: "View" }));
  }
  const layouts = () => useLayoutStore.getState().configs.map((c) => c.name);

  it("asks before deleting a layout, and says so once it has", () => {
    useLayoutStore.getState().saveConfigAs("mine");
    openMenu();

    fireEvent.click(screen.getByRole("button", { name: /Delete .mine./ }));
    expect(within(question()).getByText('Delete the layout "mine"?')).toBeInTheDocument();
    expect(layouts()).toEqual(["mine"]);

    answer("Delete");
    expect(layouts()).toEqual([]);
    expect(toasts()).toEqual(['Deleted "mine".']);
  });

  it("keeps the layout when the question is cancelled", () => {
    useLayoutStore.getState().saveConfigAs("mine");
    openMenu();
    fireEvent.click(screen.getByRole("button", { name: /Delete .mine./ }));

    answer("Cancel");

    expect(layouts()).toEqual(["mine"]);
    expect(toasts()).toEqual([]);
  });

  it.each(["Reset Layout", "Default"])("asks before %s puts the panels back", (item) => {
    useLayoutStore.getState().saveConfigAs("mine");
    const resetLayout = jest.fn();
    useLayoutStore.setState({ resetLayout });
    openMenu();

    fireEvent.click(screen.getByRole("button", { name: item }));
    expect(within(question()).getByText("Reset the Layout?")).toBeInTheDocument();
    expect(resetLayout).not.toHaveBeenCalled();

    answer("Reset");
    expect(resetLayout).toHaveBeenCalledTimes(1);
    expect(toasts()).toEqual(["Layout reset."]);
    // A saved layout is not what Reset throws away.
    expect(layouts()).toEqual(["mine"]);
  });

  it("asks before Save Layout As writes over a layout of that name", () => {
    useLayoutStore.getState().saveConfigAs("mine");
    const saved = useLayoutStore.getState().configs[0];
    openMenu();
    fireEvent.click(screen.getByRole("button", { name: "Save Layout As..." }));
    submitPrompt("Layout name", "mine");

    expect(within(question()).getByText('Replace the layout "mine"?')).toBeInTheDocument();
    answer("Cancel");
    expect(useLayoutStore.getState().configs[0]).toBe(saved);

    fireEvent.click(screen.getByRole("button", { name: "View" }));
    fireEvent.click(screen.getByRole("button", { name: "Save Layout As..." }));
    submitPrompt("Layout name", "mine");
    answer("Replace");
    expect(useLayoutStore.getState().configs[0]).not.toBe(saved);
    expect(toasts()).toEqual(['Saved the layout "mine".']);
  });
});

describe("New Disk", () => {
  const loaded = (flags: boolean[]) =>
    useDiskStore.setState({ drives: flags.map((isLoaded, drive) => ({ drive, track: 0, loaded: isLoaded, active: false, fileName: isLoaded ? `disk${drive}.dsk` : null })) });

  it("is not offered when every drive holds a disk: it went into drive 0, over the disk there", () => {
    loaded([true, true, true, true]);
    render(<FloppyDrivePanel />);

    const button = screen.getByRole("button", { name: "New Disk" });
    expect(button).toBeDisabled();
    expect(button).toHaveAttribute("title", expect.stringMatching(/eject/i));
  });

  it("is offered while a drive is empty", () => {
    loaded([true, false, true, true]);
    render(<FloppyDrivePanel />);

    expect(screen.getByRole("button", { name: "New Disk" })).toBeEnabled();
  });
});
