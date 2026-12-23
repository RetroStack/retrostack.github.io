import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ConfirmDialog } from "../ConfirmDialog";

// Mock the useFocusTrap hook to avoid focus trap complexity in tests
jest.mock("@/core/hooks/useFocusTrap", () => ({
  useFocusTrap: () => ({ current: null }),
}));

describe("ConfirmDialog", () => {
  const defaultProps = {
    isOpen: true,
    title: "Delete Item",
    message: "Are you sure you want to delete this item?",
    onConfirm: jest.fn(),
    onCancel: jest.fn(),
  };

  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe("Rendering", () => {
    it("renders when isOpen is true", () => {
      render(<ConfirmDialog {...defaultProps} />);
      expect(screen.getByRole("alertdialog")).toBeInTheDocument();
    });

    it("does not render when isOpen is false", () => {
      render(<ConfirmDialog {...defaultProps} isOpen={false} />);
      expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
    });

    it("displays title correctly", () => {
      render(<ConfirmDialog {...defaultProps} />);
      expect(screen.getByText("Delete Item")).toBeInTheDocument();
    });

    it("displays message correctly", () => {
      render(<ConfirmDialog {...defaultProps} />);
      expect(screen.getByText("Are you sure you want to delete this item?")).toBeInTheDocument();
    });

    it("displays optional details when provided", () => {
      render(
        <ConfirmDialog
          {...defaultProps}
          details="This action cannot be undone. All associated data will be permanently removed."
        />,
      );
      expect(
        screen.getByText("This action cannot be undone. All associated data will be permanently removed."),
      ).toBeInTheDocument();
    });

    it("renders details as React node", () => {
      render(
        <ConfirmDialog {...defaultProps} details={<span data-testid="custom-details">Custom details content</span>} />,
      );
      expect(screen.getByTestId("custom-details")).toBeInTheDocument();
    });

    it("does not render details section when not provided", () => {
      const { container } = render(<ConfirmDialog {...defaultProps} />);
      // Check that there's no details div (which has text-xs text-gray-400 classes)
      const detailsDiv = container.querySelector(".text-xs.text-gray-400");
      expect(detailsDiv).not.toBeInTheDocument();
    });
  });

  describe("Button Labels", () => {
    it("uses default button labels", () => {
      render(<ConfirmDialog {...defaultProps} />);
      expect(screen.getByRole("button", { name: "Confirm" })).toBeInTheDocument();
      expect(screen.getByRole("button", { name: "Cancel" })).toBeInTheDocument();
    });

    it("uses custom confirm label", () => {
      render(<ConfirmDialog {...defaultProps} confirmLabel="Delete Forever" />);
      expect(screen.getByRole("button", { name: "Delete Forever" })).toBeInTheDocument();
    });

    it("uses custom cancel label", () => {
      render(<ConfirmDialog {...defaultProps} cancelLabel="Keep Item" />);
      expect(screen.getByRole("button", { name: "Keep Item" })).toBeInTheDocument();
    });

    it("uses both custom labels together", () => {
      render(<ConfirmDialog {...defaultProps} confirmLabel="Yes, Delete" cancelLabel="No, Keep" />);
      expect(screen.getByRole("button", { name: "Yes, Delete" })).toBeInTheDocument();
      expect(screen.getByRole("button", { name: "No, Keep" })).toBeInTheDocument();
    });
  });

  describe("Interactions", () => {
    it("calls onConfirm when confirm button is clicked", async () => {
      const handleConfirm = jest.fn();
      render(<ConfirmDialog {...defaultProps} onConfirm={handleConfirm} />);

      await userEvent.click(screen.getByRole("button", { name: "Confirm" }));
      expect(handleConfirm).toHaveBeenCalledTimes(1);
    });

    it("calls onCancel when cancel button is clicked", async () => {
      const handleCancel = jest.fn();
      render(<ConfirmDialog {...defaultProps} onCancel={handleCancel} />);

      await userEvent.click(screen.getByRole("button", { name: "Cancel" }));
      expect(handleCancel).toHaveBeenCalledTimes(1);
    });

    it("calls onCancel when backdrop is clicked", async () => {
      const handleCancel = jest.fn();
      render(<ConfirmDialog {...defaultProps} onCancel={handleCancel} />);

      // The backdrop is the element with aria-hidden="true"
      const backdrop = screen.getByRole("alertdialog").parentElement?.querySelector('[aria-hidden="true"]');
      expect(backdrop).toBeInTheDocument();

      await userEvent.click(backdrop!);
      expect(handleCancel).toHaveBeenCalledTimes(1);
    });

    it("calls onCancel when Escape key is pressed", async () => {
      const handleCancel = jest.fn();
      render(<ConfirmDialog {...defaultProps} onCancel={handleCancel} />);

      await userEvent.keyboard("{Escape}");
      expect(handleCancel).toHaveBeenCalledTimes(1);
    });

    it("calls onDismiss instead, when given one, for Escape and the backdrop but not for the cancel button", async () => {
      const onDismiss = jest.fn();
      const onCancel = jest.fn();
      render(<ConfirmDialog {...defaultProps} onCancel={onCancel} onDismiss={onDismiss} />);

      await userEvent.keyboard("{Escape}");
      await userEvent.click(screen.getByRole("alertdialog").parentElement!.firstElementChild!);
      expect(onDismiss).toHaveBeenCalledTimes(2);
      expect(onCancel).not.toHaveBeenCalled();

      await userEvent.click(screen.getByRole("button", { name: "Cancel" }));
      expect(onCancel).toHaveBeenCalledTimes(1);
    });

    it("does not call onCancel when other keys are pressed", async () => {
      const handleCancel = jest.fn();
      render(<ConfirmDialog {...defaultProps} onCancel={handleCancel} />);

      await userEvent.keyboard("{Enter}");
      await userEvent.keyboard("a");
      expect(handleCancel).not.toHaveBeenCalled();
    });

    it("does not respond to Escape when dialog is closed", async () => {
      const handleCancel = jest.fn();
      render(<ConfirmDialog {...defaultProps} isOpen={false} onCancel={handleCancel} />);

      await userEvent.keyboard("{Escape}");
      expect(handleCancel).not.toHaveBeenCalled();
    });
  });

  describe("Variants", () => {
    it("applies info variant styles by default", () => {
      render(<ConfirmDialog {...defaultProps} />);
      const confirmButton = screen.getByRole("button", { name: "Confirm" });
      expect(confirmButton).toHaveClass("bg-retro-cyan/20");
      expect(confirmButton).toHaveClass("border-retro-cyan");
      expect(confirmButton).toHaveClass("text-retro-cyan");
    });

    it("applies danger variant styles", () => {
      render(<ConfirmDialog {...defaultProps} variant="danger" />);
      const confirmButton = screen.getByRole("button", { name: "Confirm" });
      // The status colour, which each theme sets: red-400 has no light value and measured 2.6:1 there.
      expect(confirmButton).toHaveClass("bg-status-error/15");
      expect(confirmButton).toHaveClass("border-status-error");
      expect(confirmButton).toHaveClass("text-status-error");
      expect(confirmButton.className).not.toMatch(/red-\d00/);
    });

    it("applies warning variant styles", () => {
      render(<ConfirmDialog {...defaultProps} variant="warning" />);
      const confirmButton = screen.getByRole("button", { name: "Confirm" });
      expect(confirmButton).toHaveClass("bg-status-warn/15");
      expect(confirmButton).toHaveClass("border-status-warn");
      expect(confirmButton).toHaveClass("text-status-warn");
    });

    it("applies info variant styles explicitly", () => {
      render(<ConfirmDialog {...defaultProps} variant="info" />);
      const confirmButton = screen.getByRole("button", { name: "Confirm" });
      expect(confirmButton).toHaveClass("bg-retro-cyan/20");
      expect(confirmButton).toHaveClass("border-retro-cyan");
      expect(confirmButton).toHaveClass("text-retro-cyan");
    });
  });

  describe("Accessibility", () => {
    it("has correct alertdialog role", () => {
      render(<ConfirmDialog {...defaultProps} />);
      expect(screen.getByRole("alertdialog")).toBeInTheDocument();
    });

    it("has aria-modal attribute", () => {
      render(<ConfirmDialog {...defaultProps} />);
      expect(screen.getByRole("alertdialog")).toHaveAttribute("aria-modal", "true");
    });

    it("has aria-labelledby pointing to title", () => {
      render(<ConfirmDialog {...defaultProps} />);
      const dialog = screen.getByRole("alertdialog");
      expect(dialog).toHaveAttribute("aria-labelledby", "confirm-dialog-title");
      expect(document.getElementById("confirm-dialog-title")).toHaveTextContent("Delete Item");
    });

    it("has aria-describedby pointing to message", () => {
      render(<ConfirmDialog {...defaultProps} />);
      const dialog = screen.getByRole("alertdialog");
      expect(dialog).toHaveAttribute("aria-describedby", "confirm-dialog-message");
      expect(document.getElementById("confirm-dialog-message")).toHaveTextContent(
        "Are you sure you want to delete this item?",
      );
    });

    it("backdrop has aria-hidden attribute", () => {
      render(<ConfirmDialog {...defaultProps} />);
      const backdrop = screen.getByRole("alertdialog").parentElement?.querySelector('[aria-hidden="true"]');
      expect(backdrop).toBeInTheDocument();
    });
  });

  describe("Dialog Structure", () => {
    it("renders two buttons", () => {
      render(<ConfirmDialog {...defaultProps} />);
      const buttons = screen.getAllByRole("button");
      expect(buttons).toHaveLength(2);
    });

    it("renders cancel button before confirm button in DOM", () => {
      render(<ConfirmDialog {...defaultProps} />);
      const buttons = screen.getAllByRole("button");
      expect(buttons[0]).toHaveTextContent("Cancel");
      expect(buttons[1]).toHaveTextContent("Confirm");
    });
  });

  describe("A third choice", () => {
    // "Save", "Don't Save", "Cancel": leaving unsaved work is not a yes-or-no question.
    const threeWay = { ...defaultProps, confirmLabel: "Save", secondaryLabel: "Don't Save" };

    it("shows it between cancel and confirm", () => {
      render(<ConfirmDialog {...threeWay} onSecondary={jest.fn()} />);
      expect(screen.getAllByRole("button").map((button) => button.textContent)).toEqual(["Cancel", "Don't Save", "Save"]);
    });

    it("calls only its own handler", async () => {
      const onSecondary = jest.fn();
      render(<ConfirmDialog {...threeWay} onSecondary={onSecondary} />);

      await userEvent.setup().click(screen.getByRole("button", { name: "Don't Save" }));

      expect(onSecondary).toHaveBeenCalledTimes(1);
      expect(defaultProps.onConfirm).not.toHaveBeenCalled();
      expect(defaultProps.onCancel).not.toHaveBeenCalled();
    });

    it("is not what Escape means: leaving the dialog cancels", async () => {
      const onSecondary = jest.fn();
      render(<ConfirmDialog {...threeWay} onSecondary={onSecondary} />);

      await userEvent.setup().keyboard("{Escape}");

      expect(defaultProps.onCancel).toHaveBeenCalledTimes(1);
      expect(onSecondary).not.toHaveBeenCalled();
    });

    it("is left out without a handler, so a label alone cannot make a dead button", () => {
      render(<ConfirmDialog {...threeWay} />);
      expect(screen.getAllByRole("button")).toHaveLength(2);
    });
  });

  describe("Layer", () => {
    it("covers the page by default, and every page overlay when asked to", () => {
      // The IDE's own modals sit at z-[1000]. A confirmation asked from inside
      // one opened underneath it, where nobody could answer.
      const { rerender } = render(<ConfirmDialog {...defaultProps} />);
      const layer = () => screen.getByRole("alertdialog").parentElement!;
      expect(layer()).toHaveClass("z-50");
      rerender(<ConfirmDialog {...defaultProps} layer="above-overlays" />);
      expect(layer()).toHaveClass("z-[2000]");
      expect(layer()).not.toHaveClass("z-50");
    });
  });

  describe("Edge Cases", () => {
    it("handles empty title", () => {
      render(<ConfirmDialog {...defaultProps} title="" />);
      expect(screen.getByRole("alertdialog")).toBeInTheDocument();
    });

    it("handles empty message", () => {
      render(<ConfirmDialog {...defaultProps} message="" />);
      expect(screen.getByRole("alertdialog")).toBeInTheDocument();
    });

    it("handles long content", () => {
      const longTitle = "This is a very long title that might wrap to multiple lines";
      const longMessage =
        "This is a very long message that contains a lot of text and might need to wrap to multiple lines in the dialog box. It should still be readable and the dialog should handle this gracefully.";
      const longDetails =
        "Additional details that provide more context about the action being performed. This could include technical information or warnings about data that will be affected.";

      render(<ConfirmDialog {...defaultProps} title={longTitle} message={longMessage} details={longDetails} />);

      expect(screen.getByText(longTitle)).toBeInTheDocument();
      expect(screen.getByText(longMessage)).toBeInTheDocument();
      expect(screen.getByText(longDetails)).toBeInTheDocument();
    });

    it("handles special characters in content", () => {
      const specialTitle = "Delete 'My File.txt'?";
      const specialMessage = "Are you sure you want to delete \"My File.txt\"? <script>alert('xss')</script>";

      render(<ConfirmDialog {...defaultProps} title={specialTitle} message={specialMessage} />);

      expect(screen.getByText(specialTitle)).toBeInTheDocument();
      // Text should be escaped, not executed
      expect(screen.getByText(specialMessage)).toBeInTheDocument();
    });
  });
});
