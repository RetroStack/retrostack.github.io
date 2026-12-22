/** @jest-environment jsdom */

/**
 * The interaction layer: everything drawn on top of the schematic that is not
 * part of the circuit.
 *
 * `components/interaction/` was imported by **zero** tests. It is five files of
 * SVG overlays — the selection highlights, the pin indicators, the rectangle
 * select frame, the drag placement preview and the debug sniffer markers — and
 * each of them is what tells a user what a click is about to do.
 *
 * They take props rather than context, so they are rendered directly. The
 * assertions are on the SVG that comes out, because that is the whole output.
 */
import { act, fireEvent, render } from "@testing-library/react";
import { createRef, useImperativeHandle, type ReactNode, type Ref } from "react";
import { LogicRuntime } from "@/tools/logic/lib/LogicRuntime";
import { SchematicProvider, useSchematicRuntime, useSchematicSelection } from "@/tools/logic/lib/SchematicContext";
import { InteractionLayer } from "@/tools/logic/components/InteractionLayer";
import { DevicePlacementPreview } from "@/tools/logic/components/interaction/DevicePlacementPreview";
import { RectangleSelectionFrame } from "@/tools/logic/components/interaction/RectangleSelectionFrame";
import {
  DeviceSelectionHighlight,
  JunctionSelectionHighlight,
} from "@/tools/logic/components/interaction/SelectionHighlight";
import {
  HighlightedConnectionIndicator,
  HighlightedPinIndicator,
  JunctionHoverIndicator,
  PinHoverIndicator,
  WireConnectionTargetIndicator,
} from "@/tools/logic/components/interaction/PinIndicators";
import { SnifferMarker } from "@/tools/logic/components/interaction/SnifferMarker";
import type {
  CompositePin,
  DeviceId,
  DevicePosition,
  Junction,
  JunctionId,
  Point,
  Sniffer,
} from "@/tools/logic/lib/types";

beforeAll(() => {
  Object.defineProperty(SVGElement.prototype, "getBBox", {
    configurable: true,
    value: () => ({ x: 0, y: 0, width: 40, height: 12 }),
  });
});

/** These are SVG children, so they need an `<svg>` around them to render into. */
function inSvg(children: ReactNode) {
  return render(<svg>{children}</svg>);
}

const at = (x: number, y: number): Point => ({ x, y });
const pinAt = (): ((pin: CompositePin) => Point | null) => () => at(100, 50);

describe("DevicePlacementPreview", () => {
  it("draws the device that is about to be placed", () => {
    const { container } = inSvg(<DevicePlacementPreview deviceType="AND" position={at(40, 40)} />);

    // The preview is what makes drag-to-place legible; without it the device
    // appears only on release.
    expect(container.querySelectorAll("*").length).toBeGreaterThan(1);
  });

  it("draws nothing for a device type the registry does not have", () => {
    const { container } = inSvg(<DevicePlacementPreview deviceType="NOT_A_DEVICE" position={at(0, 0)} />);

    // A bad type must not take the canvas down mid-drag.
    expect(container.querySelector("svg")!.children).toHaveLength(0);
  });

  it("moves with the pointer", () => {
    const first = inSvg(<DevicePlacementPreview deviceType="AND" position={at(0, 0)} />);
    const second = inSvg(<DevicePlacementPreview deviceType="AND" position={at(200, 120)} />);

    expect(first.container.innerHTML).not.toBe(second.container.innerHTML);
  });
});

describe("RectangleSelectionFrame", () => {
  it("draws a frame between the two corners", () => {
    const { container } = inSvg(
      <RectangleSelectionFrame startPoint={at(10, 10)} currentPoint={at(90, 60)} mode="left" />,
    );

    const rect = container.querySelector("rect");
    expect(rect).not.toBeNull();
    expect(rect!.getAttribute("width")).toBe("80");
    expect(rect!.getAttribute("height")).toBe("50");
  });

  it("normalises a drag that runs up and to the left", () => {
    // Dragging back towards the origin gives a negative width if the corners
    // are used as-is, and SVG silently drops the rect.
    const { container } = inSvg(
      <RectangleSelectionFrame startPoint={at(90, 60)} currentPoint={at(10, 10)} mode="left" />,
    );

    const rect = container.querySelector("rect")!;
    expect(Number(rect.getAttribute("width"))).toBeGreaterThan(0);
    expect(Number(rect.getAttribute("height"))).toBeGreaterThan(0);
  });

  it("distinguishes a left drag from a right drag", () => {
    const left = inSvg(
      <RectangleSelectionFrame startPoint={at(0, 0)} currentPoint={at(50, 50)} mode="left" />,
    );
    const right = inSvg(
      <RectangleSelectionFrame startPoint={at(0, 0)} currentPoint={at(50, 50)} mode="right" />,
    );

    // Left-to-right selects what is enclosed, right-to-left what is touched;
    // the frame is the only thing that tells the user which is happening.
    expect(left.container.innerHTML).not.toBe(right.container.innerHTML);
  });

  it("still draws a frame with no mode set, styled as a right drag", () => {
    // `mode` selects the styling rather than gating the frame, so a drag that
    // has not yet decided its direction still shows one.
    const { container } = inSvg(
      <RectangleSelectionFrame startPoint={at(0, 0)} currentPoint={at(50, 50)} mode={null} />,
    );

    expect(container.querySelector("rect")).not.toBeNull();
  });
});

describe("SelectionHighlight", () => {
  function runtimeWithDevice(): { runtime: LogicRuntime; id: DeviceId; positions: Map<DeviceId, DevicePosition> } {
    const runtime = new LogicRuntime();
    const id = runtime.addDevice("AND");
    return { runtime, id, positions: new Map([[id, { x: 20, y: 30 }]]) };
  }

  it("outlines the selected device", () => {
    const { runtime, id, positions } = runtimeWithDevice();

    const { container } = inSvg(
      <DeviceSelectionHighlight deviceId={id} positions={positions} runtime={runtime} />,
    );

    expect(container.querySelectorAll("*").length).toBeGreaterThan(1);
  });

  it("draws nothing for a device with no recorded position", () => {
    const { runtime, id } = runtimeWithDevice();

    const { container } = inSvg(
      <DeviceSelectionHighlight deviceId={id} positions={new Map()} runtime={runtime} />,
    );

    expect(container.querySelector("svg")!.children).toHaveLength(0);
  });

  it("draws nothing for a device that is no longer in the runtime", () => {
    const { runtime, positions } = runtimeWithDevice();

    const { container } = inSvg(
      <DeviceSelectionHighlight deviceId={"gone" as DeviceId} positions={positions} runtime={runtime} />,
    );

    expect(container.querySelector("svg")!.children).toHaveLength(0);
  });

  it("outlines a selected junction", () => {
    const junctions = new Map<JunctionId, Junction>([
      ["J0", { id: "J0", position: at(50, 50), wireIds: [] }],
    ]);

    const { container } = inSvg(
      <JunctionSelectionHighlight junctionId="J0" junctions={junctions} />,
    );

    expect(container.querySelectorAll("*").length).toBeGreaterThan(1);
  });

  it("draws nothing for a junction that has been removed", () => {
    const { container } = inSvg(
      <JunctionSelectionHighlight junctionId={"J9" as JunctionId} junctions={new Map()} />,
    );

    expect(container.querySelector("svg")!.children).toHaveLength(0);
  });
});

describe("the pin indicators", () => {
  const pin: CompositePin = { deviceId: "D0" as DeviceId, pinName: "IN0" };

  it("marks a hovered pin", () => {
    const { container } = inSvg(<PinHoverIndicator pin={pin} getPinPosition={pinAt()} />);
    expect(container.querySelectorAll("*").length).toBeGreaterThan(1);
  });

  it("marks it differently in debug mode, where clicking adds a sniffer", () => {
    const plain = inSvg(<PinHoverIndicator pin={pin} getPinPosition={pinAt()} />);
    const debug = inSvg(<PinHoverIndicator pin={pin} getPinPosition={pinAt()} isDebugMode />);

    expect(plain.container.innerHTML).not.toBe(debug.container.innerHTML);
  });

  it("draws nothing when the pin's position is unknown", () => {
    // A pin whose device has just been deleted; the overlay must not throw
    // mid-hover.
    const { container } = inSvg(<PinHoverIndicator pin={pin} getPinPosition={() => null} />);
    expect(container.querySelector("svg")!.children).toHaveLength(0);
  });

  it("marks a highlighted pin", () => {
    const { container } = inSvg(<HighlightedPinIndicator pin={pin} getPinPosition={pinAt()} />);
    expect(container.querySelectorAll("*").length).toBeGreaterThan(1);
  });

  it("marks a valid wire target", () => {
    const { container } = inSvg(<WireConnectionTargetIndicator pin={pin} getPinPosition={pinAt()} />);
    expect(container.querySelectorAll("*").length).toBeGreaterThan(1);
  });

  it("marks a hovered junction at its own position", () => {
    const { container } = inSvg(
      <JunctionHoverIndicator junction={{ id: "J0", position: at(30, 40), connections: [] } as never} />,
    );

    const circle = container.querySelector("circle")!;
    expect(circle.getAttribute("cx")).toBe("30");
    expect(circle.getAttribute("cy")).toBe("40");
  });

  it("marks a highlighted connection between its two pins", () => {
    const connection = {
      fromPin: { deviceId: "D0" as DeviceId, pinName: "Y" },
      toPin: { deviceId: "D1" as DeviceId, pinName: "IN0" },
    };

    const { container } = inSvg(
      <HighlightedConnectionIndicator connection={connection as never} getPinPosition={pinAt()} />,
    );

    expect(container.querySelectorAll("*").length).toBeGreaterThan(1);
  });
});

describe("SnifferMarker", () => {
  const sniffer: Sniffer = {
    id: "S0" as Sniffer["id"],
    target: { deviceId: "D0" as DeviceId, pinName: "Y" },
    name: "D0-Y",
    color: "#ff0000" as Sniffer["color"],
  };

  it("draws a marker at the pin it watches", () => {
    const { container } = inSvg(
      <SnifferMarker sniffer={sniffer} isSelected={false} getPinPosition={pinAt()} onClick={jest.fn()} />,
    );

    expect(container.querySelectorAll("*").length).toBeGreaterThan(1);
  });

  it("looks different when selected", () => {
    const plain = inSvg(
      <SnifferMarker sniffer={sniffer} isSelected={false} getPinPosition={pinAt()} onClick={jest.fn()} />,
    );
    const selected = inSvg(
      <SnifferMarker sniffer={sniffer} isSelected getPinPosition={pinAt()} onClick={jest.fn()} />,
    );

    expect(plain.container.innerHTML).not.toBe(selected.container.innerHTML);
  });

  it("reports a click, so the analyzer can follow the selection", () => {
    const onClick = jest.fn();
    const { container } = inSvg(
      <SnifferMarker sniffer={sniffer} isSelected={false} getPinPosition={pinAt()} onClick={onClick} />,
    );

    fireEvent.click(container.querySelector("svg")!.firstElementChild!);

    expect(onClick).toHaveBeenCalled();
  });

  it("draws nothing when its pin has gone", () => {
    const { container } = inSvg(
      <SnifferMarker sniffer={sniffer} isSelected={false} getPinPosition={() => null} onClick={jest.fn()} />,
    );

    expect(container.querySelector("svg")!.children).toHaveLength(0);
  });
});

/*
 * The brackets around a selected device are drawn from its layout, and the
 * layout is read from the runtime, which is one object changed in place. A
 * gate given more inputs grew on the sheet, and its brackets kept the size of
 * the gate it had been until something else redrew them.
 */
describe("the brackets around a selected device", () => {
  type Sheet = { runtime: ReturnType<typeof useSchematicRuntime>["runtime"]; select: ReturnType<typeof useSchematicSelection>["setSelection"] };

  function Handle({ ref }: { ref: Ref<Sheet> }) {
    const { runtime } = useSchematicRuntime();
    const { setSelection } = useSchematicSelection();
    useImperativeHandle(ref, () => ({ runtime, select: setSelection }), [runtime, setSelection]);
    return null;
  }

  function mount() {
    const logic = new LogicRuntime();
    const gate = logic.addDevice("AND");
    const other = logic.addDevice("AND");
    const sheet = createRef<Sheet>();
    const { container } = render(
      <SchematicProvider schematicData={{ version: 1, runtime: logic.serialize(), positions: new Map([[gate, at(100, 200)], [other, at(300, 200)]]) }}>
        <Handle ref={sheet} />
        <svg>
          <InteractionLayer />
        </svg>
      </SchematicProvider>,
    );
    /** The height of each dashed outline, one a selected device. */
    const outlines = () => [...container.querySelectorAll('rect[stroke-dasharray="2 4"]')].map((outline) => Number(outline.getAttribute("height")));
    return { sheet, gate, other, outlines };
  }

  it("follow the device when what is set on it changes its size", () => {
    const { sheet, gate, outlines } = mount();
    act(() => sheet.current!.select({ type: "device", deviceId: gate }));
    const [twoInputs] = outlines();

    act(() => sheet.current!.runtime.setConfig(gate, "inputCount", 8));

    expect(outlines()[0]).toBeGreaterThan(twoInputs);
  });

  it("follow each device of several", () => {
    const { sheet, gate, other, outlines } = mount();
    act(() => sheet.current!.select({ type: "multi", deviceIds: [gate, other], wireIds: [] }));
    const [first, second] = outlines();

    act(() => sheet.current!.runtime.setConfig(other, "inputCount", 8));

    expect(outlines()).toEqual([first, expect.any(Number)]);
    expect(outlines()[1]).toBeGreaterThan(second);
  });
});
