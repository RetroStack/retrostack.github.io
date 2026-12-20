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

  describe("Back, with unsaved changes", () => {
    // Below 1024px this header is the editor's only way out, and it left
    // without a word. The large header asked; its question never got here.
    it("asks before leaving, and leaves nothing behind when the answer is Stay", () => {
      const onBack = jest.fn();
      const onUnsavedConfirm = jest.fn();
      render(<SmallScreenEditorHeader documentName="Test" isDirty onBack={onBack} onUnsavedConfirm={onUnsavedConfirm} />);

      fireEvent.click(screen.getByLabelText("Go back"));

      const question = screen.getByRole("alertdialog");
      expect(question).toHaveTextContent("Unsaved Changes");
      expect(onBack).not.toHaveBeenCalled();

      fireEvent.click(screen.getByRole("button", { name: "Stay" }));
      expect(screen.queryByRole("alertdialog")).toBeNull();
      expect(onBack).not.toHaveBeenCalled();
      expect(onUnsavedConfirm).not.toHaveBeenCalled();
    });

    it("leaves once confirmed, having told the page first", () => {
      const order: string[] = [];
      render(
        <SmallScreenEditorHeader
          documentName="Test"
          isDirty
          onBack={() => order.push("back")}
          onUnsavedConfirm={() => order.push("confirmed")}
        />,
      );

      fireEvent.click(screen.getByLabelText("Go back"));
      fireEvent.click(screen.getByRole("button", { name: "Leave" }));

      expect(order).toEqual(["confirmed", "back"]);
      expect(screen.queryByRole("alertdialog")).toBeNull();
    });

    it("goes where Back goes without one: to the path, or back in history", () => {
      const { unmount } = render(<SmallScreenEditorHeader documentName="Test" isDirty backPath="/library" />);
      fireEvent.click(screen.getByLabelText("Go back"));
      fireEvent.click(screen.getByRole("button", { name: "Leave" }));
      expect(mockPush).toHaveBeenCalledWith("/library");
      unmount();

      render(<SmallScreenEditorHeader documentName="Test" isDirty />);
      fireEvent.click(screen.getByLabelText("Go back"));
      fireEvent.click(screen.getByRole("button", { name: "Leave" }));
      expect(mockBack).toHaveBeenCalledTimes(1);
    });

    it("asks in the page's own words when it gives them", () => {
      render(
        <SmallScreenEditorHeader
          documentName="Test"
          isDirty
          backPath="/library"
          unsavedWarningTitle="Leave the editor?"
          unsavedWarningMessage="Your changes are kept in the document."
        />,
      );

      fireEvent.click(screen.getByLabelText("Go back"));

      expect(screen.getByRole("alertdialog")).toHaveTextContent("Leave the editor?");
      expect(screen.getByRole("alertdialog")).toHaveTextContent("Your changes are kept in the document.");
    });

    it("does not ask with nothing unsaved, or when the page turned the question off", () => {
      const onBack = jest.fn();
      const { rerender } = render(<SmallScreenEditorHeader documentName="Test" onBack={onBack} />);
      fireEvent.click(screen.getByLabelText("Go back"));
      expect(onBack).toHaveBeenCalledTimes(1);

      rerender(<SmallScreenEditorHeader documentName="Test" isDirty showUnsavedWarning={false} onBack={onBack} />);
      fireEvent.click(screen.getByLabelText("Go back"));
      expect(onBack).toHaveBeenCalledTimes(2);
      expect(screen.queryByRole("alertdialog")).toBeNull();
    });
  });
});
