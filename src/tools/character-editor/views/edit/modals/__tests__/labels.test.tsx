/**
 * The editor's dialogs, by their labels.
 *
 * A dialog's fields had their names written over them and tied to nothing,
 * and the anchor's nine positions stood under a label that was no field's.
 */
import { fireEvent, render, screen, within } from "@testing-library/react";
import { GoToCharacterModal } from "../GoToCharacterModal";
import { ResizeModal } from "../ResizeModal";

describe("Resize", () => {
  function mount() {
    const onResize = jest.fn();
    render(<ResizeModal isOpen onClose={jest.fn()} currentWidth={8} currentHeight={12} onResize={onResize} />);
    return onResize;
  }

  it("ties Width and Height to their fields", () => {
    mount();

    expect(screen.getByLabelText("Width")).toHaveValue(8);
    expect(screen.getByLabelText("Height")).toHaveValue(12);
  });

  it("names the nine anchor positions as one group", () => {
    mount();

    expect(within(screen.getByRole("group", { name: "Anchor Position" })).getAllByRole("button")).toHaveLength(9);
  });

  it("resizes to what the labelled fields hold", () => {
    const onResize = mount();

    fireEvent.change(screen.getByLabelText("Width"), { target: { value: "16" } });
    fireEvent.blur(screen.getByLabelText("Width"));
    fireEvent.click(screen.getByRole("button", { name: "Apply" }));

    expect(onResize).toHaveBeenCalledWith(16, 12, expect.anything());
  });
});

describe("Go to Character", () => {
  it("ties Character Index to its field, and goes where it says", () => {
    const onGoTo = jest.fn();
    render(<GoToCharacterModal isOpen onClose={jest.fn()} totalCharacters={256} currentIndex={0} onGoTo={onGoTo} />);

    fireEvent.change(screen.getByLabelText("Character Index"), { target: { value: "0x41" } });
    fireEvent.click(screen.getByRole("button", { name: /^Go/ }));

    expect(onGoTo).toHaveBeenCalledWith(65);
  });
});
