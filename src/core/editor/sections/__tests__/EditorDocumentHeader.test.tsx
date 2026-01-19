/**
 * EditorDocumentHeader Component Tests
 *
 * Tests for the editor document header component which provides:
 * - Back navigation with optional unsaved changes warning
 * - Document name display with dirty indicator and read-only badge
 * - Flexible slots for editor-specific content
 */
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { EditorDocumentHeader } from "../EditorDocumentHeader";

// Mock next/navigation
const mockPush = jest.fn();
jest.mock("next/navigation", () => ({
  useRouter: () => ({
    push: mockPush,
  }),
}));

// Mock useFocusTrap used by ConfirmDialog
jest.mock("@/core/hooks/useFocusTrap", () => ({
  useFocusTrap: () => ({ current: null }),
}));

describe("EditorDocumentHeader", () => {
  const defaultProps = {
    documentName: "My Document",
    isDirty: false,
  };

  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe("Rendering", () => {
    it("renders the header element", () => {
      render(<EditorDocumentHeader {...defaultProps} />);
      expect(screen.getByTestId("editor-document-header")).toBeInTheDocument();
    });

    it("renders document name", () => {
      render(<EditorDocumentHeader {...defaultProps} documentName="Test Document" />);
      expect(screen.getByText("Test Document")).toBeInTheDocument();
    });

    it("renders document name with title attribute for truncated text", () => {
      render(<EditorDocumentHeader {...defaultProps} documentName="Very Long Document Name" />);
      const nameElement = screen.getByText("Very Long Document Name");
      expect(nameElement).toHaveAttribute("title", "Very Long Document Name");
    });

    it("applies custom className", () => {
      render(<EditorDocumentHeader {...defaultProps} className="custom-class" />);
      expect(screen.getByTestId("editor-document-header")).toHaveClass("custom-class");
    });
  });

  describe("Back Button", () => {
    it("shows back button when backPath is provided", () => {
      render(<EditorDocumentHeader {...defaultProps} backPath="/library" />);
      expect(screen.getByRole("button", { name: /back.*return to previous page/i })).toBeInTheDocument();
    });

    it("shows back button when onBack is provided", () => {
      const onBack = jest.fn();
      render(<EditorDocumentHeader {...defaultProps} onBack={onBack} />);
      expect(screen.getByRole("button", { name: /back.*return to previous page/i })).toBeInTheDocument();
    });

    it("does not show back button when neither backPath nor onBack is provided", () => {
      render(<EditorDocumentHeader {...defaultProps} />);
      expect(screen.queryByRole("button", { name: /return to previous page/i })).not.toBeInTheDocument();
    });

    it("uses custom back label", () => {
      render(<EditorDocumentHeader {...defaultProps} backPath="/library" backLabel="Library" />);
      expect(screen.getByRole("button", { name: /library.*return to previous page/i })).toBeInTheDocument();
    });

    it("uses default back label when not specified", () => {
      render(<EditorDocumentHeader {...defaultProps} backPath="/library" />);
      expect(screen.getByRole("button", { name: /back.*return to previous page/i })).toBeInTheDocument();
    });
  });

  describe("Back Navigation - Not Dirty", () => {
    it("calls onBack directly when not dirty", async () => {
      const onBack = jest.fn();
      render(<EditorDocumentHeader {...defaultProps} isDirty={false} onBack={onBack} />);

      await userEvent.click(screen.getByRole("button", { name: /return to previous page/i }));
      expect(onBack).toHaveBeenCalledTimes(1);
    });

    it("navigates to backPath when not dirty and no onBack", async () => {
      render(<EditorDocumentHeader {...defaultProps} isDirty={false} backPath="/library" />);

      await userEvent.click(screen.getByRole("button", { name: /return to previous page/i }));
      expect(mockPush).toHaveBeenCalledWith("/library");
    });

    it("prefers onBack over backPath when both provided and not dirty", async () => {
      const onBack = jest.fn();
      render(
        <EditorDocumentHeader {...defaultProps} isDirty={false} onBack={onBack} backPath="/library" />
      );

      await userEvent.click(screen.getByRole("button", { name: /return to previous page/i }));
      expect(onBack).toHaveBeenCalledTimes(1);
      expect(mockPush).not.toHaveBeenCalled();
    });
  });

  describe("Unsaved Warning Dialog", () => {
    it("shows dialog when dirty and showUnsavedWarning is true", async () => {
      render(
        <EditorDocumentHeader {...defaultProps} isDirty={true} showUnsavedWarning={true} backPath="/library" />
      );

      await userEvent.click(screen.getByRole("button", { name: /return to previous page/i }));
      expect(screen.getByRole("alertdialog")).toBeInTheDocument();
    });

    it("shows dialog by default when dirty (showUnsavedWarning defaults to true)", async () => {
      render(<EditorDocumentHeader {...defaultProps} isDirty={true} backPath="/library" />);

      await userEvent.click(screen.getByRole("button", { name: /return to previous page/i }));
      expect(screen.getByRole("alertdialog")).toBeInTheDocument();
    });

    it("does not show dialog when dirty but showUnsavedWarning is false", async () => {
      render(
        <EditorDocumentHeader {...defaultProps} isDirty={true} showUnsavedWarning={false} backPath="/library" />
      );

      await userEvent.click(screen.getByRole("button", { name: /return to previous page/i }));
      expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
      expect(mockPush).toHaveBeenCalledWith("/library");
    });

    it("shows default warning title and message", async () => {
      render(<EditorDocumentHeader {...defaultProps} isDirty={true} backPath="/library" />);

      await userEvent.click(screen.getByRole("button", { name: /return to previous page/i }));
      expect(screen.getByText("Unsaved Changes")).toBeInTheDocument();
      expect(
        screen.getByText(
          "You have unsaved changes. Are you sure you want to leave? Your changes will be lost."
        )
      ).toBeInTheDocument();
    });

    it("shows custom warning title", async () => {
      render(
        <EditorDocumentHeader
          {...defaultProps}
          isDirty={true}
          backPath="/library"
          unsavedWarningTitle="Discard Changes?"
        />
      );

      await userEvent.click(screen.getByRole("button", { name: /return to previous page/i }));
      expect(screen.getByText("Discard Changes?")).toBeInTheDocument();
    });

    it("shows custom warning message", async () => {
      render(
        <EditorDocumentHeader
          {...defaultProps}
          isDirty={true}
          backPath="/library"
          unsavedWarningMessage="Your edits will be lost forever."
        />
      );

      await userEvent.click(screen.getByRole("button", { name: /return to previous page/i }));
      expect(screen.getByText("Your edits will be lost forever.")).toBeInTheDocument();
    });

    it("shows both custom title and message", async () => {
      render(
        <EditorDocumentHeader
          {...defaultProps}
          isDirty={true}
          backPath="/library"
          unsavedWarningTitle="Exit Without Saving?"
          unsavedWarningMessage="All modifications will be discarded."
        />
      );

      await userEvent.click(screen.getByRole("button", { name: /return to previous page/i }));
      expect(screen.getByText("Exit Without Saving?")).toBeInTheDocument();
      expect(screen.getByText("All modifications will be discarded.")).toBeInTheDocument();
    });

    it("shows Leave and Stay buttons in dialog", async () => {
      render(<EditorDocumentHeader {...defaultProps} isDirty={true} backPath="/library" />);

      await userEvent.click(screen.getByRole("button", { name: /return to previous page/i }));
      expect(screen.getByRole("button", { name: "Leave" })).toBeInTheDocument();
      expect(screen.getByRole("button", { name: "Stay" })).toBeInTheDocument();
    });
  });

  describe("Confirm Leave", () => {
    it("calls onUnsavedConfirm and onBack when leave is confirmed", async () => {
      const onBack = jest.fn();
      const onUnsavedConfirm = jest.fn();
      render(
        <EditorDocumentHeader
          {...defaultProps}
          isDirty={true}
          onBack={onBack}
          onUnsavedConfirm={onUnsavedConfirm}
        />
      );

      await userEvent.click(screen.getByRole("button", { name: /return to previous page/i }));
      await userEvent.click(screen.getByRole("button", { name: "Leave" }));

      expect(onUnsavedConfirm).toHaveBeenCalledTimes(1);
      expect(onBack).toHaveBeenCalledTimes(1);
    });

    it("navigates to backPath when leave is confirmed and no onBack", async () => {
      const onUnsavedConfirm = jest.fn();
      render(
        <EditorDocumentHeader
          {...defaultProps}
          isDirty={true}
          backPath="/library"
          onUnsavedConfirm={onUnsavedConfirm}
        />
      );

      await userEvent.click(screen.getByRole("button", { name: /return to previous page/i }));
      await userEvent.click(screen.getByRole("button", { name: "Leave" }));

      expect(onUnsavedConfirm).toHaveBeenCalledTimes(1);
      expect(mockPush).toHaveBeenCalledWith("/library");
    });

    it("prefers onBack over backPath when confirming leave", async () => {
      const onBack = jest.fn();
      render(
        <EditorDocumentHeader {...defaultProps} isDirty={true} onBack={onBack} backPath="/library" />
      );

      await userEvent.click(screen.getByRole("button", { name: /return to previous page/i }));
      await userEvent.click(screen.getByRole("button", { name: "Leave" }));

      expect(onBack).toHaveBeenCalledTimes(1);
      expect(mockPush).not.toHaveBeenCalled();
    });

    it("closes dialog after confirming leave", async () => {
      render(<EditorDocumentHeader {...defaultProps} isDirty={true} backPath="/library" />);

      await userEvent.click(screen.getByRole("button", { name: /return to previous page/i }));
      expect(screen.getByRole("alertdialog")).toBeInTheDocument();

      await userEvent.click(screen.getByRole("button", { name: "Leave" }));
      expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
    });

    it("works without onUnsavedConfirm callback", async () => {
      render(<EditorDocumentHeader {...defaultProps} isDirty={true} backPath="/library" />);

      await userEvent.click(screen.getByRole("button", { name: /return to previous page/i }));
      await userEvent.click(screen.getByRole("button", { name: "Leave" }));

      expect(mockPush).toHaveBeenCalledWith("/library");
    });
  });

  describe("Cancel Leave", () => {
    it("closes dialog and stays on page when cancel is clicked", async () => {
      const onBack = jest.fn();
      render(<EditorDocumentHeader {...defaultProps} isDirty={true} onBack={onBack} />);

      await userEvent.click(screen.getByRole("button", { name: /return to previous page/i }));
      expect(screen.getByRole("alertdialog")).toBeInTheDocument();

      await userEvent.click(screen.getByRole("button", { name: "Stay" }));

      expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
      expect(onBack).not.toHaveBeenCalled();
      expect(mockPush).not.toHaveBeenCalled();
    });

    it("does not call onUnsavedConfirm when cancel is clicked", async () => {
      const onUnsavedConfirm = jest.fn();
      render(
        <EditorDocumentHeader
          {...defaultProps}
          isDirty={true}
          backPath="/library"
          onUnsavedConfirm={onUnsavedConfirm}
        />
      );

      await userEvent.click(screen.getByRole("button", { name: /return to previous page/i }));
      await userEvent.click(screen.getByRole("button", { name: "Stay" }));

      expect(onUnsavedConfirm).not.toHaveBeenCalled();
    });
  });

  describe("Dirty Indicator", () => {
    it("shows dirty indicator when isDirty is true", () => {
      render(<EditorDocumentHeader {...defaultProps} isDirty={true} />);
      expect(screen.getByTitle("Unsaved changes")).toBeInTheDocument();
    });

    it("does not show dirty indicator when isDirty is false", () => {
      render(<EditorDocumentHeader {...defaultProps} isDirty={false} />);
      expect(screen.queryByTitle("Unsaved changes")).not.toBeInTheDocument();
    });
  });

  describe("Read-Only Badge", () => {
    it("shows read-only badge when isReadOnly is true", () => {
      render(<EditorDocumentHeader {...defaultProps} isReadOnly={true} />);
      expect(screen.getByText("Read-only")).toBeInTheDocument();
    });

    it("does not show read-only badge when isReadOnly is false", () => {
      render(<EditorDocumentHeader {...defaultProps} isReadOnly={false} />);
      expect(screen.queryByText("Read-only")).not.toBeInTheDocument();
    });

    it("does not show read-only badge by default", () => {
      render(<EditorDocumentHeader {...defaultProps} />);
      expect(screen.queryByText("Read-only")).not.toBeInTheDocument();
    });

    it("shows custom read-only label", () => {
      render(
        <EditorDocumentHeader {...defaultProps} isReadOnly={true} readOnlyLabel="Built-in" />
      );
      expect(screen.getByText("Built-in")).toBeInTheDocument();
    });

    it("shows custom read-only tooltip", () => {
      render(
        <EditorDocumentHeader
          {...defaultProps}
          isReadOnly={true}
          readOnlyTooltip="This is a system character set"
        />
      );
      const badge = screen.getByText("Read-only");
      expect(badge).toHaveAttribute("title", "This is a system character set");
    });
  });

  describe("Info Slot", () => {
    it("renders info slot content", () => {
      render(
        <EditorDocumentHeader
          {...defaultProps}
          infoSlot={<span data-testid="info-slot">Char 64/256</span>}
        />
      );
      expect(screen.getByTestId("info-slot")).toBeInTheDocument();
      expect(screen.getByText("Char 64/256")).toBeInTheDocument();
    });

    it("renders divider when info slot is provided", () => {
      const { container } = render(
        <EditorDocumentHeader
          {...defaultProps}
          infoSlot={<span>Info Content</span>}
        />
      );
      // Check for divider element (w-px h-4)
      const divider = container.querySelector(".w-px.h-4");
      expect(divider).toBeInTheDocument();
    });

    it("does not render divider when info slot is not provided", () => {
      const { container } = render(<EditorDocumentHeader {...defaultProps} />);
      const divider = container.querySelector(".w-px.h-4");
      expect(divider).not.toBeInTheDocument();
    });
  });

  describe("Viewport Controls Slot", () => {
    it("renders viewport controls slot content", () => {
      render(
        <EditorDocumentHeader
          {...defaultProps}
          viewportControlsSlot={<button data-testid="zoom-in">Zoom In</button>}
        />
      );
      expect(screen.getByTestId("zoom-in")).toBeInTheDocument();
    });

    it("renders multiple viewport controls", () => {
      render(
        <EditorDocumentHeader
          {...defaultProps}
          viewportControlsSlot={
            <>
              <button data-testid="zoom-out">Zoom Out</button>
              <button data-testid="zoom-in">Zoom In</button>
            </>
          }
        />
      );
      expect(screen.getByTestId("zoom-out")).toBeInTheDocument();
      expect(screen.getByTestId("zoom-in")).toBeInTheDocument();
    });

    it("does not render viewport controls container when slot is not provided", () => {
      const { container } = render(<EditorDocumentHeader {...defaultProps} />);
      // The viewport controls slot is wrapped in a div with flex items-center gap-2
      // When not provided, it should not render at all
      const header = screen.getByTestId("editor-document-header");
      // Last child should be the spacer div when no viewport controls
      const children = Array.from(header.children);
      const lastChild = children[children.length - 1];
      expect(lastChild).toHaveClass("flex-1"); // The spacer
    });
  });

  describe("Combined Scenarios", () => {
    it("renders all elements together", () => {
      render(
        <EditorDocumentHeader
          documentName="Character Set Alpha"
          isDirty={true}
          isReadOnly={true}
          backPath="/library"
          backLabel="Library"
          infoSlot={<span data-testid="char-info">Char 128/256</span>}
          viewportControlsSlot={<button data-testid="zoom">Zoom</button>}
        />
      );

      expect(screen.getByRole("button", { name: /library.*return to previous page/i })).toBeInTheDocument();
      expect(screen.getByText("Character Set Alpha")).toBeInTheDocument();
      expect(screen.getByText("Read-only")).toBeInTheDocument();
      expect(screen.getByTitle("Unsaved changes")).toBeInTheDocument();
      expect(screen.getByTestId("char-info")).toBeInTheDocument();
      expect(screen.getByTestId("zoom")).toBeInTheDocument();
    });

    it("handles dirty with read-only (shows both indicators)", () => {
      render(
        <EditorDocumentHeader {...defaultProps} isDirty={true} isReadOnly={true} />
      );
      expect(screen.getByText("Read-only")).toBeInTheDocument();
      expect(screen.getByTitle("Unsaved changes")).toBeInTheDocument();
    });
  });

  describe("Edge Cases", () => {
    it("handles empty document name", () => {
      render(<EditorDocumentHeader {...defaultProps} documentName="" />);
      expect(screen.getByTestId("editor-document-header")).toBeInTheDocument();
    });

    it("handles long document name", () => {
      const longName = "This is a very long document name that should be truncated in the UI";
      render(<EditorDocumentHeader {...defaultProps} documentName={longName} />);
      const nameElement = screen.getByText(longName);
      expect(nameElement).toHaveClass("truncate");
      expect(nameElement).toHaveAttribute("title", longName);
    });

    it("handles special characters in document name", () => {
      const specialName = "My <Document> & 'Test' \"File\"";
      render(<EditorDocumentHeader {...defaultProps} documentName={specialName} />);
      expect(screen.getByText(specialName)).toBeInTheDocument();
    });

    it("handles rapid back button clicks with dirty state", async () => {
      const onBack = jest.fn();
      render(<EditorDocumentHeader {...defaultProps} isDirty={true} onBack={onBack} />);

      const backButton = screen.getByRole("button", { name: /return to previous page/i });
      await userEvent.click(backButton);
      await userEvent.click(backButton);
      await userEvent.click(backButton);

      // Dialog should be shown only once
      expect(screen.getAllByRole("alertdialog")).toHaveLength(1);
      expect(onBack).not.toHaveBeenCalled();
    });
  });
});
