import { render, screen } from "@testing-library/react";
import { SmallScreenEditorLayout } from "../SmallScreenEditorLayout";

// Mock ToolLayout components
jest.mock("@/layout/ToolLayout", () => ({
  ToolLayout: ({
    children,
    title,
    toolName,
    toolbar,
    fullHeight,
  }: {
    children: React.ReactNode;
    title: string;
    toolName: string;
    toolbar?: unknown[];
    fullHeight?: boolean;
  }) => (
    <div
      data-testid="tool-layout"
      data-title={title}
      data-tool-name={toolName}
      data-toolbar-count={toolbar?.length ?? 0}
      data-full-height={fullHeight}
    >
      {children}
    </div>
  ),
  ToolContent: ({
    children,
    className,
    leftSidebar,
    leftSidebarWidth,
    leftSidebarTitle,
    rightSidebar,
    rightSidebarWidth,
    rightSidebarTitle,
    additionalSmallScreenPanels,
    smallScreenFooter,
  }: {
    children: React.ReactNode;
    className?: string;
    leftSidebar?: React.ReactNode;
    leftSidebarWidth?: string;
    leftSidebarTitle?: string;
    rightSidebar?: React.ReactNode;
    rightSidebarWidth?: string;
    rightSidebarTitle?: string;
    additionalSmallScreenPanels?: unknown[];
    smallScreenFooter?: React.ReactNode;
  }) => (
    <div
      data-testid="tool-content"
      data-content-classname={className}
      data-left-sidebar-width={leftSidebarWidth}
      data-left-sidebar-title={leftSidebarTitle}
      data-right-sidebar-width={rightSidebarWidth}
      data-right-sidebar-title={rightSidebarTitle}
      data-panels-count={additionalSmallScreenPanels?.length ?? 0}
    >
      {leftSidebar && <div data-testid="left-sidebar">{leftSidebar}</div>}
      {children}
      {rightSidebar && <div data-testid="right-sidebar">{rightSidebar}</div>}
      {smallScreenFooter && (
        <div data-testid="small-screen-footer">{smallScreenFooter}</div>
      )}
    </div>
  ),
}));

// Mock SmallScreenEditorHeader
const MockSmallScreenEditorHeader = jest.fn(
  ({
    documentName,
    isDirty,
    isReadOnly,
    readOnlyLabel,
    backPath,
    onBack,
  }: {
    documentName: string;
    isDirty?: boolean;
    isReadOnly?: boolean;
    readOnlyLabel?: string;
    backPath?: string;
    onBack?: () => void;
  }) => (
    <div
      data-testid="small-screen-editor-header"
      data-document-name={documentName}
      data-is-dirty={isDirty}
      data-is-read-only={isReadOnly}
      data-read-only-label={readOnlyLabel}
      data-back-path={backPath}
      data-has-on-back={!!onBack}
    />
  )
);
jest.mock("@/core/editor/sections/SmallScreenEditorHeader", () => ({
  SmallScreenEditorHeader: (props: Parameters<typeof MockSmallScreenEditorHeader>[0]) =>
    MockSmallScreenEditorHeader(props),
}));

// Mock EditorHistorySlider
const MockEditorHistorySlider = jest.fn(
  ({ compact, className }: { compact?: boolean; className?: string }) => (
    <div
      data-testid="editor-history-slider"
      data-compact={compact}
      className={className}
    />
  )
);
jest.mock("@/core/editor/sections/EditorHistorySlider", () => ({
  EditorHistorySlider: (props: Parameters<typeof MockEditorHistorySlider>[0]) =>
    MockEditorHistorySlider(props),
}));

// Mock EditorStatusBar
const MockEditorStatusBar = jest.fn(
  ({ leftSlot, centerSlot, rightSlot, layout }: {
    leftSlot?: React.ReactNode;
    centerSlot?: React.ReactNode;
    rightSlot?: React.ReactNode;
    layout?: string;
  }) => (
    <div data-testid="editor-status-bar" data-layout={layout}>
      {leftSlot}
      {centerSlot}
      {rightSlot}
    </div>
  )
);

jest.mock("@/core/editor/sections/EditorStatusBar", () => ({
  EditorStatusBar: (props: Parameters<typeof MockEditorStatusBar>[0]) =>
    MockEditorStatusBar(props),
}));

describe("SmallScreenEditorLayout", () => {
  const defaultProps = {
    toolName: "Character Editor",
    documentName: "Test Document",
    isDirty: false,
  };

  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe("rendering children", () => {
    it("renders children correctly", () => {
      render(
        <SmallScreenEditorLayout {...defaultProps}>
          <div data-testid="editor-content">Editor Canvas</div>
        </SmallScreenEditorLayout>
      );

      expect(screen.getByTestId("editor-content")).toBeInTheDocument();
      expect(screen.getByText("Editor Canvas")).toBeInTheDocument();
    });

    it("renders multiple children", () => {
      render(
        <SmallScreenEditorLayout {...defaultProps}>
          <div data-testid="canvas">Canvas</div>
          <div data-testid="overlay">Overlay</div>
        </SmallScreenEditorLayout>
      );

      expect(screen.getByTestId("canvas")).toBeInTheDocument();
      expect(screen.getByTestId("overlay")).toBeInTheDocument();
    });
  });

  describe("ToolLayout wrapper", () => {
    it("wraps content in ToolLayout with title and toolName", () => {
      render(
        <SmallScreenEditorLayout {...defaultProps}>
          <div>Content</div>
        </SmallScreenEditorLayout>
      );

      const toolLayout = screen.getByTestId("tool-layout");
      expect(toolLayout).toBeInTheDocument();
      expect(toolLayout).toHaveAttribute("data-tool-name", "Character Editor");
      expect(toolLayout).toHaveAttribute("data-full-height", "true");
    });

    it("generates default title from toolName and documentName", () => {
      render(
        <SmallScreenEditorLayout
          {...defaultProps}
          toolName="Binary Editor"
          documentName="My File"
        >
          <div>Content</div>
        </SmallScreenEditorLayout>
      );

      const toolLayout = screen.getByTestId("tool-layout");
      expect(toolLayout).toHaveAttribute("data-title", "Binary Editor - My File");
    });

    it("uses pageTitle when provided", () => {
      render(
        <SmallScreenEditorLayout
          {...defaultProps}
          pageTitle="Custom Page Title"
        >
          <div>Content</div>
        </SmallScreenEditorLayout>
      );

      const toolLayout = screen.getByTestId("tool-layout");
      expect(toolLayout).toHaveAttribute("data-title", "Custom Page Title");
    });

    it("passes toolbar items to ToolLayout", () => {
      const toolbarItems = [
        { id: "save", label: "Save", icon: <span>S</span>, onClick: jest.fn() },
        { id: "undo", label: "Undo", icon: <span>U</span>, onClick: jest.fn() },
        { id: "redo", label: "Redo", icon: <span>R</span>, onClick: jest.fn() },
      ];

      render(
        <SmallScreenEditorLayout {...defaultProps} toolbarItems={toolbarItems}>
          <div>Content</div>
        </SmallScreenEditorLayout>
      );

      const toolLayout = screen.getByTestId("tool-layout");
      expect(toolLayout).toHaveAttribute("data-toolbar-count", "3");
    });
  });

  describe("compact header", () => {
    // What a document's header says of the thing being edited reached the large layout only.
    it("hands the header what the page gives for a small screen, and nothing where it gives nothing", () => {
      const { rerender } = render(
        <SmallScreenEditorLayout {...defaultProps} smallScreenOverrides={{ headerInfoSlot: <span>#3 of 64</span> }}>
          <div>Content</div>
        </SmallScreenEditorLayout>,
      );
      expect(MockSmallScreenEditorHeader.mock.lastCall![0]).toMatchObject({ infoSlot: <span>#3 of 64</span> });

      rerender(
        <SmallScreenEditorLayout {...defaultProps}>
          <div>Content</div>
        </SmallScreenEditorLayout>,
      );
      expect((MockSmallScreenEditorHeader.mock.lastCall![0] as { infoSlot?: unknown }).infoSlot).toBeUndefined();
    });

    it("renders SmallScreenEditorHeader", () => {
      render(
        <SmallScreenEditorLayout {...defaultProps}>
          <div>Content</div>
        </SmallScreenEditorLayout>
      );

      expect(screen.getByTestId("small-screen-editor-header")).toBeInTheDocument();
    });

    it("passes documentName to header", () => {
      render(
        <SmallScreenEditorLayout {...defaultProps} documentName="My Character Set">
          <div>Content</div>
        </SmallScreenEditorLayout>
      );

      expect(MockSmallScreenEditorHeader).toHaveBeenCalledWith(
        expect.objectContaining({
          documentName: "My Character Set",
        })
      );
    });

    it("passes isDirty to header", () => {
      render(
        <SmallScreenEditorLayout {...defaultProps} isDirty={true}>
          <div>Content</div>
        </SmallScreenEditorLayout>
      );

      expect(MockSmallScreenEditorHeader).toHaveBeenCalledWith(
        expect.objectContaining({
          isDirty: true,
        })
      );
    });

    it("passes isReadOnly props to header", () => {
      render(
        <SmallScreenEditorLayout
          {...defaultProps}
          isReadOnly={true}
          readOnlyLabel="Built-in"
        >
          <div>Content</div>
        </SmallScreenEditorLayout>
      );

      expect(MockSmallScreenEditorHeader).toHaveBeenCalledWith(
        expect.objectContaining({
          isReadOnly: true,
          readOnlyLabel: "Built-in",
        })
      );
    });

    it("passes backPath to header", () => {
      render(
        <SmallScreenEditorLayout
          {...defaultProps}
          backPath="/tools/character-editor"
        >
          <div>Content</div>
        </SmallScreenEditorLayout>
      );

      expect(MockSmallScreenEditorHeader).toHaveBeenCalledWith(
        expect.objectContaining({
          backPath: "/tools/character-editor",
        })
      );
    });

    it("passes onBack callback to header", () => {
      const onBack = jest.fn();

      render(
        <SmallScreenEditorLayout {...defaultProps} onBack={onBack}>
          <div>Content</div>
        </SmallScreenEditorLayout>
      );

      expect(MockSmallScreenEditorHeader).toHaveBeenCalledWith(
        expect.objectContaining({
          onBack,
        })
      );
    });
  });

  describe("sidebar props", () => {
    it("passes leftSidebar to ToolContent", () => {
      render(
        <SmallScreenEditorLayout
          {...defaultProps}
          leftSidebar={<div>Character List</div>}
        >
          <div>Content</div>
        </SmallScreenEditorLayout>
      );

      expect(screen.getByTestId("left-sidebar")).toBeInTheDocument();
      expect(screen.getByText("Character List")).toBeInTheDocument();
    });

    it("passes rightSidebar to ToolContent", () => {
      render(
        <SmallScreenEditorLayout
          {...defaultProps}
          rightSidebar={<div>Tools Panel</div>}
        >
          <div>Content</div>
        </SmallScreenEditorLayout>
      );

      expect(screen.getByTestId("right-sidebar")).toBeInTheDocument();
      expect(screen.getByText("Tools Panel")).toBeInTheDocument();
    });

    it("passes both sidebars to ToolContent", () => {
      render(
        <SmallScreenEditorLayout
          {...defaultProps}
          leftSidebar={<div>Left Panel</div>}
          rightSidebar={<div>Right Panel</div>}
        >
          <div>Content</div>
        </SmallScreenEditorLayout>
      );

      expect(screen.getByTestId("left-sidebar")).toBeInTheDocument();
      expect(screen.getByTestId("right-sidebar")).toBeInTheDocument();
    });

    it("passes sidebar width props to ToolContent", () => {
      render(
        <SmallScreenEditorLayout
          {...defaultProps}
          leftSidebar={<div>Left</div>}
          leftSidebarWidth="300px"
          rightSidebar={<div>Right</div>}
          rightSidebarWidth="150px"
        >
          <div>Content</div>
        </SmallScreenEditorLayout>
      );

      const toolContent = screen.getByTestId("tool-content");
      expect(toolContent).toHaveAttribute("data-left-sidebar-width", "300px");
      expect(toolContent).toHaveAttribute("data-right-sidebar-width", "150px");
    });

    it("passes sidebar title props to ToolContent", () => {
      render(
        <SmallScreenEditorLayout
          {...defaultProps}
          leftSidebar={<div>Left</div>}
          leftSidebarTitle="Properties"
          rightSidebar={<div>Right</div>}
          rightSidebarTitle="Toolbar"
        >
          <div>Content</div>
        </SmallScreenEditorLayout>
      );

      const toolContent = screen.getByTestId("tool-content");
      expect(toolContent).toHaveAttribute("data-left-sidebar-title", "Properties");
      expect(toolContent).toHaveAttribute("data-right-sidebar-title", "Toolbar");
    });
  });

  describe("history slider visibility", () => {
    const historySliderProps = {
      history: [
        { label: "Initial", state: {}, timestamp: Date.now() },
        { label: "Edit 1", state: {}, timestamp: Date.now() },
      ],
      currentIndex: 1,
      onJump: jest.fn(),
    };

    it("shows history slider in footer when showHistorySlider is true and historySliderProps provided", () => {
      render(
        <SmallScreenEditorLayout
          {...defaultProps}
          showHistorySlider={true}
          historySliderProps={historySliderProps}
        >
          <div>Content</div>
        </SmallScreenEditorLayout>
      );

      expect(screen.getByTestId("small-screen-footer")).toBeInTheDocument();
      expect(screen.getByTestId("editor-history-slider")).toBeInTheDocument();
    });

    it("renders history slider in compact mode", () => {
      render(
        <SmallScreenEditorLayout
          {...defaultProps}
          showHistorySlider={true}
          historySliderProps={historySliderProps}
        >
          <div>Content</div>
        </SmallScreenEditorLayout>
      );

      expect(MockEditorHistorySlider).toHaveBeenCalledWith(
        expect.objectContaining({
          compact: true,
        })
      );
    });

    it("hides history slider when showHistorySlider is false", () => {
      render(
        <SmallScreenEditorLayout
          {...defaultProps}
          showHistorySlider={false}
          historySliderProps={historySliderProps}
        >
          <div>Content</div>
        </SmallScreenEditorLayout>
      );

      expect(screen.queryByTestId("small-screen-footer")).not.toBeInTheDocument();
      expect(screen.queryByTestId("editor-history-slider")).not.toBeInTheDocument();
    });

    it("hides history slider when historySliderProps not provided", () => {
      render(
        <SmallScreenEditorLayout {...defaultProps} showHistorySlider={true}>
          <div>Content</div>
        </SmallScreenEditorLayout>
      );

      expect(screen.queryByTestId("small-screen-footer")).not.toBeInTheDocument();
      expect(screen.queryByTestId("editor-history-slider")).not.toBeInTheDocument();
    });

    it("uses default showHistorySlider value of false", () => {
      render(
        <SmallScreenEditorLayout {...defaultProps} historySliderProps={historySliderProps}>
          <div>Content</div>
        </SmallScreenEditorLayout>
      );

      expect(screen.queryByTestId("small-screen-footer")).not.toBeInTheDocument();
      expect(screen.queryByTestId("editor-history-slider")).not.toBeInTheDocument();
    });

    it("uses smallScreenOverrides.showHistorySlider to override default", () => {
      render(
        <SmallScreenEditorLayout
          {...defaultProps}
          showHistorySlider={false}
          historySliderProps={historySliderProps}
          smallScreenOverrides={{ showHistorySlider: true }}
        >
          <div>Content</div>
        </SmallScreenEditorLayout>
      );

      expect(screen.getByTestId("small-screen-footer")).toBeInTheDocument();
      expect(screen.getByTestId("editor-history-slider")).toBeInTheDocument();
    });

    it("smallScreenOverrides.showHistorySlider can disable history slider", () => {
      render(
        <SmallScreenEditorLayout
          {...defaultProps}
          showHistorySlider={true}
          historySliderProps={historySliderProps}
          smallScreenOverrides={{ showHistorySlider: false }}
        >
          <div>Content</div>
        </SmallScreenEditorLayout>
      );

      expect(screen.queryByTestId("small-screen-footer")).not.toBeInTheDocument();
      expect(screen.queryByTestId("editor-history-slider")).not.toBeInTheDocument();
    });
  });

  /**
   * The status bar was silently dropped below `lg`.
   *
   * `EditorPageLayout` passed `statusBarProps` and `showStatusBar` to the
   * large-screen layout only, and this component had no such props — so
   * `responsiveConfig.showStatusBar: true` was a no-op on a phone. In Chiptune
   * that took the Mixer, Issues, Snap and Zoom controls with it, with nothing in
   * the overflow menu to reach them by. `EditorResponsiveConfig` documents
   * `smallScreen.showStatusBar` as an override, and a green test in
   * `EditorPageLayout.test.tsx` asserted the prop was handed to a component that
   * ignored it.
   */
  describe("status bar visibility", () => {
    const statusBarProps = {
      leftSlot: <span>Mixer</span>,
      centerSlot: <span>Issues</span>,
      rightSlot: <span>Zoom</span>,
    };

    it("shows the status bar in the footer when asked to", () => {
      render(
        <SmallScreenEditorLayout {...defaultProps} showStatusBar statusBarProps={statusBarProps}>
          <div>Content</div>
        </SmallScreenEditorLayout>
      );

      expect(screen.getByTestId("small-screen-footer")).toBeInTheDocument();
      expect(screen.getByTestId("editor-status-bar")).toBeInTheDocument();
      expect(screen.getByText("Mixer")).toBeInTheDocument();
      expect(screen.getByText("Zoom")).toBeInTheDocument();
    });

    it("spreads the slots rather than fixing them at 6rem each", () => {
      // The balanced default fixes the outer slots at 6rem, which leaves the
      // centre too narrow to read on a phone.
      render(
        <SmallScreenEditorLayout {...defaultProps} showStatusBar statusBarProps={statusBarProps}>
          <div>Content</div>
        </SmallScreenEditorLayout>
      );

      expect(MockEditorStatusBar).toHaveBeenCalledWith(
        expect.objectContaining({ layout: "spread" })
      );
    });

    it("hides it when showStatusBar is false", () => {
      render(
        <SmallScreenEditorLayout {...defaultProps} showStatusBar={false} statusBarProps={statusBarProps}>
          <div>Content</div>
        </SmallScreenEditorLayout>
      );

      expect(screen.queryByTestId("editor-status-bar")).not.toBeInTheDocument();
    });

    it("honours a small-screen override that turns it off", () => {
      render(
        <SmallScreenEditorLayout
          {...defaultProps}
          showStatusBar
          statusBarProps={statusBarProps}
          smallScreenOverrides={{ showStatusBar: false }}
        >
          <div>Content</div>
        </SmallScreenEditorLayout>
      );

      expect(screen.queryByTestId("editor-status-bar")).not.toBeInTheDocument();
    });

    it("honours a small-screen override that turns it on", () => {
      render(
        <SmallScreenEditorLayout
          {...defaultProps}
          showStatusBar={false}
          statusBarProps={statusBarProps}
          smallScreenOverrides={{ showStatusBar: true }}
        >
          <div>Content</div>
        </SmallScreenEditorLayout>
      );

      expect(screen.getByTestId("editor-status-bar")).toBeInTheDocument();
    });

    it("stacks the slider above it when both are shown", () => {
      render(
        <SmallScreenEditorLayout
          {...defaultProps}
          showHistorySlider
          historySliderProps={{ history: [], currentIndex: 0, onJump: jest.fn() }}
          showStatusBar
          statusBarProps={statusBarProps}
        >
          <div>Content</div>
        </SmallScreenEditorLayout>
      );

      const footer = screen.getByTestId("small-screen-footer");
      expect(footer).toContainElement(screen.getByTestId("editor-history-slider"));
      expect(footer).toContainElement(screen.getByTestId("editor-status-bar"));
    });
  });

  describe("panel conversion", () => {
    it("converts smallScreenOverrides.panels to ToolContent format", () => {
      const panels = [
        {
          id: "tools",
          title: "Tools",
          icon: <span>Icon1</span>,
          content: <div>Tools Content</div>,
          activeColor: "cyan" as const,
        },
        {
          id: "colors",
          title: "Colors",
          icon: <span>Icon2</span>,
          content: <div>Colors Content</div>,
          activeColor: "pink" as const,
        },
      ];

      render(
        <SmallScreenEditorLayout
          {...defaultProps}
          smallScreenOverrides={{ panels }}
        >
          <div>Content</div>
        </SmallScreenEditorLayout>
      );

      const toolContent = screen.getByTestId("tool-content");
      expect(toolContent).toHaveAttribute("data-panels-count", "2");
    });

    it("handles empty panels array", () => {
      render(
        <SmallScreenEditorLayout
          {...defaultProps}
          smallScreenOverrides={{ panels: [] }}
        >
          <div>Content</div>
        </SmallScreenEditorLayout>
      );

      const toolContent = screen.getByTestId("tool-content");
      expect(toolContent).toHaveAttribute("data-panels-count", "0");
    });

    it("handles undefined panels", () => {
      render(
        <SmallScreenEditorLayout
          {...defaultProps}
          smallScreenOverrides={{}}
        >
          <div>Content</div>
        </SmallScreenEditorLayout>
      );

      const toolContent = screen.getByTestId("tool-content");
      expect(toolContent).toHaveAttribute("data-panels-count", "0");
    });

    it("handles no smallScreenOverrides", () => {
      render(
        <SmallScreenEditorLayout {...defaultProps}>
          <div>Content</div>
        </SmallScreenEditorLayout>
      );

      const toolContent = screen.getByTestId("tool-content");
      expect(toolContent).toHaveAttribute("data-panels-count", "0");
    });
  });

  describe("default values", () => {
    it("uses default leftSidebarWidth of 220px", () => {
      render(
        <SmallScreenEditorLayout {...defaultProps} leftSidebar={<div>Left</div>}>
          <div>Content</div>
        </SmallScreenEditorLayout>
      );

      const toolContent = screen.getByTestId("tool-content");
      expect(toolContent).toHaveAttribute("data-left-sidebar-width", "220px");
    });

    it("uses default rightSidebarWidth of 80px", () => {
      render(
        <SmallScreenEditorLayout {...defaultProps} rightSidebar={<div>Right</div>}>
          <div>Content</div>
        </SmallScreenEditorLayout>
      );

      const toolContent = screen.getByTestId("tool-content");
      expect(toolContent).toHaveAttribute("data-right-sidebar-width", "80px");
    });

    it("uses default leftSidebarTitle of Panel", () => {
      render(
        <SmallScreenEditorLayout {...defaultProps} leftSidebar={<div>Left</div>}>
          <div>Content</div>
        </SmallScreenEditorLayout>
      );

      const toolContent = screen.getByTestId("tool-content");
      expect(toolContent).toHaveAttribute("data-left-sidebar-title", "Panel");
    });

    it("uses default rightSidebarTitle of Tools", () => {
      render(
        <SmallScreenEditorLayout {...defaultProps} rightSidebar={<div>Right</div>}>
          <div>Content</div>
        </SmallScreenEditorLayout>
      );

      const toolContent = screen.getByTestId("tool-content");
      expect(toolContent).toHaveAttribute("data-right-sidebar-title", "Tools");
    });

    it("uses default isReadOnly of false", () => {
      render(
        <SmallScreenEditorLayout {...defaultProps}>
          <div>Content</div>
        </SmallScreenEditorLayout>
      );

      expect(MockSmallScreenEditorHeader).toHaveBeenCalledWith(
        expect.objectContaining({
          isReadOnly: false,
        })
      );
    });

    it("uses default contentClassName of empty string", () => {
      render(
        <SmallScreenEditorLayout {...defaultProps}>
          <div>Content</div>
        </SmallScreenEditorLayout>
      );

      const toolContent = screen.getByTestId("tool-content");
      expect(toolContent).toHaveAttribute("data-content-classname", "");
    });
  });

  describe("contentClassName", () => {
    it("passes contentClassName to ToolContent", () => {
      render(
        <SmallScreenEditorLayout
          {...defaultProps}
          contentClassName="custom-editor-class p-4"
        >
          <div>Content</div>
        </SmallScreenEditorLayout>
      );

      const toolContent = screen.getByTestId("tool-content");
      expect(toolContent).toHaveAttribute("data-content-classname", "custom-editor-class p-4");
    });

    it("applies custom classes to ToolContent", () => {
      render(
        <SmallScreenEditorLayout
          {...defaultProps}
          contentClassName="bg-black text-white rounded"
        >
          <div>Content</div>
        </SmallScreenEditorLayout>
      );

      const toolContent = screen.getByTestId("tool-content");
      expect(toolContent).toHaveAttribute("data-content-classname", "bg-black text-white rounded");
    });
  });

  describe("complete editor layout", () => {
    it("renders all sections in correct structure", () => {
      const historySliderProps = {
        history: [{ label: "Initial", state: {}, timestamp: Date.now() }],
        currentIndex: 0,
        onJump: jest.fn(),
      };

      const panels = [
        {
          id: "tools",
          title: "Tools",
          icon: <span>Icon</span>,
          content: <div>Tools Panel</div>,
        },
      ];

      render(
        <SmallScreenEditorLayout
          {...defaultProps}
          leftSidebar={<div>Left Panel</div>}
          rightSidebar={<div>Right Panel</div>}
          showHistorySlider={true}
          historySliderProps={historySliderProps}
          smallScreenOverrides={{ panels }}
        >
          <div data-testid="main-content">Main Content</div>
        </SmallScreenEditorLayout>
      );

      // All sections should be present
      expect(screen.getByTestId("tool-layout")).toBeInTheDocument();
      expect(screen.getByTestId("small-screen-editor-header")).toBeInTheDocument();
      expect(screen.getByTestId("tool-content")).toBeInTheDocument();
      expect(screen.getByTestId("left-sidebar")).toBeInTheDocument();
      expect(screen.getByTestId("right-sidebar")).toBeInTheDocument();
      expect(screen.getByTestId("main-content")).toBeInTheDocument();
      expect(screen.getByTestId("small-screen-footer")).toBeInTheDocument();
      expect(screen.getByTestId("editor-history-slider")).toBeInTheDocument();
    });

    it("renders minimal layout with only required props", () => {
      render(
        <SmallScreenEditorLayout {...defaultProps}>
          <div data-testid="content">Content</div>
        </SmallScreenEditorLayout>
      );

      // Required elements should be present
      expect(screen.getByTestId("tool-layout")).toBeInTheDocument();
      expect(screen.getByTestId("small-screen-editor-header")).toBeInTheDocument();
      expect(screen.getByTestId("tool-content")).toBeInTheDocument();
      expect(screen.getByTestId("content")).toBeInTheDocument();

      // Optional elements should not be present
      expect(screen.queryByTestId("left-sidebar")).not.toBeInTheDocument();
      expect(screen.queryByTestId("right-sidebar")).not.toBeInTheDocument();
      expect(screen.queryByTestId("small-screen-footer")).not.toBeInTheDocument();
      expect(screen.queryByTestId("editor-history-slider")).not.toBeInTheDocument();
    });
  });

  describe("history slider props forwarding", () => {
    it("passes history slider props correctly", () => {
      const onJump = jest.fn();
      const onClear = jest.fn();
      const historySliderProps = {
        history: [
          { label: "Initial", state: { value: 1 }, timestamp: 1000 },
          { label: "Edit 1", state: { value: 2 }, timestamp: 2000 },
        ],
        currentIndex: 1,
        onJump,
        onClear,
        canRedo: true,
        totalEntries: 3,
      };

      render(
        <SmallScreenEditorLayout
          {...defaultProps}
          showHistorySlider={true}
          historySliderProps={historySliderProps}
        >
          <div>Content</div>
        </SmallScreenEditorLayout>
      );

      expect(MockEditorHistorySlider).toHaveBeenCalledWith(
        expect.objectContaining({
          history: historySliderProps.history,
          currentIndex: 1,
          onJump,
          onClear,
          canRedo: true,
          totalEntries: 3,
          compact: true,
        })
      );
    });
  });
});
