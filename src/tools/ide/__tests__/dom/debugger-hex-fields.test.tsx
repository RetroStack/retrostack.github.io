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
import "./setup";
import { fireEvent, render, screen } from "@testing-library/react";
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

  it.each(["1234", "0x1234", "$1234", "1234h"])("takes %s", (text) => {
    editPc(text);

    expect(send).toHaveBeenCalledWith({ type: "writeRegister", register: "pc", value: 0x1234 });
  });

  it("writes nothing for 12zz, where it used to write 12H", () => {
    editPc("12zz");

    expect(send).not.toHaveBeenCalled();
  });
});
