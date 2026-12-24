/**
 * The IDE's own dialogs: Load, Examples, Settings and the one-line prompt.
 *
 * They share a Modal that had a dialog's role and no hold on the focus: Tab
 * walked out of it into the page behind, and closing it left the focus
 * wherever it had wandered. In Load and Examples the rows answered a click
 * and nothing else, so a saved source or an example could not be chosen from
 * the keyboard at all.
 */
import "./setup";
import { useState } from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import ExampleModal from "@/tools/ide/components/ui/ExampleModal";
import LoadModal from "@/tools/ide/components/ui/LoadModal";
import Modal from "@/tools/ide/components/ui/Modal";
import TextPromptModal from "@/tools/ide/components/ui/TextPromptModal";
import { saveNamedSource } from "@/tools/ide/lib/persistence";

// jsdom lays nothing out, and the focus trap passes over what has no layout.
const offsetParent = Object.getOwnPropertyDescriptor(HTMLElement.prototype, "offsetParent");
beforeAll(() =>
  Object.defineProperty(HTMLElement.prototype, "offsetParent", {
    configurable: true,
    get(this: HTMLElement) {
      return this.parentNode;
    },
  }),
);
afterAll(() => {
  if (offsetParent) Object.defineProperty(HTMLElement.prototype, "offsetParent", offsetParent);
});

/** A frame, for what moves the focus on the next one. */
const frame = () => new Promise((resolve) => requestAnimationFrame(() => resolve(null)));

describe("the IDE's Modal", () => {
  function Host() {
    const [open, setOpen] = useState(false);
    return (
      <>
        <button onClick={() => setOpen(true)}>Open it</button>
        {open && (
          <Modal title="A Dialog" onClose={() => setOpen(false)}>
            <button>First</button>
            <button>Last</button>
          </Modal>
        )}
      </>
    );
  }

  function open() {
    render(<Host />);
    const opener = screen.getByRole("button", { name: "Open it" });
    opener.focus();
    fireEvent.click(opener);
    return { opener, dialog: screen.getByRole("dialog", { name: "A Dialog" }) };
  }

  it("takes the focus when it opens", async () => {
    const { dialog } = open();

    await waitFor(() => expect(dialog.contains(document.activeElement)).toBe(true));
  });

  it("keeps Tab inside it, both ways round", async () => {
    const { dialog } = open();
    const close = screen.getByRole("button", { name: "Close" });
    const last = screen.getByRole("button", { name: "Last" });

    last.focus();
    fireEvent.keyDown(dialog, { key: "Tab" });
    expect(close).toHaveFocus();

    fireEvent.keyDown(dialog, { key: "Tab", shiftKey: true });
    expect(last).toHaveFocus();
  });

  it("gives the focus back to what opened it", async () => {
    const { opener } = open();
    await frame();

    fireEvent.keyDown(document, { key: "Escape" });

    expect(screen.queryByRole("dialog")).toBeNull();
    await waitFor(() => expect(opener).toHaveFocus());
  });
});

describe("the one-line prompt", () => {
  it("keeps its field focused and its suggestion selected, with the dialog holding the focus", async () => {
    render(<TextPromptModal title="Save State" label="Slot name" initialValue="slot1" onConfirm={jest.fn()} onClose={jest.fn()} />);
    const field = screen.getByLabelText("Slot name") as HTMLInputElement;

    await frame();
    await frame();

    // Typing goes straight over the suggestion: the focus is not taken to the dialog's first button.
    expect(field).toHaveFocus();
    expect([field.selectionStart, field.selectionEnd]).toEqual([0, 5]);
  });
});

describe("Load Saved Source", () => {
  beforeEach(() => {
    window.localStorage.clear();
    saveNamedSource("blinker", "; BLINK", "trs80-model1");
    saveNamedSource("counter", "; COUNT", "trs80-model1");
  });

  it("offers each saved source as something the keyboard can reach and choose", () => {
    const onLoad = jest.fn();
    render(<LoadModal onLoad={onLoad} onClose={jest.fn()} />);
    const row = screen.getByRole("button", { name: 'Load "counter"' });

    expect(row).toHaveAttribute("tabindex", "0");
    fireEvent.keyDown(row, { key: "Enter" });
    fireEvent.keyDown(row, { key: " " });

    expect(onLoad.mock.calls).toEqual([["counter"], ["counter"]]);
  });

  it("does not load a source when its delete button is the one that has the key", () => {
    const onLoad = jest.fn();
    render(<LoadModal onLoad={onLoad} onClose={jest.fn()} />);

    fireEvent.keyDown(screen.getByRole("button", { name: 'Delete "counter"' }), { key: "Enter" });

    expect(onLoad).not.toHaveBeenCalled();
  });

  it("still loads on a click of the row", () => {
    const onLoad = jest.fn();
    render(<LoadModal onLoad={onLoad} onClose={jest.fn()} />);

    fireEvent.click(screen.getByRole("button", { name: 'Load "blinker"' }));

    expect(onLoad).toHaveBeenCalledWith("blinker");
  });
});

describe("Examples", () => {
  const examples = [
    { title: "Hello", description: "Prints a greeting", source: "; HELLO" },
    { title: "Counter", source: ["; LINE 1", "; LINE 2"] },
  ];

  it("offers each example as something the keyboard can reach and choose", () => {
    const onSelect = jest.fn();
    render(<ExampleModal examples={examples} machineName="KIM-1" onSelect={onSelect} onClose={jest.fn()} />);
    const row = screen.getByRole("button", { name: /Hello/ });

    expect(row).toHaveAttribute("tabindex", "0");
    fireEvent.keyDown(row, { key: "Enter" });
    fireEvent.keyDown(screen.getByRole("button", { name: /Counter/ }), { key: " " });

    expect(onSelect.mock.calls).toEqual([["; HELLO"], ["; LINE 1\n; LINE 2"]]);
  });

  it("shows an example's first lines while the keyboard is on it, as it does under the mouse", () => {
    render(<ExampleModal examples={examples} machineName="KIM-1" onSelect={jest.fn()} onClose={jest.fn()} />);

    fireEvent.focus(screen.getByRole("button", { name: /Counter/ }));

    expect(document.querySelector("pre")).toHaveTextContent("; LINE 1");
  });
});
