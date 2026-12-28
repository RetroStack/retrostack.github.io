import { useState } from "react";
import { render, screen, fireEvent } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Modal, ModalHeader, ModalContent, ModalFooter, ModalActions } from "../Modal";
import { NumberField } from "../NumberField";

// Mock useFocusTrap to avoid focus management side effects in tests
jest.mock("@/core/hooks/useFocusTrap", () => ({
  useFocusTrap: () => ({ current: null }),
}));

describe("Modal", () => {
  const defaultProps = {
    isOpen: true,
    onClose: jest.fn(),
    children: <div>Modal content</div>,
  };

  beforeEach(() => {
    jest.clearAllMocks();
  });

  // ============================================================================
  // Visibility Tests
  // ============================================================================

  describe("visibility", () => {
    it("renders when isOpen is true", () => {
      render(<Modal {...defaultProps} />);
      expect(screen.getByRole("dialog")).toBeInTheDocument();
      expect(screen.getByText("Modal content")).toBeInTheDocument();
    });

    it("covers the page by default, and every page overlay when asked to", () => {
      const { rerender } = render(<Modal {...defaultProps} />);
      expect(screen.getByRole("dialog")).toHaveClass("z-50");
      rerender(<Modal {...defaultProps} layer="above-overlays" />);
      expect(screen.getByRole("dialog")).toHaveClass("z-[2000]");
      expect(screen.getByRole("dialog")).not.toHaveClass("z-50");
    });

    it("does not render when isOpen is false", () => {
      render(<Modal {...defaultProps} isOpen={false} />);
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
      expect(screen.queryByText("Modal content")).not.toBeInTheDocument();
    });

    it("renders children correctly", () => {
      render(
        <Modal {...defaultProps}>
          <p>First child</p>
          <p>Second child</p>
        </Modal>,
      );
      expect(screen.getByText("First child")).toBeInTheDocument();
      expect(screen.getByText("Second child")).toBeInTheDocument();
    });
  });

  // ============================================================================
  // Size Variant Tests
  // ============================================================================

  describe("size variants", () => {
    it("applies default md size", () => {
      render(<Modal {...defaultProps} />);
      const dialog = screen.getByRole("dialog");
      const modalContainer = dialog.querySelector(".relative");
      expect(modalContainer).toHaveClass("max-w-md");
    });

    it.each([
      ["xs", "max-w-xs"],
      ["sm", "max-w-sm"],
      ["md", "max-w-md"],
      ["lg", "max-w-lg"],
      ["xl", "max-w-xl"],
      ["2xl", "max-w-2xl"],
      ["3xl", "max-w-3xl"],
      ["4xl", "max-w-4xl"],
    ] as const)("applies %s size correctly", (size, expectedClass) => {
      render(<Modal {...defaultProps} size={size} />);
      const dialog = screen.getByRole("dialog");
      const modalContainer = dialog.querySelector(".relative");
      expect(modalContainer).toHaveClass(expectedClass);
    });
  });

  // ============================================================================
  // Max Height Tests
  // ============================================================================

  describe("maxHeight variants", () => {
    it("applies default auto maxHeight (no class)", () => {
      render(<Modal {...defaultProps} />);
      const dialog = screen.getByRole("dialog");
      const modalContainer = dialog.querySelector(".relative");
      expect(modalContainer).not.toHaveClass("max-h-[70vh]");
      expect(modalContainer).not.toHaveClass("max-h-[80vh]");
      expect(modalContainer).not.toHaveClass("max-h-[90vh]");
    });

    it.each([
      ["70vh", "max-h-[70vh]"],
      ["80vh", "max-h-[80vh]"],
      ["90vh", "max-h-[90vh]"],
    ] as const)("applies %s maxHeight correctly", (maxHeight, expectedClass) => {
      render(<Modal {...defaultProps} maxHeight={maxHeight} />);
      const dialog = screen.getByRole("dialog");
      const modalContainer = dialog.querySelector(".relative");
      expect(modalContainer).toHaveClass(expectedClass);
    });

    it("applies flex layout for non-auto maxHeight", () => {
      render(<Modal {...defaultProps} maxHeight="80vh" />);
      const dialog = screen.getByRole("dialog");
      const modalContainer = dialog.querySelector(".relative");
      expect(modalContainer).toHaveClass("flex", "flex-col");
    });
  });

  // ============================================================================
  // Keyboard Handling Tests
  // ============================================================================

  describe("keyboard handling", () => {
    it("calls onClose when Escape key is pressed", () => {
      const onClose = jest.fn();
      render(<Modal {...defaultProps} onClose={onClose} />);

      const dialog = screen.getByRole("dialog");
      fireEvent.keyDown(dialog, { key: "Escape" });
      expect(onClose).toHaveBeenCalledTimes(1);
    });

    it("does not call onConfirm on Enter by default", () => {
      const onConfirm = jest.fn();
      render(<Modal {...defaultProps} onConfirm={onConfirm} />);

      const dialog = screen.getByRole("dialog");
      fireEvent.keyDown(dialog, { key: "Enter" });
      expect(onConfirm).not.toHaveBeenCalled();
    });

    it("calls onConfirm on Enter when confirmOnEnter is true", () => {
      const onConfirm = jest.fn();
      render(<Modal {...defaultProps} onConfirm={onConfirm} confirmOnEnter={true} />);

      const dialog = screen.getByRole("dialog");
      fireEvent.keyDown(dialog, { key: "Enter" });
      expect(onConfirm).toHaveBeenCalledTimes(1);
    });

    it("does not call onConfirm on Enter if onConfirm is not provided", () => {
      const onClose = jest.fn();
      render(<Modal {...defaultProps} onClose={onClose} confirmOnEnter={true} />);

      const dialog = screen.getByRole("dialog");
      fireEvent.keyDown(dialog, { key: "Enter" });
      // Should not throw, onClose should not be called for Enter
      expect(onClose).not.toHaveBeenCalled();
    });

    /*
     * Enter confirmed whatever had the focus. On Cancel that ran the
     * confirmation and then the button's own click; on the confirm button it
     * confirmed twice; in a text area it confirmed instead of starting a line;
     * and it confirmed while the confirm button was disabled.
     */
    describe("Enter, by what has the focus", () => {
      function open(extra: Partial<React.ComponentProps<typeof Modal>> = {}) {
        const onConfirm = jest.fn();
        const onCancel = jest.fn();
        render(
          <Modal {...defaultProps} onConfirm={onConfirm} confirmOnEnter {...extra}>
            <input aria-label="Name" />
            <textarea aria-label="Notes" />
            <a href="#help">Help</a>
            <div role="listbox" aria-label="Choices" tabIndex={0}>
              <div role="option" aria-selected="false" tabIndex={0}>
                One
              </div>
            </div>
            <div role="combobox" aria-label="Kind" aria-expanded="false" aria-controls="none" tabIndex={0} />
            <div role="menuitem" tabIndex={0}>
              Rename
            </div>
            <ModalActions onCancel={onCancel} onConfirm={onConfirm} />
          </Modal>,
        );
        return { onConfirm, onCancel };
      }
      const enter = (target: Element, init: KeyboardEventInit = {}) => fireEvent.keyDown(target, { key: "Enter", ...init });

      it("confirms from a field, once", () => {
        const { onConfirm } = open();

        enter(screen.getByLabelText("Name"));

        expect(onConfirm).toHaveBeenCalledTimes(1);
      });

      it("leaves Cancel to be Cancel", () => {
        const { onConfirm } = open();

        enter(screen.getByRole("button", { name: "Cancel" }));

        expect(onConfirm).not.toHaveBeenCalled();
      });

      it("leaves the confirm button to its own click, so it confirms once and not twice", () => {
        const { onConfirm } = open();

        enter(screen.getByRole("button", { name: "Apply" }));

        // The key does nothing here; the browser's click on the button is the one confirmation.
        expect(onConfirm).not.toHaveBeenCalled();
      });

      it.each([
        ["a text area, where it starts a line", () => screen.getByLabelText("Notes")],
        ["a link, which it follows", () => screen.getByRole("link", { name: "Help" })],
        ["an option of a list", () => screen.getByRole("option", { name: "One" })],
        ["a list", () => screen.getByRole("listbox", { name: "Choices" })],
        ["a combo box", () => screen.getByRole("combobox", { name: "Kind" })],
        ["a menu item", () => screen.getByRole("menuitem", { name: "Rename" })],
      ])("is left to %s", (_what, target) => {
        const { onConfirm } = open();

        enter(target());

        expect(onConfirm).not.toHaveBeenCalled();
      });

      it("does nothing while the confirmation is disabled", () => {
        const { onConfirm } = open({ confirmDisabled: true });

        enter(screen.getByLabelText("Name"));

        expect(onConfirm).not.toHaveBeenCalled();
      });

      it("does nothing when what had the focus has already dealt with the key", () => {
        const onConfirm = jest.fn();
        render(
          <Modal {...defaultProps} onConfirm={onConfirm} confirmOnEnter>
            <input aria-label="Tag" onKeyDown={(event) => event.preventDefault()} />
          </Modal>,
        );

        enter(screen.getByLabelText("Tag"));

        expect(onConfirm).not.toHaveBeenCalled();
      });

      it("does nothing while text is being composed, where Enter accepts the composition", () => {
        const { onConfirm } = open();

        enter(screen.getByLabelText("Name"), { isComposing: true });

        expect(onConfirm).not.toHaveBeenCalled();
      });
    });

    /*
     * Enter in a number field writes the number and goes on to the dialog.
     * The dialog answered with the handler of the render before the number
     * was written: it confirmed the old value, or took the confirmation for
     * unavailable because nothing had changed yet.
     */
    it("confirms with what a number field holds when Enter is pressed in it", () => {
      const confirmed: number[] = [];
      function Resize() {
        const [width, setWidth] = useState(8);
        return (
          <Modal {...defaultProps} onConfirm={() => confirmed.push(width)} confirmOnEnter confirmDisabled={width === 8}>
            <NumberField aria-label="Width" value={width} min={1} max={32} onCommit={setWidth} />
          </Modal>
        );
      }
      render(<Resize />);
      const field = screen.getByRole("spinbutton", { name: "Width" });

      fireEvent.focus(field);
      fireEvent.change(field, { target: { value: "16" } });
      fireEvent.keyDown(field, { key: "Enter" });

      expect(confirmed).toEqual([16]);
    });

    it("does not confirm on Enter in a number field that is put back to what makes the confirmation unavailable", () => {
      const confirmed: number[] = [];
      function Resize() {
        const [width, setWidth] = useState(16);
        return (
          <Modal {...defaultProps} onConfirm={() => confirmed.push(width)} confirmOnEnter confirmDisabled={width === 8}>
            <NumberField aria-label="Width" value={width} min={1} max={32} onCommit={setWidth} />
          </Modal>
        );
      }
      render(<Resize />);
      const field = screen.getByRole("spinbutton", { name: "Width" });

      fireEvent.focus(field);
      fireEvent.change(field, { target: { value: "8" } });
      fireEvent.keyDown(field, { key: "Enter" });

      expect(confirmed).toEqual([]);
    });

    it("does not call handlers for other keys", () => {
      const onClose = jest.fn();
      const onConfirm = jest.fn();
      render(<Modal {...defaultProps} onClose={onClose} onConfirm={onConfirm} confirmOnEnter={true} />);

      const dialog = screen.getByRole("dialog");
      fireEvent.keyDown(dialog, { key: "Tab" });
      fireEvent.keyDown(dialog, { key: "Space" });
      fireEvent.keyDown(dialog, { key: "a" });
      expect(onClose).not.toHaveBeenCalled();
      expect(onConfirm).not.toHaveBeenCalled();
    });
  });

  // ============================================================================
  // Backdrop Tests
  // ============================================================================

  describe("backdrop interaction", () => {
    it("calls onClose when backdrop is clicked", async () => {
      const onClose = jest.fn();
      render(<Modal {...defaultProps} onClose={onClose} />);

      const backdrop = screen.getByRole("dialog").querySelector('[aria-hidden="true"]');
      expect(backdrop).toBeInTheDocument();

      await userEvent.click(backdrop!);
      expect(onClose).toHaveBeenCalledTimes(1);
    });

    it("does not call onClose when modal content is clicked", async () => {
      const onClose = jest.fn();
      render(<Modal {...defaultProps} onClose={onClose} />);

      await userEvent.click(screen.getByText("Modal content"));
      expect(onClose).not.toHaveBeenCalled();
    });
  });

  // ============================================================================
  // Accessibility Tests
  // ============================================================================

  describe("accessibility", () => {
    it("has dialog role", () => {
      render(<Modal {...defaultProps} />);
      expect(screen.getByRole("dialog")).toBeInTheDocument();
    });

    it("has aria-modal attribute", () => {
      render(<Modal {...defaultProps} />);
      expect(screen.getByRole("dialog")).toHaveAttribute("aria-modal", "true");
    });

    it("applies ariaLabel when provided", () => {
      render(<Modal {...defaultProps} ariaLabel="Settings dialog" />);
      expect(screen.getByRole("dialog")).toHaveAttribute("aria-label", "Settings dialog");
    });

    it("backdrop has aria-hidden attribute", () => {
      render(<Modal {...defaultProps} />);
      const backdrop = screen.getByRole("dialog").querySelector('[aria-hidden="true"]');
      expect(backdrop).toBeInTheDocument();
    });

    describe("the Escape that closes it", () => {
      const behind = jest.fn();
      const onKeyDown = (event: KeyboardEvent) => behind(event.key);

      beforeEach(() => {
        behind.mockClear();
        document.addEventListener("keydown", onKeyDown);
      });
      afterEach(() => document.removeEventListener("keydown", onKeyDown));

      it("goes on to the document, where a drag inside the modal listens for it", () => {
        render(
          <Modal {...defaultProps}>
            <button>Inside</button>
          </Modal>,
        );

        fireEvent.keyDown(screen.getByRole("button", { name: "Inside" }), { key: "Escape" });

        expect(defaultProps.onClose).toHaveBeenCalledTimes(1);
        expect(behind.mock.calls).toEqual([["Escape"]]);
      });

      it("stays with a modal that owns it, so what it is open over does not close on the same press", () => {
        render(
          <Modal {...defaultProps} ownsEscape>
            <button>Inside</button>
          </Modal>,
        );

        fireEvent.keyDown(screen.getByRole("button", { name: "Inside" }), { key: "Escape" });
        fireEvent.keyDown(screen.getByRole("button", { name: "Inside" }), { key: "a" });

        expect(defaultProps.onClose).toHaveBeenCalledTimes(1);
        // The other key went on to the page; Escape did not.
        expect(behind.mock.calls).toEqual([["a"]]);
      });
    });

    it("is an alertdialog when it is said to be one, with its description", () => {
      render(
        <Modal {...defaultProps} role="alertdialog" ariaLabelledBy="t" ariaDescribedBy="d">
          <h2 id="t">Delete the file?</h2>
          <p id="d">It cannot be brought back.</p>
        </Modal>,
      );

      expect(screen.queryByRole("dialog")).toBeNull();
      expect(screen.getByRole("alertdialog", { name: "Delete the file?" })).toHaveAccessibleDescription("It cannot be brought back.");
    });

    it("closes on Escape when its panel has the focus, as after a click on its text", () => {
      // The panel takes the focus of a click on text inside it. Without that
      // the focus went to the page behind, and Escape no longer reached the modal.
      render(<Modal {...defaultProps} />);
      const panel = screen.getByText("Modal content").parentElement!;

      expect(panel).toHaveAttribute("tabindex", "-1");
      panel.focus();
      expect(panel).toHaveFocus();
      fireEvent.keyDown(panel, { key: "Escape" });

      expect(defaultProps.onClose).toHaveBeenCalledTimes(1);
    });
  });

  // ============================================================================
  // Custom Class Tests
  // ============================================================================

  describe("custom className", () => {
    it("applies custom className to modal container", () => {
      render(<Modal {...defaultProps} className="custom-modal-class" />);
      const dialog = screen.getByRole("dialog");
      const modalContainer = dialog.querySelector(".relative");
      expect(modalContainer).toHaveClass("custom-modal-class");
    });
  });
});

// ============================================================================
// ModalHeader Tests
// ============================================================================

describe("ModalHeader", () => {
  it("renders children correctly", () => {
    render(<ModalHeader>Header Title</ModalHeader>);
    expect(screen.getByText("Header Title")).toBeInTheDocument();
  });

  it("does not show close button by default", () => {
    render(<ModalHeader onClose={jest.fn()}>Title</ModalHeader>);
    expect(screen.queryByLabelText("Close")).not.toBeInTheDocument();
  });

  it("shows close button when showCloseButton is true", () => {
    render(
      <ModalHeader showCloseButton={true} onClose={jest.fn()}>
        Title
      </ModalHeader>,
    );
    expect(screen.getByLabelText("Close")).toBeInTheDocument();
  });

  it("does not show close button without onClose even if showCloseButton is true", () => {
    render(<ModalHeader showCloseButton={true}>Title</ModalHeader>);
    expect(screen.queryByLabelText("Close")).not.toBeInTheDocument();
  });

  it("calls onClose when close button is clicked", async () => {
    const onClose = jest.fn();
    render(
      <ModalHeader showCloseButton={true} onClose={onClose}>
        Title
      </ModalHeader>,
    );

    await userEvent.click(screen.getByLabelText("Close"));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("applies custom className", () => {
    const { container } = render(<ModalHeader className="custom-header">Title</ModalHeader>);
    expect(container.firstChild).toHaveClass("custom-header");
  });

  it("renders complex children correctly", () => {
    render(
      <ModalHeader>
        <h2>Main Title</h2>
        <p>Subtitle text</p>
      </ModalHeader>,
    );
    expect(screen.getByText("Main Title")).toBeInTheDocument();
    expect(screen.getByText("Subtitle text")).toBeInTheDocument();
  });
});

// ============================================================================
// ModalContent Tests
// ============================================================================

describe("buttons inside a form", () => {
  // A button with no type submits the form it is in. Enter in a field of such a form "clicked" Cancel.
  it("are plain buttons, which submit nothing", () => {
    render(
      <form>
        <ModalHeader onClose={jest.fn()} showCloseButton>
          Title
        </ModalHeader>
        <ModalActions onCancel={jest.fn()} onConfirm={jest.fn()} />
      </form>,
    );

    for (const button of screen.getAllByRole("button")) expect([button.textContent || button.getAttribute("aria-label"), button.getAttribute("type")]).toEqual([expect.any(String), "button"]);
  });
});

describe("ModalContent", () => {
  it("renders children correctly", () => {
    render(<ModalContent>Content goes here</ModalContent>);
    expect(screen.getByText("Content goes here")).toBeInTheDocument();
  });

  it("does not have scrollable class by default", () => {
    const { container } = render(<ModalContent>Content</ModalContent>);
    expect(container.firstChild).not.toHaveClass("overflow-y-auto");
  });

  it("applies scrollable class when scrollable is true", () => {
    const { container } = render(<ModalContent scrollable={true}>Content</ModalContent>);
    expect(container.firstChild).toHaveClass("overflow-y-auto", "flex-1");
  });

  it("applies custom className", () => {
    const { container } = render(<ModalContent className="custom-content">Content</ModalContent>);
    expect(container.firstChild).toHaveClass("custom-content");
  });

  it("renders complex children correctly", () => {
    render(
      <ModalContent>
        <form>
          <input type="text" placeholder="Name" />
          <button type="submit">Submit</button>
        </form>
      </ModalContent>,
    );
    expect(screen.getByPlaceholderText("Name")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Submit" })).toBeInTheDocument();
  });
});

// ============================================================================
// ModalFooter Tests
// ============================================================================

describe("ModalFooter", () => {
  it("renders children correctly", () => {
    render(<ModalFooter>Footer content</ModalFooter>);
    expect(screen.getByText("Footer content")).toBeInTheDocument();
  });

  it("applies custom className", () => {
    const { container } = render(<ModalFooter className="custom-footer">Footer</ModalFooter>);
    expect(container.firstChild).toHaveClass("custom-footer");
  });

  it("renders complex children correctly", () => {
    render(
      <ModalFooter>
        <span>Status: Ready</span>
        <button>Action</button>
      </ModalFooter>,
    );
    expect(screen.getByText("Status: Ready")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Action" })).toBeInTheDocument();
  });
});

// ============================================================================
// ModalActions Tests
// ============================================================================

describe("ModalActions", () => {
  const defaultActionProps = {
    onCancel: jest.fn(),
    onConfirm: jest.fn(),
  };

  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe("button rendering", () => {
    it("renders cancel and confirm buttons", () => {
      render(<ModalActions {...defaultActionProps} />);
      expect(screen.getByRole("button", { name: "Cancel" })).toBeInTheDocument();
      expect(screen.getByRole("button", { name: "Apply" })).toBeInTheDocument();
    });

    it("renders custom cancel label", () => {
      render(<ModalActions {...defaultActionProps} cancelLabel="Dismiss" />);
      expect(screen.getByRole("button", { name: "Dismiss" })).toBeInTheDocument();
    });

    it("renders custom confirm label", () => {
      render(<ModalActions {...defaultActionProps} confirmLabel="Save Changes" />);
      expect(screen.getByRole("button", { name: "Save Changes" })).toBeInTheDocument();
    });
  });

  describe("button interactions", () => {
    it("calls onCancel when cancel button is clicked", async () => {
      const onCancel = jest.fn();
      render(<ModalActions {...defaultActionProps} onCancel={onCancel} />);

      await userEvent.click(screen.getByRole("button", { name: "Cancel" }));
      expect(onCancel).toHaveBeenCalledTimes(1);
    });

    it("calls onConfirm when confirm button is clicked", async () => {
      const onConfirm = jest.fn();
      render(<ModalActions {...defaultActionProps} onConfirm={onConfirm} />);

      await userEvent.click(screen.getByRole("button", { name: "Apply" }));
      expect(onConfirm).toHaveBeenCalledTimes(1);
    });
  });

  describe("disabled state", () => {
    it("disables confirm button when confirmDisabled is true", () => {
      render(<ModalActions {...defaultActionProps} confirmDisabled={true} />);
      expect(screen.getByRole("button", { name: "Apply" })).toBeDisabled();
    });

    it("does not call onConfirm when disabled", async () => {
      const onConfirm = jest.fn();
      render(<ModalActions {...defaultActionProps} onConfirm={onConfirm} confirmDisabled={true} />);

      await userEvent.click(screen.getByRole("button", { name: "Apply" }));
      expect(onConfirm).not.toHaveBeenCalled();
    });

    it("cancel button is not affected by confirmDisabled", () => {
      render(<ModalActions {...defaultActionProps} confirmDisabled={true} />);
      expect(screen.getByRole("button", { name: "Cancel" })).not.toBeDisabled();
    });
  });

  describe("loading state", () => {
    it("shows loading text when isLoading is true", () => {
      render(<ModalActions {...defaultActionProps} isLoading={true} />);
      expect(screen.getByRole("button", { name: "..." })).toBeInTheDocument();
    });

    it("disables confirm button when isLoading is true", () => {
      render(<ModalActions {...defaultActionProps} isLoading={true} />);
      expect(screen.getByRole("button", { name: "..." })).toBeDisabled();
    });

    it("cancel button is not affected by isLoading", () => {
      render(<ModalActions {...defaultActionProps} isLoading={true} />);
      expect(screen.getByRole("button", { name: "Cancel" })).not.toBeDisabled();
    });
  });

  describe("confirm variants", () => {
    it("applies cyan variant by default", () => {
      render(<ModalActions {...defaultActionProps} />);
      const confirmButton = screen.getByRole("button", { name: "Apply" });
      expect(confirmButton).toHaveClass("btn-neon", "btn-neon-cyan");
      expect(confirmButton).not.toHaveClass("btn-neon-pink");
    });

    it("applies pink variant", () => {
      render(<ModalActions {...defaultActionProps} confirmVariant="pink" />);
      const confirmButton = screen.getByRole("button", { name: "Apply" });
      expect(confirmButton).toHaveClass("btn-neon", "btn-neon-pink");
      expect(confirmButton).not.toHaveClass("btn-neon-cyan");
    });

    it("applies danger variant", () => {
      render(<ModalActions {...defaultActionProps} confirmVariant="danger" />);
      const confirmButton = screen.getByRole("button", { name: "Apply" });
      // The status colour, which each theme sets: red-400 has no light value and measured 2.6:1 there.
      expect(confirmButton).toHaveClass("bg-status-error/15", "border-status-error", "text-status-error");
      expect(confirmButton.className).not.toMatch(/red-\d00/);
    });
  });

  describe("custom className", () => {
    it("applies custom className", () => {
      const { container } = render(<ModalActions {...defaultActionProps} className="custom-actions" />);
      expect(container.firstChild).toHaveClass("custom-actions");
    });
  });
});

// ============================================================================
// Integration Tests
// ============================================================================

describe("Modal integration", () => {
  it("renders a complete modal with all sub-components", () => {
    const onClose = jest.fn();
    const onConfirm = jest.fn();

    render(
      <Modal isOpen={true} onClose={onClose} size="lg" ariaLabel="Complete modal">
        <ModalHeader showCloseButton={true} onClose={onClose}>
          <h2>Modal Title</h2>
        </ModalHeader>
        <ModalContent scrollable={true}>
          <p>This is the modal body content.</p>
        </ModalContent>
        <ModalFooter>
          <ModalActions
            onCancel={onClose}
            onConfirm={onConfirm}
            cancelLabel="Discard"
            confirmLabel="Save"
            confirmVariant="pink"
          />
        </ModalFooter>
      </Modal>,
    );

    // Verify all parts are rendered
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    expect(screen.getByText("Modal Title")).toBeInTheDocument();
    expect(screen.getByText("This is the modal body content.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Discard" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Save" })).toBeInTheDocument();
    expect(screen.getByLabelText("Close")).toBeInTheDocument();
  });

  it("handles closing via header close button", async () => {
    const onClose = jest.fn();

    render(
      <Modal isOpen={true} onClose={onClose}>
        <ModalHeader showCloseButton={true} onClose={onClose}>
          Title
        </ModalHeader>
        <ModalContent>Content</ModalContent>
      </Modal>,
    );

    await userEvent.click(screen.getByLabelText("Close"));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("handles closing via ModalActions cancel button", async () => {
    const onClose = jest.fn();
    const onConfirm = jest.fn();

    render(
      <Modal isOpen={true} onClose={onClose}>
        <ModalContent>Content</ModalContent>
        <ModalActions onCancel={onClose} onConfirm={onConfirm} />
      </Modal>,
    );

    await userEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("handles confirm via ModalActions confirm button", async () => {
    const onClose = jest.fn();
    const onConfirm = jest.fn();

    render(
      <Modal isOpen={true} onClose={onClose}>
        <ModalContent>Content</ModalContent>
        <ModalActions onCancel={onClose} onConfirm={onConfirm} />
      </Modal>,
    );

    await userEvent.click(screen.getByRole("button", { name: "Apply" }));
    expect(onConfirm).toHaveBeenCalledTimes(1);
    expect(onClose).not.toHaveBeenCalled();
  });

  it("handles closing via Escape key", () => {
    const onClose = jest.fn();

    render(
      <Modal isOpen={true} onClose={onClose}>
        <ModalContent>Content</ModalContent>
      </Modal>,
    );

    const dialog = screen.getByRole("dialog");
    fireEvent.keyDown(dialog, { key: "Escape" });
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("handles closing via backdrop click", async () => {
    const onClose = jest.fn();

    render(
      <Modal isOpen={true} onClose={onClose}>
        <ModalContent>Content</ModalContent>
      </Modal>,
    );

    const backdrop = screen.getByRole("dialog").querySelector('[aria-hidden="true"]');
    await userEvent.click(backdrop!);
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("handles confirm via Enter key when confirmOnEnter is true", () => {
    const onClose = jest.fn();
    const onConfirm = jest.fn();

    render(
      <Modal isOpen={true} onClose={onClose} onConfirm={onConfirm} confirmOnEnter={true}>
        <ModalContent>Content</ModalContent>
      </Modal>,
    );

    const dialog = screen.getByRole("dialog");
    fireEvent.keyDown(dialog, { key: "Enter" });
    expect(onConfirm).toHaveBeenCalledTimes(1);
    expect(onClose).not.toHaveBeenCalled();
  });
});
