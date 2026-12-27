/**
 * The wording the user sees when a file or a wire is refused. These used to
 * be console.error calls (or nothing at all - a refused wire was dropped
 * silently).
 */

import { breakpointNotice, connectionFailureNotice, detachedWiresNotice, loadFailureNotice } from "@/tools/logic/lib/notices";

describe("loadFailureNotice", () => {
  it("names the file and carries the reader's reason", () => {
    expect(loadFailureNotice({ ok: false, fileName: "board.json", error: "Not a Logic Simulator schematic file" })).toEqual({
      kind: "error",
      title: "Could not open board.json",
      detail: "Not a Logic Simulator schematic file",
    });
  });

  it("appends the runtime's detail when there is one", () => {
    const notice = loadFailureNotice({ ok: false, fileName: "x.json", error: "The runtime refused the circuit", detail: "Duplicate device id: D1" });
    expect(notice?.detail).toBe("The runtime refused the circuit (Duplicate device id: D1)");
  });

  it("is null for a file that opened", () => {
    expect(loadFailureNotice({ ok: true, fileName: "x.json", kind: "circuit" })).toBeNull();
  });
});

describe("connectionFailureNotice", () => {
  it("carries the runtime's message", () => {
    expect(connectionFailureNotice({ ok: false, reason: "width-mismatch", message: "Bus width mismatch: D0-OUT (width 8) to D1-IN (width 1)" })).toEqual({
      kind: "error",
      title: "Wire not connected",
      detail: "Bus width mismatch: D0-OUT (width 8) to D1-IN (width 1)",
    });
  });

  it("is null for a wire that connected", () => {
    expect(connectionFailureNotice({ ok: true })).toBeNull();
  });
});

describe("detachedWiresNotice", () => {
  it("says nothing when no drawn wire lost its pin", () => {
    expect(detachedWiresNotice({ removedPins: ["IN2"], detachedWires: [] })).toBeNull();
    expect(detachedWiresNotice({ removedPins: [], detachedWires: [] })).toBeNull();
  });

  it("names the pin and says where the wire is and what to do with it", () => {
    expect(detachedWiresNotice({ removedPins: ["IN2"], detachedWires: ["W1"] })).toEqual({
      kind: "warning",
      title: "1 wire is no longer attached",
      detail: "The device no longer has pin IN2. The wire that ended there is still on the sheet: drag its loose end to another pin, or delete it.",
    });
  });

  it("counts several", () => {
    expect(detachedWiresNotice({ removedPins: ["IN2", "IN3"], detachedWires: ["W1", "W4", "W5"] })).toEqual({
      kind: "warning",
      title: "3 wires are no longer attached",
      detail: "The device no longer has pins IN2, IN3. The wires that ended there are still on the sheet: drag each loose end to another pin, or delete them.",
    });
  });
});

describe("breakpointNotice", () => {
  it("names the breakpoint the run stopped at, and says how to go on", () => {
    expect(breakpointNotice(["D4"])).toEqual({
      kind: "warning",
      title: "Paused at breakpoint D4",
      detail: "Its condition became true. Play runs on from here, and Step goes on a level at a time.",
    });
  });

  it("names several", () => {
    expect(breakpointNotice(["D4", "D7", "D9"])).toEqual({
      kind: "warning",
      title: "Paused at breakpoints D4, D7 and D9",
      detail: "Their conditions became true. Play runs on from here, and Step goes on a level at a time.",
    });
  });
});
