/**
 * The property panel's own modules: one device, and several at once.
 *
 * The simulator's side panel still draws a copy of these that was made before
 * they could show a bidirectional pin or more than one option per pin: an
 * input's Terminated, an output's Inverted and any option of a bidirectional
 * pin cannot be set from the page. The modules can, and were reached only by
 * tests. Before the side panel can draw them they have to do what the copy
 * does and they did not: say which device is selected, count and list what
 * is selected with it, and set an option through the hook, so that the
 * device is run again under it and the panel shows it.
 *
 * Driven under the real provider: the point is what the page would show after
 * a click, and a stand-in for the hook would not redraw anything.
 */
import { createRef, useEffect } from "react";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { LogicRuntime } from "@/tools/logic/lib/LogicRuntime";
import { SchematicProvider, useSchematicDocument, useSchematicMode, useSchematicRuntime } from "@/tools/logic/lib/SchematicContext";
import { DeviceProperties } from "@/tools/logic/components/property-panel/DeviceProperties";
import { MultiDeviceProperties, type MultiDevicePropertiesProps } from "@/tools/logic/components/property-panel/MultiDeviceProperties";
import type { DeviceId, SchematicData, WireId, WireSegment, Decoration, Junction } from "@/tools/logic/lib/types";
import type { UseLogicRuntimeReturn } from "@/tools/logic/hooks/useLogicRuntime";

/** An AND gate with nothing connected, a pull-up (whose one pin goes both ways) and a second AND gate. */
function sheet() {
  const runtime = new LogicRuntime();
  const gate = runtime.addDevice("AND");
  const pullUp = runtime.addDevice("PULL_UP_RESISTOR");
  const other = runtime.addDevice("AND");
  const positions = new Map([gate, pullUp, other].map((id, i) => [id, { x: 40 + i * 120, y: 60 }]));
  const data: SchematicData = { version: 1, runtime: runtime.serialize(), positions };
  return { data, gate, pullUp, other };
}

/** The hook as the page has it, kept for the test to ask the circuit what it now holds. */
const page = createRef<UseLogicRuntimeReturn>();
const live = () => page.current!;

/** Keeps the page's hook where the test can reach it. */
function useKept(runtime: UseLogicRuntimeReturn) {
  useEffect(() => {
    page.current = runtime;
  }, [runtime]);
}

/** One function for every render, as the side panel's is: a new one each time would redraw the module by itself. */
const ignorePin = () => {};

function OneDevice({ id }: { id: DeviceId }) {
  const { mode } = useSchematicMode();
  const { runtime } = useSchematicRuntime();
  const { positions } = useSchematicDocument();
  useKept(runtime);
  return <DeviceProperties deviceId={id} mode={mode} runtime={runtime} positions={positions} onPinClick={ignorePin} />;
}

function Several({ ids, wireIds, wires, ...others }: { ids: DeviceId[]; wireIds?: WireId[]; wires?: Map<WireId, WireSegment> } & Pick<MultiDevicePropertiesProps, "junctionIds" | "junctions" | "decorationIds" | "decorations">) {
  const { mode } = useSchematicMode();
  const { runtime } = useSchematicRuntime();
  useKept(runtime);
  return <MultiDeviceProperties deviceIds={ids} wireIds={wireIds} wires={wires} {...others} mode={mode} runtime={runtime} />;
}

const under = (data: SchematicData, panel: React.ReactElement) => render(<SchematicProvider schematicData={data}>{panel}</SchematicProvider>);

/** A titled section of the panel, whole: its title is a button, and the section is around it. */
const section = (title: string) => screen.getByText(title).closest("button")!.parentElement!;
/** A pin's card: the block that holds its name and its options. */
const pinCard = (pinName: string) => screen.getByText(pinName).parentElement!.parentElement!;
/** An option's switch: each is named for its pin and its option. */
const switchOf = (pinName: string, option: string) => screen.getByRole("switch", { name: `${pinName} ${option}` });
/** A switch that is on is drawn in the "ok" colour. */
const isOn = (toggle: HTMLElement) => toggle.style.backgroundColor === "var(--status-ok)";
const optionOf = (id: DeviceId, pinName: string, option: "inverted" | "openCollector" | "terminated") =>
  live().runtime.getDevicePinConfigs(id)?.find((pin) => pin.pinName === pinName)?.options[option] ?? false;

describe("one device", () => {
  it("says which device it is, by its id", () => {
    const { data, gate } = sheet();
    under(data, <OneDevice id={gate} />);

    const row = screen.getByText("ID").parentElement!;
    expect(row).toHaveTextContent(gate);
  });

  it("offers every option a pin has: two on an input, three on an output", () => {
    const { data, gate } = sheet();
    under(data, <OneDevice id={gate} />);

    expect(within(pinCard("IN0")).getAllByRole("switch")).toHaveLength(2);
    expect(pinCard("IN0")).toHaveTextContent("Inverted");
    expect(pinCard("IN0")).toHaveTextContent("Terminated");
    expect(within(pinCard("Y")).getAllByRole("switch")).toHaveLength(3);
    expect(pinCard("Y")).toHaveTextContent("Open-Collector");
  });

  it("shows a pin that goes both ways, under a heading of its own", () => {
    const { data, pullUp } = sheet();
    under(data, <OneDevice id={pullUp} />);

    expect(screen.getByText("Bidirectional")).toBeInTheDocument();
    expect(pinCard("IO")).toHaveTextContent("bidir");
    expect(within(pinCard("IO")).getAllByRole("switch")).toHaveLength(3);
  });

  it("shows an option as set once its switch is clicked, and the device has it", () => {
    const { data, gate } = sheet();
    under(data, <OneDevice id={gate} />);
    expect(isOn(switchOf("IN0", "Terminated"))).toBe(false);

    fireEvent.click(switchOf("IN0", "Terminated"));

    expect(optionOf(gate, "IN0", "terminated")).toBe(true);
    // The panel is drawn again: the switch wrote to the circuit and stayed as it was.
    expect(isOn(switchOf("IN0", "Terminated"))).toBe(true);
    expect(isOn(switchOf("IN0", "Inverted"))).toBe(false);
  });

  it("takes a terminated input off the list of inputs nothing is connected to", () => {
    const { data, gate } = sheet();
    under(data, <OneDevice id={gate} />);
    const unconnected = () =>
      live()
        .validate()
        .warnings.filter((warning) => warning.code === "UNCONNECTED_INPUT" && warning.deviceId === gate)
        .map((warning) => warning.pinName)
        .sort();
    expect(unconnected()).toEqual(["IN0", "IN1"]);

    fireEvent.click(switchOf("IN0", "Terminated"));

    expect(unconnected()).toEqual(["IN1"]);
  });
});

describe("several devices", () => {
  const wires = (gate: DeviceId, other: DeviceId) =>
    new Map<WireId, WireSegment>([
      ["W0" as WireId, { id: "W0" as WireId, points: [{ x: 0, y: 0 }, { x: 10, y: 0 }], fromPin: { deviceId: gate, pinName: "Y" }, toPin: { deviceId: other, pinName: "IN0" } }],
      ["W1" as WireId, { id: "W1" as WireId, points: [{ x: 0, y: 0 }, { x: 10, y: 0 }], fromPin: { deviceId: gate, pinName: "Y" } }],
    ]);

  it("counts the wires selected with them, and says nothing of wires when there are none", () => {
    const { data, gate, other } = sheet();
    const first = under(data, <Several ids={[gate, other]} wireIds={["W0" as WireId, "W1" as WireId]} wires={wires(gate, other)} />);
    expect(screen.getByText("Wires").parentElement).toHaveTextContent("2");
    first.unmount();

    under(data, <Several ids={[gate, other]} />);
    expect(screen.queryByText("Wires")).toBeNull();
    expect(screen.queryByText("Selected Wires")).toBeNull();
  });

  it("lists the selected devices, each by its id and its type", () => {
    const { data, gate, pullUp } = sheet();
    under(data, <Several ids={[gate, pullUp]} />);

    const list = section("Selected Devices");
    expect(list).toHaveTextContent(`${gate}`);
    expect(list).toHaveTextContent("AND");
    expect(list).toHaveTextContent(`${pullUp}`);
    expect(list).toHaveTextContent("PULL_UP_RESISTOR");
  });

  it("lists the selected wires with where each runs, and says when one is not connected at both ends", () => {
    const { data, gate, other } = sheet();
    under(data, <Several ids={[gate, other]} wireIds={["W0" as WireId, "W1" as WireId]} wires={wires(gate, other)} />);

    const list = section("Selected Wires");
    expect(list).toHaveTextContent(`${gate}.Y → ${other}.IN0`);
    expect(list).toHaveTextContent("Incomplete");
  });

  // A selection of several things may hold junctions and decorations as well, and neither was counted or listed.
  it("counts and lists the junctions and decorations selected with them, and says nothing of either when there is none", () => {
    const { data, gate, other } = sheet();
    const junction: Junction = { id: "J0", position: { x: 120.4, y: 80 }, wireIds: ["W0" as WireId] };
    const frame: Decoration = { id: "R0", type: "rectangle", style: { strokeColor: "#fff", strokeWidth: 2, opacity: 1 }, position: { x: 0, y: 0 }, width: 80, height: 40 };
    const first = under(
      data,
      <Several ids={[gate, other]} junctionIds={["J0"]} junctions={new Map([["J0", junction]])} decorationIds={["R0"]} decorations={new Map([["R0", frame]])} />,
    );

    expect(screen.getByText("Junctions").parentElement).toHaveTextContent("1");
    expect(screen.getByText("Decorations").parentElement).toHaveTextContent("1");
    expect(section("Selected Junctions")).toHaveTextContent("J0");
    expect(section("Selected Junctions")).toHaveTextContent("120, 80");
    expect(section("Selected Decorations")).toHaveTextContent("R0");
    expect(section("Selected Decorations")).toHaveTextContent("rectangle");
    first.unmount();

    under(data, <Several ids={[gate, other]} />);
    for (const absent of ["Junctions", "Decorations", "Selected Junctions", "Selected Decorations"]) expect(screen.queryByText(absent)).toBeNull();
  });

  it("shows an option as set on all of them once its switch is clicked", () => {
    const { data, gate, other } = sheet();
    under(data, <Several ids={[gate, other]} />);
    expect(isOn(switchOf("IN1", "Inverted"))).toBe(false);

    fireEvent.click(switchOf("IN1", "Inverted"));

    expect([optionOf(gate, "IN1", "inverted"), optionOf(other, "IN1", "inverted")]).toEqual([true, true]);
    expect(isOn(switchOf("IN1", "Inverted"))).toBe(true);
  });
});

/*
 * The panel made a category's name from its key, so a flip-flop was in
 * "Flip Flops" and a multiplexer in "Mux", under names no other view used.
 */
describe("a device's category, in the panel", () => {
  function sheetOf(...types: string[]) {
    const runtime = new LogicRuntime();
    const ids = types.map((type) => runtime.addDevice(type));
    const positions = new Map(ids.map((id, index) => [id, { x: 40 + index * 120, y: 60 }]));
    return { data: { version: 1, runtime: runtime.serialize(), positions } as SchematicData, ids };
  }

  it("has the name the picker and the showcase give it", () => {
    const { data, ids } = sheetOf("D_FLIP_FLOP");
    const { container } = under(data, <OneDevice id={ids[0]} />);

    expect(container.textContent).toContain("Flip-Flops & Latches");
    expect(container.textContent).not.toContain("Flip Flops");
  });

  it("has it for several devices of one category too", () => {
    const { data, ids } = sheetOf("MUX_2TO1", "MUX_2TO1");
    const { container } = under(data, <Several ids={ids} />);

    expect(container.textContent).toContain("Multiplexers");
    expect(container.textContent).not.toMatch(/\bMux\b/);
  });
});
