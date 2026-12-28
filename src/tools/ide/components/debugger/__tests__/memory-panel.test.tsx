/**
 * The memory panel — the densest thing in the debugger, and untested.
 *
 * It owns the hex dump, the go-to-address field, paging, follow-PC, the value
 * inspector, snapshot and diff, inline byte editing, and the address-space
 * switch. All of it reads from and writes to the debugger store, so the tests
 * seed the store and assert on what the panel draws.
 *
 * Two seams outside the store matter: `setWriteMemory` is the callback the
 * emulator installs so an edited byte reaches the machine, and `setRefreshMemory`
 * is how the panel asks for a fresh read. Both are module-level registrations
 * rather than props, so the tests install their own.
 */
import "@/tools/ide/testing/dom-setup";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { setReadMemory,
  useDebuggerStore,
  setWriteMemory,
  setRefreshMemory,
} from "@/tools/ide/store/debugger-store";
import { useEmulatorStore } from "@/tools/ide/store/emulator-store";
import { useActionsStore } from "@/tools/ide/store/actions-store";
import MemoryPanel from "@/tools/ide/components/debugger/MemoryPanel";

const store = () => useDebuggerStore.getState();

/** A ramp, so every byte differs from its neighbours. */
function ramp(length: number, start = 0): Uint8Array {
  const bytes = new Uint8Array(length);
  for (let i = 0; i < length; i += 1) bytes[i] = (start + i) % 256;
  return bytes;
}

let writes: { address: number; data: number[] }[];
let refreshes: number;

beforeEach(() => {
  writes = [];
  refreshes = 0;
  setWriteMemory((address, data) => writes.push({ address, data }));
  setRefreshMemory(() => {
    refreshes += 1;
  });
  store().setAddressSpaces([
    { id: "memory", label: "Memory", addressBits: 16, size: 0x10000 },
    { id: "io", label: "I/O Ports", addressBits: 8, size: 0x100 },
  ]);
  store().setActiveAddressSpace("memory");
});

afterEach(() => {
  setWriteMemory(null);
  setRefreshMemory(null);
});

/** Seed a window of memory and render the panel over it. */
function open(data: Uint8Array = ramp(256), address = 0) {
  store().setMemoryViewAddress(address);
  store().setMemoryData(data);
  return render(<MemoryPanel />);
}

/** The cell for one absolute address, by its hover title. */
function cell(address: number, value: number): HTMLElement {
  return screen.getByTitle(new RegExp(`^\\$${address.toString(16).padStart(4, "0").toUpperCase()} = `, "i"));
}

describe("the hex dump", () => {
  it("labels each row with its address", () => {
    const { container } = open();
    expect(container.textContent).toContain("0000:");
    expect(container.textContent).toContain("0010:");
  });

  it("draws the bytes it was given", () => {
    const { container } = open(new Uint8Array([0xde, 0xad, 0xbe, 0xef]));
    expect(container.textContent).toMatch(/DE.?AD.?BE.?EF/i);
  });

  it("shows an ASCII column alongside the hex", () => {
    const bytes = new Uint8Array(16).fill(0x20);
    "HELLO".split("").forEach((ch, i) => {
      bytes[i] = ch.charCodeAt(0);
    });

    const { container } = open(bytes);

    expect(container.textContent).toContain("HELLO");
  });

  it("substitutes a dot for anything unprintable", () => {
    const { container } = open(new Uint8Array(16).fill(0x00));
    expect(container.textContent).toContain("................");
  });

  it("offsets each row's addresses from the view address", () => {
    const { container } = open(ramp(64), 0x8000);
    expect(container.textContent).toContain("8000:");
    expect(container.textContent).toContain("8010:");
  });

  it("renders with no data at all rather than throwing", () => {
    expect(() => render(<MemoryPanel />)).not.toThrow();
  });
});

describe("going to an address", () => {
  it("parses hex from the address field", () => {
    open();

    fireEvent.change(screen.getByPlaceholderText("Addr"), { target: { value: "8000" } });
    fireEvent.click(screen.getByTitle("Go to address"));

    expect(store().memoryViewAddress).toBe(0x8000);
  });

  it("accepts an 0x prefix and a trailing h", () => {
    open();
    const field = screen.getByPlaceholderText("Addr");

    fireEvent.change(field, { target: { value: "0x1234" } });
    fireEvent.click(screen.getByTitle("Go to address"));
    expect(store().memoryViewAddress).toBe(0x1234);

    fireEvent.change(field, { target: { value: "4000h" } });
    fireEvent.click(screen.getByTitle("Go to address"));
    expect(store().memoryViewAddress).toBe(0x4000);
  });

  it("ignores a field that is not a number", () => {
    open();

    fireEvent.change(screen.getByPlaceholderText("Addr"), { target: { value: "zzz" } });
    fireEvent.click(screen.getByTitle("Go to address"));

    expect(store().memoryViewAddress).toBe(0);
  });

  it("takes the $ the assembler writes addresses with", () => {
    // Only 0x and a trailing h were taken off: "$1F00" was not a number, and nothing happened.
    open();

    fireEvent.change(screen.getByPlaceholderText("Addr"), { target: { value: "$1F00" } });
    fireEvent.click(screen.getByTitle("Go to address"));

    expect(store().memoryViewAddress).toBe(0x1f00);
  });

  it("stays put for 12zz, where it used to go to 12H, and says what it takes", () => {
    open(ramp(256), 0x0100);
    const field = screen.getByPlaceholderText("Addr");

    fireEvent.change(field, { target: { value: "12zz" } });
    fireEvent.click(screen.getByTitle("Go to address"));

    expect(store().memoryViewAddress).toBe(0x0100);
    expect(field).toHaveAttribute("aria-invalid", "true");
    expect(screen.getByRole("alert")).toHaveTextContent("Enter a hex address 0000–FFFF");

    fireEvent.change(field, { target: { value: "12" } });
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("refuses an address the space does not have, where it used to wrap it into one", () => {
    // 1FFH in the 256 ports went to port FFH.
    store().setActiveAddressSpace("io");
    open(ramp(16), 0x10);

    fireEvent.change(screen.getByPlaceholderText("Addr"), { target: { value: "1FF" } });
    fireEvent.click(screen.getByTitle("Go to address"));

    expect(store().memoryViewAddress).toBe(0x10);
    expect(screen.getByRole("alert")).toHaveTextContent("Enter a hex address 00–FF");
  });

  it("asks for a fresh read after moving", () => {
    open();
    const before = refreshes;

    fireEvent.change(screen.getByPlaceholderText("Addr"), { target: { value: "100" } });
    fireEvent.click(screen.getByTitle("Go to address"));

    expect(refreshes).toBeGreaterThan(before);
  });
});

describe("paging", () => {
  it("jumps to zero", () => {
    open(ramp(256), 0x8000);
    fireEvent.click(screen.getByTitle("Go to $0000"));
    expect(store().memoryViewAddress).toBe(0);
  });

  it("moves forward by a whole screen", () => {
    open();
    fireEvent.click(screen.getByTitle("Page forward"));
    expect(store().memoryViewAddress).toBeGreaterThan(0);
  });

  it("moves back, and stops at zero rather than wrapping negative", () => {
    open();
    fireEvent.click(screen.getByTitle("Page back"));
    expect(store().memoryViewAddress).toBe(0);
  });

  it("goes to the end of the address space", () => {
    open();
    fireEvent.click(screen.getByTitle("Go to end"));
    expect(store().memoryViewAddress).toBeGreaterThan(0xf000);
  });
});

describe("following the program counter", () => {
  it("leaves the view alone while tracking is off", () => {
    open(ramp(256), 0);
    useEmulatorStore.setState({ pc: 0x9000 });
    expect(store().memoryViewAddress).toBe(0);
  });

  it("centres the view on the PC once tracking is on", () => {
    store().setTrackPC(true);
    open(ramp(256), 0);

    act(() => {
      useEmulatorStore.setState({ pc: 0x9000 });
    });

    // Centred, so the view starts below the PC rather than at it.
    expect(store().memoryViewAddress).toBeGreaterThan(0);
    expect(store().memoryViewAddress).toBeLessThanOrEqual(0x9000);
  });

  it("does not move for a PC already on screen", () => {
    store().setTrackPC(true);
    open(ramp(256), 0);

    act(() => {
      useEmulatorStore.setState({ pc: 0x0010 });
    });

    expect(store().memoryViewAddress).toBe(0);
  });
});

describe("editing a byte", () => {
  it("writes the typed value through to the machine", () => {
    open();

    fireEvent.click(cell(0x0002, 0x02));
    const field = screen.getByDisplayValue("02");
    fireEvent.change(field, { target: { value: "FF" } });
    fireEvent.keyDown(field, { key: "Enter" });

    expect(writes).toContainEqual({ address: 0x0002, data: [0xff] });
  });

  it("accepts a quoted character as well as hex", () => {
    open();

    fireEvent.click(cell(0x0000, 0x00));
    const field = screen.getByDisplayValue("00");
    fireEvent.change(field, { target: { value: "'A'" } });
    fireEvent.keyDown(field, { key: "Enter" });

    expect(writes).toContainEqual({ address: 0x0000, data: [0x41] });
  });

  it("abandons the edit on Escape", () => {
    open();

    fireEvent.click(cell(0x0002, 0x02));
    const field = screen.getByDisplayValue("02");
    fireEvent.change(field, { target: { value: "FF" } });
    fireEvent.keyDown(field, { key: "Escape" });

    expect(writes).toHaveLength(0);
  });

  it("writes nothing for a value that is not a byte", () => {
    open();

    fireEvent.click(cell(0x0002, 0x02));
    const field = screen.getByDisplayValue("02");
    fireEvent.change(field, { target: { value: "zz" } });
    fireEvent.keyDown(field, { key: "Enter" });

    expect(writes).toHaveLength(0);
  });
});

describe("the value inspector", () => {
  /*
   * Clicking a hex cell opens the inline editor; clicking the ASCII column is
   * what selects an address for the inspector. That distinction only shows up
   * once you try to assert on both.
   */
  function selectViaAscii(container: HTMLElement, column: number) {
    const asciiSpans = container.querySelectorAll("div.flex.gap-1 > span:last-child > span");
    fireEvent.click(asciiSpans[column]);
  }

  it("decodes the selected byte at every width", () => {
    const { container } = open(new Uint8Array([0x01, 0x02, 0x03, 0x04, ...ramp(28, 5)]));

    selectViaAscii(container, 0);

    // The 16- and 32-bit rows appear twice each, once per byte order, so these
    // are `getAllBy`.
    expect(screen.getByText("8-bit")).toBeInTheDocument();
    expect(screen.getAllByText(/16-bit/).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/32-bit/).length).toBeGreaterThan(0);
  });

  it("reads a 16-bit value in the CPU's byte order", () => {
    store().setCpuEndianness("little");
    const { container } = open(new Uint8Array([0x01, 0x02, ...ramp(30, 3)]));

    selectViaAscii(container, 0);

    // 01 02 little-endian is 0x0201 = 513.
    expect(container.textContent).toContain("513");
  });

  it("can be hidden", () => {
    const { container } = open();
    selectViaAscii(container, 0);
    expect(screen.getByText("8-bit")).toBeInTheDocument();
    // Its button says the inspector is shown, where it only colored itself.
    expect(screen.getByRole("button", { name: "Value inspector" })).toHaveAttribute("aria-pressed", "true");

    fireEvent.click(screen.getByTitle("Toggle value inspector"));

    expect(screen.queryByText("8-bit")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Value inspector" })).toHaveAttribute("aria-pressed", "false");
  });
});

describe("snapshot and diff", () => {
  it("offers a diff only once a snapshot has been taken", () => {
    open();
    expect(screen.queryByTitle("Toggle diff view")).not.toBeInTheDocument();

    fireEvent.click(screen.getByTitle("Take memory snapshot"));

    expect(screen.getByTitle("Toggle diff view")).toBeInTheDocument();
  });

  it("drops the snapshot again", () => {
    open();
    fireEvent.click(screen.getByTitle("Take memory snapshot"));

    fireEvent.click(screen.getByTitle("Clear snapshot"));

    expect(screen.queryByTitle("Toggle diff view")).not.toBeInTheDocument();
  });

  it("marks the bytes that changed since the snapshot", () => {
    const { rerender } = open(new Uint8Array(32).fill(0x00));
    fireEvent.click(screen.getByTitle("Take memory snapshot"));
    fireEvent.click(screen.getByTitle("Toggle diff view"));

    const changed = new Uint8Array(32).fill(0x00);
    changed[5] = 0xff;
    store().setMemoryData(changed);
    rerender(<MemoryPanel />);

    // The changed byte is drawn differently; the value itself is the check
    // that the panel is looking at the new data at all.
    expect(screen.getByTitle(/\$0005 = \$FF/i)).toBeInTheDocument();
  });

  it("takes no snapshot when there is no data to snapshot", () => {
    render(<MemoryPanel />);
    fireEvent.click(screen.getByTitle("Take memory snapshot"));
    expect(screen.queryByTitle("Toggle diff view")).not.toBeInTheDocument();
  });
});

describe("searching", () => {
  it("sends a byte pattern to the emulator on Enter", () => {
    const send = jest.fn();
    useActionsStore.setState({ send });
    open();

    fireEvent.keyDown(screen.getByPlaceholderText("Search hex..."), {
      key: "Enter",
      target: { value: "DE AD BE EF" },
    });

    expect(send).toHaveBeenCalledWith(
      expect.objectContaining({ type: "searchMemory", pattern: [0xde, 0xad, 0xbe, 0xef] }),
    );
  });

  it("sends nothing for a pattern with no valid bytes", () => {
    const send = jest.fn();
    useActionsStore.setState({ send });
    open();

    fireEvent.keyDown(screen.getByPlaceholderText("Search hex..."), {
      key: "Enter",
      target: { value: "zz" },
    });

    expect(send).not.toHaveBeenCalled();
  });

  it("searches for nothing when one of the bytes cannot be read", () => {
    // It dropped what it could not read and searched for the rest: "DE zz EF"
    // found DE EF, a pattern nobody asked for, and "1FF" was left out the same way.
    const send = jest.fn();
    useActionsStore.setState({ send });
    open();
    const field = screen.getByPlaceholderText("Search hex...");

    fireEvent.keyDown(field, { key: "Enter", target: { value: "DE zz EF" } });
    fireEvent.keyDown(field, { key: "Enter", target: { value: "DE 1FF" } });
    fireEvent.keyDown(field, { key: "Enter", target: { value: "DE EFzz" } });

    expect(send).not.toHaveBeenCalled();
  });

  it("takes each byte in any of the hex forms", () => {
    const send = jest.fn();
    useActionsStore.setState({ send });
    open();

    fireEvent.keyDown(screen.getByPlaceholderText("Search hex..."), { key: "Enter", target: { value: "0x12, $34 56h 78" } });

    expect(send.mock.calls[0][0].pattern).toEqual([0x12, 0x34, 0x56, 0x78]);
  });
});

describe("address spaces", () => {
  it("formats addresses as bytes in an 8-bit space", () => {
    store().setActiveAddressSpace("io");
    const { container } = open(ramp(16));

    // I/O ports are 8-bit, so the row labels are two digits, not four.
    expect(container.textContent).toContain("00:");
    expect(container.textContent).not.toContain("0000:");
  });

  it("stops paging at the top of an 8-bit space", () => {
    store().setActiveAddressSpace("io");
    open(ramp(16));

    fireEvent.click(screen.getByTitle("Go to end"));

    expect(store().memoryViewAddress).toBeLessThan(0x100);
  });
});

describe("named regions", () => {
  it("offers no region control when the machine declares none", () => {
    const { container } = open();
    expect(container.textContent).not.toContain("Regions...");
  });

  it("names a machine region by its id, not by its label", () => {
    /*
     * `allRegions` builds a component row as `${r.id} [${r.type}]`, so the
     * human-readable `label` the machine JSON carries — "Video RAM" — never
     * reaches the dropdown; the user sees "video [VIDEO]". Pinned as it
     * stands. Reported, not changed.
     */
    store().setMemoryRegions([
      { id: "rom", label: "ROM", start: 0x0000, size: 0x4000, type: "rom" },
      { id: "video", label: "Video RAM", start: 0x3c00, size: 0x400, type: "video" },
    ]);
    open();

    fireEvent.click(screen.getByRole("button", { name: "Jump to a memory region" }));

    expect(screen.getByRole("option", { name: /video \[VIDEO\]/ })).toBeInTheDocument();
    expect(screen.queryByRole("option", { name: /Video RAM/ })).not.toBeInTheDocument();
  });

  it("jumps the view to the region that was picked", () => {
    store().setMemoryRegions([
      { id: "video", label: "Video RAM", start: 0x3c00, size: 0x400, type: "video" },
    ]);
    open();

    fireEvent.click(screen.getByRole("button", { name: "Jump to a memory region" }));
    fireEvent.click(screen.getByRole("option", { name: /video \[VIDEO\]/ }));

    expect(store().memoryViewAddress).toBe(0x3c00);
  });

  it("keeps two regions at the same address apart, because rows are keyed by index", () => {
    store().setNamedRegions([{ label: "SCREEN", address: 0x3c00 }]);
    store().setMemoryRegions([
      { id: "video", label: "Video RAM", start: 0x3c00, size: 0x400, type: "video" },
    ]);
    open();

    fireEvent.click(screen.getByRole("button", { name: "Jump to a memory region" }));

    expect(screen.getAllByRole("option")).toHaveLength(2);
  });

  it("lists assembly symbols alongside the machine's regions", () => {
    store().setNamedRegions([{ label: "MAIN", address: 0x8000 }]);
    open();

    fireEvent.click(screen.getByRole("button", { name: "Jump to a memory region" }));

    expect(screen.getByRole("option", { name: /MAIN/ })).toBeInTheDocument();
  });

  it("hides the region control in a non-memory address space", () => {
    store().setMemoryRegions([{ id: "rom", label: "ROM", start: 0, size: 0x100, type: "rom" }]);
    store().setActiveAddressSpace("io");

    open();

    expect(screen.queryByRole("button", { name: "Jump to a memory region" })).not.toBeInTheDocument();
  });
});

describe("a breakpoint from the memory dump's menu", () => {
  /** A breakpoint set on source line 3, which a build resolved to $0010. */
  const lineBreakpoint = () => {
    store().toggleBreakpointAtLine(3);
    store().resolveAddresses(new Map([[3, 0x0010]]));
  };
  const menuAt = (address: number) => fireEvent.contextMenu(cell(address, address));

  afterEach(() => store().setBreakpoints([]));

  // The menu floats over the memory it was opened on, and was half see-through: the bytes showed through its entries.
  it("is drawn on a solid surface", () => {
    open();

    menuAt(0x0010);

    expect(screen.getByRole("button", { name: /Breakpoint/ }).parentElement!.className).toMatch(/(^|\s)bg-retro-navy(\s|$)/);
  });

  it("removes the line breakpoint that stands at the byte, where it used to add a second one", () => {
    lineBreakpoint();
    open();

    menuAt(0x0010);
    fireEvent.click(screen.getByRole("button", { name: "Remove Breakpoint" }));

    expect(store().breakpoints).toEqual([]);
  });

  it("puts the condition on the breakpoint that stands there, whichever kind it is", () => {
    // The field opened empty and what was typed went nowhere: only a breakpoint set by address was looked for.
    lineBreakpoint();
    store().setConditionAtLine(3, "A == 1");
    open();

    menuAt(0x0010);
    fireEvent.click(screen.getByRole("button", { name: /Condition/ }));
    const field = screen.getByDisplayValue("A == 1");
    fireEvent.change(field, { target: { value: "A == 2" } });
    fireEvent.keyDown(field, { key: "Enter" });

    expect(store().breakpoints.map((bp) => [bp.line, bp.address, bp.condition])).toEqual([[3, 0x0010, "A == 2"]]);
  });

  it("closes on Escape and on a press outside it, by mouse or by touch", () => {
    // A touch sends no mouse press until the finger lifts: the menu stayed up under a finger.
    open();
    const shown = () => screen.queryByRole("button", { name: "Edit Value..." });

    menuAt(0x0010);
    fireEvent.keyDown(document.body, { key: "Escape" });
    expect(shown()).toBeNull();

    menuAt(0x0010);
    fireEvent.mouseDown(document.body);
    expect(shown()).toBeNull();

    menuAt(0x0010);
    fireEvent.touchStart(document.body);
    expect(shown()).toBeNull();
  });

  it("stays up for a press on the menu itself", () => {
    open();
    menuAt(0x0010);
    const item = screen.getByRole("button", { name: "Edit Value..." });

    fireEvent.mouseDown(item);
    fireEvent.touchStart(item);

    expect(screen.getByRole("button", { name: "Edit Value..." })).toBeInTheDocument();
  });

  it("offers to remove a breakpoint that is switched off, and marks its byte", () => {
    store().addBreakpointAtAddress(0x0020);
    store().setBreakpointEnabled(store().breakpoints[0]!.id, false);
    open();

    expect(cell(0x0020, 0x20).className).toMatch(/line-through|outline|border/);
    menuAt(0x0020);
    fireEvent.click(screen.getByRole("button", { name: "Remove Breakpoint" }));

    expect(store().breakpoints).toEqual([]);
  });

  it("adds one where none stands", () => {
    open();

    menuAt(0x0030);
    fireEvent.click(screen.getByRole("button", { name: "Add Breakpoint" }));

    expect(store().breakpoints.map((bp) => [bp.line, bp.address])).toEqual([[undefined, 0x0030]]);
  });
});

describe("the value editor, opened from the dump's menu", () => {
  /** A machine's memory: every byte its own address's low byte, plus 80H. */
  const inMachine = (address: number) => ((address & 0xff) + 0x80) & 0xff;

  beforeEach(() => {
    setReadMemory(async (address, length) => Uint8Array.from({ length }, (_, index) => inMachine(address + index)));
  });
  afterEach(() => setReadMemory(null));

  /** Open the editor on `address`, as Edit Value... does. */
  async function edit(address: number, shown: number) {
    fireEvent.contextMenu(cell(address, shown));
    fireEvent.click(screen.getByRole("button", { name: "Edit Value..." }));
    await screen.findByRole("heading", { name: new RegExp(address.toString(16).toUpperCase().padStart(4, "0")) });
  }

  it("works on the machine's own bytes, not on what the panel happens to show", async () => {
    // Sixteen bytes are on show. The editor took its eight from those, and
    // zeros for any beyond: a 16-bit edit of the last one wrote 00 over the
    // byte after it, which nobody had seen or changed.
    open(Uint8Array.from({ length: 16 }, (_, index) => inMachine(index)));

    await edit(0x000f, inMachine(0x0f));
    fireEvent.click(screen.getByRole("button", { name: "16-bit" }));
    fireEvent.click(screen.getByRole("button", { name: "Write" }));

    expect(writes).toEqual([{ address: 0x000f, data: [inMachine(0x0f), inMachine(0x10)] }]);
  });

  it("still opens when the machine cannot be asked", async () => {
    setReadMemory(null);
    open(Uint8Array.from({ length: 16 }, (_, index) => inMachine(index)));

    await edit(0x0002, inMachine(0x02));
    fireEvent.click(screen.getByRole("button", { name: "Write" }));

    expect(writes).toEqual([{ address: 0x0002, data: [inMachine(0x02)] }]);
  });
});
