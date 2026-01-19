import { render, screen } from "@testing-library/react";
import { LargeScreenEditorLayout } from "../LargeScreenEditorLayout";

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
    leftSidebarCollapsible,
    rightSidebar,
    rightSidebarWidth,
    rightSidebarTitle,
    rightSidebarCollapsible,
  }: {
    children: React.ReactNode;
    className?: string;
    leftSidebar?: React.ReactNode;
    leftSidebarWidth?: string;
    leftSidebarTitle?: string;
    leftSidebarCollapsible?: boolean;
    rightSidebar?: React.ReactNode;
    rightSidebarWidth?: string;
    rightSidebarTitle?: string;
    rightSidebarCollapsible?: boolean;
  }) => (
    <div
      data-testid="tool-content"
      data-content-classname={className}
      data-left-sidebar-width={leftSidebarWidth}
      data-left-sidebar-title={leftSidebarTitle}
      data-left-sidebar-collapsible={leftSidebarCollapsible}
      data-right-sidebar-width={rightSidebarWidth}
      data-right-sidebar-title={rightSidebarTitle}
      data-right-sidebar-collapsible={rightSidebarCollapsible}
    >
      {leftSidebar && <div data-testid="left-sidebar">{leftSidebar}</div>}
      {children}
      {rightSidebar && <div data-testid="right-sidebar">{rightSidebar}</div>}
    </div>
  ),
}));

// Mock EditorDocumentHeader
const MockEditorDocumentHeader = jest.fn(
  ({
    documentName,
    isDirty,
    isReadOnly,
    readOnlyLabel,
    readOnlyTooltip,
    backPath,
    backLabel,
    showUnsavedWarning,
    unsavedWarningTitle,
    unsavedWarningMessage,
    infoSlot,
    viewportControlsSlot,
  }: {
    documentName: string;
    isDirty: boolean;
    isReadOnly?: boolean;
    readOnlyLabel?: string;
    readOnlyTooltip?: string;
    backPath?: string;
    backLabel?: string;
    showUnsavedWarning?: boolean;
    unsavedWarningTitle?: string;
    unsavedWarningMessage?: string;
    infoSlot?: React.ReactNode;
    viewportControlsSlot?: React.ReactNode;
  }) => (
    <div
      data-testid="editor-document-header"
      data-document-name={documentName}
      data-is-dirty={isDirty}
      data-is-read-only={isReadOnly}
      data-read-only-label={readOnlyLabel}
      data-read-only-tooltip={readOnlyTooltip}
      data-back-path={backPath}
      data-back-label={backLabel}
      data-show-unsaved-warning={showUnsavedWarning}
      data-unsaved-warning-title={unsavedWarningTitle}
      data-unsaved-warning-message={unsavedWarningMessage}
    >
      {infoSlot && <div data-testid="header-info-slot">{infoSlot}</div>}
      {viewportControlsSlot && (
        <div data-testid="header-controls-slot">{viewportControlsSlot}</div>
      )}
    </div>
  )
);
jest.mock("@/core/editor/sections/EditorDocumentHeader", () => ({
  EditorDocumentHeader: (props: Parameters<typeof MockEditorDocumentHeader>[0]) =>
    MockEditorDocumentHeader(props),
}));

// Mock EditorHistorySlider
jest.mock("@/core/editor/sections/EditorHistorySlider", () => ({
  EditorHistorySlider: ({ className }: { className?: string }) => (
    <div data-testid="editor-history-slider" className={className} />
  ),
}));

// Mock EditorStatusBar
jest.mock("@/core/editor/sections/EditorStatusBar", () => ({
  EditorStatusBar: ({
    leftSlot,
    centerSlot,
    rightSlot,
    className,
  }: {
    leftSlot?: React.ReactNode;
    centerSlot?: React.ReactNode;
    rightSlot?: React.ReactNode;
    className?: string;
  }) => (
    <div data-testid="editor-status-bar" className={className}>
      {leftSlot && <div data-testid="status-bar-left">{leftSlot}</div>}
      {centerSlot && <div data-testid="status-bar-center">{centerSlot}</div>}
      {rightSlot && <div data-testid="status-bar-right">{rightSlot}</div>}
    </div>
  ),
}));

describe("LargeScreenEditorLayout", () => {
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
        <LargeScreenEditorLayout {...defaultProps}>
          <div data-testid="editor-content">Editor Canvas</div>
        </LargeScreenEditorLayout>
      );

      expect(screen.getByTestId("editor-content")).toBeInTheDocument();
      expect(screen.getByText("Editor Canvas")).toBeInTheDocument();
    });

    it("renders multiple children", () => {
      render(
        <LargeScreenEditorLayout {...defaultProps}>
          <div data-testid="canvas">Canvas</div>
          <div data-testid="overlay">Overlay</div>
        </LargeScreenEditorLayout>
      );

      expect(screen.getByTestId("canvas")).toBeInTheDocument();
      expect(screen.getByTestId("overlay")).toBeInTheDocument();
    });
  });

  describe("ToolLayout wrapper", () => {
    it("wraps content in ToolLayout with title and toolName", () => {
      render(
        <LargeScreenEditorLayout {...defaultProps}>
          <div>Content</div>
        </LargeScreenEditorLayout>
      );

      const toolLayout = screen.getByTestId("tool-layout");
      expect(toolLayout).toBeInTheDocument();
      expect(toolLayout).toHaveAttribute("data-tool-name", "Character Editor");
      expect(toolLayout).toHaveAttribute("data-full-height", "true");
    });

    it("generates default title from toolName and documentName", () => {
      render(
        <LargeScreenEditorLayout
          {...defaultProps}
          toolName="Binary Editor"
          documentName="My File"
        >
          <div>Content</div>
        </LargeScreenEditorLayout>
      );

      const toolLayout = screen.getByTestId("tool-layout");
      expect(toolLayout).toHaveAttribute("data-title", "Binary Editor - My File");
    });

    it("uses pageTitle when provided", () => {
      render(
        <LargeScreenEditorLayout
          {...defaultProps}
          pageTitle="Custom Page Title"
        >
          <div>Content</div>
        </LargeScreenEditorLayout>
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
        <LargeScreenEditorLayout {...defaultProps} toolbarItems={toolbarItems}>
          <div>Content</div>
        </LargeScreenEditorLayout>
      );

      const toolLayout = screen.getByTestId("tool-layout");
      expect(toolLayout).toHaveAttribute("data-toolbar-count", "3");
    });
  });

  describe("document header", () => {
    it("renders EditorDocumentHeader", () => {
      render(
        <LargeScreenEditorLayout {...defaultProps}>
          <div>Content</div>
        </LargeScreenEditorLayout>
      );

      expect(screen.getByTestId("editor-document-header")).toBeInTheDocument();
    });

    it("passes documentName to header", () => {
      render(
        <LargeScreenEditorLayout {...defaultProps} documentName="My Character Set">
          <div>Content</div>
        </LargeScreenEditorLayout>
      );

      expect(MockEditorDocumentHeader).toHaveBeenCalledWith(
        expect.objectContaining({
          documentName: "My Character Set",
        })
      );
    });

    it("passes isDirty to header", () => {
      render(
        <LargeScreenEditorLayout {...defaultProps} isDirty={true}>
          <div>Content</div>
        </LargeScreenEditorLayout>
      );

      expect(MockEditorDocumentHeader).toHaveBeenCalledWith(
        expect.objectContaining({
          isDirty: true,
        })
      );
    });

    it("passes isReadOnly props to header", () => {
      render(
        <LargeScreenEditorLayout
          {...defaultProps}
          isReadOnly={true}
          readOnlyLabel="Built-in"
          readOnlyTooltip="This is a built-in character set"
        >
          <div>Content</div>
        </LargeScreenEditorLayout>
      );

      expect(MockEditorDocumentHeader).toHaveBeenCalledWith(
        expect.objectContaining({
          isReadOnly: true,
          readOnlyLabel: "Built-in",
          readOnlyTooltip: "This is a built-in character set",
        })
      );
    });

    it("passes navigation props to header", () => {
      const onBack = jest.fn();

      render(
        <LargeScreenEditorLayout
          {...defaultProps}
          backPath="/tools/character-editor"
          backLabel="Library"
          onBack={onBack}
        >
          <div>Content</div>
        </LargeScreenEditorLayout>
      );

      expect(MockEditorDocumentHeader).toHaveBeenCalledWith(
        expect.objectContaining({
          backPath: "/tools/character-editor",
          backLabel: "Library",
          onBack,
        })
      );
    });

    it("passes unsaved warning props to header", () => {
      const onUnsavedConfirm = jest.fn();

      render(
        <LargeScreenEditorLayout
          {...defaultProps}
          showUnsavedWarning={true}
          unsavedWarningTitle="Discard Changes?"
          unsavedWarningMessage="You have unsaved changes that will be lost."
          onUnsavedConfirm={onUnsavedConfirm}
        >
          <div>Content</div>
        </LargeScreenEditorLayout>
      );

      expect(MockEditorDocumentHeader).toHaveBeenCalledWith(
        expect.objectContaining({
          showUnsavedWarning: true,
          unsavedWarningTitle: "Discard Changes?",
          unsavedWarningMessage: "You have unsaved changes that will be lost.",
          onUnsavedConfirm,
        })
      );
    });

    it("passes headerInfoSlot to header as infoSlot", () => {
      render(
        <LargeScreenEditorLayout
          {...defaultProps}
          headerInfoSlot={<span>Char 64/256</span>}
        >
          <div>Content</div>
        </LargeScreenEditorLayout>
      );

      expect(screen.getByTestId("header-info-slot")).toBeInTheDocument();
      expect(screen.getByText("Char 64/256")).toBeInTheDocument();
    });

    it("passes headerControlsSlot to header as viewportControlsSlot", () => {
      render(
        <LargeScreenEditorLayout
          {...defaultProps}
          headerControlsSlot={<button>Zoom Controls</button>}
        >
          <div>Content</div>
        </LargeScreenEditorLayout>
      );

      expect(screen.getByTestId("header-controls-slot")).toBeInTheDocument();
      expect(screen.getByText("Zoom Controls")).toBeInTheDocument();
    });
  });

  describe("sidebar props", () => {
    it("passes leftSidebar to ToolContent", () => {
      render(
        <LargeScreenEditorLayout
          {...defaultProps}
          leftSidebar={<div>Character List</div>}
        >
          <div>Content</div>
        </LargeScreenEditorLayout>
      );

      expect(screen.getByTestId("left-sidebar")).toBeInTheDocument();
      expect(screen.getByText("Character List")).toBeInTheDocument();
    });

    it("passes rightSidebar to ToolContent", () => {
      render(
        <LargeScreenEditorLayout
          {...defaultProps}
          rightSidebar={<div>Tools Panel</div>}
        >
          <div>Content</div>
        </LargeScreenEditorLayout>
      );

      expect(screen.getByTestId("right-sidebar")).toBeInTheDocument();
      expect(screen.getByText("Tools Panel")).toBeInTheDocument();
    });

    it("passes both sidebars to ToolContent", () => {
      render(
        <LargeScreenEditorLayout
          {...defaultProps}
          leftSidebar={<div>Left Panel</div>}
          rightSidebar={<div>Right Panel</div>}
        >
          <div>Content</div>
        </LargeScreenEditorLayout>
      );

      expect(screen.getByTestId("left-sidebar")).toBeInTheDocument();
      expect(screen.getByTestId("right-sidebar")).toBeInTheDocument();
    });

    it("passes sidebar width props to ToolContent", () => {
      render(
        <LargeScreenEditorLayout
          {...defaultProps}
          leftSidebar={<div>Left</div>}
          leftSidebarWidth="300px"
          rightSidebar={<div>Right</div>}
          rightSidebarWidth="150px"
        >
          <div>Content</div>
        </LargeScreenEditorLayout>
      );

      const toolContent = screen.getByTestId("tool-content");
      expect(toolContent).toHaveAttribute("data-left-sidebar-width", "300px");
      expect(toolContent).toHaveAttribute("data-right-sidebar-width", "150px");
    });

    it("passes sidebar title props to ToolContent", () => {
      render(
        <LargeScreenEditorLayout
          {...defaultProps}
          leftSidebar={<div>Left</div>}
          leftSidebarTitle="Properties"
          rightSidebar={<div>Right</div>}
          rightSidebarTitle="Toolbar"
        >
          <div>Content</div>
        </LargeScreenEditorLayout>
      );

      const toolContent = screen.getByTestId("tool-content");
      expect(toolContent).toHaveAttribute("data-left-sidebar-title", "Properties");
      expect(toolContent).toHaveAttribute("data-right-sidebar-title", "Toolbar");
    });

    it("passes sidebar collapsible props to ToolContent", () => {
      render(
        <LargeScreenEditorLayout
          {...defaultProps}
          leftSidebar={<div>Left</div>}
          leftSidebarCollapsible={false}
          rightSidebar={<div>Right</div>}
          rightSidebarCollapsible={false}
        >
          <div>Content</div>
        </LargeScreenEditorLayout>
      );

      const toolContent = screen.getByTestId("tool-content");
      expect(toolContent).toHaveAttribute("data-left-sidebar-collapsible", "false");
      expect(toolContent).toHaveAttribute("data-right-sidebar-collapsible", "false");
    });
  });

  describe("history slider visibility", () => {
    const historySliderProps = {
      history: [
        { state: {}, label: "Initial", timestamp: Date.now() },
        { state: {}, label: "Edit 1", timestamp: Date.now() + 1000 },
      ],
      currentIndex: 1,
      onJump: jest.fn(),
    };

    it("shows history slider when showHistorySlider is true and historySliderProps provided", () => {
      render(
        <LargeScreenEditorLayout
          {...defaultProps}
          showHistorySlider={true}
          historySliderProps={historySliderProps}
        >
          <div>Content</div>
        </LargeScreenEditorLayout>
      );

      expect(screen.getByTestId("editor-history-slider")).toBeInTheDocument();
    });

    it("hides history slider when showHistorySlider is false", () => {
      render(
        <LargeScreenEditorLayout
          {...defaultProps}
          showHistorySlider={false}
          historySliderProps={historySliderProps}
        >
          <div>Content</div>
        </LargeScreenEditorLayout>
      );

      expect(screen.queryByTestId("editor-history-slider")).not.toBeInTheDocument();
    });

    it("hides history slider when historySliderProps not provided", () => {
      render(
        <LargeScreenEditorLayout {...defaultProps} showHistorySlider={true}>
          <div>Content</div>
        </LargeScreenEditorLayout>
      );

      expect(screen.queryByTestId("editor-history-slider")).not.toBeInTheDocument();
    });

    it("hides history slider when both conditions are false", () => {
      render(
        <LargeScreenEditorLayout {...defaultProps} showHistorySlider={false}>
          <div>Content</div>
        </LargeScreenEditorLayout>
      );

      expect(screen.queryByTestId("editor-history-slider")).not.toBeInTheDocument();
    });

    it("uses default showHistorySlider value of true", () => {
      render(
        <LargeScreenEditorLayout {...defaultProps} historySliderProps={historySliderProps}>
          <div>Content</div>
        </LargeScreenEditorLayout>
      );

      expect(screen.getByTestId("editor-history-slider")).toBeInTheDocument();
    });
  });

  describe("status bar visibility", () => {
    const statusBarProps = {
      leftSlot: <span>Left</span>,
      centerSlot: <span>Center</span>,
      rightSlot: <span>Right</span>,
    };

    it("shows status bar when showStatusBar is true and statusBarProps provided", () => {
      render(
        <LargeScreenEditorLayout
          {...defaultProps}
          showStatusBar={true}
          statusBarProps={statusBarProps}
        >
          <div>Content</div>
        </LargeScreenEditorLayout>
      );

      expect(screen.getByTestId("editor-status-bar")).toBeInTheDocument();
    });

    it("hides status bar when showStatusBar is false", () => {
      render(
        <LargeScreenEditorLayout
          {...defaultProps}
          showStatusBar={false}
          statusBarProps={statusBarProps}
        >
          <div>Content</div>
        </LargeScreenEditorLayout>
      );

      expect(screen.queryByTestId("editor-status-bar")).not.toBeInTheDocument();
    });

    it("hides status bar when statusBarProps not provided", () => {
      render(
        <LargeScreenEditorLayout {...defaultProps} showStatusBar={true}>
          <div>Content</div>
        </LargeScreenEditorLayout>
      );

      expect(screen.queryByTestId("editor-status-bar")).not.toBeInTheDocument();
    });

    it("hides status bar when both conditions are false", () => {
      render(
        <LargeScreenEditorLayout {...defaultProps} showStatusBar={false}>
          <div>Content</div>
        </LargeScreenEditorLayout>
      );

      expect(screen.queryByTestId("editor-status-bar")).not.toBeInTheDocument();
    });

    it("uses default showStatusBar value of true", () => {
      render(
        <LargeScreenEditorLayout {...defaultProps} statusBarProps={statusBarProps}>
          <div>Content</div>
        </LargeScreenEditorLayout>
      );

      expect(screen.getByTestId("editor-status-bar")).toBeInTheDocument();
    });

    it("renders status bar slots correctly", () => {
      render(
        <LargeScreenEditorLayout
          {...defaultProps}
          statusBarProps={{
            leftSlot: <span>Position: 0,0</span>,
            centerSlot: <span>100%</span>,
            rightSlot: <span>Ready</span>,
          }}
        >
          <div>Content</div>
        </LargeScreenEditorLayout>
      );

      expect(screen.getByText("Position: 0,0")).toBeInTheDocument();
      expect(screen.getByText("100%")).toBeInTheDocument();
      expect(screen.getByText("Ready")).toBeInTheDocument();
    });
  });

  describe("default values", () => {
    it("uses default leftSidebarWidth of 220px", () => {
      render(
        <LargeScreenEditorLayout {...defaultProps} leftSidebar={<div>Left</div>}>
          <div>Content</div>
        </LargeScreenEditorLayout>
      );

      const toolContent = screen.getByTestId("tool-content");
      expect(toolContent).toHaveAttribute("data-left-sidebar-width", "220px");
    });

    it("uses default rightSidebarWidth of 80px", () => {
      render(
        <LargeScreenEditorLayout {...defaultProps} rightSidebar={<div>Right</div>}>
          <div>Content</div>
        </LargeScreenEditorLayout>
      );

      const toolContent = screen.getByTestId("tool-content");
      expect(toolContent).toHaveAttribute("data-right-sidebar-width", "80px");
    });

    it("uses default leftSidebarTitle of Panel", () => {
      render(
        <LargeScreenEditorLayout {...defaultProps} leftSidebar={<div>Left</div>}>
          <div>Content</div>
        </LargeScreenEditorLayout>
      );

      const toolContent = screen.getByTestId("tool-content");
      expect(toolContent).toHaveAttribute("data-left-sidebar-title", "Panel");
    });

    it("uses default rightSidebarTitle of Tools", () => {
      render(
        <LargeScreenEditorLayout {...defaultProps} rightSidebar={<div>Right</div>}>
          <div>Content</div>
        </LargeScreenEditorLayout>
      );

      const toolContent = screen.getByTestId("tool-content");
      expect(toolContent).toHaveAttribute("data-right-sidebar-title", "Tools");
    });

    it("uses default leftSidebarCollapsible of true", () => {
      render(
        <LargeScreenEditorLayout {...defaultProps} leftSidebar={<div>Left</div>}>
          <div>Content</div>
        </LargeScreenEditorLayout>
      );

      const toolContent = screen.getByTestId("tool-content");
      expect(toolContent).toHaveAttribute("data-left-sidebar-collapsible", "true");
    });

    it("uses default rightSidebarCollapsible of true", () => {
      render(
        <LargeScreenEditorLayout {...defaultProps} rightSidebar={<div>Right</div>}>
          <div>Content</div>
        </LargeScreenEditorLayout>
      );

      const toolContent = screen.getByTestId("tool-content");
      expect(toolContent).toHaveAttribute("data-right-sidebar-collapsible", "true");
    });

    it("uses default isReadOnly of false", () => {
      render(
        <LargeScreenEditorLayout {...defaultProps}>
          <div>Content</div>
        </LargeScreenEditorLayout>
      );

      expect(MockEditorDocumentHeader).toHaveBeenCalledWith(
        expect.objectContaining({
          isReadOnly: false,
        })
      );
    });

    it("uses default showUnsavedWarning of true", () => {
      render(
        <LargeScreenEditorLayout {...defaultProps}>
          <div>Content</div>
        </LargeScreenEditorLayout>
      );

      expect(MockEditorDocumentHeader).toHaveBeenCalledWith(
        expect.objectContaining({
          showUnsavedWarning: true,
        })
      );
    });

    it("uses default contentClassName of empty string", () => {
      render(
        <LargeScreenEditorLayout {...defaultProps}>
          <div>Content</div>
        </LargeScreenEditorLayout>
      );

      const toolContent = screen.getByTestId("tool-content");
      expect(toolContent).toHaveAttribute("data-content-classname", "");
    });
  });

  describe("contentClassName", () => {
    it("passes contentClassName to ToolContent", () => {
      render(
        <LargeScreenEditorLayout
          {...defaultProps}
          contentClassName="custom-editor-class p-4"
        >
          <div>Content</div>
        </LargeScreenEditorLayout>
      );

      const toolContent = screen.getByTestId("tool-content");
      expect(toolContent).toHaveAttribute("data-content-classname", "custom-editor-class p-4");
    });

    it("applies custom classes to ToolContent", () => {
      render(
        <LargeScreenEditorLayout
          {...defaultProps}
          contentClassName="bg-black text-white rounded"
        >
          <div>Content</div>
        </LargeScreenEditorLayout>
      );

      const toolContent = screen.getByTestId("tool-content");
      expect(toolContent).toHaveAttribute("data-content-classname", "bg-black text-white rounded");
    });
  });

  describe("complete editor layout", () => {
    it("renders all sections in correct order", () => {
      const historySliderProps = {
        history: [{ state: {}, label: "Initial", timestamp: Date.now() }],
        currentIndex: 0,
        onJump: jest.fn(),
      };

      const statusBarProps = {
        leftSlot: <span>Status</span>,
      };

      render(
        <LargeScreenEditorLayout
          {...defaultProps}
          leftSidebar={<div>Left Panel</div>}
          rightSidebar={<div>Right Panel</div>}
          headerInfoSlot={<span>Info</span>}
          headerControlsSlot={<button>Controls</button>}
          historySliderProps={historySliderProps}
          statusBarProps={statusBarProps}
        >
          <div data-testid="main-content">Main Content</div>
        </LargeScreenEditorLayout>
      );

      // All sections should be present
      expect(screen.getByTestId("tool-layout")).toBeInTheDocument();
      expect(screen.getByTestId("editor-document-header")).toBeInTheDocument();
      expect(screen.getByTestId("tool-content")).toBeInTheDocument();
      expect(screen.getByTestId("left-sidebar")).toBeInTheDocument();
      expect(screen.getByTestId("right-sidebar")).toBeInTheDocument();
      expect(screen.getByTestId("main-content")).toBeInTheDocument();
      expect(screen.getByTestId("editor-history-slider")).toBeInTheDocument();
      expect(screen.getByTestId("editor-status-bar")).toBeInTheDocument();
      expect(screen.getByTestId("header-info-slot")).toBeInTheDocument();
      expect(screen.getByTestId("header-controls-slot")).toBeInTheDocument();
    });

    it("renders minimal layout with only required props", () => {
      render(
        <LargeScreenEditorLayout {...defaultProps}>
          <div data-testid="content">Content</div>
        </LargeScreenEditorLayout>
      );

      // Required elements should be present
      expect(screen.getByTestId("tool-layout")).toBeInTheDocument();
      expect(screen.getByTestId("editor-document-header")).toBeInTheDocument();
      expect(screen.getByTestId("tool-content")).toBeInTheDocument();
      expect(screen.getByTestId("content")).toBeInTheDocument();

      // Optional elements should not be present
      expect(screen.queryByTestId("left-sidebar")).not.toBeInTheDocument();
      expect(screen.queryByTestId("right-sidebar")).not.toBeInTheDocument();
      expect(screen.queryByTestId("editor-history-slider")).not.toBeInTheDocument();
      expect(screen.queryByTestId("editor-status-bar")).not.toBeInTheDocument();
      expect(screen.queryByTestId("header-info-slot")).not.toBeInTheDocument();
      expect(screen.queryByTestId("header-controls-slot")).not.toBeInTheDocument();
    });
  });
});
