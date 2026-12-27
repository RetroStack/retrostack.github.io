/**
 * Opening and saving files through useSchematicState.
 *
 * Open must report what happened instead of logging it, leave the document
 * alone when the file is refused, and replace everything - including the
 * debug probes and highlights that point at the old circuit - when it is
 * not. Save writes a circuit by default and a snapshot on request.
 */

import { act, renderHook } from "@testing-library/react";
import * as fs from "fs";
import * as path from "path";
import { useSchematicState } from "@/tools/logic/hooks/useSchematicState";
import { LogicRuntime } from "@/tools/logic/lib/LogicRuntime";
import { buildSavedSchematic } from "@/tools/logic/lib/saved-schematic";
import { playRuntime } from "@/tools/logic/lib/runtime-controls";
import type { DeviceId, LoadResult, SavedSchematic, SchematicData } from "@/tools/logic/lib/types";

/** jsdom's File has no text(); the browser's does. */
function fileWith(json: string, name = "schematic.json"): File {
  return Object.assign(new File([json], name, { type: "application/json" }), {
    text: () => Promise.resolve(json),
  });
}

function readBlob(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = () => reject(reader.error);
    reader.readAsText(blob);
  });
}

/**
 * Save hands a Blob to URL.createObjectURL and clicks an anchor; jsdom has
 * neither, so both are stood in for and each download is captured.
 */
function captureDownloads() {
  const downloads: Array<{ name: string; blob: Blob }> = [];
  const blobs = new Map<string, Blob>();
  URL.createObjectURL = (blob: Blob) => {
    const url = `blob:${blobs.size}`;
    blobs.set(url, blob);
    return url;
  };
  URL.revokeObjectURL = () => {};
  const click = jest.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (this: HTMLAnchorElement) {
    const blob = blobs.get(this.getAttribute("href") ?? "");
    if (blob) downloads.push({ name: this.getAttribute("download") ?? "", blob });
  });
  return {
    read: () => Promise.all(downloads.map(async ({ name, blob }) => ({
      name,
      saved: JSON.parse(await readBlob(blob)) as SavedSchematic,
    }))),
    restore: () => click.mockRestore(),
  };
}

/** A single AND gate, the document on screen before a file is opened. */
function andGate(): SchematicData {
  const runtime = new LogicRuntime();
  runtime.addDevice("AND");
  return { version: 1, runtime: runtime.serialize(), positions: new Map() };
}

/** A D flip-flop clocked once with D high, so Q is true only because of its state. */
function latchedFlipFlop(): SchematicData {
  const runtime = new LogicRuntime();
  const flipFlop = runtime.addDevice("D_FLIP_FLOP");
  runtime.triggerInput(flipFlop, "D", true);
  runtime.triggerInput(flipFlop, "CLK", false);
  runtime.loop();
  runtime.triggerInput(flipFlop, "CLK", true);
  runtime.loop();
  return { version: 1, runtime: runtime.serialize({ includeState: true }), positions: new Map() };
}

/** SHEET_INPUT(A) -> BUFFER with a wire and positions, as Save writes it. */
function bufferDocument(): string {
  const runtime = new LogicRuntime();
  const input = runtime.addDevice("SHEET_INPUT", { label: "A" });
  const buffer = runtime.addDevice("BUFFER");
  runtime.addConnection({ deviceId: input, pinName: "OUT" }, { deviceId: buffer, pinName: "IN" });
  return JSON.stringify(buildSavedSchematic({
    kind: "circuit",
    runtime: runtime.serialize(),
    positions: new Map([[input, { x: 10, y: 20 }], [buffer, { x: 100, y: 20 }]]),
    wires: new Map([["W0", {
      id: "W0",
      points: [{ x: 30, y: 20 }, { x: 80, y: 20 }],
      fromPin: { deviceId: input, pinName: "OUT" },
      toPin: { deviceId: buffer, pinName: "IN" },
    }]]),
    junctions: new Map(),
    decorations: new Map(),
    groups: new Map(),
    nextWireId: 1,
    nextJunctionId: 0,
    nextDecorationId: 0,
    nextGroupId: 0,
  }));
}

function deviceTypes(runtime: LogicRuntime): string[] {
  return runtime.getAllDevices().map((id) => runtime.getDevice(id)?.type ?? "?");
}

describe("useSchematicState.loadSchematic", () => {
  it("refuses a file that is not a schematic and leaves the document as it was", async () => {
    const { result } = renderHook(() => useSchematicState(andGate()));
    const before = JSON.stringify(result.current.runtime.runtime.runtime.serialize());

    let outcome: LoadResult | undefined;
    await act(async () => {
      outcome = await result.current.file.loadSchematic(fileWith('{"format":"kicad-schematic","version":2}', "board.json"));
    });

    expect(outcome).toEqual({ ok: false, fileName: "board.json", error: "Not a Logic Simulator schematic file" });
    expect(JSON.stringify(result.current.runtime.runtime.runtime.serialize())).toBe(before);
    expect(deviceTypes(result.current.runtime.runtime.runtime)).toEqual(["AND"]);
  });

  it("replaces the circuit and every piece of editor state, and reports the kind", async () => {
    const { result } = renderHook(() => useSchematicState(andGate()));
    const gate = "D0" as DeviceId;
    act(() => {
      result.current.debug.addSniffer({ deviceId: gate, pinName: "Y" });
      result.current.selection.setHighlightedPin({ deviceId: gate, pinName: "A" });
    });
    expect(result.current.debug.sniffers.size).toBe(1);

    let outcome: LoadResult | undefined;
    await act(async () => {
      outcome = await result.current.file.loadSchematic(fileWith(bufferDocument(), "buffer.json"));
    });

    expect(outcome).toEqual({ ok: true, fileName: "buffer.json", kind: "circuit" });
    expect(deviceTypes(result.current.runtime.runtime.runtime)).toEqual(["SHEET_INPUT", "BUFFER"]);
    expect(result.current.document.positions.get("D1")).toEqual({ x: 100, y: 20 });
    expect(result.current.document.wires.get("W0")?.toPin).toEqual({ deviceId: "D1", pinName: "IN" });
    expect(result.current.document.nextWireId).toBe(1);
    // The probe and the highlight pointed at the AND gate, which is gone.
    expect(result.current.debug.sniffers.size).toBe(0);
    expect(result.current.debug.snifferData.size).toBe(0);
    expect(result.current.debug.selectedSniffer).toBeNull();
    expect(result.current.selection.highlightedPin).toBeNull();
    expect(result.current.selection.selection).toBeNull();
  });

  it("opens a version-1 file and says it was migrated", async () => {
    const { result } = renderHook(() => useSchematicState(andGate()));
    const v1 = fs.readFileSync(path.join(__dirname, "..", "..", "lib", "__tests__", "fixtures", "half-adder.json"), "utf-8");

    let outcome: LoadResult | undefined;
    await act(async () => {
      outcome = await result.current.file.loadSchematic(fileWith(v1, "half-adder.json"));
    });

    expect(outcome).toEqual({ ok: true, fileName: "half-adder.json", kind: "circuit", migratedFrom: 1 });
    expect(result.current.runtime.runtime.runtime.getAllDevices()).toHaveLength(6);
  });
});

describe("useSchematicState.saveSchematic", () => {
  it("writes a circuit by default and a snapshot with state on request", async () => {
    const downloads = captureDownloads();
    try {
      const { result } = renderHook(() => useSchematicState(latchedFlipFlop()));

      act(() => result.current.file.saveSchematic());
      act(() => result.current.file.saveSchematic({ includeState: true }));

      const [circuit, snapshot] = await downloads.read();
      expect(circuit.name).toBe("schematic.json");
      expect(circuit.saved.format).toBe("webgal-schematic");
      expect(circuit.saved.kind).toBe("circuit");
      expect(circuit.saved.runtime.devices[0].state).toBeUndefined();
      expect(circuit.saved.runtime.tickCount).toBeUndefined();

      expect(snapshot.name).toBe("schematic-snapshot.json");
      expect(snapshot.saved.kind).toBe("snapshot");
      expect(snapshot.saved.runtime.devices[0].state?.output.Q).toBe(true);
      expect(snapshot.saved.runtime.tickCount).toBe(2);
    } finally {
      downloads.restore();
    }
  });
});

/*
 * A sheet set up for debugging, its probes named, was saved without them and
 * opened again with none.
 */
describe("useSchematicState: sniffers in the file", () => {
  /** The buffer document on the sheet, with two sniffers set and the first renamed. */
  async function probedBuffer() {
    const view = renderHook(() => useSchematicState(andGate()));
    await act(async () => {
      await view.result.current.file.loadSchematic(fileWith(bufferDocument(), "buffer.json"));
    });
    act(() => {
      view.result.current.debug.addSniffer({ deviceId: "D1" as DeviceId, pinName: "OUT" }, "Buffered");
    });
    act(() => {
      view.result.current.debug.addSniffer({ deviceId: "D0" as DeviceId, pinName: "OUT" });
    });
    return view;
  }
  const saved = async (view: Awaited<ReturnType<typeof probedBuffer>>) => {
    const downloads = captureDownloads();
    try {
      act(() => view.result.current.file.saveSchematic());
      return (await downloads.read())[0].saved;
    } finally {
      downloads.restore();
    }
  };

  it("saves them with the sheet, and opens the file with them: named, coloured and on their pins", async () => {
    const view = await probedBuffer();
    const colors = [...view.result.current.debug.sniffers.values()].map((sniffer) => sniffer.color);

    const document = await saved(view);
    expect(document.sniffers).toEqual([
      { target: { deviceId: "D1", pinName: "OUT" }, name: "Buffered", color: colors[0] },
      { target: { deviceId: "D0", pinName: "OUT" }, name: "D0-OUT", color: colors[1] },
    ]);

    // Opened on another sheet.
    const { result } = renderHook(() => useSchematicState(andGate()));
    await act(async () => {
      await result.current.file.loadSchematic(fileWith(JSON.stringify(document), "probed.json"));
    });

    expect([...result.current.debug.sniffers.values()]).toEqual([
      { id: "S0", target: { deviceId: "D1", pinName: "OUT" }, name: "Buffered", color: colors[0] },
      { id: "S1", target: { deviceId: "D0", pinName: "OUT" }, name: "D0-OUT", color: colors[1] },
    ]);
    // Nothing recorded yet, none selected, and the next one is the third.
    expect([...result.current.debug.snifferData.values()].map((data) => data.samples)).toEqual([[], []]);
    expect(result.current.debug.selectedSniffer).toBeNull();
    let next = "";
    act(() => {
      next = result.current.debug.addSniffer({ deviceId: "D1" as DeviceId, pinName: "IN" });
    });
    expect(next).toBe("S2");
  });

  it("does not write a sniffer whose device has been deleted: the file would not open", async () => {
    const view = await probedBuffer();
    act(() => view.result.current.selection.setSelection({ type: "device", deviceId: "D1" as DeviceId }));
    act(() => view.result.current.actions.deleteSelected());

    const document = await saved(view);

    expect(document.sniffers).toEqual([expect.objectContaining({ target: { deviceId: "D0", pinName: "OUT" } })]);
    const { result } = renderHook(() => useSchematicState(andGate()));
    let outcome: LoadResult | undefined;
    await act(async () => {
      outcome = await result.current.file.loadSchematic(fileWith(JSON.stringify(document), "probed.json"));
    });
    expect(outcome).toMatchObject({ ok: true });
  });

  it("counts a sniffer set, renamed or taken off as unsaved work, since Save writes them", async () => {
    const view = await probedBuffer();
    expect(view.result.current.file.isDirty).toBe(true);

    await saved(view);
    expect(view.result.current.file.isDirty).toBe(false);

    act(() => view.result.current.debug.renameSniffer("S0", "Output"));
    expect(view.result.current.file.isDirty).toBe(true);
    await saved(view);
    act(() => view.result.current.debug.removeSniffer("S1"));
    expect(view.result.current.file.isDirty).toBe(true);
  });

  it("does not count what a sniffer records as unsaved work", async () => {
    const view = await probedBuffer();
    await saved(view);

    act(() => view.result.current.debug.recordSnifferValues());
    act(() => view.result.current.debug.setSelectedSniffer("S0"));

    expect(view.result.current.file.isDirty).toBe(false);
  });
});

/** BUS_MAKER (an 8-bit bus output) next to a BUFFER (a 1-bit input). */
function busAndBuffer(): { data: SchematicData; busPin: { deviceId: DeviceId; pinName: string }; bufferPin: { deviceId: DeviceId; pinName: string } } {
  const runtime = new LogicRuntime();
  const maker = runtime.addDevice("BUS_MAKER");
  const buffer = runtime.addDevice("BUFFER");
  const busOut = Array.from(runtime.getDevice(maker)!.context.output.keys())[0];
  return {
    data: { version: 1, runtime: runtime.serialize(), positions: new Map([[maker, { x: 0, y: 0 }], [buffer, { x: 200, y: 0 }]]) },
    busPin: { deviceId: maker, pinName: busOut },
    bufferPin: { deviceId: buffer, pinName: "IN" },
  };
}

describe("useSchematicState notices", () => {
  it("shows and dismisses a notice", () => {
    const { result } = renderHook(() => useSchematicState(andGate()));
    expect(result.current.file.notice).toBeNull();
    act(() => result.current.file.showNotice({ kind: "warning", title: "Heads up" }));
    expect(result.current.file.notice).toEqual({ kind: "warning", title: "Heads up" });
    act(() => result.current.file.dismissNotice());
    expect(result.current.file.notice).toBeNull();
  });

  it("refuses a wire between pins of different bus widths, keeps nothing, and says why", () => {
    const { data, busPin, bufferPin } = busAndBuffer();
    const { result } = renderHook(() => useSchematicState(data));

    act(() => result.current.interaction.startWireDraw(busPin, { x: 20, y: 0 }));
    let wireId: string | null = "unset";
    act(() => {
      wireId = result.current.interaction.completeWireDraw(bufferPin, { x: 180, y: 0 });
    });

    expect(wireId).toBeNull();
    expect(result.current.document.wires.size).toBe(0);
    expect(result.current.interaction.wireDrawState.isDrawing).toBe(false);
    expect(result.current.runtime.runtime.runtime.serialize().connections).toEqual([]);
    expect(result.current.file.notice).toMatchObject({ kind: "error", title: "Wire not connected" });
    expect(result.current.file.notice?.detail).toMatch(/width/i);
  });

  it("draws a wire the runtime accepts without a notice", () => {
    const { data, bufferPin } = busAndBuffer();
    const { result } = renderHook(() => useSchematicState(data));
    const sheetInput = result.current.runtime.runtime.runtime.addDevice("SHEET_INPUT", { label: "A" });

    act(() => result.current.interaction.startWireDraw({ deviceId: sheetInput, pinName: "OUT" }, { x: 20, y: 40 }));
    let wireId: string | null = null;
    act(() => {
      wireId = result.current.interaction.completeWireDraw(bufferPin, { x: 180, y: 0 });
    });

    expect(wireId).toBe("W0");
    expect(result.current.document.wires.size).toBe(1);
    expect(result.current.runtime.runtime.runtime.serialize().connections).toHaveLength(1);
    expect(result.current.file.notice).toBeNull();
  });
});

/*
 * A device type the registry does not have (a catalogue entry gone stale, a
 * showcase link to a device since renamed) was warned about and nothing was
 * placed, which is right; but the placement stayed on, with a preview that
 * no click could put down or end.
 */
describe("useSchematicState: a breakpoint", () => {
  /** A toggle, low, into a breakpoint. */
  function withBreakpoint() {
    const runtime = new LogicRuntime();
    const toggle = runtime.addDevice("VALUE_TOGGLE");
    // Low first: a toggle starts on the first of its values.
    runtime.setConfig(toggle, "enabledValues", [false, true]);
    const breakpoint = runtime.addDevice("BREAKPOINT");
    runtime.addConnection({ deviceId: toggle, pinName: "OUT" }, { deviceId: breakpoint, pinName: "COND" });
    const data: SchematicData = { version: 1, runtime: runtime.serialize(), positions: new Map([[toggle, { x: 40, y: 40 }], [breakpoint, { x: 200, y: 40 }]]) };
    return { data, toggle, breakpoint };
  }

  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it("pauses a run in Debug mode when its condition becomes true, and says which breakpoint", () => {
    const { data, toggle, breakpoint } = withBreakpoint();
    const { result } = renderHook(() => useSchematicState(data));
    const runtime = () => result.current.runtime.runtime;
    act(() => result.current.mode.setMode("debug"));
    act(() => runtime().setTickInterval(10));
    act(() => playRuntime(runtime()));
    act(() => void jest.advanceTimersByTime(35));
    expect(runtime().status.getSnapshot().isRunning).toBe(true);

    act(() => runtime().triggerClick(toggle));
    act(() => void jest.advanceTimersByTime(25));

    expect(runtime().status.getSnapshot()).toMatchObject({ isRunning: false, isStepMode: true, stoppedAt: [breakpoint] });
    expect(result.current.file.notice).toEqual({
      kind: "warning",
      title: `Paused at breakpoint ${breakpoint}`,
      detail: "Its condition became true. Play runs on from here, and Step goes on a level at a time.",
    });
    expect(result.current.mode.mode).toBe("debug");
  });

  it("does not stop a circuit in Run mode", () => {
    const { data, toggle } = withBreakpoint();
    const { result } = renderHook(() => useSchematicState(data));
    const runtime = () => result.current.runtime.runtime;
    act(() => result.current.mode.setMode("run"));
    act(() => void jest.advanceTimersByTime(20));

    act(() => runtime().triggerClick(toggle));
    act(() => void jest.advanceTimersByTime(40));

    expect(runtime().status.getSnapshot()).toMatchObject({ isRunning: true, stoppedAt: [] });
    expect(result.current.file.notice).toBeNull();
  });
});

describe("useSchematicState: placing a device type that does not exist", () => {
  it("places nothing and ends the placement", () => {
    const warn = jest.spyOn(console, "warn").mockImplementation(() => {});
    const { result } = renderHook(() => useSchematicState(andGate()));
    const before = deviceTypes(result.current.runtime.runtime.runtime);

    act(() => result.current.interaction.startDevicePlacement("NO_SUCH_DEVICE"));
    expect(result.current.interaction.placementState.isPlacing).toBe(true);

    let placed: DeviceId | null = "D9" as DeviceId;
    act(() => {
      placed = result.current.interaction.completeDevicePlacement({ x: 100, y: 100 });
    });

    expect(placed).toBeNull();
    expect(deviceTypes(result.current.runtime.runtime.runtime)).toEqual(before);
    expect(result.current.interaction.placementState).toEqual({ isPlacing: false, deviceType: null, previewPosition: null });
    expect(warn).toHaveBeenCalledWith('[logic] "NO_SUCH_DEVICE" is not a device type, so nothing was placed');
    warn.mockRestore();
  });

  it("still places a device that exists", () => {
    const { result } = renderHook(() => useSchematicState(andGate()));

    act(() => result.current.interaction.startDevicePlacement("OR"));
    act(() => {
      result.current.interaction.completeDevicePlacement({ x: 100, y: 100 });
    });

    expect(deviceTypes(result.current.runtime.runtime.runtime)).toEqual(["AND", "OR"]);
    expect(result.current.interaction.placementState.isPlacing).toBe(false);
  });
});
