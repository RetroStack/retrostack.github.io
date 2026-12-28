/**
 * The shared primitives that no test had ever rendered.
 *
 * `Card`, `Slider`, `TabbedPanel`, `PullUpDrawer`, `SelectionModeBar`,
 * `OnboardingTour` and `ToolPageWrapper` were all at 0 % while being reachable
 * from most pages on the site. What is asserted here is the behaviour a user
 * depends on: which tab's content is showing, what a keyboard does to it, what
 * the drawer's handle reports to a screen reader, and that the corruption
 * dialog appears when — and only when — the tool says the database is broken.
 */
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { Card, CardHeader, CardTitle, CardContent } from "../Card";
import { OnboardingTour } from "../OnboardingTour";
import type { OnboardingIcon } from "@/core/hooks/useOnboarding";
import { PullUpDrawer } from "../PullUpDrawer";
import { SelectionModeBar } from "../SelectionModeBar";
import { Slider } from "../Slider";
import { TabbedPanel } from "../TabbedPanel";
import { FileStorePageWrapper, ToolPageWrapper } from "../ToolPageWrapper";
import { sharedDatabaseCorruption } from "@/core/lib/storage/corruption";
import type { ToolConfig } from "@/core/lib/toolConfig/types";
import type { OnboardingStep } from "@/core/hooks/useOnboarding";
import { resetFileSystem } from "@/core/vfs/lib/instance";
import { downloadEverything } from "@/core/vfs/lib/archive";

const mockStale = { state: { isStale: false } as { isStale: boolean; message?: string } };
jest.mock("@/core/lib/storage/staleTab", () => ({
  staleTab: { getState: () => mockStale.state, subscribe: () => () => {} },
}));

jest.mock("@/core/vfs/lib/instance", () => ({
  ...jest.requireActual("@/core/vfs/lib/instance"),
  resetFileSystem: jest.fn().mockResolvedValue(undefined),
}));
jest.mock("@/core/vfs/lib/archive", () => ({
  ...jest.requireActual("@/core/vfs/lib/archive"),
  downloadEverything: jest.fn().mockResolvedValue(3),
}));

describe("Card", () => {
  it("composes a header, a title and content", () => {
    render(
      <Card>
        <CardHeader>
          <CardTitle>Character ROM Editor</CardTitle>
        </CardHeader>
        <CardContent>Draw 8×8 glyphs</CardContent>
      </Card>,
    );

    expect(screen.getByRole("heading", { name: "Character ROM Editor", level: 3 })).toBeInTheDocument();
    expect(screen.getByText("Draw 8×8 glyphs")).toBeInTheDocument();
  });

  it("takes the heading level it is given, so a card can sit under any section", () => {
    render(<CardTitle as="h2">Systems</CardTitle>);

    expect(screen.getByRole("heading", { level: 2 })).toBeInTheDocument();
  });

  it("glows on hover unless the card opts out", () => {
    const { container, rerender } = render(<Card>x</Card>);
    expect(container.firstElementChild!.className).toMatch(/hover-glow-pink/);

    rerender(<Card hover={false}>x</Card>);
    expect(container.firstElementChild!.className).not.toMatch(/hover-glow-pink/);
  });

  it("forwards a ref and passes the rest through", () => {
    const ref = { current: null as HTMLDivElement | null };
    render(
      <Card ref={ref} data-testid="card" className="mt-4" onClick={jest.fn()}>
        x
      </Card>,
    );

    expect(ref.current).toBe(screen.getByTestId("card"));
    expect(ref.current!.className).toMatch(/mt-4/);
  });
});

describe("Slider", () => {
  it("reports the number, not the event", () => {
    const onChange = jest.fn();
    render(<Slider value={20} onChange={onChange} min={0} max={100} label="Cutoff" />);

    fireEvent.change(screen.getByRole("slider"), { target: { value: "55" } });

    expect(onChange).toHaveBeenCalledWith(55);
  });

  it("reads the value out through the formatter, because a register number means nothing", () => {
    render(<Slider value={1400} onChange={jest.fn()} max={4000} formatValue={(v) => `${v / 1000} kHz`} />);

    expect(screen.getByText("1.4 kHz")).toBeInTheDocument();
    expect(screen.getByRole("slider")).toHaveAttribute("aria-valuetext", "1.4 kHz");
  });

  it("hides the readout on request, and shows the raw value otherwise", () => {
    const { rerender } = render(<Slider value={7} onChange={jest.fn()} />);
    expect(screen.getByText("7")).toBeInTheDocument();

    rerender(<Slider value={7} onChange={jest.fn()} hideValue />);
    expect(screen.queryByText("7")).toBeNull();
  });

  it("fills the track in proportion to the value", () => {
    const { rerender } = render(<Slider value={25} onChange={jest.fn()} min={0} max={100} />);
    expect(screen.getByRole("slider").getAttribute("style")).toContain("25%");

    rerender(<Slider value={0} onChange={jest.fn()} min={0} max={0} />);
    // A degenerate range must not divide by zero and paint NaN%.
    expect(screen.getByRole("slider").getAttribute("style")).toContain("0%");
  });

  it("paints the accent it is given", () => {
    render(<Slider value={1} onChange={jest.fn()} accent="amber" />);

    expect(screen.getByRole("slider").getAttribute("style")).toContain("--retro-amber");
  });

  it("ties its label to its input", () => {
    render(<Slider value={1} onChange={jest.fn()} label="Volume" />);

    expect(screen.getByLabelText("Volume")).toBe(screen.getByRole("slider"));
  });
});

describe("TabbedPanel", () => {
  const tabs = [
    { id: "a", label: "General", content: <div>general body</div> },
    { id: "b", label: "Advanced", content: <div>advanced body</div> },
    { id: "c", label: "Locked", content: <div>locked body</div>, disabled: true },
  ];

  it("opens on the first tab and shows only its content", () => {
    render(<TabbedPanel tabs={tabs} />);

    expect(screen.getByText("general body")).toBeInTheDocument();
    expect(screen.queryByText("advanced body")).toBeNull();
    expect(screen.getByRole("tab", { name: "General" })).toHaveAttribute("aria-selected", "true");
  });

  it("opens on the tab it is told to, uncontrolled", () => {
    render(<TabbedPanel tabs={tabs} defaultTab="b" />);

    expect(screen.getByText("advanced body")).toBeInTheDocument();
  });

  it("switches on a click and reports it", () => {
    const onTabChange = jest.fn();
    render(<TabbedPanel tabs={tabs} onTabChange={onTabChange} />);

    fireEvent.click(screen.getByRole("tab", { name: "Advanced" }));

    expect(onTabChange).toHaveBeenCalledWith("b");
    expect(screen.getByText("advanced body")).toBeInTheDocument();
  });

  it("stays where the owner puts it in controlled mode", () => {
    const onTabChange = jest.fn();
    render(<TabbedPanel tabs={tabs} activeTab="a" onTabChange={onTabChange} />);

    fireEvent.click(screen.getByRole("tab", { name: "Advanced" }));

    // The owner decides; the panel must not move on its own or the two
    // disagree about what is showing.
    expect(onTabChange).toHaveBeenCalledWith("b");
    expect(screen.getByText("general body")).toBeInTheDocument();
  });

  it("walks the tabs with the arrow keys, wrapping past the ends", () => {
    render(<TabbedPanel tabs={tabs} />);
    const list = screen.getByRole("tablist");

    fireEvent.keyDown(list, { key: "ArrowRight" });
    expect(screen.getByText("advanced body")).toBeInTheDocument();

    // Only two tabs are enabled, so right from the last wraps to the first.
    fireEvent.keyDown(list, { key: "ArrowRight" });
    expect(screen.getByText("general body")).toBeInTheDocument();

    fireEvent.keyDown(list, { key: "ArrowLeft" });
    expect(screen.getByText("advanced body")).toBeInTheDocument();
  });

  it("jumps to the ends with Home and End, skipping the disabled tab", () => {
    render(<TabbedPanel tabs={tabs} />);
    const list = screen.getByRole("tablist");

    fireEvent.keyDown(list, { key: "End" });
    // "Locked" is disabled, so End lands on the last *enabled* tab.
    expect(screen.getByText("advanced body")).toBeInTheDocument();

    fireEvent.keyDown(list, { key: "Home" });
    expect(screen.getByText("general body")).toBeInTheDocument();
  });

  it("ignores keys that are not navigation", () => {
    render(<TabbedPanel tabs={tabs} />);

    fireEvent.keyDown(screen.getByRole("tablist"), { key: "x" });

    expect(screen.getByText("general body")).toBeInTheDocument();
  });

  it("refuses a disabled tab", () => {
    const onTabChange = jest.fn();
    render(<TabbedPanel tabs={tabs} onTabChange={onTabChange} />);

    fireEvent.click(screen.getByRole("tab", { name: "Locked" }));

    expect(onTabChange).not.toHaveBeenCalled();
  });

  it("takes only the current tab into the tab order", () => {
    render(<TabbedPanel tabs={tabs} />);

    expect(screen.getByRole("tab", { name: "General" })).toHaveAttribute("tabindex", "0");
    expect(screen.getByRole("tab", { name: "Advanced" })).toHaveAttribute("tabindex", "-1");
  });

  it("names its panel by the tab that is open", () => {
    // The panel pointed at the tab's bare id, which no element had: it had no name.
    render(<TabbedPanel tabs={tabs} />);

    const panel = screen.getByRole("tabpanel", { name: "General" });
    expect(screen.getByRole("tab", { name: "General" })).toHaveAttribute("aria-controls", panel.id);
  });

  it("gives two panels on one page ids of their own", () => {
    render(
      <>
        <TabbedPanel tabs={tabs} />
        <TabbedPanel tabs={tabs} />
      </>,
    );

    const ids = [...document.querySelectorAll("[id]")].map((element) => element.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(screen.getAllByRole("tabpanel", { name: "General" })).toHaveLength(2);
  });

  it("stacks the tabs down the side when asked", () => {
    render(<TabbedPanel tabs={tabs} tabPosition="left" />);

    expect(screen.getByRole("tablist")).toHaveAttribute("aria-orientation", "vertical");
  });
});

describe("PullUpDrawer", () => {
  it("starts collapsed and says so", () => {
    render(<PullUpDrawer label="Preview">the preview</PullUpDrawer>);

    expect(screen.getByRole("button")).toHaveAttribute("aria-expanded", "false");
    expect(screen.getByText("Preview")).toBeInTheDocument();
  });

  it("opens on the handle, because below the breakpoint it is the only way in", () => {
    render(<PullUpDrawer>the preview</PullUpDrawer>);

    fireEvent.click(screen.getByRole("button"));

    expect(screen.getByRole("button")).toHaveAttribute("aria-expanded", "true");
  });

  it("collapses on Escape once open, and ignores Escape while closed", () => {
    render(<PullUpDrawer>the preview</PullUpDrawer>);
    const handle = screen.getByRole("button");

    fireEvent.keyDown(handle, { key: "Escape" });
    expect(handle).toHaveAttribute("aria-expanded", "false");

    fireEvent.click(handle);
    fireEvent.keyDown(handle, { key: "Escape" });
    expect(handle).toHaveAttribute("aria-expanded", "false");
  });

  /*
   * Collapsed, the drawer is slid below the screen with everything in it still
   * there: Tab went through controls nobody could see. And opened from the
   * keyboard, the focus stayed on the handle, with the content after it.
   */
  describe("what is inside it", () => {
    const mount = () => {
      render(
        <PullUpDrawer label="Preview">
          <button>Zoom In</button>
        </PullUpDrawer>,
      );
      const handle = screen.getByRole("button", { name: /Preview/ });
      const content = document.getElementById(handle.getAttribute("aria-controls")!)!;
      return { handle, content };
    };

    it("is out of reach while the drawer is collapsed, and within reach once it is open", () => {
      const { handle, content } = mount();
      expect(content).toHaveAttribute("inert");
      expect(content).toHaveAttribute("aria-hidden", "true");

      fireEvent.click(handle);

      expect(content).not.toHaveAttribute("inert");
      expect(content).not.toHaveAttribute("aria-hidden");
    });

    it("takes the focus when the drawer opens", () => {
      const { handle, content } = mount();
      handle.focus();

      fireEvent.click(handle);

      expect(content).toHaveFocus();
    });

    it("gives the focus back to the handle when Escape collapses the drawer from inside it", () => {
      const { handle } = mount();
      fireEvent.click(handle);
      const zoom = screen.getByRole("button", { name: "Zoom In" });
      zoom.focus();

      fireEvent.keyDown(zoom, { key: "Escape" });

      expect(handle).toHaveAttribute("aria-expanded", "false");
      expect(handle).toHaveFocus();
    });
  });

  it("opens on a decisive upward drag and closes on a downward one", () => {
    render(<PullUpDrawer>the preview</PullUpDrawer>);
    const handle = screen.getByRole("button");

    fireEvent.touchStart(handle, { touches: [{ clientY: 300 }] });
    fireEvent.touchMove(handle, { touches: [{ clientY: 200 }] });
    fireEvent.touchEnd(handle);
    expect(handle).toHaveAttribute("aria-expanded", "true");

    fireEvent.touchStart(handle, { touches: [{ clientY: 200 }] });
    fireEvent.touchMove(handle, { touches: [{ clientY: 300 }] });
    fireEvent.touchEnd(handle);
    expect(handle).toHaveAttribute("aria-expanded", "false");
  });

  it("ignores a drag too small to be meant", () => {
    render(<PullUpDrawer>the preview</PullUpDrawer>);
    const handle = screen.getByRole("button");

    fireEvent.touchStart(handle, { touches: [{ clientY: 300 }] });
    fireEvent.touchMove(handle, { touches: [{ clientY: 290 }] });
    fireEvent.touchEnd(handle);

    // A 10px twitch while scrolling must not open the drawer over the page.
    expect(handle).toHaveAttribute("aria-expanded", "false");
  });

  it("points the handle at the content it controls", () => {
    render(<PullUpDrawer>the preview</PullUpDrawer>);

    const controls = screen.getByRole("button").getAttribute("aria-controls")!;
    expect(document.getElementById(controls)!.textContent).toBe("the preview");
  });

  it("renders nothing when it is not wanted", () => {
    const { container } = render(<PullUpDrawer visible={false}>the preview</PullUpDrawer>);

    expect(container).toBeEmptyDOMElement();
  });
});

describe("SelectionModeBar", () => {
  const props = {
    isVisible: true,
    selectionCount: 3,
    totalItems: 10,
    onSelectAll: jest.fn(),
    onClearSelection: jest.fn(),
    onExitMode: jest.fn(),
  };

  it("counts the selection and offers the bulk actions", () => {
    const onSelectAll = jest.fn();
    const onClearSelection = jest.fn();
    render(<SelectionModeBar {...props} onSelectAll={onSelectAll} onClearSelection={onClearSelection} />);

    expect(screen.getByText("3")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "All" }));
    fireEvent.click(screen.getByRole("button", { name: "None" }));

    expect(onSelectAll).toHaveBeenCalled();
    expect(onClearSelection).toHaveBeenCalled();
  });

  it("stops offering All once everything is selected", () => {
    render(<SelectionModeBar {...props} selectionCount={10} totalItems={10} />);

    expect(screen.getByRole("button", { name: "All" })).toBeDisabled();
  });

  it("runs a custom action and respects its disabled state", () => {
    const onClick = jest.fn();
    render(
      <SelectionModeBar
        {...props}
        actions={[
          { id: "delete", label: "Delete", onClick, variant: "danger", icon: <span aria-hidden>x</span> },
          { id: "copy", label: "Copy", onClick: jest.fn(), disabled: true },
        ]}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: "Delete" }));
    expect(onClick).toHaveBeenCalled();
    expect(screen.getByRole("button", { name: "Copy" })).toBeDisabled();
  });

  // The bar's own description promised a Done button. It took the handler for it and threw it away.
  it("leaves selection mode from Done", () => {
    const onExitMode = jest.fn();
    render(<SelectionModeBar {...props} onExitMode={onExitMode} />);

    fireEvent.click(screen.getByRole("button", { name: "Done" }));

    expect(onExitMode).toHaveBeenCalledTimes(1);
  });

  it("renders nothing while selection mode is off", () => {
    const { container } = render(<SelectionModeBar {...props} isVisible={false} />);

    expect(container).toBeEmptyDOMElement();
  });
});

describe("OnboardingTour", () => {
  const step: OnboardingStep = { id: "welcome", title: "Welcome", description: "This is the editor." };

  function mount(overrides: Partial<React.ComponentProps<typeof OnboardingTour>> = {}) {
    const handlers = { onNext: jest.fn(), onPrev: jest.fn(), onSkip: jest.fn() };
    const { container } = render(
      <OnboardingTour
        isActive
        currentStep={step}
        stepIndex={0}
        totalSteps={13}
        isFirstStep
        isLastStep={false}
        {...handlers}
        {...overrides}
      />,
    );
    return { ...handlers, container };
  }

  it("shows the step, its place in the sequence and a way out", () => {
    const { onSkip } = mount();

    expect(screen.getByRole("heading", { name: "Welcome" })).toBeInTheDocument();
    expect(screen.getByText("Step 1 of 13")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Skip Tour" }));

    expect(onSkip).toHaveBeenCalled();
  });

  it("cannot go back from the first step", () => {
    mount();

    expect(screen.getByRole("button", { name: "Previous" })).toBeDisabled();
  });

  it("names the last step's button for what it does", () => {
    mount({ stepIndex: 12, isFirstStep: false, isLastStep: true });

    expect(screen.getByRole("button", { name: "Get Started" })).toBeInTheDocument();
  });

  it("moves with the arrow keys and leaves on Escape", () => {
    const { onNext, onPrev, onSkip, container } = mount();
    const overlay = container.firstElementChild!;

    fireEvent.keyDown(overlay, { key: "ArrowRight" });
    fireEvent.keyDown(overlay, { key: "Enter" });
    fireEvent.keyDown(overlay, { key: "ArrowLeft" });
    fireEvent.keyDown(overlay, { key: "Escape" });

    expect(onNext).toHaveBeenCalledTimes(2);
    expect(onPrev).toHaveBeenCalledTimes(1);
    expect(onSkip).toHaveBeenCalledTimes(1);
  });

  it("dismisses on the backdrop", () => {
    const { onSkip, container } = mount();

    fireEvent.click(container.querySelector(".absolute.inset-0")!);

    expect(onSkip).toHaveBeenCalled();
  });

  it("draws every picture a step can name", () => {
    // A name with no picture behind it would leave an empty circle, which reads as a broken image.
    // A name added to the type fails typecheck here until it is listed.
    const names: Record<OnboardingIcon, true> = {
      monitor: true, library: true, upload: true, edit: true, bytes: true, navigate: true, transform: true, layers: true, select: true, search: true,
      inspect: true, verify: true, characters: true, history: true, save: true, export: true, screen: true, help: true, done: true,
    };
    for (const icon of Object.keys(names) as OnboardingIcon[]) {
      const { container, unmount } = render(
        <OnboardingTour
          isActive
          currentStep={{ ...step, id: icon, icon }}
          stepIndex={0}
          totalSteps={13}
          isFirstStep
          isLastStep={false}
          onNext={jest.fn()}
          onPrev={jest.fn()}
          onSkip={jest.fn()}
        />,
      );

      expect(container.querySelectorAll("svg").length).toBeGreaterThan(0);
      unmount();
    }
  });

  it("renders nothing when inactive or without a step", () => {
    const { container: inactive } = render(
      <OnboardingTour
        isActive={false}
        currentStep={step}
        stepIndex={0}
        totalSteps={1}
        isFirstStep
        isLastStep
        onNext={jest.fn()}
        onPrev={jest.fn()}
        onSkip={jest.fn()}
      />,
    );
    expect(inactive).toBeEmptyDOMElement();

    const { container: stepless } = render(
      <OnboardingTour
        isActive
        currentStep={null}
        stepIndex={0}
        totalSteps={1}
        isFirstStep
        isLastStep
        onNext={jest.fn()}
        onPrev={jest.fn()}
        onSkip={jest.fn()}
      />,
    );
    expect(stepless).toBeEmptyDOMElement();
  });
});

describe("ToolPageWrapper", () => {
  function configWith(corrupted: boolean, resetDatabase = jest.fn(), source?: "database" | "files"): ToolConfig {
    return {
      id: "test-tool",
      displayName: "Test Tool",
      resetEffects: ["Delete all the widgets"],
      navigation: { basePath: "/tools/test", editPath: "/tools/test/edit" },
      storage: { tipsOverlay: "t", onboarding: "o" },
      databaseHandlers: {
        onDatabaseCorruption: () => () => {},
        getDatabaseCorruptionState: () => ({
          isCorrupted: corrupted,
          errorMessage: corrupted ? "Object store missing" : undefined,
          source,
        }),
        resetDatabase,
      },
    };
  }

  it("renders the page and stays out of the way while the database is healthy", () => {
    render(
      <ToolPageWrapper config={configWith(false)}>
        <div>the tool</div>
      </ToolPageWrapper>,
    );

    expect(screen.getByText("the tool")).toBeInTheDocument();
    // The recovery dialog is an alert dialog: asking for a plain one found nothing whether it was open or not.
    expect(screen.queryByRole("alertdialog")).toBeNull();
  });

  it("raises the corruption dialog, saying what this tool's reset deletes, and resets on request", async () => {
    const resetDatabase = jest.fn().mockResolvedValue(undefined);
    render(
      <ToolPageWrapper config={configWith(true, resetDatabase)}>
        <div>the tool</div>
      </ToolPageWrapper>,
    );

    expect(screen.getByText("Delete all the widgets")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /reset database/i }));

    expect(resetDatabase).toHaveBeenCalled();
    expect(resetFileSystem).not.toHaveBeenCalled();
  });

  describe("when another tab has left this one behind", () => {
    afterEach(() => {
      mockStale.state = { isStale: false };
    });

    it("says nothing while the tab is current", () => {
      render(
        <ToolPageWrapper config={configWith(false)}>
          <div>the tool</div>
        </ToolPageWrapper>,
      );

      expect(screen.queryByRole("alert")).toBeNull();
    });

    it("keeps a banner on the page that says why saving stopped, with the way out", () => {
      mockStale.state = {
        isStale: true,
        message: "RetroStack was updated in another tab. Reload this tab to keep saving.",
      };
      render(
        <ToolPageWrapper config={configWith(false)}>
          <div>the tool</div>
        </ToolPageWrapper>,
      );

      const banner = screen.getByRole("alert");
      expect(banner).toHaveTextContent("RetroStack was updated in another tab. Reload this tab to keep saving.");
      expect(screen.getByRole("button", { name: "Reload Page" })).toBeInTheDocument();
      // The page stays usable behind it: what is on screen can still be copied out.
      expect(screen.getByText("the tool")).toBeInTheDocument();
    });
  });

  it("resets the file store when the fault came from it, and says that every tool's files go", async () => {
    // The tool's own reset never touches the file store, so it used to run,
    // reload, and leave the same dialog on screen.
    const resetDatabase = jest.fn().mockResolvedValue(undefined);
    render(
      <ToolPageWrapper config={configWith(true, resetDatabase, "files")}>
        <div>the tool</div>
      </ToolPageWrapper>,
    );

    expect(screen.getByText(/every file and folder in Files/i)).toBeInTheDocument();
    expect(screen.queryByText("Delete all the widgets")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: /reset database/i }));

    await waitFor(() => expect(resetFileSystem).toHaveBeenCalledTimes(1));
    expect(resetDatabase).not.toHaveBeenCalled();
  });

  // The file store's reset deletes the files; a tool's own deletes snapshots and recovery copies, and leaves them.
  it("offers everything in Files as one download before the file store's reset, and not before a tool's own", async () => {
    const fromFiles = render(
      <ToolPageWrapper config={configWith(true, jest.fn(), "files")}>
        <div>the tool</div>
      </ToolPageWrapper>,
    );
    fireEvent.click(screen.getByRole("button", { name: "Download Everything in Files" }));
    await waitFor(() => expect(downloadEverything).toHaveBeenCalledTimes(1));
    expect(await screen.findByText('Downloaded 3 files as "retrostack-files.zip".')).toHaveAttribute("role", "status");
    fromFiles.unmount();

    render(
      <ToolPageWrapper config={configWith(true, jest.fn(), "database")}>
        <div>the tool</div>
      </ToolPageWrapper>,
    );
    expect(screen.queryByRole("button", { name: "Download Everything in Files" })).toBeNull();
  });
});

/*
 * The file store reports damage from any file operation, and only the pages
 * with a tool configuration showed the dialog that recovers from it. Files
 * itself, and the KiCad Viewer's library, file view and import, went on over
 * a store that had said it was damaged, each failing in its own words.
 */
describe("FileStorePageWrapper", () => {
  beforeEach(() => (resetFileSystem as jest.Mock).mockClear());

  afterEach(() => {
    act(() => sharedDatabaseCorruption.clear());
    mockStale.state = { isStale: false };
  });

  it("renders the page and stays out of the way while the stores are sound", () => {
    render(
      <FileStorePageWrapper>
        <div>the files</div>
      </FileStorePageWrapper>,
    );

    expect(screen.getByText("the files")).toBeInTheDocument();
    expect(screen.queryByRole("alertdialog")).toBeNull();
  });

  it("raises the dialog when the file store reports damage, with the file store's reset and what it deletes", async () => {
    render(
      <FileStorePageWrapper>
        <div>the files</div>
      </FileStorePageWrapper>,
    );

    act(() => sharedDatabaseCorruption.setCorrupted("The backing store is damaged", "files"));

    expect(screen.getByText("Error: The backing store is damaged")).toBeInTheDocument();
    expect(screen.getByText(/every file and folder in Files/i)).toBeInTheDocument();
    // What the reset deletes is the files: the way to take them away first is in the dialog.
    expect(screen.getByRole("button", { name: "Download Everything in Files" })).toBeInTheDocument();
    // The page stays behind it.
    expect(screen.getByText("the files")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /reset database/i }));
    await waitFor(() => expect(resetFileSystem).toHaveBeenCalledTimes(1));
  });

  // These pages keep nothing but files: there is no other reset to offer, whoever reported the fault.
  it("offers the same reset for a fault the shared database reported", async () => {
    act(() => sharedDatabaseCorruption.setCorrupted("Database appears to be corrupted and cannot be opened."));
    render(
      <FileStorePageWrapper>
        <div>the files</div>
      </FileStorePageWrapper>,
    );

    expect(screen.getByText(/every file and folder in Files/i)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Download Everything in Files" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /reset database/i }));
    await waitFor(() => expect(resetFileSystem).toHaveBeenCalledTimes(1));
  });

  it("says to reload once another tab has changed the database, as a tool's page does", () => {
    mockStale.state = { isStale: true, message: "RetroStack was updated in another tab." };
    render(
      <FileStorePageWrapper>
        <div>the files</div>
      </FileStorePageWrapper>,
    );

    expect(screen.getByText("RetroStack was updated in another tab.")).toBeInTheDocument();
  });
});
