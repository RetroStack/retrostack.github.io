/**
 * The debugger's hex fields: breakpoint and watchpoint addresses, the
 * disassembly's go-to, a register's value.
 *
 * Each parsed what was typed in its own way, and all of them with parseInt,
 * which reads as far as it can and stops: "12zz" was 12H. A breakpoint went in
 * at an address nobody typed. The forms the assembler takes were hit and miss:
 * `$4000` set a watchpoint and was not a breakpoint address at all.
 *
 * The three address fields share one placeholder now, so each has a name of
 * its own to be found by.
 *
 * (The memory panel's fields are in memory-panel.test.tsx.)
 */
import "@/tools/ide/testing/dom-setup";
import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useDebuggerStore } from "@/tools/ide/store/debugger-store";
import { useActionsStore } from "@/tools/ide/store/actions-store";
import { useEditorStore } from "@/tools/ide/store/editor-store";
import { useEmulatorStore } from "@/tools/ide/store/emulator-store";
import BreakpointsPanel from "@/tools/ide/components/debugger/BreakpointsPanel";
import DisassemblyPanel from "@/tools/ide/components/debugger/DisassemblyPanel";
import RegisterPanel from "@/tools/ide/components/debugger/RegisterPanel";

const store = () => useDebuggerStore.getState();
const HINT = "Enter a hex address 0000–FFFF";

/** Type into a field and press Enter. */
function enter(field: HTMLElement, text: string) {
  fireEvent.change(field, { target: { value: text } });
  fireEvent.keyDown(field, { key: "Enter" });
}

describe("the breakpoint address", () => {
  const field = () => screen.getByRole("textbox", { name: "Breakpoint address (hex)" });

  it.each(["4000", "0x4000", "$4000", "4000h"])("takes %s", (text) => {
    render(<BreakpointsPanel />);

    enter(field(), text);

    expect(store().breakpoints.map((bp) => bp.address)).toEqual([0x4000]);
    expect(field()).toHaveValue("");
  });

  it("adds nothing for 12zz, where it used to add a breakpoint at 12H, and says what it takes", () => {
    render(<BreakpointsPanel />);

    enter(field(), "12zz");

    expect(store().breakpoints).toEqual([]);
    expect(field()).toHaveAttribute("aria-invalid", "true");
    expect(screen.getByRole("alert")).toHaveTextContent(HINT);
    // What was typed is still there to be put right.
    expect(field()).toHaveValue("12zz");
  });

  it("takes the hint away as soon as the field is typed in again", () => {
    render(<BreakpointsPanel />);
    enter(field(), "10000");
    expect(screen.getByRole("alert")).toHaveTextContent(HINT);

    fireEvent.change(field(), { target: { value: "1000" } });

    expect(screen.queryByRole("alert")).toBeNull();
    expect(field()).not.toHaveAttribute("aria-invalid");
  });
});

describe("the watchpoint address", () => {
  const field = () => screen.getByRole("textbox", { name: "Watchpoint address (hex)" });

  it.each(["4000", "0x4000", "$4000", "4000h"])("takes %s", (text) => {
    render(<BreakpointsPanel />);

    enter(field(), text);

    expect(store().watchpoints.map((wp) => wp.address)).toEqual([0x4000]);
  });

  it("adds nothing for 12zz, and says what it takes", () => {
    render(<BreakpointsPanel />);

    enter(field(), "12zz");

    expect(store().watchpoints).toEqual([]);
    expect(field()).toHaveAttribute("aria-invalid", "true");
    expect(screen.getByRole("alert")).toHaveTextContent(HINT);
  });

  it("names the button that removes one", () => {
    render(<BreakpointsPanel />);
    enter(field(), "4000");

    fireEvent.click(screen.getByRole("button", { name: "Remove watchpoint at 4000" }));

    expect(store().watchpoints).toEqual([]);
  });
});

describe("the disassembly's go-to", () => {
  const field = () => screen.getByRole("textbox", { name: "Go to address (hex)" });
  let send: jest.Mock;

  beforeEach(() => {
    send = jest.fn();
    useActionsStore.setState({ send });
  });

  it.each(["4000", "0x4000", "$4000", "4000h"])("takes %s", (text) => {
    render(<DisassemblyPanel />);

    enter(field(), text);

    expect(send).toHaveBeenCalledWith({ type: "getDisassembly", address: 0x4000, count: 40 });
  });

  it("goes nowhere for 12zz, where it used to go to 12H, and says what it takes", () => {
    render(<DisassemblyPanel />);

    enter(field(), "12zz");

    expect(send).not.toHaveBeenCalled();
    expect(field()).toHaveAttribute("aria-invalid", "true");
    expect(screen.getByRole("alert")).toHaveTextContent(HINT);
  });
});

describe("a register's value", () => {
  let send: jest.Mock;

  beforeEach(() => {
    send = jest.fn();
    useActionsStore.setState({ send });
    useEditorStore.setState({ cpu: "z80" });
    useEmulatorStore.setState({ cpuState: { a: 0x42, f: 0, pc: 0x8000, sp: 0xffff }, prevCpuState: {} });
  });

  /** Open the editor on the program counter and type into it. */
  function editPc(text: string) {
    render(<RegisterPanel />);
    const value = screen.getAllByTitle("Click to edit").find((span) => span.parentElement?.textContent?.startsWith("PC:"))!;
    fireEvent.click(value);
    enter(screen.getByDisplayValue(value.textContent!), text);
  }

  // The value was a span that answered a click. A register could not be changed without a mouse.
  it("is a button the keyboard can reach, named by its register, and Enter opens its field", async () => {
    const user = userEvent.setup();
    render(<RegisterPanel />);
    const pc = screen.getByRole("button", { name: /^Edit PC, / });

    pc.focus();
    await user.keyboard("{Enter}");
    const field = screen.getByDisplayValue(/8000/i);
    expect(field).toHaveFocus();
    await user.clear(field);
    await user.type(field, "1234{Enter}");

    expect(send).toHaveBeenCalledWith({ type: "writeRegister", register: "pc", value: 0x1234 });
  });

  it.each(["1234", "0x1234", "$1234", "1234h"])("takes %s", (text) => {
    editPc(text);

    expect(send).toHaveBeenCalledWith({ type: "writeRegister", register: "pc", value: 0x1234 });
  });

  it("writes nothing for 12zz, where it used to write 12H", () => {
    editPc("12zz");

    expect(send).not.toHaveBeenCalled();
  });
});

describe("a register whose row is not called what the processor calls it", () => {
  let send: jest.Mock;

  beforeEach(() => {
    send = jest.fn();
    useActionsStore.setState({ send });
  });

  /** Click the value of the row labelled `name`, type, and press Enter. */
  function edit(name: string, text: string) {
    const value = screen.getAllByTitle("Click to edit").find((span) => span.parentElement?.textContent?.startsWith(`${name}:`))!;
    fireEvent.click(value);
    enter(screen.getByDisplayValue(value.textContent!), text);
  }

  it("writes the 6800's ACCA to register a: it was sent as acca, which the processor has not got", () => {
    useEditorStore.setState({ cpu: "m6800" });
    useEmulatorStore.setState({ cpuState: { a: 0x11, b: 0x22, ccr: 0xc0, ix: 0, sp: 0xa07f, pc: 0x100 }, prevCpuState: {} });
    render(<RegisterPanel />);

    edit("ACCA", "42");
    edit("ACCB", "43");

    expect(send.mock.calls.map(([message]) => message)).toEqual([
      { type: "writeRegister", register: "a", value: 0x42 },
      { type: "writeRegister", register: "b", value: 0x43 },
    ]);
  });

  it("writes the 8080's Flags to register f", () => {
    useEditorStore.setState({ cpu: "i8080" });
    useEmulatorStore.setState({ cpuState: { a: 0, f: 0x02, pc: 0, sp: 0 }, prevCpuState: {} });
    render(<RegisterPanel />);

    edit("Flags", "D7");

    expect(send).toHaveBeenCalledWith({ type: "writeRegister", register: "f", value: 0xd7 });
  });

  describe("a flag", () => {
    it("sets its own bit of the flags register and leaves the others: CY on an 8080", () => {
      useEditorStore.setState({ cpu: "i8080" });
      useEmulatorStore.setState({ cpuState: { a: 0, f: 0x82, pc: 0, sp: 0 }, prevCpuState: {} });
      render(<RegisterPanel />);

      edit("CY", "1");

      expect(send).toHaveBeenCalledWith({ type: "writeRegister", register: "f", value: 0x83 });
    });

    it("clears it, too: N on a 6800, whose flags are in ccr", () => {
      useEditorStore.setState({ cpu: "m6800" });
      useEmulatorStore.setState({ cpuState: { a: 0, b: 0, ccr: 0xcd, ix: 0, sp: 0, pc: 0 }, prevCpuState: {} });
      render(<RegisterPanel />);

      edit("N", "0");

      expect(send).toHaveBeenCalledWith({ type: "writeRegister", register: "ccr", value: 0xc5 });
    });

    it("is not the register of the same letter: the Z80's C flag was written to register C", () => {
      useEditorStore.setState({ cpu: "z80" });
      useEmulatorStore.setState({ cpuState: { a: 0, f: 0x40, b: 0x12, c: 0x34, pc: 0, sp: 0 }, prevCpuState: {} });
      render(<RegisterPanel />);

      edit("C", "1");

      expect(send).toHaveBeenCalledWith({ type: "writeRegister", register: "f", value: 0x41 });
    });

    it("takes 0 or 1 and nothing else", () => {
      useEditorStore.setState({ cpu: "m6502" });
      useEmulatorStore.setState({ cpuState: { a: 0, x: 0, y: 0, sp: 0xfd, p: 0x24, pc: 0 }, prevCpuState: {} });
      render(<RegisterPanel />);

      edit("Z", "2");
      expect(send).not.toHaveBeenCalled();

      edit("Z", "1");
      expect(send).toHaveBeenCalledWith({ type: "writeRegister", register: "p", value: 0x26 });
    });
  });

  it("writes the Z80's AF' as the pair it is", () => {
    useEditorStore.setState({ cpu: "z80" });
    useEmulatorStore.setState({ cpuState: { a: 0, f: 0, a_: 0x12, f_: 0x34, pc: 0, sp: 0 }, prevCpuState: {} });
    render(<RegisterPanel />);

    edit("AF'", "ABCD");

    expect(send).toHaveBeenCalledWith({ type: "writeRegister", register: "af_", value: 0xabcd });
  });
});
