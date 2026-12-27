/**
 * Which keys are the running machine's, and which belong to the page they
 * were pressed on.
 */
import "@/tools/ide/testing/dom-setup";
import { act, fireEvent, render, screen } from "@testing-library/react";
import TerminalPanel from "@/tools/ide/components/emulator/TerminalPanel";
import { IDE_SHORTCUTS, isMachineKey } from "@/tools/ide/lib/shortcuts";
import { useEmulatorStore } from "@/tools/ide/store/emulator-store";
import { useTerminalStore } from "@/tools/ide/store/terminal-store";

const inBody = (html: string) => {
  document.body.innerHTML = html;
  return document.body.querySelector("[data-here]") as HTMLElement;
};

afterEach(() => {
  document.body.innerHTML = "";
});

describe("a key pressed while the machine runs", () => {
  it("is the machine's on the page itself and with no target at all", () => {
    expect(isMachineKey({ key: "a", target: document.body })).toBe(true);
    expect(isMachineKey({ key: "Enter", target: document.body })).toBe(true);
    expect(isMachineKey({ key: "a", target: null })).toBe(true);
  });

  it.each([
    ["a text field", "<input data-here>"],
    ["a text area", "<textarea data-here></textarea>"],
    ["the editor", '<div class="monaco-editor"><div data-here></div></div>'],
    ["the terminal, which sends what is typed itself", "<div data-takes-typing tabindex='0'><span data-here></span></div>"],
    ["a dialog", '<div role="dialog"><button data-here>OK</button></div>'],
    ["an open menu", '<div role="menu"><div role="menuitem" tabindex="-1" data-here>Load</div></div>'],
    ["an open list of choices", '<div role="listbox"><div role="option" tabindex="-1" data-here>KIM-1</div></div>'],
  ])("is not the machine's in %s", (_where, html) => {
    const target = inBody(html);

    for (const key of ["a", " ", "Enter", "ArrowDown", "Backspace"]) expect([key, isMachineKey({ key, target })]).toEqual([key, false]);
  });

  it("is not the machine's anywhere while a dialog is open over the page", () => {
    // The focus can be left behind on the page when a dialog opens.
    const target = inBody('<button data-here>Run</button><div role="dialog" aria-modal="true">Save as</div>');

    expect(isMachineKey({ key: "a", target })).toBe(false);
  });

  it("is the button's when it is Space or Enter on a button somebody tabbed to, and the machine's when it is anything else", () => {
    const button = inBody("<button data-here>Pause</button>");
    button.focus();

    expect(isMachineKey({ key: "Enter", target: button })).toBe(false);
    expect(isMachineKey({ key: " ", target: button })).toBe(false);
    expect(isMachineKey({ key: "a", target: button })).toBe(true);
  });

  it("is the machine's on a button that was only clicked: Run was, and what is typed next is for the machine", () => {
    // A click leaves the focus on the button without showing it. Nothing here has the focus, as there.
    const button = inBody("<button data-here>Run</button>");

    expect(isMachineKey({ key: "Enter", target: button })).toBe(true);
    expect(isMachineKey({ key: " ", target: button })).toBe(true);
  });

  it("is never the machine's when it is Tab, which is how the keyboard leaves", () => {
    expect(isMachineKey({ key: "Tab", target: document.body })).toBe(false);
  });
});

describe("the terminal", () => {
  const sent: number[] = [];

  beforeEach(() => {
    sent.length = 0;
    act(() => {
      useEmulatorStore.setState({ hasSerial: true });
      useTerminalStore.setState({ sendInput: (code: number) => sent.push(code) });
    });
  });

  const terminal = () => document.querySelector("[data-takes-typing]") as HTMLElement;

  it("lets Tab go, so the keyboard can leave it", () => {
    // It took Tab for the machine and stopped it there: whoever tabbed in could not tab out.
    render(<TerminalPanel />);

    const moved = fireEvent.keyDown(terminal(), { key: "Tab" });
    const movedBack = fireEvent.keyDown(terminal(), { key: "Tab", shiftKey: true });

    // fireEvent answers false when the event's default was prevented.
    expect([moved, movedBack]).toEqual([true, true]);
    expect(sent).toEqual([]);
  });

  it("still sends a tab to the machine on Ctrl+I, and says so", () => {
    render(<TerminalPanel />);

    fireEvent.keyDown(terminal(), { key: "i", ctrlKey: true });

    expect(sent).toEqual([0x09]);
    expect(screen.getByLabelText("Terminal")).toHaveAccessibleDescription(/Tab moves on; Ctrl\+I sends it a tab/);
    const rows: { keys: string; action: string }[] = IDE_SHORTCUTS.flatMap((group) => [...group.items]);
    expect(rows.find((row) => row.keys === "Ctrl+I")?.action).toMatch(/tab in the terminal/);
  });

  it("sends the arrows, a control code and DEL as a terminal does", () => {
    render(<TerminalPanel />);

    fireEvent.keyDown(terminal(), { key: "ArrowUp" });
    fireEvent.keyDown(terminal(), { key: "c", ctrlKey: true });
    fireEvent.keyDown(terminal(), { key: "Delete" });
    // No byte of the terminal's: nothing is sent.
    fireEvent.keyDown(terminal(), { key: "F1" });

    expect(sent).toEqual([0x1b, 0x41, 0x03, 0x7f]);
  });

  it("sends everything else it sent before", () => {
    render(<TerminalPanel />);

    fireEvent.keyDown(terminal(), { key: "A" });
    fireEvent.keyDown(terminal(), { key: "Enter" });
    fireEvent.keyDown(terminal(), { key: "Escape" });

    expect(sent).toEqual([0x41, 0x0d, 0x1b]);
  });

  /*
   * The printer's paper and the BASIC output each had a Clear. The terminal
   * had none: what a program wrote an hour ago stayed on the screen until the
   * machine was switched, and the store's clear had no caller.
   */
  describe("Clear", () => {
    const written = () => useTerminalStore.getState().terminal.getScreen().map((row) => row.trimEnd()).filter(Boolean);

    beforeEach(() => act(() => useTerminalStore.getState().resetTerminal()));

    it("empties the screen and puts the cursor at the top", () => {
      act(() => useTerminalStore.getState().appendOutput([0x48, 0x49, 0x0d, 0x0a, 0x3e]));
      render(<TerminalPanel />);
      expect(written()).toEqual(["HI", ">"]);

      fireEvent.click(screen.getByRole("button", { name: "Clear" }));

      expect(written()).toEqual([]);
      expect(useTerminalStore.getState()).toMatchObject({ cursorX: 0, cursorY: 0 });
    });

    it("is beside the terminal and not in it: pressing it sends the machine nothing", () => {
      render(<TerminalPanel />);
      const clear = screen.getByRole("button", { name: "Clear" });

      // What is typed in the terminal goes to the machine, a Space or an Enter on a button in it included.
      expect(terminal().contains(clear)).toBe(false);
      fireEvent.keyDown(clear, { key: "Enter" });
      fireEvent.keyDown(clear, { key: " " });
      fireEvent.click(clear);

      expect(sent).toEqual([]);
    });

    it("is not offered on a machine with no serial port, which has no terminal to clear", () => {
      act(() => useEmulatorStore.setState({ hasSerial: false }));
      render(<TerminalPanel />);

      expect(screen.getByText(/This machine has no serial port/)).toBeInTheDocument();
      expect(screen.queryByRole("button", { name: "Clear" })).toBeNull();
    });
  });
});
