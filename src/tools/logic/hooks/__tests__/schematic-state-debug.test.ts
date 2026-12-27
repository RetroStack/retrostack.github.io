/**
 * Debug-mode instrumentation and bezier point editing, both reached through
 * `useSchematicState` the way the editor reaches them.
 *
 * Sniffers and the tick log are what debug mode is *for*: they are the only
 * view into what the runtime did on a given tick. Their caps matter — a
 * sniffer keeps 500 samples and the tick log keeps 10 ticks — because without
 * them the analyzer's SVG grows without bound while a circuit runs.
 */
import { act, renderHook } from "@testing-library/react";
import { LogicRuntime } from "@/tools/logic/lib/LogicRuntime";
import { useSchematicState } from "@/tools/logic/hooks/useSchematicState";
import { MAX_SNIFFER_SAMPLES } from "@/tools/logic/hooks/useDebugProbes";
import type {
  BezierDecoration,
  DecorationId,
  DecorationStyle,
  DeviceId,
  SchematicData,
  SnifferId,
} from "@/tools/logic/lib/types";

const STYLE: DecorationStyle = { strokeColor: "#fff", strokeWidth: 1, opacity: 1 };

/**
 * A toggle through a buffer into an LED.
 *
 * The buffer is there for the tick log: an entry is only written for a device
 * whose compute produced outputs, and an LED produces none — a toggle wired
 * straight to a lamp propagates a value and logs nothing.
 */
function circuit(): { data: SchematicData; ids: { toggle: DeviceId; buffer: DeviceId; led: DeviceId } } {
  const runtime = new LogicRuntime();
  const toggle = runtime.addDevice("VALUE_TOGGLE");
  const buffer = runtime.addDevice("BUFFER");
  const led = runtime.addDevice("LED");
  runtime.addConnection({ deviceId: toggle, pinName: "OUT" }, { deviceId: buffer, pinName: "IN" });
  runtime.addConnection({ deviceId: buffer, pinName: "Y" }, { deviceId: led, pinName: "IN" });
  return {
    data: {
      version: 1,
      runtime: runtime.serialize(),
      positions: new Map([
        [toggle, { x: 20, y: 20 }],
        [buffer, { x: 120, y: 20 }],
        [led, { x: 220, y: 20 }],
      ]),
    },
    ids: { toggle, buffer, led },
  };
}

function mount(data: SchematicData = circuit().data, mode: "edit" | "run" | "debug" = "debug") {
  return renderHook(() => useSchematicState(data, { initialMode: mode }));
}

describe("sniffers", () => {
  it("adds one, names it after its pin, and selects it", () => {
    const { data, ids } = circuit();
    const { result } = mount(data);

    let id!: SnifferId;
    act(() => {
      id = result.current.debug.addSniffer({ deviceId: ids.toggle, pinName: "OUT" });
    });

    expect(result.current.debug.sniffers.get(id)).toMatchObject({
      name: `${ids.toggle}-OUT`,
      target: { pinName: "OUT" },
    });
    // Adding a probe selects it, so the analyzer shows what was just added.
    expect(result.current.debug.selectedSniffer).toBe(id);
    expect(result.current.debug.snifferData.get(id)?.samples).toEqual([]);
  });

  it("takes a name when it is given one", () => {
    const { data, ids } = circuit();
    const { result } = mount(data);

    let id!: SnifferId;
    act(() => {
      id = result.current.debug.addSniffer({ deviceId: ids.led, pinName: "IN" }, "lamp");
    });

    expect(result.current.debug.sniffers.get(id)?.name).toBe("lamp");
  });

  it("gives consecutive probes different colours", () => {
    const { data, ids } = circuit();
    const { result } = mount(data);

    let first!: SnifferId;
    let second!: SnifferId;
    act(() => {
      first = result.current.debug.addSniffer({ deviceId: ids.toggle, pinName: "OUT" });
    });
    act(() => {
      second = result.current.debug.addSniffer({ deviceId: ids.led, pinName: "IN" });
    });

    // Two traces the same colour are two traces the user cannot tell apart.
    expect(result.current.debug.sniffers.get(first)?.color).not.toBe(
      result.current.debug.sniffers.get(second)?.color,
    );
  });

  it("renames one in both the list and the captured data", () => {
    const { data, ids } = circuit();
    const { result } = mount(data);

    let id!: SnifferId;
    act(() => {
      id = result.current.debug.addSniffer({ deviceId: ids.toggle, pinName: "OUT" });
    });
    act(() => result.current.debug.renameSniffer(id, "clock out"));

    expect(result.current.debug.sniffers.get(id)?.name).toBe("clock out");
    // The analyzer labels its traces from snifferData, not from the list.
    expect(result.current.debug.snifferData.get(id)?.sniffer.name).toBe("clock out");
  });

  it("ignores a rename for a probe that is gone", () => {
    const { result } = mount();

    act(() => result.current.debug.renameSniffer("S9" as SnifferId, "nothing"));

    expect(result.current.debug.sniffers.size).toBe(0);
  });

  it("removes one, clearing the selection if it was selected", () => {
    const { data, ids } = circuit();
    const { result } = mount(data);

    let id!: SnifferId;
    act(() => {
      id = result.current.debug.addSniffer({ deviceId: ids.toggle, pinName: "OUT" });
    });
    act(() => result.current.debug.removeSniffer(id));

    expect(result.current.debug.sniffers.has(id)).toBe(false);
    expect(result.current.debug.snifferData.has(id)).toBe(false);
    expect(result.current.debug.selectedSniffer).toBeNull();
  });

  it("keeps a selection that points at a different probe", () => {
    const { data, ids } = circuit();
    const { result } = mount(data);

    let first!: SnifferId;
    let second!: SnifferId;
    act(() => {
      first = result.current.debug.addSniffer({ deviceId: ids.toggle, pinName: "OUT" });
    });
    act(() => {
      second = result.current.debug.addSniffer({ deviceId: ids.led, pinName: "IN" });
    });
    act(() => result.current.debug.removeSniffer(first));

    expect(result.current.debug.selectedSniffer).toBe(second);
  });

  it("selects a probe by hand", () => {
    const { data, ids } = circuit();
    const { result } = mount(data);
    act(() => {
      result.current.debug.addSniffer({ deviceId: ids.toggle, pinName: "OUT" });
    });

    act(() => result.current.debug.setSelectedSniffer(null));

    expect(result.current.debug.selectedSniffer).toBeNull();
  });
});

describe("recording samples", () => {
  /** Two toggles on one LED pin, and a Reference Point on the first toggle. */
  function sharedPin() {
    const runtime = new LogicRuntime();
    const first = runtime.addDevice("VALUE_TOGGLE");
    const second = runtime.addDevice("VALUE_TOGGLE");
    const led = runtime.addDevice("LED");
    const point = runtime.addDevice("REFERENCE_POINT");
    runtime.addConnection({ deviceId: first, pinName: "OUT" }, { deviceId: led, pinName: "IN" });
    runtime.addConnection({ deviceId: second, pinName: "OUT" }, { deviceId: led, pinName: "IN" });
    runtime.addConnection({ deviceId: first, pinName: "OUT" }, { deviceId: point, pinName: "P" });
    const positions = new Map([first, second, led, point].map((id, i) => [id, { x: 40 + i * 100, y: 40 }]));
    const { result } = mount({ version: 1, runtime: runtime.serialize(), positions });
    const sampled = () => [...result.current.debug.snifferData.values()][0].samples.map((sample) => sample.value);
    const step = () => {
      act(() => result.current.runtime.runtime.step());
      act(() => result.current.debug.recordSnifferValues());
    };
    return { result, first, second, led, point, sampled, step };
  }

  it("records a conflict between two drivers as Invalid, not as High-Z", () => {
    // The trace drew a flat Z where the pin was in conflict: the value was read with `?? null`.
    const { result, second, led, sampled, step } = sharedPin();
    act(() => {
      result.current.debug.addSniffer({ deviceId: led, pinName: "IN" });
    });

    step();
    act(() => result.current.runtime.runtime.triggerClick(second));
    step();

    // Both toggles power up HIGH; then the second goes LOW against the first.
    expect(sampled()).toEqual([true, undefined]);
  });

  it("follows the net on a Reference Point, whose pin is an input and an output at once", () => {
    // Such a pin matched neither branch of the read: a sniffer on it drew a flat Z.
    const { result, first, point, sampled, step } = sharedPin();
    act(() => {
      result.current.debug.addSniffer({ deviceId: point, pinName: "P" });
    });

    step();
    step();
    act(() => result.current.runtime.runtime.triggerClick(first));
    // A step in Debug is one level: the toggle changes, and the point passes that on at the next.
    step();
    step();
    step();

    expect(sampled()[1]).toBe(true);
    expect(sampled().at(-1)).toBe(false);
    expect(sampled()).not.toContain(null);
  });

  it("captures the pin's value at the current tick", () => {
    const { data, ids } = circuit();
    const { result } = mount(data);
    act(() => {
      result.current.debug.addSniffer({ deviceId: ids.toggle, pinName: "OUT" });
    });

    act(() => result.current.debug.recordSnifferValues());

    const samples = [...result.current.debug.snifferData.values()][0].samples;
    expect(samples).toHaveLength(1);
    expect(samples[0]).toMatchObject({ tick: expect.any(Number) });
  });

  it("follows the pin as the circuit runs", () => {
    const { data, ids } = circuit();
    const { result } = mount(data);
    act(() => {
      result.current.debug.addSniffer({ deviceId: ids.toggle, pinName: "OUT" });
    });

    act(() => result.current.debug.recordSnifferValues());
    act(() => result.current.runtime.runtime.triggerClick(ids.toggle));
    act(() => result.current.runtime.runtime.step());
    act(() => result.current.debug.recordSnifferValues());

    const samples = [...result.current.debug.snifferData.values()][0].samples;
    expect(samples).toHaveLength(2);
    expect(samples[0].value).not.toBe(samples[1].value);
  });

  it("records an input pin from the input side of the context", () => {
    const { data, ids } = circuit();
    const { result } = mount(data);
    act(() => {
      result.current.debug.addSniffer({ deviceId: ids.led, pinName: "IN" });
    });

    act(() => result.current.runtime.runtime.step());
    act(() => result.current.debug.recordSnifferValues());

    expect([...result.current.debug.snifferData.values()][0].samples).toHaveLength(1);
  });

  it("skips a probe whose device has been deleted", () => {
    const { data, ids } = circuit();
    const { result } = mount(data);
    act(() => {
      result.current.debug.addSniffer({ deviceId: ids.toggle, pinName: "OUT" });
    });
    act(() => result.current.runtime.runtime.removeDevice(ids.toggle));

    act(() => result.current.debug.recordSnifferValues());

    // No sample rather than a throw: probes outlive the devices they point at.
    expect([...result.current.debug.snifferData.values()][0].samples).toHaveLength(0);
  });

  it("keeps the most recent samples once the cap is reached", () => {
    const { data, ids } = circuit();
    const { result } = mount(data);
    act(() => {
      result.current.debug.addSniffer({ deviceId: ids.toggle, pinName: "OUT" });
    });

    for (let i = 0; i < MAX_SNIFFER_SAMPLES + 5; i += 1) {
      act(() => result.current.debug.recordSnifferValues());
    }

    // Trimming from the front, not the back: samples append, so keeping the
    // first 500 would throw away everything the user just captured.
    const samples = [...result.current.debug.snifferData.values()][0].samples;
    expect(samples).toHaveLength(MAX_SNIFFER_SAMPLES);
  });

  it("clears the captured history without dropping the probes", () => {
    const { data, ids } = circuit();
    const { result } = mount(data);
    act(() => {
      result.current.debug.addSniffer({ deviceId: ids.toggle, pinName: "OUT" });
    });
    act(() => result.current.debug.recordSnifferValues());

    act(() => result.current.debug.clearSnifferHistory());

    expect(result.current.debug.sniffers.size).toBe(1);
    expect([...result.current.debug.snifferData.values()][0].samples).toEqual([]);
  });
});

describe("the tick log", () => {
  it("starts empty and can be cleared", () => {
    const { result } = mount();

    expect(result.current.debug.tickLogs).toEqual([]);
    act(() => result.current.debug.clearTickLogs());
    expect(result.current.debug.tickLogs).toEqual([]);
  });

  it("records what each tick computed while in debug mode", () => {
    const { data, ids } = circuit();
    const { result } = mount(data);

    act(() => result.current.runtime.runtime.triggerClick(ids.toggle));
    act(() => result.current.runtime.runtime.step());
    act(() => result.current.runtime.runtime.step());

    expect(result.current.debug.tickLogs.length).toBeGreaterThan(0);
    expect(result.current.debug.tickLogs[0].entries.length).toBeGreaterThan(0);
  });

  it("records nothing outside debug mode", () => {
    const { data, ids } = circuit();
    const { result } = mount(data, "run");

    act(() => result.current.runtime.runtime.triggerClick(ids.toggle));
    act(() => result.current.runtime.runtime.step());
    act(() => result.current.runtime.runtime.step());

    // The logger is only installed in debug mode; running a circuit for an
    // hour in run mode must not accumulate a log nobody is looking at.
    expect(result.current.debug.tickLogs).toEqual([]);
  });

  it("keeps only the last ten ticks", () => {
    const { data, ids } = circuit();
    const { result } = mount(data);

    for (let i = 0; i < 15; i += 1) {
      act(() => result.current.runtime.runtime.triggerClick(ids.toggle));
      act(() => result.current.runtime.runtime.step());
      act(() => result.current.runtime.runtime.step());
    }

    expect(result.current.debug.tickLogs).toHaveLength(10);
    // Newest first, so the cap drops the oldest.
    expect(result.current.debug.tickLogs[0].tickNumber).toBeGreaterThan(
      result.current.debug.tickLogs[9].tickNumber,
    );
  });

  it("drops the probes and the log when the circuit is replaced", () => {
    const { data, ids } = circuit();
    const { result } = mount(data);
    act(() => {
      result.current.debug.addSniffer({ deviceId: ids.toggle, pinName: "OUT" });
    });

    act(() => result.current.file.newSchematic());

    // They pointed at devices of the circuit that has just been thrown away.
    expect(result.current.debug.sniffers.size).toBe(0);
    expect(result.current.debug.tickLogs).toEqual([]);
    expect(result.current.debug.selectedSniffer).toBeNull();
  });
});

/*
 * Undo and Redo put a whole document back, and with it they dropped every
 * sniffer, as New and Open do: one Undo in Edit mode and the probes the
 * analyzer and the Truth Table read were gone.
 */
describe("sniffers and Undo", () => {
  /** A sniffer on the toggle, set in Debug mode, and then an OR gate placed in Edit mode: a step to undo. */
  function probedThenEdited() {
    const { data, ids } = circuit();
    const view = mount(data);
    let onToggle!: SnifferId;
    act(() => {
      onToggle = view.result.current.debug.addSniffer({ deviceId: ids.toggle, pinName: "OUT" }, "Input");
    });
    act(() => view.result.current.debug.recordSnifferValues());
    act(() => view.result.current.mode.setMode("edit"));
    let placed!: DeviceId;
    act(() => view.result.current.interaction.startDevicePlacement("OR"));
    act(() => {
      placed = view.result.current.interaction.completeDevicePlacement({ x: 300, y: 300 })!;
    });
    return { ...view, ids, onToggle, placed };
  }

  it("keeps a sniffer through an Undo of an edit, and through the Redo", () => {
    const { result, ids, onToggle, placed } = probedThenEdited();

    act(() => result.current.file.undo());

    expect(result.current.document.positions.has(placed)).toBe(false);
    expect([...result.current.debug.sniffers.values()]).toEqual([expect.objectContaining({ id: onToggle, name: "Input", target: { deviceId: ids.toggle, pinName: "OUT" } })]);
    expect(result.current.debug.selectedSniffer).toBe(onToggle);

    act(() => result.current.file.redo());

    expect(result.current.document.positions.has(placed)).toBe(true);
    expect([...result.current.debug.sniffers.keys()]).toEqual([onToggle]);
  });

  it("drops the sniffer on a device the Undo took away, and keeps the others", () => {
    const { result, onToggle, placed } = probedThenEdited();
    // A second sniffer, on the gate that the step placed.
    act(() => result.current.mode.setMode("debug"));
    let onGate!: SnifferId;
    act(() => {
      onGate = result.current.debug.addSniffer({ deviceId: placed, pinName: "Y" });
    });
    act(() => result.current.mode.setMode("edit"));
    expect(result.current.debug.selectedSniffer).toBe(onGate);

    act(() => result.current.file.undo());

    expect(result.current.document.positions.has(placed)).toBe(false);
    expect([...result.current.debug.sniffers.keys()]).toEqual([onToggle]);
    expect([...result.current.debug.snifferData.keys()]).toEqual([onToggle]);
    // The selected one went with its device.
    expect(result.current.debug.selectedSniffer).toBeNull();
  });

  it("gives the next sniffer an id no kept sniffer has", () => {
    const { result, ids, onToggle } = probedThenEdited();
    act(() => result.current.file.undo());

    let next!: SnifferId;
    act(() => {
      next = result.current.debug.addSniffer({ deviceId: ids.buffer, pinName: "OUT" });
    });

    expect(next).not.toBe(onToggle);
    expect(result.current.debug.sniffers.size).toBe(2);
  });

  it("clears what the sniffers had recorded: the circuit is back at power-on, as after Reset", () => {
    const { result, onToggle } = probedThenEdited();
    expect(result.current.debug.snifferData.get(onToggle)!.samples).toHaveLength(1);

    act(() => result.current.file.undo());

    expect(result.current.debug.snifferData.get(onToggle)!.samples).toEqual([]);
    expect(result.current.debug.tickLogs).toEqual([]);
  });
});

describe("bezier point editing", () => {
  function addCurve(result: ReturnType<typeof mount>["result"]): DecorationId {
    let id!: DecorationId;
    act(() => {
      id = result.current.document.addDecoration({
        type: "bezier",
        // Both forms: the multi-point one the editor writes, and the
        // start/end pair kept for documents saved before it existed.
        points: [
          { x: 0, y: 0 },
          { x: 100, y: 0 },
        ],
        controlPoints: [{ cp1: { x: 30, y: -40 }, cp2: { x: 70, y: -40 } }],
        start: { x: 0, y: 0 },
        end: { x: 100, y: 0 },
        controlPoint1: { x: 30, y: -40 },
        controlPoint2: { x: 70, y: -40 },
        style: STYLE,
      } as Omit<BezierDecoration, "id">);
    });
    return id;
  }

  const curve = (result: ReturnType<typeof mount>["result"], id: DecorationId) =>
    result.current.document.decorations.get(id) as BezierDecoration;

  it("adds a point on the segment nearest the click", () => {
    const { result } = mount();
    const id = addCurve(result);

    act(() => result.current.document.addBezierPoint(id, { x: 50, y: -30 }));

    // One more anchor, and one control-point pair per segment.
    expect(curve(result, id).points).toHaveLength(3);
    expect(curve(result, id).controlPoints).toHaveLength(2);
  });

  it("leaves the endpoints where they were", () => {
    const { result } = mount();
    const id = addCurve(result);

    act(() => result.current.document.addBezierPoint(id, { x: 50, y: -30 }));

    const points = curve(result, id).points!;
    expect(points[0]).toMatchObject({ x: 0, y: 0 });
    expect(points[points.length - 1]).toMatchObject({ x: 100, y: 0 });
  });

  it("removes a point again", () => {
    const { result } = mount();
    const id = addCurve(result);
    act(() => result.current.document.addBezierPoint(id, { x: 50, y: -30 }));

    act(() => result.current.document.removeBezierPoint(id, 1));

    expect(curve(result, id).points).toHaveLength(2);
  });

  it("refuses to remove a point from a two-point curve", () => {
    const { result } = mount();
    const id = addCurve(result);

    act(() => result.current.document.removeBezierPoint(id, 0));

    // Below two points there is no curve left to draw.
    expect(curve(result, id).points).toHaveLength(2);
  });

  it("ignores a decoration that is not a bezier", () => {
    const { result } = mount();
    let id!: DecorationId;
    act(() => {
      id = result.current.document.addDecoration({
        type: "rectangle",
        position: { x: 0, y: 0 },
        width: 10,
        height: 10,
        style: STYLE,
      } as never);
    });

    act(() => result.current.document.addBezierPoint(id, { x: 5, y: 5 }));
    act(() => result.current.document.removeBezierPoint(id, 0));

    expect(result.current.document.decorations.get(id)).toMatchObject({ type: "rectangle" });
  });
});
