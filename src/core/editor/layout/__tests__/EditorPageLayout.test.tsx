import { render, screen } from "@testing-library/react";
import { EditorPageLayout } from "../EditorPageLayout";
import type { EditorResponsiveConfig, SmallScreenPanelConfig } from "@/core/editor/lib/types";
import type { SmallScreenEditorLayoutProps } from "../SmallScreenEditorLayout";
import type { LargeScreenEditorLayoutProps } from "../LargeScreenEditorLayout";

// Mock the useIsSmallScreen hook
const mockUseIsSmallScreen = jest.fn(() => false);
jest.mock("@/core/hooks/useMediaQuery", () => ({
  useIsSmallScreen: () => mockUseIsSmallScreen(),
}));

// Mock SmallScreenEditorLayout
const MockSmallScreenEditorLayout = jest.fn(({ children }: SmallScreenEditorLayoutProps) => (
  <div data-testid="small-screen-layout">{children}</div>
));
jest.mock("@/core/editor/layout/SmallScreenEditorLayout", () => ({
  SmallScreenEditorLayout: (props: SmallScreenEditorLayoutProps) => MockSmallScreenEditorLayout(props),
}));

// Mock LargeScreenEditorLayout
const MockLargeScreenEditorLayout = jest.fn(({ children }: LargeScreenEditorLayoutProps) => (
  <div data-testid="large-screen-layout">{children}</div>
));
jest.mock("@/core/editor/layout/LargeScreenEditorLayout", () => ({
  LargeScreenEditorLayout: (props: LargeScreenEditorLayoutProps) => MockLargeScreenEditorLayout(props),
}));

// Mock ToolLayout components for legacy mode
jest.mock("@/layout/ToolLayout", () => ({
  ToolLayout: ({ children }: { children: React.ReactNode }) => (
    <div data-testid="tool-layout">{children}</div>
  ),
  ToolContent: ({ children }: { children: React.ReactNode }) => (
    <div data-testid="tool-content">{children}</div>
  ),
}));

// Mock editor sections for legacy mode
jest.mock("@/core/editor/sections/EditorDocumentHeader", () => ({
  EditorDocumentHeader: () => <div data-testid="editor-document-header" />,
}));

jest.mock("@/core/editor/sections/EditorHistorySlider", () => ({
  EditorHistorySlider: ({ compact }: { compact?: boolean }) => (
    <div data-testid="editor-history-slider" data-compact={compact} />
  ),
}));

jest.mock("@/core/editor/sections/EditorStatusBar", () => ({
  EditorStatusBar: () => <div data-testid="editor-status-bar" />,
}));

describe("EditorPageLayout", () => {
  const defaultProps = {
    toolName: "Test Editor",
    documentName: "Test Document",
    isDirty: false,
  };

  beforeEach(() => {
    jest.clearAllMocks();
    mockUseIsSmallScreen.mockReturnValue(false);
  });

  describe("layout selection", () => {
    it("renders SmallScreenEditorLayout on small screen with responsiveConfig", () => {
      mockUseIsSmallScreen.mockReturnValue(true);
      const responsiveConfig: EditorResponsiveConfig = {};

      render(
        <EditorPageLayout {...defaultProps} responsiveConfig={responsiveConfig}>
          <div>Content</div>
        </EditorPageLayout>
      );

      expect(screen.getByTestId("small-screen-layout")).toBeInTheDocument();
      expect(screen.queryByTestId("large-screen-layout")).not.toBeInTheDocument();
      expect(screen.queryByTestId("tool-layout")).not.toBeInTheDocument();
    });

    it("renders LargeScreenEditorLayout on large screen with responsiveConfig", () => {
      mockUseIsSmallScreen.mockReturnValue(false);
      const responsiveConfig: EditorResponsiveConfig = {};

      render(
        <EditorPageLayout {...defaultProps} responsiveConfig={responsiveConfig}>
          <div>Content</div>
        </EditorPageLayout>
      );

      expect(screen.getByTestId("large-screen-layout")).toBeInTheDocument();
      expect(screen.queryByTestId("small-screen-layout")).not.toBeInTheDocument();
      expect(screen.queryByTestId("tool-layout")).not.toBeInTheDocument();
    });

    it("renders legacy ToolLayout without responsiveConfig", () => {
      mockUseIsSmallScreen.mockReturnValue(false);

      render(
        <EditorPageLayout {...defaultProps}>
          <div>Content</div>
        </EditorPageLayout>
      );

      expect(screen.getByTestId("tool-layout")).toBeInTheDocument();
      expect(screen.queryByTestId("small-screen-layout")).not.toBeInTheDocument();
      expect(screen.queryByTestId("large-screen-layout")).not.toBeInTheDocument();
    });

    it("renders legacy layout on small screen without responsiveConfig", () => {
      mockUseIsSmallScreen.mockReturnValue(true);

      render(
        <EditorPageLayout {...defaultProps}>
          <div>Content</div>
        </EditorPageLayout>
      );

      expect(screen.getByTestId("tool-layout")).toBeInTheDocument();
      expect(screen.queryByTestId("small-screen-layout")).not.toBeInTheDocument();
    });
  });

  describe("props passing to SmallScreenEditorLayout", () => {
    beforeEach(() => {
      mockUseIsSmallScreen.mockReturnValue(true);
    });

    it("passes basic document props", () => {
      const responsiveConfig: EditorResponsiveConfig = {};

      render(
        <EditorPageLayout
          {...defaultProps}
          documentName="My Document"
          isDirty={true}
          isReadOnly={true}
          readOnlyLabel="Built-in"
          responsiveConfig={responsiveConfig}
        >
          <div>Content</div>
        </EditorPageLayout>
      );

      expect(MockSmallScreenEditorLayout).toHaveBeenCalledWith(
        expect.objectContaining({
          documentName: "My Document",
          isDirty: true,
          isReadOnly: true,
          readOnlyLabel: "Built-in",
        })
      );
    });

    it("passes navigation props", () => {
      const responsiveConfig: EditorResponsiveConfig = {};
      const onBack = jest.fn();

      render(
        <EditorPageLayout
          {...defaultProps}
          backPath="/library"
          onBack={onBack}
          responsiveConfig={responsiveConfig}
        >
          <div>Content</div>
        </EditorPageLayout>
      );

      expect(MockSmallScreenEditorLayout).toHaveBeenCalledWith(
        expect.objectContaining({
          backPath: "/library",
          onBack,
        })
      );
    });

    it("passes sidebar props", () => {
      const responsiveConfig: EditorResponsiveConfig = {};
      const leftSidebar = <div>Left Panel</div>;
      const rightSidebar = <div>Right Panel</div>;

      render(
        <EditorPageLayout
          {...defaultProps}
          leftSidebar={leftSidebar}
          leftSidebarWidth="300px"
          leftSidebarTitle="Properties"
          rightSidebar={rightSidebar}
          rightSidebarWidth="100px"
          rightSidebarTitle="Toolbar"
          responsiveConfig={responsiveConfig}
        >
          <div>Content</div>
        </EditorPageLayout>
      );

      expect(MockSmallScreenEditorLayout).toHaveBeenCalledWith(
        expect.objectContaining({
          leftSidebar,
          leftSidebarWidth: "300px",
          leftSidebarTitle: "Properties",
          rightSidebar,
          rightSidebarWidth: "100px",
          rightSidebarTitle: "Toolbar",
        })
      );
    });

    it("passes toolbar items", () => {
      const responsiveConfig: EditorResponsiveConfig = {};
      const toolbarItems = [
        { id: "save", label: "Save", icon: <span>S</span>, onClick: jest.fn() },
        { id: "undo", label: "Undo", icon: <span>U</span>, onClick: jest.fn() },
      ];

      render(
        <EditorPageLayout
          {...defaultProps}
          toolbarItems={toolbarItems}
          responsiveConfig={responsiveConfig}
        >
          <div>Content</div>
        </EditorPageLayout>
      );

      expect(MockSmallScreenEditorLayout).toHaveBeenCalledWith(
        expect.objectContaining({
          toolbarItems,
        })
      );
    });

    it("passes history slider props", () => {
      const responsiveConfig: EditorResponsiveConfig = {};
      const historySliderProps = {
        history: [],
        currentIndex: 0,
        onJump: jest.fn(),
      };

      render(
        <EditorPageLayout
          {...defaultProps}
          historySliderProps={historySliderProps}
          responsiveConfig={responsiveConfig}
        >
          <div>Content</div>
        </EditorPageLayout>
      );

      expect(MockSmallScreenEditorLayout).toHaveBeenCalledWith(
        expect.objectContaining({
          historySliderProps,
        })
      );
    });
  });

  describe("props passing to LargeScreenEditorLayout", () => {
    beforeEach(() => {
      mockUseIsSmallScreen.mockReturnValue(false);
    });

    it("passes basic document props", () => {
      const responsiveConfig: EditorResponsiveConfig = {};

      render(
        <EditorPageLayout
          {...defaultProps}
          documentName="My Document"
          isDirty={true}
          isReadOnly={true}
          readOnlyLabel="Built-in"
          readOnlyTooltip="This is a built-in document"
          responsiveConfig={responsiveConfig}
        >
          <div>Content</div>
        </EditorPageLayout>
      );

      expect(MockLargeScreenEditorLayout).toHaveBeenCalledWith(
        expect.objectContaining({
          documentName: "My Document",
          isDirty: true,
          isReadOnly: true,
          readOnlyLabel: "Built-in",
          readOnlyTooltip: "This is a built-in document",
        })
      );
    });

    it("passes unsaved warning props", () => {
      const responsiveConfig: EditorResponsiveConfig = {};
      const onUnsavedConfirm = jest.fn();

      render(
        <EditorPageLayout
          {...defaultProps}
          showUnsavedWarning={true}
          unsavedWarningTitle="Discard changes?"
          unsavedWarningMessage="You have unsaved changes"
          onUnsavedConfirm={onUnsavedConfirm}
          responsiveConfig={responsiveConfig}
        >
          <div>Content</div>
        </EditorPageLayout>
      );

      expect(MockLargeScreenEditorLayout).toHaveBeenCalledWith(
        expect.objectContaining({
          showUnsavedWarning: true,
          unsavedWarningTitle: "Discard changes?",
          unsavedWarningMessage: "You have unsaved changes",
          onUnsavedConfirm,
        })
      );
    });

    it("passes header slots", () => {
      const responsiveConfig: EditorResponsiveConfig = {};
      const headerInfoSlot = <div>Info</div>;
      const headerControlsSlot = <div>Controls</div>;

      render(
        <EditorPageLayout
          {...defaultProps}
          headerInfoSlot={headerInfoSlot}
          headerControlsSlot={headerControlsSlot}
          responsiveConfig={responsiveConfig}
        >
          <div>Content</div>
        </EditorPageLayout>
      );

      expect(MockLargeScreenEditorLayout).toHaveBeenCalledWith(
        expect.objectContaining({
          headerInfoSlot,
          headerControlsSlot,
        })
      );
    });

    it("passes sidebar collapsible props", () => {
      const responsiveConfig: EditorResponsiveConfig = {};

      render(
        <EditorPageLayout
          {...defaultProps}
          leftSidebarCollapsible={false}
          rightSidebarCollapsible={false}
          responsiveConfig={responsiveConfig}
        >
          <div>Content</div>
        </EditorPageLayout>
      );

      expect(MockLargeScreenEditorLayout).toHaveBeenCalledWith(
        expect.objectContaining({
          leftSidebarCollapsible: false,
          rightSidebarCollapsible: false,
        })
      );
    });

    it("passes status bar props", () => {
      const responsiveConfig: EditorResponsiveConfig = {};
      const statusBarProps = {
        leftSlot: <div>Left</div>,
        centerSlot: <div>Center</div>,
        rightSlot: <div>Right</div>,
      };

      render(
        <EditorPageLayout
          {...defaultProps}
          statusBarProps={statusBarProps}
          responsiveConfig={responsiveConfig}
        >
          <div>Content</div>
        </EditorPageLayout>
      );

      expect(MockLargeScreenEditorLayout).toHaveBeenCalledWith(
        expect.objectContaining({
          statusBarProps,
        })
      );
    });
  });

  describe("responsiveConfig overrides", () => {
    it("uses responsiveConfig.showHistorySlider over prop default", () => {
      mockUseIsSmallScreen.mockReturnValue(false);
      const responsiveConfig: EditorResponsiveConfig = {
        showHistorySlider: false,
      };

      render(
        <EditorPageLayout
          {...defaultProps}
          showHistorySlider={true}
          responsiveConfig={responsiveConfig}
        >
          <div>Content</div>
        </EditorPageLayout>
      );

      expect(MockLargeScreenEditorLayout).toHaveBeenCalledWith(
        expect.objectContaining({
          showHistorySlider: false,
        })
      );
    });

    it("uses responsiveConfig.showStatusBar over prop default", () => {
      mockUseIsSmallScreen.mockReturnValue(false);
      const responsiveConfig: EditorResponsiveConfig = {
        showStatusBar: false,
      };

      render(
        <EditorPageLayout
          {...defaultProps}
          showStatusBar={true}
          responsiveConfig={responsiveConfig}
        >
          <div>Content</div>
        </EditorPageLayout>
      );

      expect(MockLargeScreenEditorLayout).toHaveBeenCalledWith(
        expect.objectContaining({
          showStatusBar: false,
        })
      );
    });

    it("falls back to prop value when responsiveConfig does not specify value", () => {
      mockUseIsSmallScreen.mockReturnValue(false);
      const responsiveConfig: EditorResponsiveConfig = {};

      render(
        <EditorPageLayout
          {...defaultProps}
          showHistorySlider={true}
          showStatusBar={false}
          responsiveConfig={responsiveConfig}
        >
          <div>Content</div>
        </EditorPageLayout>
      );

      expect(MockLargeScreenEditorLayout).toHaveBeenCalledWith(
        expect.objectContaining({
          showHistorySlider: true,
          showStatusBar: false,
        })
      );
    });
  });

  describe("small screen panels merging", () => {
    beforeEach(() => {
      mockUseIsSmallScreen.mockReturnValue(true);
    });

    it("uses responsiveConfig.smallScreen.panels when provided", () => {
      const panels: SmallScreenPanelConfig[] = [
        { id: "panel1", title: "Panel 1", icon: <span>1</span>, content: <div>Content 1</div> },
      ];
      const responsiveConfig: EditorResponsiveConfig = {
        smallScreen: {
          panels,
        },
      };

      render(
        <EditorPageLayout {...defaultProps} responsiveConfig={responsiveConfig}>
          <div>Content</div>
        </EditorPageLayout>
      );

      expect(MockSmallScreenEditorLayout).toHaveBeenCalledWith(
        expect.objectContaining({
          smallScreenOverrides: expect.objectContaining({
            panels,
          }),
        })
      );
    });

    it("falls back to additionalSmallScreenPanels when responsiveConfig.smallScreen.panels not provided", () => {
      const legacyPanels = [
        { id: "legacy1", title: "Legacy Panel", icon: <span>L</span>, content: <div>Legacy</div> },
      ];
      const responsiveConfig: EditorResponsiveConfig = {};

      render(
        <EditorPageLayout
          {...defaultProps}
          additionalSmallScreenPanels={legacyPanels}
          responsiveConfig={responsiveConfig}
        >
          <div>Content</div>
        </EditorPageLayout>
      );

      expect(MockSmallScreenEditorLayout).toHaveBeenCalledWith(
        expect.objectContaining({
          smallScreenOverrides: expect.objectContaining({
            panels: legacyPanels,
          }),
        })
      );
    });

    it("prefers responsiveConfig.smallScreen.panels over additionalSmallScreenPanels", () => {
      const configPanels: SmallScreenPanelConfig[] = [
        { id: "config1", title: "Config Panel", icon: <span>C</span>, content: <div>Config</div> },
      ];
      const legacyPanels = [
        { id: "legacy1", title: "Legacy Panel", icon: <span>L</span>, content: <div>Legacy</div> },
      ];
      const responsiveConfig: EditorResponsiveConfig = {
        smallScreen: {
          panels: configPanels,
        },
      };

      render(
        <EditorPageLayout
          {...defaultProps}
          additionalSmallScreenPanels={legacyPanels}
          responsiveConfig={responsiveConfig}
        >
          <div>Content</div>
        </EditorPageLayout>
      );

      expect(MockSmallScreenEditorLayout).toHaveBeenCalledWith(
        expect.objectContaining({
          smallScreenOverrides: expect.objectContaining({
            panels: configPanels,
          }),
        })
      );
    });

    it("passes other smallScreen overrides alongside panels", () => {
      const responsiveConfig: EditorResponsiveConfig = {
        smallScreen: {
          showHistorySlider: false,
          showStatusBar: false,
        },
      };

      render(
        <EditorPageLayout {...defaultProps} responsiveConfig={responsiveConfig}>
          <div>Content</div>
        </EditorPageLayout>
      );

      expect(MockSmallScreenEditorLayout).toHaveBeenCalledWith(
        expect.objectContaining({
          smallScreenOverrides: expect.objectContaining({
            showHistorySlider: false,
            showStatusBar: false,
          }),
        })
      );
    });
  });

  describe("default values", () => {
    it("uses default sidebar widths", () => {
      mockUseIsSmallScreen.mockReturnValue(false);
      const responsiveConfig: EditorResponsiveConfig = {};

      render(
        <EditorPageLayout
          {...defaultProps}
          leftSidebar={<div>Left</div>}
          rightSidebar={<div>Right</div>}
          responsiveConfig={responsiveConfig}
        >
          <div>Content</div>
        </EditorPageLayout>
      );

      expect(MockLargeScreenEditorLayout).toHaveBeenCalledWith(
        expect.objectContaining({
          leftSidebarWidth: "220px",
          rightSidebarWidth: "80px",
        })
      );
    });

    it("uses default sidebar titles", () => {
      mockUseIsSmallScreen.mockReturnValue(false);
      const responsiveConfig: EditorResponsiveConfig = {};

      render(
        <EditorPageLayout
          {...defaultProps}
          leftSidebar={<div>Left</div>}
          rightSidebar={<div>Right</div>}
          responsiveConfig={responsiveConfig}
        >
          <div>Content</div>
        </EditorPageLayout>
      );

      expect(MockLargeScreenEditorLayout).toHaveBeenCalledWith(
        expect.objectContaining({
          leftSidebarTitle: "Panel",
          rightSidebarTitle: "Tools",
        })
      );
    });

    it("defaults sidebars to collapsible", () => {
      mockUseIsSmallScreen.mockReturnValue(false);
      const responsiveConfig: EditorResponsiveConfig = {};

      render(
        <EditorPageLayout {...defaultProps} responsiveConfig={responsiveConfig}>
          <div>Content</div>
        </EditorPageLayout>
      );

      expect(MockLargeScreenEditorLayout).toHaveBeenCalledWith(
        expect.objectContaining({
          leftSidebarCollapsible: true,
          rightSidebarCollapsible: true,
        })
      );
    });

    it("defaults isReadOnly to false", () => {
      mockUseIsSmallScreen.mockReturnValue(false);
      const responsiveConfig: EditorResponsiveConfig = {};

      render(
        <EditorPageLayout {...defaultProps} responsiveConfig={responsiveConfig}>
          <div>Content</div>
        </EditorPageLayout>
      );

      expect(MockLargeScreenEditorLayout).toHaveBeenCalledWith(
        expect.objectContaining({
          isReadOnly: false,
        })
      );
    });

    it("defaults showUnsavedWarning to true", () => {
      mockUseIsSmallScreen.mockReturnValue(false);
      const responsiveConfig: EditorResponsiveConfig = {};

      render(
        <EditorPageLayout {...defaultProps} responsiveConfig={responsiveConfig}>
          <div>Content</div>
        </EditorPageLayout>
      );

      expect(MockLargeScreenEditorLayout).toHaveBeenCalledWith(
        expect.objectContaining({
          showUnsavedWarning: true,
        })
      );
    });

    it("defaults showStatusBar to true when no responsiveConfig override", () => {
      mockUseIsSmallScreen.mockReturnValue(false);
      const responsiveConfig: EditorResponsiveConfig = {};

      render(
        <EditorPageLayout {...defaultProps} responsiveConfig={responsiveConfig}>
          <div>Content</div>
        </EditorPageLayout>
      );

      expect(MockLargeScreenEditorLayout).toHaveBeenCalledWith(
        expect.objectContaining({
          showStatusBar: true,
        })
      );
    });

    it("defaults showHistorySlider based on historySliderProps presence", () => {
      mockUseIsSmallScreen.mockReturnValue(false);
      const responsiveConfig: EditorResponsiveConfig = {};

      // Without historySliderProps - should default to false
      const { rerender } = render(
        <EditorPageLayout {...defaultProps} responsiveConfig={responsiveConfig}>
          <div>Content</div>
        </EditorPageLayout>
      );

      expect(MockLargeScreenEditorLayout).toHaveBeenCalledWith(
        expect.objectContaining({
          showHistorySlider: false,
        })
      );

      // With historySliderProps - should default to true
      MockLargeScreenEditorLayout.mockClear();
      const historySliderProps = {
        history: [],
        currentIndex: 0,
        onJump: jest.fn(),
      };

      rerender(
        <EditorPageLayout
          {...defaultProps}
          historySliderProps={historySliderProps}
          responsiveConfig={responsiveConfig}
        >
          <div>Content</div>
        </EditorPageLayout>
      );

      expect(MockLargeScreenEditorLayout).toHaveBeenCalledWith(
        expect.objectContaining({
          showHistorySlider: true,
        })
      );
    });
  });

  describe("legacy layout behavior", () => {
    it("shows EditorDocumentHeader in legacy mode", () => {
      render(
        <EditorPageLayout {...defaultProps}>
          <div>Content</div>
        </EditorPageLayout>
      );

      expect(screen.getByTestId("editor-document-header")).toBeInTheDocument();
    });

    it("shows history slider when enabled with historySliderProps", () => {
      const historySliderProps = {
        history: [],
        currentIndex: 0,
        onJump: jest.fn(),
      };

      render(
        <EditorPageLayout {...defaultProps} historySliderProps={historySliderProps}>
          <div>Content</div>
        </EditorPageLayout>
      );

      expect(screen.getByTestId("editor-history-slider")).toBeInTheDocument();
    });

    it("hides history slider when showHistorySlider is false", () => {
      const historySliderProps = {
        history: [],
        currentIndex: 0,
        onJump: jest.fn(),
      };

      render(
        <EditorPageLayout
          {...defaultProps}
          historySliderProps={historySliderProps}
          showHistorySlider={false}
        >
          <div>Content</div>
        </EditorPageLayout>
      );

      expect(screen.queryByTestId("editor-history-slider")).not.toBeInTheDocument();
    });

    it("shows status bar when showStatusBar is true", () => {
      render(
        <EditorPageLayout {...defaultProps} showStatusBar={true}>
          <div>Content</div>
        </EditorPageLayout>
      );

      expect(screen.getByTestId("editor-status-bar")).toBeInTheDocument();
    });

    it("hides status bar when showStatusBar is false", () => {
      render(
        <EditorPageLayout {...defaultProps} showStatusBar={false}>
          <div>Content</div>
        </EditorPageLayout>
      );

      expect(screen.queryByTestId("editor-status-bar")).not.toBeInTheDocument();
    });

    it("passes additionalSmallScreenPanels to ToolContent", () => {
      const panels = [
        { id: "panel1", title: "Panel", icon: <span>P</span>, content: <div>Panel Content</div> },
      ];

      render(
        <EditorPageLayout {...defaultProps} additionalSmallScreenPanels={panels}>
          <div>Content</div>
        </EditorPageLayout>
      );

      // Legacy mode renders ToolContent which receives the panels
      expect(screen.getByTestId("tool-content")).toBeInTheDocument();
    });
  });

  describe("children rendering", () => {
    it("renders children in small screen layout", () => {
      mockUseIsSmallScreen.mockReturnValue(true);
      const responsiveConfig: EditorResponsiveConfig = {};

      render(
        <EditorPageLayout {...defaultProps} responsiveConfig={responsiveConfig}>
          <div data-testid="editor-content">Editor Content</div>
        </EditorPageLayout>
      );

      expect(screen.getByTestId("editor-content")).toBeInTheDocument();
    });

    it("renders children in large screen layout", () => {
      mockUseIsSmallScreen.mockReturnValue(false);
      const responsiveConfig: EditorResponsiveConfig = {};

      render(
        <EditorPageLayout {...defaultProps} responsiveConfig={responsiveConfig}>
          <div data-testid="editor-content">Editor Content</div>
        </EditorPageLayout>
      );

      expect(screen.getByTestId("editor-content")).toBeInTheDocument();
    });

    it("renders children in legacy layout", () => {
      render(
        <EditorPageLayout {...defaultProps}>
          <div data-testid="editor-content">Editor Content</div>
        </EditorPageLayout>
      );

      expect(screen.getByTestId("editor-content")).toBeInTheDocument();
    });
  });

  describe("page title generation", () => {
    it("uses pageTitle when provided for large screen", () => {
      mockUseIsSmallScreen.mockReturnValue(false);
      const responsiveConfig: EditorResponsiveConfig = {};

      render(
        <EditorPageLayout
          {...defaultProps}
          pageTitle="Custom Page Title"
          responsiveConfig={responsiveConfig}
        >
          <div>Content</div>
        </EditorPageLayout>
      );

      expect(MockLargeScreenEditorLayout).toHaveBeenCalledWith(
        expect.objectContaining({
          pageTitle: "Custom Page Title",
        })
      );
    });

    it("uses pageTitle when provided for small screen", () => {
      mockUseIsSmallScreen.mockReturnValue(true);
      const responsiveConfig: EditorResponsiveConfig = {};

      render(
        <EditorPageLayout
          {...defaultProps}
          pageTitle="Custom Page Title"
          responsiveConfig={responsiveConfig}
        >
          <div>Content</div>
        </EditorPageLayout>
      );

      expect(MockSmallScreenEditorLayout).toHaveBeenCalledWith(
        expect.objectContaining({
          pageTitle: "Custom Page Title",
        })
      );
    });
  });

  describe("content className", () => {
    it("passes contentClassName to large screen layout", () => {
      mockUseIsSmallScreen.mockReturnValue(false);
      const responsiveConfig: EditorResponsiveConfig = {};

      render(
        <EditorPageLayout
          {...defaultProps}
          contentClassName="custom-content-class"
          responsiveConfig={responsiveConfig}
        >
          <div>Content</div>
        </EditorPageLayout>
      );

      expect(MockLargeScreenEditorLayout).toHaveBeenCalledWith(
        expect.objectContaining({
          contentClassName: "custom-content-class",
        })
      );
    });

    it("passes contentClassName to small screen layout", () => {
      mockUseIsSmallScreen.mockReturnValue(true);
      const responsiveConfig: EditorResponsiveConfig = {};

      render(
        <EditorPageLayout
          {...defaultProps}
          contentClassName="custom-content-class"
          responsiveConfig={responsiveConfig}
        >
          <div>Content</div>
        </EditorPageLayout>
      );

      expect(MockSmallScreenEditorLayout).toHaveBeenCalledWith(
        expect.objectContaining({
          contentClassName: "custom-content-class",
        })
      );
    });

    it("defaults contentClassName to empty string", () => {
      mockUseIsSmallScreen.mockReturnValue(false);
      const responsiveConfig: EditorResponsiveConfig = {};

      render(
        <EditorPageLayout {...defaultProps} responsiveConfig={responsiveConfig}>
          <div>Content</div>
        </EditorPageLayout>
      );

      expect(MockLargeScreenEditorLayout).toHaveBeenCalledWith(
        expect.objectContaining({
          contentClassName: "",
        })
      );
    });
  });
});
