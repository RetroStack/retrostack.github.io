/**
 * Tests for SmallScreenEditorHeader component
 */
import { render, screen, fireEvent } from "@testing-library/react";
import { SmallScreenEditorHeader } from "../SmallScreenEditorHeader";

// Mock next/navigation
const mockPush = jest.fn();
const mockBack = jest.fn();
jest.mock("next/navigation", () => ({
  useRouter: () => ({
    push: mockPush,
    back: mockBack,
  }),
}));

describe("SmallScreenEditorHeader", () => {
  beforeEach(() => {
    mockPush.mockClear();
    mockBack.mockClear();
  });

  it("should render document name", () => {
    render(<SmallScreenEditorHeader documentName="Test Document" />);
    expect(screen.getByText("Test Document")).toBeInTheDocument();
  });

  it("should render back button", () => {
    render(<SmallScreenEditorHeader documentName="Test" />);
    expect(screen.getByLabelText("Go back")).toBeInTheDocument();
  });

  it("should call onBack when back button clicked", () => {
    const onBack = jest.fn();
    render(<SmallScreenEditorHeader documentName="Test" onBack={onBack} />);
    fireEvent.click(screen.getByLabelText("Go back"));
    expect(onBack).toHaveBeenCalled();
  });

  it("should navigate to backPath when no onBack provided", () => {
    render(<SmallScreenEditorHeader documentName="Test" backPath="/library" />);
    fireEvent.click(screen.getByLabelText("Go back"));
    expect(mockPush).toHaveBeenCalledWith("/library");
  });

  it("should call router.back when no backPath or onBack", () => {
    render(<SmallScreenEditorHeader documentName="Test" />);
    fireEvent.click(screen.getByLabelText("Go back"));
    expect(mockBack).toHaveBeenCalled();
  });

  it("should show dirty indicator when isDirty is true", () => {
    render(
      <SmallScreenEditorHeader documentName="Test" isDirty={true} />
    );
    // DirtyIndicator has title="Unsaved changes"
    expect(screen.getByTitle("Unsaved changes")).toBeInTheDocument();
  });

  it("should not show dirty indicator when isDirty is false", () => {
    render(<SmallScreenEditorHeader documentName="Test" isDirty={false} />);
    expect(screen.queryByTitle("Unsaved changes")).not.toBeInTheDocument();
  });

  it("should show read-only badge when isReadOnly is true", () => {
    render(<SmallScreenEditorHeader documentName="Test" isReadOnly={true} />);
    // ReadOnlyBadge has default label "Read-only"
    expect(screen.getByText("Read-only")).toBeInTheDocument();
  });

  it("should not show dirty indicator when read-only", () => {
    render(
      <SmallScreenEditorHeader documentName="Test" isDirty={true} isReadOnly={true} />
    );
    expect(screen.queryByTitle("Unsaved changes")).not.toBeInTheDocument();
  });

  it("should truncate long document names", () => {
    const longName = "This is a very long document name that should be truncated";
    render(<SmallScreenEditorHeader documentName={longName} />);
    const heading = screen.getByRole("heading", { level: 1 });
    expect(heading).toHaveClass("truncate");
    expect(heading).toHaveAttribute("title", longName);
  });
});
