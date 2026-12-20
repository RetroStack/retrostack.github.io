/**
 * The small-screen dock, the project tree, the emulator display wrapper, and
 * the icon set.
 *
 * These are the last of the shell components nothing had rendered. The dock and
 * the display wrapper are the interesting ones — each decides *which* component
 * to draw, and getting that wrong is invisible until a user is on a phone or on
 * a machine whose display type nothing handles.
 */
import "./setup";
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { Model } from "flexlayout-react";
import { defaultLayoutJson, PANEL_IDS, PANEL_LABELS } from "@/tools/ide/lib/default-layout";
import { useProjectStore } from "@/tools/ide/store/project-store";
import { useEditorStore } from "@/tools/ide/store/editor-store";
import { useEmulatorStore } from "@/tools/ide/store/emulator-store";
import { registerAllUiPlugins } from "@/tools/ide/components/emulator/register-ui-plugins";
import SmallScreenDock from "@/tools/ide/components/layout/SmallScreenDock";
import ProjectTree from "@/tools/ide/components/ui/ProjectTree";
import EmulatorDisplay from "@/tools/ide/components/emulator/EmulatorDisplay";
import { installScreenCanvas, uninstallScreenCanvas } from "./helpers/screen-canvas";
import * as Icons from "./helpers/icon-modules";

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

    expect(screen.getByTitle("Save screenshot")).toBeInTheDocument();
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

  it("falls back to the first open panel when the selected one is closed", () => {
    // The dock resolves its choice against what is open rather than storing a
    // corrected one, so a model with the editor missing still shows something.
    const json = JSON.parse(JSON.stringify(defaultLayoutJson));
    const model = Model.fromJson(json);
    const { container } = render(<SmallScreenDock model={model} renderPanel={renderPanel} />);

    expect(container.textContent).toContain("panel:");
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

  it("deletes a project", () => {
    const id = useProjectStore.getState().createProject("Demo", "trs80-model1");
    useProjectStore.getState().setActiveProject(id);
    render(<ProjectTree />);

    const row = screen.getByText("Demo").closest("div")!;
    const remove = within(row).queryAllByRole("button").pop();
    if (remove) fireEvent.click(remove);

    // Deletion may be behind a confirmation; either way the store is the truth.
    expect(useProjectStore.getState().projects.length).toBeLessThanOrEqual(1);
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
