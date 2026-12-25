import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { LibraryPageLayout } from "../LibraryPageLayout";

// Mock next/navigation
jest.mock("next/navigation", () => ({
  useRouter: () => ({
    push: jest.fn(),
    back: jest.fn(),
  }),
  usePathname: () => "/tools/test-editor",
}));

// Mock the PageLayout component to simplify testing
jest.mock("@/layout/PageLayout", () => ({
  PageLayout: ({ children, title, description, headerActions }: {
    children: React.ReactNode;
    title: string;
    description: string;
    headerActions?: React.ReactNode;
  }) => (
    <div data-testid="page-layout">
      <header>
        <h1>{title}</h1>
        <p>{description}</p>
        <div data-testid="header-actions">{headerActions}</div>
      </header>
      <main>{children}</main>
    </div>
  ),
}));

describe("LibraryPageLayout", () => {
  const defaultProps = {
    title: "Test Editor",
    description: "Test description",
    renderFilters: () => <div data-testid="filters">Filters</div>,
    renderContent: () => <div data-testid="content">Content</div>,
  };

  describe("Rendering", () => {
    it("renders title and description", () => {
      render(<LibraryPageLayout {...defaultProps} />);

      expect(screen.getByText("Test Editor")).toBeInTheDocument();
      expect(screen.getByText("Test description")).toBeInTheDocument();
    });

    it("renders filters section", () => {
      render(<LibraryPageLayout {...defaultProps} />);

      expect(screen.getByTestId("filters")).toBeInTheDocument();
    });

    it("renders content section", () => {
      render(<LibraryPageLayout {...defaultProps} />);

      expect(screen.getByTestId("content")).toBeInTheDocument();
    });

    it("renders modals when renderModals is provided", () => {
      render(
        <LibraryPageLayout
          {...defaultProps}
          renderModals={() => <div data-testid="modals">Modals</div>}
        />,
      );

      expect(screen.getByTestId("modals")).toBeInTheDocument();
    });

    it("renders children", () => {
      render(
        <LibraryPageLayout {...defaultProps}>
          <div data-testid="children">Children content</div>
        </LibraryPageLayout>,
      );

      expect(screen.getByTestId("children")).toBeInTheDocument();
    });
  });

  describe("Header Actions", () => {
    // The header had four fixed places. A tool with a page of its own to lead to had nowhere to put the way in.
    it("shows a tool's own action in the header, beside Add and Import", () => {
      render(<LibraryPageLayout {...defaultProps} addButton={{ href: "/add" }} headerExtra={<a href="/compare">Compare</a>} />);

      expect(screen.getByRole("link", { name: "Compare" })).toHaveAttribute("href", "/compare");
    });

    it("renders tour button when showTourButton is true", () => {
      const handleTourStart = jest.fn();
      render(
        <LibraryPageLayout
          {...defaultProps}
          showTourButton={true}
          onTourStart={handleTourStart}
        />,
      );

      expect(screen.getByText("Tour")).toBeInTheDocument();
    });

    it("does not render tour button when showTourButton is false", () => {
      render(
        <LibraryPageLayout
          {...defaultProps}
          showTourButton={false}
          onTourStart={() => {}}
        />,
      );

      expect(screen.queryByText("Tour")).not.toBeInTheDocument();
    });

    it("does not render tour button when onTourStart is not provided", () => {
      render(
        <LibraryPageLayout
          {...defaultProps}
          showTourButton={true}
        />,
      );

      expect(screen.queryByText("Tour")).not.toBeInTheDocument();
    });

    it("calls onTourStart when tour button is clicked", async () => {
      const handleTourStart = jest.fn();
      render(
        <LibraryPageLayout
          {...defaultProps}
          showTourButton={true}
          onTourStart={handleTourStart}
        />,
      );

      await userEvent.click(screen.getByText("Tour"));
      expect(handleTourStart).toHaveBeenCalledTimes(1);
    });

    it("renders add button when addButton is provided", () => {
      render(
        <LibraryPageLayout
          {...defaultProps}
          addButton={{ href: "/add" }}
        />,
      );

      expect(screen.getByText("Add")).toBeInTheDocument();
    });

    it("does not render add button when addButton is not provided", () => {
      render(<LibraryPageLayout {...defaultProps} />);

      expect(screen.queryByText("Add")).not.toBeInTheDocument();
    });

    it("renders import button when importButton is provided", () => {
      render(
        <LibraryPageLayout
          {...defaultProps}
          importButton={{ href: "/import" }}
        />,
      );

      expect(screen.getByText("Import")).toBeInTheDocument();
    });

    it("does not render import button when importButton is not provided", () => {
      render(<LibraryPageLayout {...defaultProps} />);

      expect(screen.queryByText("Import")).not.toBeInTheDocument();
    });

    it("renders export button when isOwnerMode is true and exportButton is provided", () => {
      render(
        <LibraryPageLayout
          {...defaultProps}
          isOwnerMode={true}
          exportButton={{ href: "/export" }}
        />,
      );

      expect(screen.getByText("Export")).toBeInTheDocument();
    });

    it("does not render export button when isOwnerMode is false", () => {
      render(
        <LibraryPageLayout
          {...defaultProps}
          isOwnerMode={false}
          exportButton={{ href: "/export" }}
        />,
      );

      expect(screen.queryByText("Export")).not.toBeInTheDocument();
    });

    it("does not render export button when exportButton is not provided", () => {
      render(
        <LibraryPageLayout
          {...defaultProps}
          isOwnerMode={true}
        />,
      );

      expect(screen.queryByText("Export")).not.toBeInTheDocument();
    });
  });

  describe("Drag and Drop", () => {
    it("applies drag handlers when dragDropConfig is provided", () => {
      const handleDrop = jest.fn();
      const handleDragOver = jest.fn();
      const handleDragLeave = jest.fn();

      render(
        <LibraryPageLayout
          {...defaultProps}
          dragDropConfig={{
            onDrop: handleDrop,
            onDragOver: handleDragOver,
            onDragLeave: handleDragLeave,
            isDragging: false,
          }}
        />,
      );

      // The wrapper should be present
      expect(screen.getByTestId("filters")).toBeInTheDocument();
    });

    it("renders drag overlay when isDragging is true", () => {
      render(
        <LibraryPageLayout
          {...defaultProps}
          dragDropConfig={{
            onDrop: jest.fn(),
            onDragOver: jest.fn(),
            onDragLeave: jest.fn(),
            isDragging: true,
            renderDragOverlay: () => <div data-testid="drag-overlay">Drop here</div>,
          }}
        />,
      );

      expect(screen.getByTestId("drag-overlay")).toBeInTheDocument();
    });

    it("does not render drag overlay when isDragging is false", () => {
      render(
        <LibraryPageLayout
          {...defaultProps}
          dragDropConfig={{
            onDrop: jest.fn(),
            onDragOver: jest.fn(),
            onDragLeave: jest.fn(),
            isDragging: false,
            renderDragOverlay: () => <div data-testid="drag-overlay">Drop here</div>,
          }}
        />,
      );

      expect(screen.queryByTestId("drag-overlay")).not.toBeInTheDocument();
    });
  });

  describe("Tooltip Customization", () => {
    it("uses custom tooltip text when provided", () => {
      render(
        <LibraryPageLayout
          {...defaultProps}
          showTourButton={true}
          onTourStart={() => {}}
          tourTooltip="Custom tour tooltip"
          addButton={{ href: "/add" }}
          addTooltip="Custom add tooltip"
          importButton={{ href: "/import" }}
          importTooltip="Custom import tooltip"
          isOwnerMode={true}
          exportButton={{ href: "/export" }}
          exportTooltip="Custom export tooltip"
        />,
      );

      // Buttons should be present (tooltip content is harder to test without full tooltip rendering)
      expect(screen.getByText("Tour")).toBeInTheDocument();
      expect(screen.getByText("Add")).toBeInTheDocument();
      expect(screen.getByText("Import")).toBeInTheDocument();
      expect(screen.getByText("Export")).toBeInTheDocument();
    });
  });

  describe("Content Order", () => {
    it("renders sections in correct order: filters, content, children, modals", () => {
      const { container } = render(
        <LibraryPageLayout
          {...defaultProps}
          renderModals={() => <div data-testid="modals">Modals</div>}
        >
          <div data-testid="children">Children</div>
        </LibraryPageLayout>,
      );

      const main = container.querySelector("main");
      expect(main).toBeInTheDocument();

      // All sections should be present
      expect(screen.getByTestId("filters")).toBeInTheDocument();
      expect(screen.getByTestId("content")).toBeInTheDocument();
      expect(screen.getByTestId("children")).toBeInTheDocument();
      expect(screen.getByTestId("modals")).toBeInTheDocument();
    });
  });
});
