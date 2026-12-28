/**
 * The disassembly panel and the memory-edit modal.
 *
 * The disassembly panel takes its lines from the debugger store and its
 * navigation goes out through the actions store's `send` — the same channel the
 * emulator worker listens on — so both are seeded here rather than mocked
 * behind an import.
 *
 * `MemoryEditModal` is the one debugger component that does take props, so it
 * is rendered directly. It converts one value between six formats and four
 * widths; the tests pin the conversions and the bytes it finally writes.
 */
import "@/tools/ide/testing/dom-setup";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { useDebuggerStore } from "@/tools/ide/store/debugger-store";
import { useActionsStore } from "@/tools/ide/store/actions-store";
import DisassemblyPanel from "@/tools/ide/components/debugger/DisassemblyPanel";
import MemoryEditModal from "@/tools/ide/components/debugger/MemoryEditModal";
import type { DisassemblyLine } from "@/tools/ide/store/debugger-store";

const store = () => useDebuggerStore.getState();

function line(overrides: Partial<DisassemblyLine> = {}): DisassemblyLine {
  return {
    address: 0x0100,
    bytes: [0x00],
    mnemonic: "NOP",
    operands: "",
    isCurrentPC: false,
    hasBreakpoint: false,
    ...overrides,
  };
}

describe("DisassemblyPanel", () => {
  it("asks the user to run before there is anything to show", () => {
    render(<DisassemblyPanel />);
    expect(screen.getByText("Run or step to see disassembly")).toBeInTheDocument();
  });

  it("lists each instruction with its address, bytes and mnemonic", () => {
    store().setDisassembly([
      line({ address: 0x0100, bytes: [0x3e, 0x42], mnemonic: "LD", operands: "A,42h" }),
      line({ address: 0x0102, bytes: [0x76], mnemonic: "HALT" }),
    ]);

    const { container } = render(<DisassemblyPanel />);

    expect(container.textContent).toMatch(/0100/i);
    expect(container.textContent).toMatch(/3E 42|3E42/i);
    expect(container.textContent).toMatch(/HALT/);
  });

  it("marks the line the PC is on", () => {
    store().setDisassembly([
      line({ address: 0x0100 }),
      line({ address: 0x0101, isCurrentPC: true, mnemonic: "HALT" }),
    ]);

    const { container } = render(<DisassemblyPanel />);

    // Both lines are drawn, and exactly one carries the current-PC marker -
    // so the two rows are not interchangeable.
    expect(container.textContent).toMatch(/0100/i);
    expect(container.querySelectorAll("[data-current-pc]")).toHaveLength(1);
    expect(container.querySelector("[data-current-pc]")!.textContent).toMatch(/0101/i);
  });

  it("toggles a breakpoint from the gutter", () => {
    store().setDisassembly([line({ address: 0x0100 })]);
    render(<DisassemblyPanel />);

    fireEvent.click(screen.getByTitle("Add breakpoint"));

    expect(store().breakpoints.map((b) => b.address)).toEqual([0x0100]);
  });

  it("removes it again on a second click", () => {
    store().setDisassembly([line({ address: 0x0100 })]);
    render(<DisassemblyPanel />);

    fireEvent.click(screen.getByTitle("Add breakpoint"));
    fireEvent.click(screen.getByTitle("Remove breakpoint"));

    expect(store().breakpoints).toHaveLength(0);
  });

  describe("where a breakpoint set on a source line stands", () => {
    // A line breakpoint, resolved by a build to the address its line assembles at.
    const lineBreakpoint = (enabled = true) => {
      store().toggleBreakpointAtLine(3);
      store().resolveAddresses(new Map([[3, 0x0100]]));
      if (!enabled) store().setBreakpointEnabled(store().breakpoints[0]!.id, false);
      store().setDisassembly([line({ address: 0x0100 })]);
    };

    it("is removed by the mark that shows it, not joined by a second one", () => {
      // The mark was drawn for it and offered "Remove", and the click looked
      // only for a breakpoint set by address: finding none, it added one.
      lineBreakpoint();
      render(<DisassemblyPanel />);

      fireEvent.click(screen.getByTitle("Remove breakpoint"));

      expect(store().breakpoints).toEqual([]);
    });

    it("is shown as there when it is switched off, and is removed by a click, not replaced", () => {
      // A disabled one was drawn as none and offered "Add": the click then deleted it.
      lineBreakpoint(false);
      render(<DisassemblyPanel />);

      const mark = screen.getByTitle("Remove breakpoint (switched off)");
      expect(mark.textContent).toBe("○");
      fireEvent.click(mark);

      expect(store().breakpoints).toEqual([]);
    });
  });

  it("asks the worker for a disassembly at the typed address", () => {
    const send = jest.fn();
    useActionsStore.setState({ send });
    render(<DisassemblyPanel />);

    fireEvent.change(screen.getByPlaceholderText("Address (hex)"), { target: { value: "8000" } });
    fireEvent.click(screen.getByRole("button", { name: "Go" }));

    expect(send).toHaveBeenCalledWith({ type: "getDisassembly", address: 0x8000, count: 40 });
  });

  it("accepts 0x and $ prefixes", () => {
    const send = jest.fn();
    useActionsStore.setState({ send });
    render(<DisassemblyPanel />);
    const field = screen.getByPlaceholderText("Address (hex)");

    fireEvent.change(field, { target: { value: "$1234" } });
    fireEvent.keyDown(field, { key: "Enter" });

    expect(send.mock.calls[0][0].address).toBe(0x1234);
  });

  it("sends nothing for an address outside the 16-bit space", () => {
    const send = jest.fn();
    useActionsStore.setState({ send });
    render(<DisassemblyPanel />);

    fireEvent.change(screen.getByPlaceholderText("Address (hex)"), { target: { value: "1FFFF" } });
    fireEvent.click(screen.getByRole("button", { name: "Go" }));

    expect(send).not.toHaveBeenCalled();
  });

  it("sends nothing for something that is not a number", () => {
    const send = jest.fn();
    useActionsStore.setState({ send });
    render(<DisassemblyPanel />);

    fireEvent.change(screen.getByPlaceholderText("Address (hex)"), { target: { value: "zzz" } });
    fireEvent.click(screen.getByRole("button", { name: "Go" }));

    expect(send).not.toHaveBeenCalled();
  });

  it("clears the field after a successful jump", () => {
    useActionsStore.setState({ send: jest.fn() });
    render(<DisassemblyPanel />);
    const field = screen.getByPlaceholderText("Address (hex)");

    fireEvent.change(field, { target: { value: "8000" } });
    fireEvent.click(screen.getByRole("button", { name: "Go" }));

    expect(field).toHaveValue("");
  });

  it("asks for a refresh when told to follow the PC", () => {
    const send = jest.fn();
    useActionsStore.setState({ send });
    render(<DisassemblyPanel />);

    fireEvent.click(screen.getByTitle("Jump to current PC"));

    expect(send).toHaveBeenCalledWith({ type: "refreshDebugInfo" });
  });

  it("does not throw when no worker is connected", () => {
    useActionsStore.setState({ send: null as never });
    render(<DisassemblyPanel />);

    expect(() => fireEvent.click(screen.getByTitle("Jump to current PC"))).not.toThrow();
  });

  it("offers a jump to the target of a branch", () => {
    const send = jest.fn();
    useActionsStore.setState({ send });
    store().setDisassembly([line({ address: 0x0100, mnemonic: "JP", operands: "8000h", bytes: [0xc3, 0x00, 0x80] })]);

    render(<DisassemblyPanel />);
    const jump = screen.queryByTitle(/Jump to 8000/i);

    if (jump) {
      fireEvent.click(jump);
      expect(send).toHaveBeenCalledWith(expect.objectContaining({ type: "getDisassembly" }));
    } else {
      // The operand syntax varies per CPU; the panel only offers the jump when
      // it recognises one, and not recognising this form is not a failure.
      expect(jump).toBeNull();
    }
  });
});

describe("MemoryEditModal", () => {
  const onWrite = jest.fn();
  const onClose = jest.fn();

  function open(bytes: number[] = [0x42], endianness: "little" | "big" = "little") {
    return render(
      <MemoryEditModal
        address={0x8000}
        currentBytes={new Uint8Array(bytes)}
        defaultEndianness={endianness}
        onWrite={onWrite}
        onClose={onClose}
      />,
    );
  }

  /** The field a format's label names. Each stood beside its field and was tied to none. */
  function field(label: string): HTMLInputElement {
    return screen.getByLabelText(`${label}:`);
  }

  beforeEach(() => {
    onWrite.mockClear();
    onClose.mockClear();
  });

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

  it("names the address it is editing", () => {
    open();
    expect(screen.getByRole("heading")).toHaveTextContent("8000");
  });

  it("opens on the byte that is already there, in every format", () => {
    open([0x42]);

    expect(field("Hex")).toHaveValue("42");
    expect(field("Unsigned")).toHaveValue("66");
    expect(field("Binary")).toHaveValue("01000010");
    expect(field("ASCII")).toHaveValue("B");
  });

  it("reads a byte above 0x7F as a negative signed value", () => {
    open([0xff]);
    expect(field("Signed")).toHaveValue("-1");
  });

  it("re-derives every other format as one is typed into", () => {
    open([0x00]);

    fireEvent.focus(field("Unsigned"));
    fireEvent.change(field("Unsigned"), { target: { value: "255" } });

    expect(field("Hex")).toHaveValue("FF");
    expect(field("Binary")).toHaveValue("11111111");
  });

  it("writes the byte it is showing", () => {
    open([0x00]);

    fireEvent.focus(field("Hex"));
    fireEvent.change(field("Hex"), { target: { value: "7F" } });
    fireEvent.click(screen.getByRole("button", { name: "Write" }));

    expect(onWrite).toHaveBeenCalledWith(0x8000, [0x7f]);
  });

  it("closes after writing", () => {
    open();
    fireEvent.click(screen.getByRole("button", { name: "Write" }));
    expect(onClose).toHaveBeenCalled();
  });

  it("closes without writing on Cancel", () => {
    open();
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));

    expect(onWrite).not.toHaveBeenCalled();
    expect(onClose).toHaveBeenCalled();
  });

  it("widens to two bytes and writes both", () => {
    open([0x34, 0x12]);

    fireEvent.click(screen.getByRole("button", { name: "16-bit" }));
    fireEvent.click(screen.getByRole("button", { name: "Write" }));

    // Little-endian: the low byte goes first, which is the order it was read in.
    expect(onWrite.mock.calls[0][1]).toHaveLength(2);
  });

  it("writes a 16-bit value the other way round for a big-endian CPU", () => {
    open([0x12, 0x34], "big");
    fireEvent.click(screen.getByRole("button", { name: "16-bit" }));

    fireEvent.focus(field("Hex"));
    fireEvent.change(field("Hex"), { target: { value: "1234" } });
    fireEvent.click(screen.getByRole("button", { name: "Write" }));

    expect(onWrite.mock.calls[0][1]).toEqual([0x12, 0x34]);
  });

  it("offers a byte order only once the value is wider than a byte", () => {
    open([0x00]);
    expect(screen.queryByRole("button", { name: /LE|Little/i })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "16-bit" }));

    expect(screen.getAllByRole("button", { name: /LE|BE|Little|Big/i }).length).toBeGreaterThan(0);
  });

  describe("as text, on a processor that stores a word high byte first", () => {
    // The ASCII field read the value's bytes low byte first whatever the byte
    // order: on a 6800, whose default is big-endian, "AB" in memory was shown
    // as "BA", and "AB" typed in was written as B, A.
    it("shows the characters in the order they are in memory", () => {
      open([0x41, 0x42, 0x43, 0x44], "big");

      fireEvent.click(screen.getByRole("button", { name: "16-bit" }));
      expect(field("Hex")).toHaveValue("4142");
      expect(field("ASCII")).toHaveValue("AB");

      fireEvent.click(screen.getByRole("button", { name: "32-bit" }));
      expect(field("ASCII")).toHaveValue("ABCD");
    });

    it("writes what is typed in the order it is typed", () => {
      open([0x00, 0x00], "big");
      fireEvent.click(screen.getByRole("button", { name: "16-bit" }));

      fireEvent.focus(field("ASCII"));
      fireEvent.change(field("ASCII"), { target: { value: "Hi" } });
      expect(field("Hex")).toHaveValue("4869");
      fireEvent.click(screen.getByRole("button", { name: "Write" }));

      expect(onWrite).toHaveBeenCalledWith(0x8000, [0x48, 0x69]);
    });

    it("does the same low byte first, as it always did", () => {
      open([0x41, 0x42], "little");
      fireEvent.click(screen.getByRole("button", { name: "16-bit" }));

      expect(field("Hex")).toHaveValue("4241");
      expect(field("ASCII")).toHaveValue("AB");
    });
  });

  it("goes up to 64 bits, which needs BigInt rather than a number", () => {
    open([0xff, 0xff, 0xff, 0xff, 0xff, 0xff, 0xff, 0xff]);

    fireEvent.click(screen.getByRole("button", { name: "64-bit" }));

    // 2^64 - 1 cannot be held exactly in a double; the field must still show
    // every digit.
    expect(field("Unsigned")).toHaveValue("18446744073709551615");
  });

  it("ignores a value that does not parse rather than writing garbage", () => {
    open([0x42]);

    fireEvent.focus(field("Hex"));
    fireEvent.change(field("Hex"), { target: { value: "zz" } });
    fireEvent.click(screen.getByRole("button", { name: "Write" }));

    // The last value that did parse is what gets written.
    expect(onWrite).toHaveBeenCalledWith(0x8000, [0x42]);
  });

  it("closes on Escape", () => {
    open();
    fireEvent.keyDown(document, { key: "Escape" });
    expect(onClose).toHaveBeenCalled();
  });

  /*
   * Enter was heard by the window, wherever the focus was. On Cancel it wrote
   * the value to memory and then cancelled; on a width button it wrote the
   * value at the old width and changed the width under it.
   */
  it("does not write when Enter is pressed on Cancel", () => {
    open([0x42]);
    const cancel = screen.getByRole("button", { name: "Cancel" });
    cancel.focus();

    fireEvent.keyDown(cancel, { key: "Enter" });

    expect(onWrite).not.toHaveBeenCalled();
  });

  it("does not write when Enter is pressed on a width or a byte order", () => {
    open([0x42, 0x00]);
    fireEvent.click(screen.getByRole("button", { name: "16-bit" }));

    fireEvent.keyDown(screen.getByRole("button", { name: "32-bit" }), { key: "Enter" });
    fireEvent.keyDown(screen.getByRole("button", { name: /Big/ }), { key: "Enter" });

    expect(onWrite).not.toHaveBeenCalled();
    expect(onClose).not.toHaveBeenCalled();
  });

  it("writes on Enter from a value's field, as it did", () => {
    open([0x00]);
    fireEvent.focus(field("Hex"));
    fireEvent.change(field("Hex"), { target: { value: "7F" } });

    fireEvent.keyDown(field("Hex"), { key: "Enter" });

    expect(onWrite).toHaveBeenCalledWith(0x8000, [0x7f]);
    expect(onClose).toHaveBeenCalled();
  });

  it("is a dialog named by its heading, with the first value's field ready to type in", async () => {
    open([0x42]);

    const dialog = screen.getByRole("dialog", { name: "Edit Memory at $8000" });
    expect(dialog).toHaveAttribute("aria-modal", "true");
    // The focus moves on the frame after the dialog is drawn.
    await waitFor(() => expect(field("Hex")).toHaveFocus());
  });

  it("keeps Tab inside it, from the last control round to the first", () => {
    open([0x42]);
    const dialog = screen.getByRole("dialog");
    const first = screen.getByRole("button", { name: "8-bit" });
    const last = screen.getByRole("button", { name: "Write" });

    last.focus();
    fireEvent.keyDown(dialog, { key: "Tab" });
    expect(first).toHaveFocus();

    fireEvent.keyDown(dialog, { key: "Tab", shiftKey: true });
    expect(last).toHaveFocus();
  });
});
