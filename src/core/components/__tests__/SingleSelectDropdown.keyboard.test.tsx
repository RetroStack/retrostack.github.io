/**
 * The dropdown from the keyboard.
 *
 * Its list was a `listbox` with a search box inside it, which a listbox does
 * not hold. Nothing moved through its options but Tab; choosing one took the
 * option away with the focus on it, and the focus fell to the page; and
 * Escape in a dropdown that stood in a dialog closed the dialog too.
 */
import { useState } from "react";
import { fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Modal } from "../Modal";
import { SingleSelectDropdown } from "../SingleSelectDropdown";

jest.mock("@/core/hooks/useFocusTrap", () => ({ useFocusTrap: () => ({ current: null }) }));

const FEW = [
  { value: "a", label: "Alpha" },
  { value: "b", label: "Beta", disabled: true },
  { value: "c", label: "Gamma" },
  { value: "d", label: "Delta" },
];
const MANY = Array.from({ length: 12 }, (_, index) => ({ value: `v${index}`, label: `Value ${String(index).padStart(2, "0")}` }));

function Host({ options = FEW, start = "a", onChange = () => {} }: { options?: { value: string; label: string; disabled?: boolean }[]; start?: string; onChange?: (value: string) => void }) {
  const [value, setValue] = useState(start);
  return (
    <SingleSelectDropdown
      ariaLabel="Letter"
      options={options}
      value={value}
      preserveOrder
      onChange={(next) => {
        setValue(next);
        onChange(next);
      }}
    />
  );
}

const trigger = () => screen.getByRole("button", { name: "Letter" });
/** The option the keyboard is on, by the label of what the focused element points at. */
const active = () => {
  const id = document.activeElement?.getAttribute("aria-activedescendant");
  return id ? document.getElementById(id)?.textContent : null;
};
const press = (key: string) => fireEvent.keyDown(document.activeElement!, { key });

describe("the dropdown's list", () => {
  it("holds its options and nothing else: the search box stands over it", async () => {
    const user = userEvent.setup();
    render(<Host />);
    await user.click(trigger());

    const list = screen.getByRole("listbox");
    expect(within(list).getAllByRole("option")).toHaveLength(4);
    expect(within(list).queryByRole("textbox")).toBeNull();
    expect(screen.getByPlaceholderText("Search...")).toBeInTheDocument();
  });

  it("opens on the option that is chosen", async () => {
    const user = userEvent.setup();
    render(<Host start="c" />);
    await user.click(trigger());

    expect(active()).toBe("Gamma");
  });
});

describe("the arrows, Home, End and Enter", () => {
  it("move through the options that can be chosen, and stop at the ends", async () => {
    const user = userEvent.setup();
    render(<Host />);
    await user.click(trigger());
    expect(active()).toBe("Alpha");

    press("ArrowDown");
    // Beta cannot be chosen, and is passed over.
    expect(active()).toBe("Gamma");
    press("ArrowDown");
    press("ArrowDown");
    expect(active()).toBe("Delta");
    press("ArrowUp");
    expect(active()).toBe("Gamma");
    press("Home");
    expect(active()).toBe("Alpha");
    press("ArrowUp");
    expect(active()).toBe("Alpha");
    press("End");
    expect(active()).toBe("Delta");
  });

  it("choose with Enter, close the list and give the focus back to the dropdown's button", async () => {
    const user = userEvent.setup();
    const onChange = jest.fn();
    render(<Host onChange={onChange} />);
    await user.click(trigger());

    press("ArrowDown");
    press("Enter");

    expect(onChange).toHaveBeenCalledWith("c");
    expect(screen.queryByRole("listbox")).toBeNull();
    expect(trigger()).toHaveFocus();
    expect(trigger()).toHaveTextContent("Gamma");
  });

  it("move through what a search leaves, from the search box", async () => {
    const user = userEvent.setup();
    const onChange = jest.fn();
    render(<Host options={MANY} start="v0" onChange={onChange} />);
    await user.click(trigger());
    // A long list opens with the cursor in its search box.
    expect(screen.getByPlaceholderText("Search...")).toHaveFocus();

    await user.type(screen.getByPlaceholderText("Search..."), "Value 1");
    // Value 10 and Value 11 are left, and the keyboard is on the first.
    expect(active()).toBe("Value 10");
    press("ArrowDown");
    press("Enter");

    expect(onChange).toHaveBeenCalledWith("v11");
    expect(trigger()).toHaveFocus();
  });
});

describe("where the focus is", () => {
  it("is on the list of a short dropdown, not in a search box nobody needs for four options", async () => {
    const user = userEvent.setup();
    render(<Host />);
    await user.click(trigger());

    expect(screen.getByRole("listbox")).toHaveFocus();
  });

  it("goes back to the button when an option is clicked", async () => {
    const user = userEvent.setup();
    render(<Host />);
    await user.click(trigger());

    await user.click(screen.getByRole("option", { name: "Delta" }));

    expect(trigger()).toHaveFocus();
  });
});

describe("Escape", () => {
  it("closes the list, chooses nothing and gives the focus back", async () => {
    const user = userEvent.setup();
    const onChange = jest.fn();
    render(<Host onChange={onChange} />);
    await user.click(trigger());
    press("ArrowDown");

    press("Escape");

    expect(screen.queryByRole("listbox")).toBeNull();
    expect(onChange).not.toHaveBeenCalled();
    expect(trigger()).toHaveFocus();
  });

  it("closes the list and not the dialog the dropdown stands in", async () => {
    const user = userEvent.setup();
    const onClose = jest.fn();
    render(
      <Modal isOpen onClose={onClose} ariaLabel="Settings">
        <Host />
      </Modal>,
    );
    await user.click(trigger());

    press("Escape");

    expect(screen.queryByRole("listbox")).toBeNull();
    expect(onClose).not.toHaveBeenCalled();
    // The dialog's own Escape still works once the list is shut.
    press("Escape");
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("keeps Enter in the list from confirming the dialog around it", async () => {
    const user = userEvent.setup();
    const onConfirm = jest.fn();
    render(
      <Modal isOpen onClose={jest.fn()} onConfirm={onConfirm} confirmOnEnter ariaLabel="Settings">
        <Host />
      </Modal>,
    );
    await user.click(trigger());

    press("ArrowDown");
    press("Enter");

    expect(onConfirm).not.toHaveBeenCalled();
    expect(trigger()).toHaveTextContent("Gamma");
  });
});
