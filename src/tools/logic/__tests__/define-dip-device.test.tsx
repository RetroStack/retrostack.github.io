/** @jest-environment jsdom */
import { render } from "@testing-library/react";
import type { DeviceContext } from "@/tools/logic/lib/types";
import type { DeviceComponentProps } from "@/tools/logic/lib/devices/index";
import { DipPackage } from "@/tools/logic/lib/devices/shared/DipPackage";
import { dipLayout, type DipPinTable } from "@/tools/logic/lib/devices/shared/dip-package";
import { DIP_DEVICE_FANOUT, defineDipDevice, type DipDeviceSpec } from "@/tools/logic/lib/devices/shared/define-dip-device";

const TABLE: DipPinTable = {
  pinCount: 14,
  left: [{ name: "A", slot: -1 }, { name: "Y", slot: 0, kind: "output" }],
  right: [{ name: "B", slot: -1 }],
};

const SHOWCASE = {
  title: "Demo",
  description: "",
  width: 100,
  height: 100,
  schematic: { version: 1 as const, nextDeviceId: 1, devices: [], connections: [] },
};

function spec(overrides: Partial<DipDeviceSpec> = {}): DipDeviceSpec {
  return {
    displayName: "74LS00",
    description: "Quad NAND",
    category: "74xx-gates",
    table: TABLE,
    compute: () => [{ ticks: 0, output: { Y: true } }],
    testCases: { truthTable: [] },
    showcaseSchematic: SHOWCASE,
    ...overrides,
  };
}

function context(): DeviceContext {
  return { input: new Map(), output: new Map(), state: new Map(), config: new Map(), pinConfig: new Map() };
}

function props(mode: DeviceComponentProps["mode"] = "run"): DeviceComponentProps {
  return { x: 0, y: 0, mode, deviceId: "D1", context: context(), onConfigChange: () => undefined };
}

describe("defineDipDevice", () => {
  it("fills in the scaffold every 74xx device shares", () => {
    const definition = defineDipDevice(spec());

    expect(definition).toMatchObject({ displayName: "74LS00", description: "Quad NAND", category: "74xx-gates" });
    expect(definition.isBasic).toBe(false);
    expect(definition.ttl).toBe(true);
    expect(definition.fanout).toBe(DIP_DEVICE_FANOUT);
    expect(definition.getLayout(new Map())).toEqual(dipLayout(TABLE));
    expect(definition.testCases).toEqual({ truthTable: [] });
    expect(definition.showcaseSchematic).toBe(SHOWCASE);
  });

  it("passes the device's own behaviour through untouched", () => {
    const compute = jest.fn(() => null);
    const getInitialState = () => ({ count: 3 });
    const getInitialConfig = () => ({ bits: 4 });
    const definition = defineDipDevice(spec({ compute, getInitialState, fanout: 4, extra: { getInitialConfig } }));

    expect(definition.compute).toBe(compute);
    expect(definition.getInitialState).toBe(getInitialState);
    expect(definition.fanout).toBe(4);
    expect(definition.getInitialConfig).toBe(getInitialConfig);
  });

  it("declares no initial state unless the device has one", () => {
    expect("getInitialState" in defineDipDevice(spec())).toBe(false);
  });

  it("renders exactly what the hand-written component rendered", () => {
    const { Component } = defineDipDevice(spec({ sublabel: "Quad NAND" }));
    const factory = render(
      <svg>
        <Component {...props()} />
      </svg>,
    );
    const manual = render(
      <svg>
        <DipPackage x={0} y={0} mode="run" context={context()} table={TABLE} label="74LS00" sublabel="Quad NAND" />
      </svg>,
    );

    expect(factory.container.innerHTML).toBe(manual.container.innerHTML);
    expect(factory.container.textContent).toContain("74LS00");
    for (const pin of ["A", "B", "Y"]) expect(factory.container.textContent).toContain(pin);
  });

  it("draws renderBody's extras inside the package with the component's props", () => {
    const renderBody = jest.fn(({ mode, context }: DeviceComponentProps) => mode === "run" && <text>{`count=${context.state.get("count")}`}</text>);
    const { Component } = defineDipDevice(spec({ renderBody }));
    const runProps = props("run");
    runProps.context.state.set("count", 7);

    const run = render(
      <svg>
        <Component {...runProps} />
      </svg>,
    );
    expect(run.container.textContent).toContain("count=7");
    expect(renderBody).toHaveBeenCalledWith(runProps);

    const edit = render(
      <svg>
        <Component {...props("edit")} />
      </svg>,
    );
    expect(edit.container.textContent).not.toContain("count=");
  });
});
