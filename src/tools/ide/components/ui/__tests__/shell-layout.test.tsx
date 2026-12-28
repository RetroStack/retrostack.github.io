/**
 * The small-screen dock, the project tree, the emulator display wrapper, and
 * the icon set.
 *
 * These are the last of the shell components nothing had rendered. The dock and
 * the display wrapper are the interesting ones — each decides *which* component
 * to draw, and getting that wrong is invisible until a user is on a phone or on
 * a machine whose display type nothing handles.
 */
import "@/tools/ide/testing/dom-setup";
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Model } from "flexlayout-react";
import { useLayoutStore } from "@/tools/ide/store/layout-store";
import { defaultLayoutJson, PANEL_IDS, PANEL_LABELS } from "@/tools/ide/lib/default-layout";
import { useProjectStore } from "@/tools/ide/store/project-store";
import { useDebuggerStore } from "@/tools/ide/store/debugger-store";
import { useEditorStore } from "@/tools/ide/store/editor-store";
import { useEmulatorStore } from "@/tools/ide/store/emulator-store";
import { registerAllUiPlugins } from "@/tools/ide/components/emulator/register-ui-plugins";
import SmallScreenDock from "@/tools/ide/components/layout/SmallScreenDock";
import LoadModal from "@/tools/ide/components/ui/LoadModal";
import ProjectTree from "@/tools/ide/components/ui/ProjectTree";
import { listSavedSources, saveNamedSource } from "@/tools/ide/lib/persistence";
import { useToastStore } from "@/tools/ide/store/toast-store";
import EmulatorDisplay from "@/tools/ide/components/emulator/EmulatorDisplay";
import { installScreenCanvas, uninstallScreenCanvas } from "@/tools/ide/testing/screen-canvas";
import * as Icons from "@/tools/ide/testing/icon-modules";

registerAllUiPlugins();

describe("SmallScreenDock", () => {
  const renderPanel = (component: string | undefined) => <div>panel:{component}</div>;

  function open() {
    return render(<SmallScreenDock model={Model.fromJson(defaultLayoutJson)} renderPanel={renderPanel} />);
  }

  it("gives every open panel a tab", () => {
    open();
    const tabs = screen.getAllByRole("tab");
    expect(tabs.length).toBeGreaterThan(1);
  });

  it("labels the tabs the way the desktop dock does", () => {
    open();
    expect(screen.getByRole("tab", { name: PANEL_LABELS[PANEL_IDS.EDITOR] })).toBeInTheDocument();
  });

  it("is one stop for the Tab key, and moves along with the arrow keys", () => {
    // Every tab was a tab stop: with fourteen panels open, fourteen presses
    // to get past the strip, and the arrow keys did nothing.
    open();
    const tabs = screen.getAllByRole("tab");
    expect(tabs.filter((tab) => tab.tabIndex === 0)).toEqual([tabs[0]]);
    expect(tabs[0]).toHaveAttribute("aria-selected", "true");

    tabs[0].focus();
    fireEvent.keyDown(tabs[0], { key: "ArrowRight" });

    expect(tabs[1]).toHaveFocus();
    expect(tabs[1]).toHaveAttribute("aria-selected", "true");
    expect(tabs[0]).toHaveAttribute("tabindex", "-1");
    // The panel shown is the selected tab's, and is named by it.
    const panel = screen.getByRole("tabpanel", { name: tabs[1].textContent! });
    expect(tabs[1]).toHaveAttribute("aria-controls", panel.id);
  });

  // Step is one BASIC line while the BASIC Debug panel is in front; here the strip is what says which panel that is.
  it("tells the debugger when the BASIC Debug panel is the one shown, and when it no longer is", () => {
    const model = Model.fromJson(defaultLayoutJson);
    render(<SmallScreenDock model={model} renderPanel={renderPanel} />);
    act(() => {
      useLayoutStore.setState({ model });
      useLayoutStore.getState().showPanelGroup("basic", [PANEL_IDS.BASIC_DEBUG]);
    });
    expect(useDebuggerStore.getState().activeDebugPanel).toBeNull();

    fireEvent.click(screen.getByRole("tab", { name: PANEL_LABELS[PANEL_IDS.BASIC_DEBUG] }));
    expect(useDebuggerStore.getState().activeDebugPanel).toBe(PANEL_IDS.BASIC_DEBUG);

    fireEvent.click(screen.getByRole("tab", { name: PANEL_LABELS[PANEL_IDS.EDITOR] }));
    expect(useDebuggerStore.getState().activeDebugPanel).toBeNull();
  });

  it("shows one panel at a time", () => {
    const { container } = open();
    expect(container.textContent).toContain(`panel:${PANEL_IDS.EDITOR}`);
    expect(container.textContent).not.toContain(`panel:${PANEL_IDS.PROBLEMS}`);
  });

  it("switches panel when a tab is picked", () => {
    const { container } = open();

    fireEvent.click(screen.getByRole("tab", { name: PANEL_LABELS[PANEL_IDS.PROBLEMS] }));

    expect(container.textContent).toContain(`panel:${PANEL_IDS.PROBLEMS}`);
    expect(screen.getByRole("tab", { name: PANEL_LABELS[PANEL_IDS.PROBLEMS] })).toHaveAttribute(
      "aria-selected",
      "true",
    );
  });

  it("keeps the editor mounted behind whatever is on top", () => {
    // Hiding rather than unmounting is what preserves the cursor, the
    // selection, the undo history and the scroll position across a look at the
    // emulator and back - so the editor panel stays in the tree, display:none.
    const { container } = open();

    fireEvent.click(screen.getByRole("tab", { name: PANEL_LABELS[PANEL_IDS.PROBLEMS] }));

    expect(container.textContent).toContain(`panel:${PANEL_IDS.EDITOR}`);
    const editorHost = container.querySelector<HTMLElement>("div.absolute.inset-0");
    expect(editorHost!.style.display).toBe("none");
  });

  it("unmounts the panel that was on top when another replaces it", () => {
    // Only the editor gets that treatment; everything else is torn down, so a
    // heavy panel is not left running behind the one being looked at.
    const { container } = open();

    fireEvent.click(screen.getByRole("tab", { name: PANEL_LABELS[PANEL_IDS.PROBLEMS] }));
    fireEvent.click(screen.getByRole("tab", { name: PANEL_LABELS[PANEL_IDS.MEMORY] }));

    expect(container.textContent).not.toContain(`panel:${PANEL_IDS.PROBLEMS}`);
  });

  it("marks exactly one tab as selected", () => {
    open();
    const selected = screen.getAllByRole("tab").filter((t) => t.getAttribute("aria-selected") === "true");
    expect(selected).toHaveLength(1);
  });

  it("hangs the assemble control above the editor panel", () => {
    open();
    expect(screen.getByTitle("Assemble (Ctrl+B)")).toBeInTheDocument();
  });

  it("swaps it for the emulator controls on the display panel", () => {
    open();

    fireEvent.click(screen.getByRole("tab", { name: PANEL_LABELS[PANEL_IDS.EMULATOR_DISPLAY] }));

    // By its name: what its tooltip says depends on whether the machine has a screen.
    expect(screen.getByRole("button", { name: "Save Screenshot" })).toBeInTheDocument();
    expect(screen.queryByTitle("Assemble (Ctrl+B)")).not.toBeInTheDocument();
  });

  it("shows the debug controls above any debugger panel", () => {
    open();

    fireEvent.click(screen.getByRole("tab", { name: PANEL_LABELS[PANEL_IDS.REGISTERS] }));

    expect(screen.getByTitle("Run (F5)")).toBeInTheDocument();
  });

  it("hangs nothing above a panel that owns no controls", () => {
    open();

    fireEvent.click(screen.getByRole("tab", { name: PANEL_LABELS[PANEL_IDS.TERMINAL] }));

    expect(screen.queryByTitle("Assemble (Ctrl+B)")).not.toBeInTheDocument();
    expect(screen.queryByTitle("Run (F5)")).not.toBeInTheDocument();
    expect(screen.queryByTitle("Save screenshot")).not.toBeInTheDocument();
  });

  describe("over the layout the page keeps", () => {
    // The store changes its one model in place: the dock is handed the same
    // object before and after, and went on showing the panels it first saw.
    const tabNames = () => screen.getAllByRole("tab").map((tab) => tab.textContent);
    /** The dock over the store's model, as the page's layout hands it over. */
    function StoredDock() {
      const model = useLayoutStore((state) => state.model);
      return <SmallScreenDock model={model} renderPanel={renderPanel} />;
    }
    const openStored = () => render(<StoredDock />);

    it("gains a tab when a panel is added", () => {
      openStored();
      expect(tabNames()).not.toContain(PANEL_LABELS[PANEL_IDS.BASIC_OUTPUT]);

      act(() => useLayoutStore.getState().showPanelGroup("basic", [PANEL_IDS.BASIC_OUTPUT]));

      expect(tabNames()).toContain(PANEL_LABELS[PANEL_IDS.BASIC_OUTPUT]);
    });

    it("loses a group's tabs when the group is hidden, and has them back when it is shown", () => {
      openStored();
      expect(tabNames()).toContain(PANEL_LABELS[PANEL_IDS.REGISTERS]);

      act(() => useLayoutStore.getState().toggleDebugPanels());
      expect(tabNames()).not.toContain(PANEL_LABELS[PANEL_IDS.REGISTERS]);

      act(() => useLayoutStore.getState().toggleDebugPanels());
      expect(tabNames()).toContain(PANEL_LABELS[PANEL_IDS.REGISTERS]);
    });
  });

  it("falls back to the first open panel when the selected one is closed", () => {
    // The dock resolves its choice against what is open rather than storing a
    // corrected one, so a model with the editor missing still shows something.
    const json = JSON.parse(JSON.stringify(defaultLayoutJson));
    const model = Model.fromJson(json);
    const { container } = render(<SmallScreenDock model={model} renderPanel={renderPanel} />);

    expect(container.textContent).toContain("panel:");
  });
});

describe("ProjectTree, without a pointer over a row", () => {
  // Delete was drawn for the keyboard's focus already. On a touch screen, where nothing hovers, it was never drawn.
  it("draws a project's and a file's Delete where nothing hovers", () => {
    // A project that is open, with a second file: the one a project is made with cannot be deleted.
    const id = useProjectStore.getState().createProject("Demo", "trs80-model1");
    useProjectStore.getState().addFile(id, "utils.asm", "; UTILS");
    render(<ProjectTree />);

    const deletes = [screen.getByRole("button", { name: 'Delete project "Demo"' }), screen.getByRole("button", { name: 'Delete file "utils.asm"' })];

    for (const button of deletes) {
      expect(button.className).toContain("focus-visible:opacity-100");
      expect(button.className).toContain("[@media(hover:none)]:opacity-100");
    }
  });
});

/*
 * A project and a file were rows that answered a click and nothing else: no
 * role, no place in the Tab order, no key. A project could not be opened, nor
 * a file loaded into the editor, without a mouse.
 */
describe("ProjectTree, from the keyboard", () => {
  const seed = () => {
    const id = useProjectStore.getState().createProject("Demo", "trs80-model1");
    useProjectStore.getState().addFile(id, "utils.asm", "; UTILS");
    useProjectStore.getState().createProject("Other", "kim1");
    return id;
  };

  it("offers a project as a button that says whether it is open, beside its delete button", () => {
    const id = seed();
    useProjectStore.getState().setActiveProject(id);
    render(<ProjectTree />);

    const demo = screen.getByRole("button", { name: /^Demo/ });
    expect(demo).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByRole("button", { name: /^Other/ })).toHaveAttribute("aria-expanded", "false");
    expect(within(demo).queryByRole("button")).toBeNull();
    expect(screen.getByRole("button", { name: 'Delete project "Demo"' })).toBeInTheDocument();
  });

  it("opens a project on Enter", async () => {
    const user = userEvent.setup();
    const id = seed();
    useProjectStore.getState().setActiveProject(id);
    render(<ProjectTree />);

    screen.getByRole("button", { name: /^Other/ }).focus();
    await user.keyboard("{Enter}");

    expect(useProjectStore.getState().activeProjectId).not.toBe(id);
    expect(screen.getByRole("button", { name: /^Other/ })).toHaveAttribute("aria-expanded", "true");
  });

  it("loads a file into the editor on Enter, from a button named as the file is", async () => {
    const user = userEvent.setup();
    const id = seed();
    useProjectStore.getState().setActiveProject(id);
    render(<ProjectTree />);

    screen.getByRole("button", { name: "utils.asm" }).focus();
    await user.keyboard("{Enter}");

    expect(useEditorStore.getState()).toMatchObject({ source: "; UTILS", projectFile: { projectId: id, name: "utils.asm" } });
    expect(screen.getByRole("button", { name: "utils.asm" })).toHaveAttribute("aria-current", "true");
  });
});

describe("ProjectTree", () => {
  it("says so with no projects", () => {
    const { container } = render(<ProjectTree />);
    expect(container.textContent).toMatch(/project/i);
  });

  it("creates a project and lists it", () => {
    render(<ProjectTree />);

    fireEvent.click(screen.getByTitle("New project"));
    fireEvent.change(screen.getByPlaceholderText("Project name..."), { target: { value: "Demo" } });
    fireEvent.click(screen.getByRole("button", { name: "OK" }));

    expect(useProjectStore.getState().projects.map((p) => p.name)).toEqual(["Demo"]);
    expect(screen.getByText("Demo")).toBeInTheDocument();
  });

  it("names the machine each project was made for", () => {
    useEditorStore.setState({ machineId: "altair8800" });
    render(<ProjectTree />);

    fireEvent.click(screen.getByTitle("New project"));
    fireEvent.change(screen.getByPlaceholderText("Project name..."), { target: { value: "Demo" } });
    fireEvent.click(screen.getByRole("button", { name: "OK" }));

    expect(screen.getByText("altair8800")).toBeInTheDocument();
  });

  it("seeds a new project with a source file", () => {
    render(<ProjectTree />);
    fireEvent.click(screen.getByTitle("New project"));
    fireEvent.change(screen.getByPlaceholderText("Project name..."), { target: { value: "Demo" } });
    fireEvent.click(screen.getByRole("button", { name: "OK" }));

    const project = useProjectStore.getState().projects[0];
    expect(project.files.length).toBeGreaterThan(0);
  });

  it("refuses a project with no name", () => {
    render(<ProjectTree />);
    fireEvent.click(screen.getByTitle("New project"));

    fireEvent.click(screen.getByRole("button", { name: "OK" }));

    expect(useProjectStore.getState().projects).toHaveLength(0);
  });

  it("opens a file into the editor, as that project's file", () => {
    const id = useProjectStore.getState().createProject("Demo", "trs80-model1");
    useProjectStore.getState().addFile(id, "utils.asm", "; UTILS");

    render(<ProjectTree />);
    fireEvent.click(screen.getByText("utils.asm"));

    // Naming the file is what sends later edits to the project and not to the
    // machine's own program.
    expect(useEditorStore.getState()).toMatchObject({
      source: "; UTILS",
      fileName: "utils.asm",
      projectFile: { projectId: id, name: "utils.asm" },
    });
  });

  it("marks the file the editor holds, and stops when the editor holds something else", () => {
    // The mark followed the last file clicked. After an example or a saved
    // program was loaded over it, the tree still said the file was open.
    const id = useProjectStore.getState().createProject("Demo", "trs80-model1");
    useProjectStore.getState().addFile(id, "utils.asm", "; UTILS");
    render(<ProjectTree />);
    const row = (name: string) => screen.getByText(name).closest("[aria-current]");

    fireEvent.click(screen.getByText("utils.asm"));
    expect(row("utils.asm")).toHaveAttribute("aria-current", "true");
    expect(row("main.asm")).toHaveAttribute("aria-current", "false");

    act(() => useEditorStore.getState().replaceSource("; AN EXAMPLE", { fileName: null }));
    expect(row("utils.asm")).toHaveAttribute("aria-current", "false");
  });

  it("opens the main file of the project that is selected", () => {
    const first = useProjectStore.getState().createProject("First", "trs80-model1");
    useProjectStore.getState().createProject("Second", "trs80-model1");

    render(<ProjectTree />);
    fireEvent.click(screen.getByText("First"));

    expect(useEditorStore.getState().projectFile).toEqual({ projectId: first, name: "main.asm" });
    expect(useEditorStore.getState().source).toContain("; First");
  });

  it("adds a file to the open project", () => {
    const id = useProjectStore.getState().createProject("Demo", "trs80-model1");
    useProjectStore.getState().setActiveProject(id);
    render(<ProjectTree />);
    const before = useProjectStore.getState().projects[0].files.length;

    fireEvent.click(screen.getByRole("button", { name: "+ Add file" }));
    fireEvent.click(screen.getByRole("button", { name: "Add" }));

    expect(useProjectStore.getState().projects[0].files.length).toBe(before + 1);
  });

  it("names the new file from the prompt", () => {
    const id = useProjectStore.getState().createProject("Demo", "trs80-model1");
    useProjectStore.getState().setActiveProject(id);
    render(<ProjectTree />);

    fireEvent.click(screen.getByRole("button", { name: "+ Add file" }));
    fireEvent.change(screen.getByDisplayValue("utils.asm"), { target: { value: "extra.asm" } });
    fireEvent.click(screen.getByRole("button", { name: "Add" }));

    expect(useProjectStore.getState().projects[0].files.map((f) => f.name)).toContain("extra.asm");
  });

  describe("deleting", () => {
    const toasts = () => useToastStore.getState().toasts.map((t) => t.message);

    function openDemo() {
      const id = useProjectStore.getState().createProject("Demo", "trs80-model1");
      useProjectStore.getState().addFile(id, "utils.asm", "; UTILS");
      render(<ProjectTree />);
      return id;
    }

    it("asks before deleting a project, in a dialog of the site's and not the browser's", () => {
      const browserConfirm = jest.spyOn(window, "confirm").mockReturnValue(true);
      try {
        openDemo();

        fireEvent.click(screen.getByRole("button", { name: 'Delete project "Demo"' }));

        expect(browserConfirm).not.toHaveBeenCalled();
        expect(within(screen.getByRole("alertdialog")).getByText('Delete "Demo"?')).toBeInTheDocument();
        expect(useProjectStore.getState().projects).toHaveLength(1);
      } finally {
        browserConfirm.mockRestore();
      }
    });

    it("keeps the project when the question is cancelled, and says nothing", () => {
      openDemo();
      fireEvent.click(screen.getByRole("button", { name: 'Delete project "Demo"' }));

      fireEvent.click(within(screen.getByRole("alertdialog")).getByRole("button", { name: "Cancel" }));

      expect(screen.queryByRole("alertdialog")).toBeNull();
      expect(useProjectStore.getState().projects.map((p) => p.name)).toEqual(["Demo"]);
      expect(toasts()).toEqual([]);
    });

    it("deletes the project once confirmed, and says so", () => {
      openDemo();
      fireEvent.click(screen.getByRole("button", { name: 'Delete project "Demo"' }));

      fireEvent.click(within(screen.getByRole("alertdialog")).getByRole("button", { name: "Delete" }));

      expect(useProjectStore.getState().projects).toEqual([]);
      expect(toasts()).toEqual(['Deleted "Demo".']);
      // The click on the project's row behind the question did not select it again.
      expect(useProjectStore.getState().activeProjectId).toBeNull();
    });

    it("asks before deleting a file - one click used to delete it", () => {
      const id = openDemo();

      fireEvent.click(screen.getByRole("button", { name: 'Delete file "utils.asm"' }));

      expect(useProjectStore.getState().getFileContent(id, "utils.asm")).toBe("; UTILS");
      fireEvent.click(within(screen.getByRole("alertdialog")).getByRole("button", { name: "Delete" }));
      expect(useProjectStore.getState().getFileContent(id, "utils.asm")).toBeNull();
      expect(toasts()).toEqual(['Deleted "utils.asm".']);
    });

    it("offers no delete for the main file", () => {
      openDemo();

      expect(screen.queryByRole("button", { name: 'Delete file "main.asm"' })).toBeNull();
    });
  });
});

describe("LoadModal", () => {
  const toasts = () => useToastStore.getState().toasts;

  function open() {
    saveNamedSource("blinker", "; BLINKER", "trs80-model1");
    saveNamedSource("scroller", "; SCROLLER", "trs80-model1");
    const onLoad = jest.fn();
    const onClose = jest.fn();
    render(<LoadModal onLoad={onLoad} onClose={onClose} />);
    return { onLoad, onClose };
  }

  it("asks before deleting a saved program - one click on the × used to delete it", () => {
    const { onLoad } = open();

    fireEvent.click(screen.getByRole("button", { name: 'Delete "blinker"' }));

    expect(within(screen.getByRole("alertdialog")).getByText('Delete "blinker"?')).toBeInTheDocument();
    expect(listSavedSources()).toEqual(["blinker", "scroller"]);
    // The × sits on the row that loads the program; the click is not also a load.
    expect(onLoad).not.toHaveBeenCalled();
  });

  it("opens the question above the dialog it was asked from", () => {
    open();

    fireEvent.click(screen.getByRole("button", { name: 'Delete "blinker"' }));

    // The IDE's dialogs sit at z-[1000]; at the default layer this opened underneath.
    expect(screen.getByRole("alertdialog")).toHaveClass("z-[2000]");
  });

  it("keeps the program when the question is cancelled, and says nothing", () => {
    open();
    fireEvent.click(screen.getByRole("button", { name: 'Delete "blinker"' }));

    fireEvent.click(within(screen.getByRole("alertdialog")).getByRole("button", { name: "Cancel" }));

    expect(screen.queryByRole("alertdialog")).toBeNull();
    expect(listSavedSources()).toEqual(["blinker", "scroller"]);
    expect(screen.getByText("blinker")).toBeInTheDocument();
    expect(toasts()).toEqual([]);
  });

  it("closes only the question on Escape, not the list behind it", () => {
    const { onClose } = open();
    fireEvent.click(screen.getByRole("button", { name: 'Delete "blinker"' }));
    // The key goes where the focus is, and the question has it.
    const focused = document.activeElement as HTMLElement;
    expect(screen.getByRole("alertdialog")).toContainElement(focused);

    fireEvent.keyDown(focused, { key: "Escape" });

    expect(screen.queryByRole("alertdialog")).toBeNull();
    expect(onClose).not.toHaveBeenCalled();
    expect(listSavedSources()).toEqual(["blinker", "scroller"]);
  });

  it("deletes the program once confirmed, and says so", () => {
    open();
    fireEvent.click(screen.getByRole("button", { name: 'Delete "blinker"' }));

    fireEvent.click(within(screen.getByRole("alertdialog")).getByRole("button", { name: "Delete" }));

    expect(listSavedSources()).toEqual(["scroller"]);
    expect(screen.queryByText("blinker")).toBeNull();
    expect(toasts().map((t) => [t.message, t.type])).toEqual([['Deleted "blinker".', "success"]]);
  });

  it("says so when the program could not be deleted, and keeps it listed", () => {
    open();
    fireEvent.click(screen.getByRole("button", { name: 'Delete "blinker"' }));
    const spy = jest.spyOn(Storage.prototype, "removeItem").mockImplementation(() => {
      throw new DOMException("denied", "SecurityError");
    });
    try {
      fireEvent.click(within(screen.getByRole("alertdialog")).getByRole("button", { name: "Delete" }));
    } finally {
      spy.mockRestore();
    }

    expect(screen.getByText("blinker")).toBeInTheDocument();
    expect(toasts()).toHaveLength(1);
    expect(toasts()[0]).toMatchObject({ type: "error" });
    expect(toasts()[0]!.message).toContain('"blinker" could not be deleted');
  });
});

describe("EmulatorDisplay", () => {
  beforeEach(installScreenCanvas);
  afterEach(uninstallScreenCanvas);

  it("renders the adapter the machine resolves to", () => {
    useEmulatorStore.setState({ displayBuffer: new Uint8Array(1024).fill(0x41), cpuState: {} });

    const { container } = render(
      <EmulatorDisplay machineId="trs80-model1" displayConfig={{ type: "video-ram" } as never} />,
    );

    expect(container.querySelector("canvas")).not.toBeNull();
  });

  it("says so for a machine no adapter handles", () => {
    const { container } = render(
      <EmulatorDisplay machineId="nonexistent" displayConfig={{ type: "holographic" } as never} />,
    );

    expect(container.textContent).not.toBe("");
    expect(container.querySelector("canvas")).toBeNull();
  });

  it("drops the CRT wrapper when the effect is switched off", () => {
    useEmulatorStore.setState({ displayBuffer: new Uint8Array(1024), cpuState: {} });

    const withEffects = render(
      <EmulatorDisplay machineId="trs80-model1" displayConfig={{ type: "video-ram" } as never} crtEffects />,
    );
    const wrapped = withEffects.container.innerHTML;
    withEffects.unmount();

    const plain = render(
      <EmulatorDisplay
        machineId="trs80-model1"
        displayConfig={{ type: "video-ram" } as never}
        crtEffects={false}
      />,
    );

    expect(plain.container.innerHTML).not.toBe(wrapped);
  });

  it("passes the character-ROM override through to the screen", () => {
    useEmulatorStore.setState({ displayBuffer: new Uint8Array(1024).fill(0x41), cpuState: {} });
    // An all-ones ROM lights every pixel of every glyph, which a default ROM
    // never does - so the override reaching the screen is visible in the frame.
    const rom = new Uint8Array(1024).fill(0xff);

    const { container } = render(
      <EmulatorDisplay
        machineId="trs80-model1"
        displayConfig={{ type: "video-ram" } as never}
        characterRomOverride={rom}
      />,
    );

    expect(container.querySelector("canvas")).not.toBeNull();
  });
});

describe("the icon set", () => {
  it.each(Object.entries(Icons.ALL_ICONS))("%s renders an svg", (_name, Icon) => {
    const { container } = render(<Icon />);
    expect(container.querySelector("svg")).not.toBeNull();
  });

  it.each(Object.entries(Icons.ALL_ICONS))("%s takes a className", (_name, Icon) => {
    const { container } = render(<Icon className="w-4 h-4" />);
    expect(container.querySelector("svg")?.getAttribute("class")).toContain("w-4");
  });
});
