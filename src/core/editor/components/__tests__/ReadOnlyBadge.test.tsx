/**
 * ReadOnlyBadge Component Tests
 */
import { render, screen } from "@testing-library/react";
import { ReadOnlyBadge } from "../ReadOnlyBadge";

describe("ReadOnlyBadge", () => {
  it("renders with default label", () => {
    render(<ReadOnlyBadge />);
    expect(screen.getByText("Read-only")).toBeInTheDocument();
  });

  it("renders with custom label", () => {
    render(<ReadOnlyBadge label="Built-in" />);
    expect(screen.getByText("Built-in")).toBeInTheDocument();
  });

  it("shows default tooltip", () => {
    render(<ReadOnlyBadge />);
    const badge = screen.getByText("Read-only");
    expect(badge).toHaveAttribute(
      "title",
      "This item is read-only. Use 'Save As' to create an editable copy."
    );
  });

  it("shows custom tooltip", () => {
    render(<ReadOnlyBadge tooltip="Custom tooltip text" />);
    const badge = screen.getByText("Read-only");
    expect(badge).toHaveAttribute("title", "Custom tooltip text");
  });

  it("applies custom className", () => {
    render(<ReadOnlyBadge className="custom-class" />);
    const badge = screen.getByText("Read-only");
    expect(badge).toHaveClass("custom-class");
  });

  it("has correct styling classes", () => {
    render(<ReadOnlyBadge />);
    const badge = screen.getByText("Read-only");
    expect(badge).toHaveClass("bg-retro-amber/20");
    // The weight of amber made to be read on its own tint: the accent itself is 2:1 there in the light theme.
    expect(badge).toHaveClass("text-retro-amber-text");
    expect(badge).not.toHaveClass("text-retro-amber");
    expect(badge).toHaveClass("border-retro-amber/30");
  });
});
