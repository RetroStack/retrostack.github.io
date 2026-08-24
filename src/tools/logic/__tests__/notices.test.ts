/**
 * The wording the user sees when a file or a wire is refused. These used to
 * be console.error calls (or nothing at all - a refused wire was dropped
 * silently).
 */

import { connectionFailureNotice, loadFailureNotice } from "@/tools/logic/lib/notices";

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
