import { render, screen, fireEvent } from "@testing-library/react";
import { GoToOffsetModal } from "../GoToOffsetModal";

jest.mock("@/core/hooks/useFocusTrap", () => ({ useFocusTrap: () => ({ current: null }) }));

describe("GoToOffsetModal", () => {
  function renderModal() {
    return render(<GoToOffsetModal isOpen onClose={jest.fn()} onGoTo={jest.fn()} dataLength={4096} />);
  }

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
      fireEvent.submit(input.closest("form") as HTMLFormElement);
      expect(onGoTo).not.toHaveBeenCalled();
    });

    it("does not go to 12 for 12G in decimal", () => {
      const onGoTo = jest.fn();
      const input = openWith(onGoTo);
      fireEvent.click(screen.getByRole("button", { name: "Decimal" }));

      fireEvent.change(input, { target: { value: "12G" } });

      expect(screen.getByText("Invalid offset format")).toBeInTheDocument();
      fireEvent.submit(input.closest("form") as HTMLFormElement);
      expect(onGoTo).not.toHaveBeenCalled();
    });

    it("still goes where a whole offset says", () => {
      const onGoTo = jest.fn();
      const input = openWith(onGoTo);

      fireEvent.change(input, { target: { value: "1FF" } });
      expect(screen.queryByText("Invalid offset format")).toBeNull();
      fireEvent.submit(input.closest("form") as HTMLFormElement);

      expect(onGoTo).toHaveBeenCalledWith(0x1ff);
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
