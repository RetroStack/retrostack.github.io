/**
 * The Terminal panel's VT52 answers the machine as well as showing what it
 * sends: a program that asks what terminal it has (ESC Z) is told ESC / K.
 *
 * The terminal gave its answer to a callback nothing had set, so the program
 * waited for a reply that never came.
 */
import { useTerminalStore } from "@/tools/ide/store/terminal-store";

const ESC = 0x1b;

afterEach(() => {
  useTerminalStore.getState().setSendInput(null);
  useTerminalStore.getState().resetTerminal();
});

describe("what the terminal sends back to the machine", () => {
  it("is its identity, when the machine asks for it", () => {
    const sent: number[] = [];
    useTerminalStore.getState().setSendInput((byte) => sent.push(byte));

    // ESC Z: Identify.
    useTerminalStore.getState().appendOutput([ESC, 0x5a]);

    // ESC / K: a VT52.
    expect(sent).toEqual([ESC, 0x2f, 0x4b]);
  });

  it("goes the way the keys go at the time, not the way they went when the store was made", () => {
    const first: number[] = [];
    const second: number[] = [];
    useTerminalStore.getState().setSendInput((byte) => first.push(byte));
    useTerminalStore.getState().setSendInput((byte) => second.push(byte));

    useTerminalStore.getState().appendOutput([ESC, 0x5a]);

    expect([first, second]).toEqual([[], [ESC, 0x2f, 0x4b]]);
  });

  it("is nothing while no machine is connected, and nothing for what only moves the cursor", () => {
    expect(() => useTerminalStore.getState().appendOutput([ESC, 0x5a])).not.toThrow();

    const sent: number[] = [];
    useTerminalStore.getState().setSendInput((byte) => sent.push(byte));
    useTerminalStore.getState().appendOutput([0x48, ESC, 0x48, 0x0d, 0x0a]);

    expect(sent).toEqual([]);
  });
});
