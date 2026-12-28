import { render, screen, fireEvent, within } from "@testing-library/react";
import { GoToOffsetModal } from "../GoToOffsetModal";

jest.mock("@/core/hooks/useFocusTrap", () => ({ useFocusTrap: () => ({ current: null }) }));

describe("GoToOffsetModal", () => {
  function renderModal() {
    return render(<GoToOffsetModal isOpen onClose={jest.fn()} onGoTo={jest.fn()} dataLength={4096} />);
  }

  // Which format was chosen was a color and nothing else.
  it("says which input format is chosen, and follows the choice", () => {
    renderModal();
    const formats = within(screen.getByRole("group", { name: "Input Format" }));
    expect(formats.getByRole("button", { name: "Hexadecimal" })).toHaveAttribute("aria-pressed", "true");
    expect(formats.getByRole("button", { name: "Decimal" })).toHaveAttribute("aria-pressed", "false");

    fireEvent.click(formats.getByRole("button", { name: "Decimal" }));

    expect(formats.getByRole("button", { name: "Hexadecimal" })).toHaveAttribute("aria-pressed", "false");
    expect(formats.getByRole("button", { name: "Decimal" })).toHaveAttribute("aria-pressed", "true");
  });

  describe("text that is not an offset", () => {
    function openWith(onGoTo: jest.Mock) {
      render(<GoToOffsetModal isOpen onClose={jest.fn()} onGoTo={onGoTo} dataLength={4096} />);
      return screen.getByRole("textbox") as HTMLInputElement;
    }

    it("does not go to 0xFF for FFZ", () => {
      const onGoTo = jest.fn();
      const input = openWith(onGoTo);

      fireEvent.change(input, { target: { value: "FFZ" } });

      expect(screen.getByText("Invalid offset format")).toBeInTheDocument();
      fireEvent.keyDown(input, { key: "Enter" });
      expect(onGoTo).not.toHaveBeenCalled();
    });

    it("does not go to 12 for 12G in decimal", () => {
      const onGoTo = jest.fn();
      const input = openWith(onGoTo);
      fireEvent.click(screen.getByRole("button", { name: "Decimal" }));

      fireEvent.change(input, { target: { value: "12G" } });

      expect(screen.getByText("Invalid offset format")).toBeInTheDocument();
      fireEvent.keyDown(input, { key: "Enter" });
      expect(onGoTo).not.toHaveBeenCalled();
    });

    it("still goes where a whole offset says", () => {
      const onGoTo = jest.fn();
      const input = openWith(onGoTo);

      fireEvent.change(input, { target: { value: "1FF" } });
      expect(screen.queryByText("Invalid offset format")).toBeNull();
      fireEvent.keyDown(input, { key: "Enter" });

      expect(onGoTo).toHaveBeenCalledWith(0x1ff);
    });
  });

  /*
   * The dialog was a form whose first button with no type was Cancel. Enter in
   * the offset field submits a form by "clicking" that button: the dialog
   * closed, and nothing was gone to.
   */
  describe("Enter in the offset field", () => {
    function open() {
      const onGoTo = jest.fn();
      const onClose = jest.fn();
      render(<GoToOffsetModal isOpen onClose={onClose} onGoTo={onGoTo} dataLength={4096} />);
      return { onGoTo, onClose, input: screen.getByRole("textbox") as HTMLInputElement };
    }

    it("goes to the offset typed, and closes", () => {
      const { onGoTo, onClose, input } = open();
      fireEvent.change(input, { target: { value: "10" } });

      fireEvent.keyDown(input, { key: "Enter" });

      expect(onGoTo).toHaveBeenCalledWith(0x10);
      expect(onClose).toHaveBeenCalledTimes(1);
    });

    it("has no form to submit, so no button is clicked on the way", () => {
      const { input } = open();

      expect(input.closest("form")).toBeNull();
    });

    it("does nothing with nothing typed, as the Go button does", () => {
      const { onGoTo, onClose, input } = open();

      fireEvent.keyDown(input, { key: "Enter" });

      expect(onGoTo).not.toHaveBeenCalled();
      expect(onClose).not.toHaveBeenCalled();
    });
  });

  // Typing an offset past the end said where the end is. Go said only "Offset exceeds file size",
  // which is reached by changing the base under text already typed: that clears the message.
  it("says where the document ends when Go finds the offset past it, as typing does", () => {
    const onGoTo = jest.fn();
    render(<GoToOffsetModal isOpen onClose={jest.fn()} onGoTo={onGoTo} dataLength={4096} />);
    const input = screen.getByRole("textbox");
    fireEvent.change(input, { target: { value: "5000" } });
    expect(screen.getByText("Offset exceeds file size (max: 0x00000FFF)")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Decimal" }));
    fireEvent.keyDown(input, { key: "Enter" });

    expect(screen.getByText("Offset exceeds file size (max: 4095)")).toBeInTheDocument();
    expect(onGoTo).not.toHaveBeenCalled();
  });

  describe("over an empty document", () => {
    it("shows no last offset, where it printed 0x000000-1", () => {
      render(<GoToOffsetModal isOpen onClose={jest.fn()} onGoTo={jest.fn()} dataLength={0} />);

      expect(screen.queryByText("Max offset:")).toBeNull();
      expect(document.body).not.toHaveTextContent("-1");
    });

    it("says the document is empty of any offset typed, and goes nowhere", () => {
      const onGoTo = jest.fn();
      render(<GoToOffsetModal isOpen onClose={jest.fn()} onGoTo={onGoTo} dataLength={0} />);
      const input = screen.getByRole("textbox");
      fireEvent.change(input, { target: { value: "0" } });

      expect(screen.getByText("The document is empty.")).toBeInTheDocument();
      fireEvent.keyDown(input, { key: "Enter" });
      expect(onGoTo).not.toHaveBeenCalled();
    });
  });

  it("starts each mount with an empty input", () => {
    const { unmount } = renderModal();
    const input = screen.getByRole("textbox") as HTMLInputElement;
    expect(input.value).toBe("");

    fireEvent.change(input, { target: { value: "1FF" } });
    expect(input.value).toBe("1FF");
    unmount();

    // A fresh mount (how conditional mounting drives it) starts clean, with no
    // reset counter carrying the previous input across.
    renderModal();
    expect((screen.getByRole("textbox") as HTMLInputElement).value).toBe("");
  });
});
