/**
 * ToolbarButton Component Tests
 */
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ToolbarButton } from "../ToolbarButton";

// Mock the Tooltip component to capture its props
jest.mock("@/core/components/Tooltip", () => ({
  Tooltip: ({
    children,
    content,
    shortcut,
    position,
  }: {
    children: React.ReactNode;
    content: React.ReactNode;
    shortcut?: string;
    position?: string;
  }) => (
    <div
      data-testid="tooltip"
      data-content={typeof content === "string" ? content : "preview"}
      data-shortcut={shortcut}
      data-position={position}
    >
      {children}
    </div>
  ),
}));

describe("ToolbarButton", () => {
  const defaultProps = {
    onClick: jest.fn(),
    tooltip: "Save document",
    children: <span data-testid="icon">Icon</span>,
  };

  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe("rendering", () => {
    it("renders children content", () => {
      render(<ToolbarButton {...defaultProps} />);
      expect(screen.getByTestId("icon")).toBeInTheDocument();
    });

    it("renders button element", () => {
      render(<ToolbarButton {...defaultProps} />);
      expect(screen.getByRole("button")).toBeInTheDocument();
    });

    it("applies custom className", () => {
      render(<ToolbarButton {...defaultProps} className="custom-class" />);
      expect(screen.getByRole("button")).toHaveClass("custom-class");
    });
  });

  describe("click handling", () => {
    it("calls onClick handler when clicked", async () => {
      const handleClick = jest.fn();
      render(<ToolbarButton {...defaultProps} onClick={handleClick} />);

      await userEvent.click(screen.getByRole("button"));
      expect(handleClick).toHaveBeenCalledTimes(1);
    });

    it("does not call onClick when disabled", async () => {
      const handleClick = jest.fn();
      render(
        <ToolbarButton {...defaultProps} onClick={handleClick} disabled />
      );

      await userEvent.click(screen.getByRole("button"));
      expect(handleClick).not.toHaveBeenCalled();
    });
  });

  describe("disabled state", () => {
    it("applies disabled attribute", () => {
      render(<ToolbarButton {...defaultProps} disabled />);
      expect(screen.getByRole("button")).toBeDisabled();
    });

    it("applies disabled styles", () => {
      render(<ToolbarButton {...defaultProps} disabled />);
      const button = screen.getByRole("button");
      expect(button).toHaveClass("text-gray-600");
      expect(button).toHaveClass("cursor-not-allowed");
    });
  });

  describe("tooltip", () => {
    it("wraps button in Tooltip component", () => {
      render(<ToolbarButton {...defaultProps} />);
      expect(screen.getByTestId("tooltip")).toBeInTheDocument();
    });

    it("passes tooltip text as content", () => {
      render(<ToolbarButton {...defaultProps} tooltip="Save document" />);
      expect(screen.getByTestId("tooltip")).toHaveAttribute(
        "data-content",
        "Save document"
      );
    });

    it("passes shortcut to Tooltip", () => {
      render(<ToolbarButton {...defaultProps} shortcut="Ctrl+S" />);
      expect(screen.getByTestId("tooltip")).toHaveAttribute(
        "data-shortcut",
        "Ctrl+S"
      );
    });

    it("does not pass shortcut when preview content is present", () => {
      render(
        <ToolbarButton
          {...defaultProps}
          shortcut="Ctrl+S"
          previewContent={<div>Preview</div>}
        />
      );
      // When previewContent is present, shortcut should be undefined
      expect(screen.getByTestId("tooltip")).not.toHaveAttribute(
        "data-shortcut",
        "Ctrl+S"
      );
    });
  });

  describe("preview content", () => {
    it("uses preview content instead of simple tooltip", () => {
      render(
        <ToolbarButton
          {...defaultProps}
          previewContent={<div data-testid="preview">Preview Content</div>}
        />
      );
      // When preview content is provided, data-content should be "preview" (not the tooltip string)
      expect(screen.getByTestId("tooltip")).toHaveAttribute(
        "data-content",
        "preview"
      );
    });
  });

  describe("active state", () => {
    it("applies active styling when active is true", () => {
      render(<ToolbarButton {...defaultProps} active />);
      const button = screen.getByRole("button");
      // Active state should not have default hover classes
      expect(button).not.toHaveClass("text-gray-400");
    });

    it("applies default styles when not active", () => {
      render(<ToolbarButton {...defaultProps} active={false} />);
      const button = screen.getByRole("button");
      expect(button).toHaveClass("text-gray-400");
    });
  });

  describe("active colors", () => {
    it("applies cyan active color styles", () => {
      render(<ToolbarButton {...defaultProps} active activeColor="cyan" />);
      const button = screen.getByRole("button");
      expect(button).toHaveClass("text-retro-cyan");
      expect(button).toHaveClass("bg-retro-cyan/20");
    });

    it("applies amber active color styles (default)", () => {
      render(<ToolbarButton {...defaultProps} active activeColor="amber" />);
      const button = screen.getByRole("button");
      expect(button).toHaveClass("text-retro-amber-text");
      expect(button).toHaveClass("bg-retro-amber/20");
    });

    it("applies pink active color styles", () => {
      render(<ToolbarButton {...defaultProps} active activeColor="pink" />);
      const button = screen.getByRole("button");
      expect(button).toHaveClass("text-retro-pink");
      expect(button).toHaveClass("bg-retro-pink/20");
    });

    it("defaults to amber when active with no color specified", () => {
      render(<ToolbarButton {...defaultProps} active />);
      const button = screen.getByRole("button");
      expect(button).toHaveClass("text-retro-amber-text");
      expect(button).toHaveClass("bg-retro-amber/20");
    });
  });

  describe("tooltip position", () => {
    it("defaults to left position", () => {
      render(<ToolbarButton {...defaultProps} />);
      expect(screen.getByTestId("tooltip")).toHaveAttribute(
        "data-position",
        "left"
      );
    });

    it("applies top position", () => {
      render(<ToolbarButton {...defaultProps} tooltipPosition="top" />);
      expect(screen.getByTestId("tooltip")).toHaveAttribute(
        "data-position",
        "top"
      );
    });

    it("applies right position", () => {
      render(<ToolbarButton {...defaultProps} tooltipPosition="right" />);
      expect(screen.getByTestId("tooltip")).toHaveAttribute(
        "data-position",
        "right"
      );
    });

    it("applies bottom position", () => {
      render(<ToolbarButton {...defaultProps} tooltipPosition="bottom" />);
      expect(screen.getByTestId("tooltip")).toHaveAttribute(
        "data-position",
        "bottom"
      );
    });

    it("applies left position explicitly", () => {
      render(<ToolbarButton {...defaultProps} tooltipPosition="left" />);
      expect(screen.getByTestId("tooltip")).toHaveAttribute(
        "data-position",
        "left"
      );
    });
  });

  describe("accessibility", () => {
    it("uses tooltip as aria-label by default", () => {
      render(<ToolbarButton {...defaultProps} tooltip="Save document" />);
      expect(screen.getByRole("button")).toHaveAttribute(
        "aria-label",
        "Save document"
      );
    });

    it("uses custom ariaLabel when provided", () => {
      render(
        <ToolbarButton
          {...defaultProps}
          tooltip="Save document"
          ariaLabel="Save current file"
        />
      );
      expect(screen.getByRole("button")).toHaveAttribute(
        "aria-label",
        "Save current file"
      );
    });

    it("sets aria-pressed to false when not active", () => {
      render(<ToolbarButton {...defaultProps} active={false} />);
      expect(screen.getByRole("button")).toHaveAttribute(
        "aria-pressed",
        "false"
      );
    });

    it("sets aria-pressed to true when active", () => {
      render(<ToolbarButton {...defaultProps} active />);
      expect(screen.getByRole("button")).toHaveAttribute("aria-pressed", "true");
    });
  });

  describe("base styles", () => {
    it("applies base padding and transition classes", () => {
      render(<ToolbarButton {...defaultProps} />);
      const button = screen.getByRole("button");
      expect(button).toHaveClass("p-2.5");
      expect(button).toHaveClass("rounded");
      expect(button).toHaveClass("transition-colors");
    });

    it("applies touch-target class for mobile accessibility", () => {
      render(<ToolbarButton {...defaultProps} />);
      expect(screen.getByRole("button")).toHaveClass("touch-target");
    });
  });
});
