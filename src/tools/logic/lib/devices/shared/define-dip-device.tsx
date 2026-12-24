"use client";

/**
 * Factory for the 74xx-style DIP devices.
 *
 * Every 74xx definition is the same scaffold around a pin table: a component
 * that draws `DipPackage` with the part number, a layout that is `dipLayout`
 * of the same table, `isBasic: false`, `ttl: true`, a fanout of 10, and the
 * device's own compute, state, tests and showcase. The scaffold used to be
 * copied into each of 192 files; this builds it once. What varies per device
 * is exactly what the spec asks for - including its null handling, which
 * lives in `compute` and is deliberately not touched here.
 */

import type { ReactNode } from "react";
import type { DeviceCategory } from "@/tools/logic/lib/types";
import type { DeviceComponentProps, DeviceDefinition } from "@/tools/logic/lib/devices/device-definition";
import { DipPackage } from "@/tools/logic/lib/devices/shared/DipPackage";
import { dipLayout, type DipPinTable } from "@/tools/logic/lib/devices/shared/dip-package";
import { withInvalidPassedOn } from "@/tools/logic/lib/devices/shared/invalid-inputs";

/** The 74xx default; every device in the corpus declares it. */
export const DIP_DEVICE_FANOUT = 10;

export interface DipDeviceSpec {
  /** Part number, e.g. "74LS05". Also the label drawn on the package. */
  displayName: string;
  description: string;
  category: DeviceCategory;
  table: DipPinTable;
  /** Function label drawn under the part number, e.g. "Hex Inv OC". */
  sublabel?: string;
  /** Overrides `DIP_DEVICE_FANOUT`. */
  fanout?: number;
  compute: DeviceDefinition["compute"];
  /**
   * Pass an Invalid input on to the outputs it decides (see
   * `withInvalidPassedOn`), for a part that keeps no state. `except` names
   * the controls, enables and strobes, which keep their own rule: anything
   * but the asserting level is "not asserted".
   */
  passInvalidOn?: { except: readonly string[] };
  getInitialState?: DeviceDefinition["getInitialState"];
  testCases: NonNullable<DeviceDefinition["testCases"]>;
  showcaseSchematic: NonNullable<DeviceDefinition["showcaseSchematic"]>;
  /**
   * Extras drawn inside the package body - a counter's value, a register's
   * contents. Receives the component's props; whatever it returns becomes the
   * package's children, so returning `false` outside run mode is fine.
   */
  renderBody?: (props: DeviceComponentProps) => ReactNode;
  /** The rare per-device fields (config metadata, role); spread last. */
  extra?: Partial<DeviceDefinition>;
}

export function defineDipDevice(spec: DipDeviceSpec): DeviceDefinition {
  const {
    displayName,
    description,
    category,
    table,
    sublabel,
    fanout = DIP_DEVICE_FANOUT,
    passInvalidOn,
    getInitialState,
    testCases,
    showcaseSchematic,
    renderBody,
    extra,
  } = spec;

  const compute = passInvalidOn ? withInvalidPassedOn(spec.compute, passInvalidOn.except) : spec.compute;

  function Component(props: DeviceComponentProps) {
    const { x, y, mode, context } = props;
    // Two branches rather than `{renderBody?.(props)}`: DipPackage lays its
    // label out differently when it has children, and a device without extras
    // must render exactly what its hand-written component rendered.
    if (renderBody) {
      return (
        <DipPackage x={x} y={y} mode={mode} context={context} table={table} label={displayName} sublabel={sublabel}>
          {renderBody(props)}
        </DipPackage>
      );
    }
    return <DipPackage x={x} y={y} mode={mode} context={context} table={table} label={displayName} sublabel={sublabel} />;
  }
  Component.displayName = `Component${displayName}`;

  return {
    displayName,
    description,
    isBasic: false,
    category,
    ttl: true,
    fanout,
    getLayout: () => dipLayout(table),
    ...(getInitialState ? { getInitialState } : {}),
    compute,
    Component,
    testCases,
    showcaseSchematic,
    ...extra,
  };
}
