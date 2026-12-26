/**
 * What the Breakpoints panel can do to a breakpoint and a watchpoint.
 *
 * The machine counts how often each breakpoint is reached and can log an
 * expression in place of pausing, and a watchpoint can cover more than one
 * byte and be switched off. The store had a place for each of those and no
 * way to set any of them: a hit count was always 0, nothing made a logpoint,
 * and a watchpoint was one byte and always on.
 */
import "@/tools/ide/testing/dom-setup";
import { useDebuggerStore } from "@/tools/ide/store/debugger-store";

const store = () => useDebuggerStore.getState();

describe("a breakpoint's action", () => {
  it("is to log an expression and carry on, once it is set to", () => {
    store().addBreakpointAtAddress(0x4000);
    const { id } = store().breakpoints[0];

    store().setBreakpointAction(id, "log", "HL");

    expect(store().breakpoints[0]).toMatchObject({ address: 0x4000, action: "log", logExpression: "HL" });
  });

  it("logs with no expression where none is given, and an empty one is none", () => {
    store().addBreakpointAtLine(12);
    const { id } = store().breakpoints[0];

    store().setBreakpointAction(id, "log", "   ");

    expect(store().breakpoints[0]).toMatchObject({ action: "log", logExpression: undefined });
  });

  it("is to pause again when it is set back, and the expression goes", () => {
    store().addBreakpointAtAddress(0x4000);
    const { id } = store().breakpoints[0];
    store().setBreakpointAction(id, "log", "A");

    store().setBreakpointAction(id, "pause", "A");

    expect(store().breakpoints[0]).toMatchObject({ action: "pause", logExpression: undefined });
  });

  it("is a new list, so the page tells the machine", () => {
    store().addBreakpointAtAddress(0x4000);
    const before = store().breakpoints;

    store().setBreakpointAction(before[0].id, "log", "A");

    expect(store().breakpoints).not.toBe(before);
  });
});

describe("how often each breakpoint was reached", () => {
  it("is taken from the machine by address: a line's breakpoint and an address's at one place have one count", () => {
    store().addBreakpointAtAddress(0x4000);
    store().addBreakpointAtAddress(0x4010);
    store().setBreakpoints([...store().breakpoints, { id: "line", address: 0x4000, line: 3, enabled: true, hitCount: 0 }]);

    store().setBreakpointHits([{ address: 0x4000, count: 2 }]);

    expect(store().breakpoints.map((bp) => [bp.address, bp.line ?? null, bp.hitCount])).toEqual([
      [0x4000, null, 2],
      [0x4010, null, 0],
      [0x4000, 3, 2],
    ]);
  });

  // The page sends the machine the breakpoints whenever the list changes. Counts alone must not send them again.
  it("leaves the list as it is when no count has changed", () => {
    store().addBreakpointAtAddress(0x4000);
    store().setBreakpointHits([{ address: 0x4000, count: 2 }]);
    const before = store().breakpoints;

    store().setBreakpointHits([{ address: 0x4000, count: 2 }]);

    expect(store().breakpoints).toBe(before);
  });
});

describe("a watchpoint", () => {
  it("covers one byte unless it is given a size", () => {
    store().addWatchpoint(0x4000, "write");
    store().addWatchpoint(0x5000, "read", 16);

    expect(store().watchpoints.map((wp) => [wp.address, wp.size, wp.type, wp.enabled])).toEqual([
      [0x4000, 1, "write", true],
      [0x5000, 16, "read", true],
    ]);
  });

  it("is switched off and on again without being removed", () => {
    store().addWatchpoint(0x4000, "write");
    const { id } = store().watchpoints[0];

    store().setWatchpointEnabled(id, false);
    expect(store().watchpoints[0]).toMatchObject({ address: 0x4000, enabled: false });

    store().setWatchpointEnabled(id, true);
    expect(store().watchpoints[0].enabled).toBe(true);
  });
});
