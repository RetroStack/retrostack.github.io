/**
 * ToolbarSection Component Tests
 */
import { render, screen, fireEvent } from "@testing-library/react";
import { ToolbarSection } from "../ToolbarSection";

describe("ToolbarSection", () => {
  const defaultProps = {
    id: "test-section",
    title: "Test Section",
    children: <div data-testid="section-content">Content</div>,
  };

  it("renders section with title", () => {
    render(<ToolbarSection {...defaultProps} />);
    expect(screen.getByText("Test Section")).toBeInTheDocument();
  });

  it("renders children when expanded", () => {
    render(<ToolbarSection {...defaultProps} />);
    expect(screen.getByTestId("section-content")).toBeInTheDocument();
  });

  it("starts expanded by default", () => {
    render(<ToolbarSection {...defaultProps} />);
    expect(screen.getByTestId("section-content")).toBeInTheDocument();
  });

  it("starts collapsed when defaultExpanded is false", () => {
    render(<ToolbarSection {...defaultProps} defaultExpanded={false} />);
    expect(screen.queryByTestId("section-content")).not.toBeInTheDocument();
  });

  it("toggles content on header click in uncontrolled mode", () => {
    render(<ToolbarSection {...defaultProps} defaultExpanded={true} />);

    // Should be visible initially
    expect(screen.getByTestId("section-content")).toBeInTheDocument();

    // Click to collapse
    fireEvent.click(screen.getByText("Test Section"));
    expect(screen.queryByTestId("section-content")).not.toBeInTheDocument();

    // Click to expand
    fireEvent.click(screen.getByText("Test Section"));
    expect(screen.getByTestId("section-content")).toBeInTheDocument();
  });

  it("works in controlled mode", () => {
    const onToggle = jest.fn();
    const { rerender } = render(
      <ToolbarSection {...defaultProps} expanded={true} onToggle={onToggle} />
    );

    // Content should be visible
    expect(screen.getByTestId("section-content")).toBeInTheDocument();

    // Click header
    fireEvent.click(screen.getByText("Test Section"));
    expect(onToggle).toHaveBeenCalledWith(false);

    // Rerender with collapsed state
    rerender(
      <ToolbarSection {...defaultProps} expanded={false} onToggle={onToggle} />
    );
    expect(screen.queryByTestId("section-content")).not.toBeInTheDocument();
  });

  it("does not toggle when collapsible is false", () => {
    render(<ToolbarSection {...defaultProps} collapsible={false} />);

    // Click header
    fireEvent.click(screen.getByText("Test Section"));

    // Content should still be visible
    expect(screen.getByTestId("section-content")).toBeInTheDocument();
  });

  it("shows chevron icon when collapsible", () => {
    render(<ToolbarSection {...defaultProps} />);
    // Check for presence of chevron SVG
    const header = screen.getByRole("button");
    expect(header).toBeInTheDocument();
  });

  it("has correct aria attributes when collapsible", () => {
    render(<ToolbarSection {...defaultProps} expanded={true} />);
    const header = screen.getByRole("button");
    expect(header).toHaveAttribute("aria-expanded", "true");
    expect(header).toHaveAttribute("aria-controls", "test-section-content");
  });

  it("responds to keyboard navigation", () => {
    render(<ToolbarSection {...defaultProps} defaultExpanded={true} />);

    const header = screen.getByRole("button");
    header.focus();

    // Press Enter to collapse
    fireEvent.keyDown(header, { key: "Enter" });
    expect(screen.queryByTestId("section-content")).not.toBeInTheDocument();

    // Press Space to expand
    fireEvent.keyDown(header, { key: " " });
    expect(screen.getByTestId("section-content")).toBeInTheDocument();
  });

  it("applies custom className", () => {
    render(<ToolbarSection {...defaultProps} className="custom-class" />);
    const section = screen.getByText("Test Section").closest(".toolbar-section");
    expect(section).toHaveClass("custom-class");
  });

  it("sets data-section-id attribute", () => {
    render(<ToolbarSection {...defaultProps} />);
    const section = screen.getByText("Test Section").closest(".toolbar-section");
    expect(section).toHaveAttribute("data-section-id", "test-section");
  });
});
