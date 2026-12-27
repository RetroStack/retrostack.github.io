/**
 * The wording the user sees when a file or a wire is refused. These used to
 * be console.error calls (or nothing at all - a refused wire was dropped
 * silently).
 */

import { breakpointNotice, connectionFailureNotice, detachedWiresNotice, loadFailureNotice, loadSuccessNotice } from "@/tools/logic/lib/notices";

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
      kind: "info",
      title: "Paused at breakpoint D4",
      detail: "Its condition became true. Play runs on from here, and Step goes on a level at a time.",
    });
  });

  it("names several", () => {
    expect(breakpointNotice(["D4", "D7", "D9"])).toEqual({
      kind: "info",
      title: "Paused at breakpoints D4, D7 and D9",
      detail: "Their conditions became true. Play runs on from here, and Step goes on a level at a time.",
    });
  });
});

/*
 * Open knew whether a file was a snapshot and whether it was of an older
 * format, and told nobody: a snapshot looked like any circuit until Run reset
 * it, and a migrated file gave no sign that saving would write another format.
 */
describe("loadSuccessNotice", () => {
  it("says nothing of a circuit in the format this build writes", () => {
    expect(loadSuccessNotice({ ok: true, fileName: "adder.json", kind: "circuit" })).toBeNull();
    expect(loadSuccessNotice({ ok: false, fileName: "adder.json", error: "Not a Logic Simulator schematic file" })).toBeNull();
  });

  it("says that a file of an older format was brought up to date, and what saving will do", () => {
    expect(loadSuccessNotice({ ok: true, fileName: "half-adder.json", kind: "circuit", migratedFrom: 1 })).toEqual({
      kind: "info",
      title: "Opened half-adder.json from an older format",
      detail: "It was written in format 1 and has been brought up to date. Saving writes the current format.",
    });
  });

  it("says that a snapshot carries its devices' state, and which mode keeps it", () => {
    expect(loadSuccessNotice({ ok: true, fileName: "latched.json", kind: "snapshot" })).toEqual({
      kind: "info",
      title: "Opened snapshot latched.json",
      detail: "It carries every device's state. Debug goes on from where it was saved; Run starts again from power-on values.",
    });
  });

  it("says both of an older snapshot", () => {
    expect(loadSuccessNotice({ ok: true, fileName: "old.json", kind: "snapshot", migratedFrom: 1 })).toEqual({
      kind: "info",
      title: "Opened snapshot old.json from an older format",
      detail:
        "It was written in format 1 and has been brought up to date. Saving writes the current format. " +
        "It carries every device's state. Debug goes on from where it was saved; Run starts again from power-on values.",
    });
  });
});
