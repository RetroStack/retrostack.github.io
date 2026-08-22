import { render, screen, fireEvent } from "@testing-library/react";
import { GoToOffsetModal } from "../GoToOffsetModal";

jest.mock("@/core/hooks/useFocusTrap", () => ({ useFocusTrap: () => ({ current: null }) }));

describe("GoToOffsetModal", () => {
  function renderModal() {
    return render(<GoToOffsetModal isOpen onClose={jest.fn()} onGoTo={jest.fn()} dataLength={4096} />);
  }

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
