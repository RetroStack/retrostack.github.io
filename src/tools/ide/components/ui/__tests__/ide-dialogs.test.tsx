/**
 * The IDE's own dialogs: Load, Examples, Settings and the one-line prompt.
 *
 * They share a Modal that had a dialog's role and no hold on the focus: Tab
 * walked out of it into the page behind, and closing it left the focus
 * wherever it had wandered. In Load and Examples the rows answered a click
 * and nothing else, so a saved source or an example could not be chosen from
 * the keyboard at all.
 */
import "@/tools/ide/testing/dom-setup";
import { useState } from "react";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import ExampleModal from "@/tools/ide/components/ui/ExampleModal";
import LoadModal from "@/tools/ide/components/ui/LoadModal";
import Modal from "@/tools/ide/components/ui/Modal";
import { BreakpointConditionPrompt } from "@/tools/ide/components/debugger/BreakpointConditionPrompt";
import TextPromptModal from "@/tools/ide/components/ui/TextPromptModal";
import { useDebuggerStore } from "@/tools/ide/store/debugger-store";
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

describe("the one-line prompt, asked something an empty answer answers", () => {
  it("refuses an empty answer unless it is told one is an answer", () => {
    const onConfirm = jest.fn();
    render(<TextPromptModal title="Save Program" label="Name" onConfirm={onConfirm} onClose={jest.fn()} />);

    expect(screen.getByRole("button", { name: "OK" })).toBeDisabled();
    fireEvent.keyDown(screen.getByLabelText("Name"), { key: "Enter" });
    expect(onConfirm).not.toHaveBeenCalled();
  });

  it("takes an empty answer where one is allowed, by the button and by Enter", () => {
    const onConfirm = jest.fn();
    const onClose = jest.fn();
    render(<TextPromptModal title="Breakpoint" label="Condition" initialValue="A = 1" allowEmpty onConfirm={onConfirm} onClose={onClose} />);
    const field = screen.getByLabelText("Condition");

    fireEvent.change(field, { target: { value: "   " } });
    expect(screen.getByRole("button", { name: "OK" })).toBeEnabled();
    fireEvent.click(screen.getByRole("button", { name: "OK" }));
    fireEvent.keyDown(field, { key: "Enter" });

    expect(onConfirm.mock.calls).toEqual([[""], [""]]);
    expect(onClose).toHaveBeenCalledTimes(2);
  });
});

/*
 * "Add/Edit Conditional Breakpoint" in the editor's menu asked its question in
 * the browser's own prompt box: unstyled, in the browser's language, and
 * blocking the page with the machine running behind it. It was the last one
 * on the site.
 */
describe("the breakpoint condition question", () => {
  const breakpoints = () => useDebuggerStore.getState().breakpoints.map(({ line, condition, enabled }) => ({ line, condition, enabled }));
  const ask = (line: number) => {
    const onClose = jest.fn();
    render(<BreakpointConditionPrompt line={line} onClose={onClose} />);
    return { onClose, field: screen.getByRole("textbox") as HTMLInputElement };
  };
  beforeEach(() => useDebuggerStore.setState({ breakpoints: [] }));

  it("is asked in a dialog of the site's, which says what a condition looks like", () => {
    ask(7);

    expect(screen.getByRole("dialog", { name: "Breakpoint Condition" })).toBeInTheDocument();
    expect(screen.getByText(/A = 0xFF, HL >= 0x4000, B != 0/)).toBeInTheDocument();
  });

  it("puts a breakpoint with the condition on a line that had none", () => {
    const { field, onClose } = ask(7);
    expect(field.value).toBe("");

    fireEvent.change(field, { target: { value: "A = 0xFF" } });
    fireEvent.click(screen.getByRole("button", { name: "OK" }));

    expect(breakpoints()).toEqual([{ line: 7, condition: "A = 0xFF", enabled: true }]);
    expect(onClose).toHaveBeenCalled();
  });

  it("shows the condition a breakpoint has, and changes it", () => {
    useDebuggerStore.getState().addBreakpointAtLine(7, "B != 0");
    const { field } = ask(7);
    expect(field.value).toBe("B != 0");

    fireEvent.change(field, { target: { value: "HL >= 0x4000" } });
    fireEvent.keyDown(field, { key: "Enter" });

    expect(breakpoints()).toEqual([{ line: 7, condition: "HL >= 0x4000", enabled: true }]);
  });

  it("clears the condition on an empty answer, and keeps the breakpoint", () => {
    useDebuggerStore.getState().addBreakpointAtLine(7, "B != 0");
    const { field } = ask(7);

    fireEvent.change(field, { target: { value: "" } });
    fireEvent.click(screen.getByRole("button", { name: "OK" }));

    expect(breakpoints()).toEqual([{ line: 7, condition: "", enabled: true }]);
  });

  it("puts a plain breakpoint on a line that had none when the answer is empty", () => {
    ask(9);

    fireEvent.click(screen.getByRole("button", { name: "OK" }));

    expect(breakpoints()).toEqual([{ line: 9, condition: undefined, enabled: true }]);
  });

  it("changes nothing when it is cancelled", () => {
    useDebuggerStore.getState().addBreakpointAtLine(7, "B != 0");
    const { field, onClose } = ask(7);

    fireEvent.change(field, { target: { value: "something else" } });
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));

    expect(breakpoints()).toEqual([{ line: 7, condition: "B != 0", enabled: true }]);
    expect(onClose).toHaveBeenCalled();
  });
});

describe("the IDE's dialog box", () => {
  // It was drawn half see-through over the dimmed page, with the editor's text showing through its own.
  it("is solid", () => {
    render(
      <Modal title="Load Saved Program" onClose={jest.fn()}>
        content
      </Modal>,
    );

    expect(screen.getByRole("dialog", { name: "Load Saved Program" }).className).toMatch(/(^|\s)bg-retro-navy(\s|$)/);
  });
});

describe("Load Saved Program", () => {
  beforeEach(() => {
    window.localStorage.clear();
    saveNamedSource("blinker", "; BLINK", "trs80-model1");
    saveNamedSource("counter", "; COUNT", "trs80-model1");
  });

  it("offers each saved source as something the keyboard can reach and choose", async () => {
    const user = userEvent.setup();
    const onLoad = jest.fn();
    render(<LoadModal onLoad={onLoad} onClose={jest.fn()} />);
    const row = screen.getByRole("button", { name: 'Load "counter"' });

    row.focus();
    await user.keyboard("{Enter}");
    await user.keyboard(" ");

    expect(onLoad.mock.calls).toEqual([["counter"], ["counter"]]);
  });

  /*
   * The row was a button with the delete button inside it. What is inside a
   * button is its picture, not a control: a screen reader is not told of a
   * button in a button, so a saved program could be loaded by it and never
   * deleted.
   */
  it("has a source's delete button beside its load button, and not inside it", () => {
    render(<LoadModal onLoad={jest.fn()} onClose={jest.fn()} />);
    const row = screen.getByRole("button", { name: 'Load "counter"' });

    expect(row.tagName).toBe("BUTTON");
    expect(within(row).queryByRole("button")).toBeNull();
    expect(screen.getByRole("button", { name: 'Delete "counter"' })).toBeInTheDocument();
    expect(document.querySelector('[role="button"] button, button button')).toBeNull();
  });

  it("does not load a source when its delete button is the one that has the key", async () => {
    const user = userEvent.setup();
    const onLoad = jest.fn();
    render(<LoadModal onLoad={onLoad} onClose={jest.fn()} />);

    screen.getByRole("button", { name: 'Delete "counter"' }).focus();
    await user.keyboard("{Enter}");

    expect(onLoad).not.toHaveBeenCalled();
    // The key was the delete button's: it asks before it deletes.
    expect(screen.getByRole("alertdialog", { name: /Delete/ })).toBeInTheDocument();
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
