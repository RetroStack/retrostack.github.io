/**
 * DirtyIndicator Component Tests
 */
import { render, screen } from "@testing-library/react";
import { DirtyIndicator } from "../DirtyIndicator";

describe("DirtyIndicator", () => {
  it("renders nothing when not dirty", () => {
    const { container } = render(<DirtyIndicator isDirty={false} />);
    expect(container.firstChild).toBeNull();
  });

  it("renders indicator when dirty", () => {
    render(<DirtyIndicator isDirty={true} />);
    expect(screen.getByTitle("Unsaved changes")).toBeInTheDocument();
  });

  it("shows label on large screens by default", () => {
    render(<DirtyIndicator isDirty={true} />);
    expect(screen.getByText("Unsaved")).toBeInTheDocument();
  });

  it("hides label when showLabel is false", () => {
    render(<DirtyIndicator isDirty={true} showLabel={false} />);
    expect(screen.queryByText("Unsaved")).not.toBeInTheDocument();
  });

  it("shows pulsing dot when dirty", () => {
    render(<DirtyIndicator isDirty={true} />);
    const indicator = screen.getByTitle("Unsaved changes");
    // Check for the pulsing dot element structure
    const dots = indicator.querySelectorAll(".rounded-full");
    expect(dots.length).toBeGreaterThan(0);
  });

  it("applies custom className", () => {
    render(<DirtyIndicator isDirty={true} className="custom-class" />);
    const indicator = screen.getByTitle("Unsaved changes");
    expect(indicator).toHaveClass("custom-class");
  });
});
