"use client";

/**
 * The SN74LS630 family as devices: the part's control function table over
 * the code in `edac.ts`, and the stand-in each device was before, kept for
 * the sheets saved with it.
 *
 * CONTROL FUNCTION TABLE (the data sheet's):
 *
 *   S1 S0  function                        data pins        check pins        flags
 *   L  L   write: generate the check word  in               out: check word   low
 *   L  H   read the data and check word    in               in                low
 *   H  H   latch them, and flag errors     held             held              enabled
 *   H  L   correct, and give the syndrome  out: corrected   out: syndrome     enabled
 *
 * The two words are held from the rise of S1. A syndrome bit is high where
 * its check group's parity is right, so no error reads as all highs.
 */

import type { ComputeResults, DeviceContext, LogicValue } from "@/tools/logic/lib/types";
import type { DeviceComponentProps, DeviceDefinition } from "@/tools/logic/lib/devices/device-definition";
import { createEdac, type EdacCode } from "@/tools/logic/lib/devices/74xx/special/edac";
import { getSingleInput } from "@/tools/logic/lib/utils";

const pinNames = (prefix: string, count: number) => Array.from({ length: count }, (_, i) => `${prefix}${i}`);

/** The part's compute for a code, with its data pins DB0 up and its check pins CB0 up. */
export function edacCompute(code: EdacCode): (context: DeviceContext) => ComputeResults {
  const edac = createEdac(code);
  const dataPins = pinNames("DB", code.dataBits);
  const checkPins = pinNames("CB", code.groups.length);

  return (context) => {
    const high = (pin: string) => getSingleInput(context.input, pin) === true;
    const word = (pins: readonly string[]) => pins.reduce((value, pin, i) => value | (Number(high(pin)) << i), 0);
    const s0 = high("S0");
    const s1 = high("S1");

    let data = (context.state.get("data") as number | undefined) ?? 0;
    let check = (context.state.get("check") as number | undefined) ?? 0;
    // The latches follow the pins while S1 is low, and hold from its rise.
    if (!s1) {
      data = word(dataPins);
      // In a write the check pins are the part's own outputs: the word it holds is the one it generates.
      check = s0 ? word(checkPins) : edac.checkWord(data);
    }

    const output: Record<string, LogicValue> = {};
    const drive = (pins: readonly string[], value: number | null) => {
      // Three-state: a port the part is not putting a word on is not driven.
      pins.forEach((pin, i) => {
        output[pin] = value === null ? null : ((value >> i) & 1) === 1;
      });
    };
    // The flags are enabled, and stay low otherwise, with S1 high.
    const reading = s1 ? edac.read(data, check) : null;
    const correcting = reading !== null && !s0;
    drive(dataPins, correcting ? reading.corrected : null);
    drive(checkPins, correcting ? reading.syndrome : !s1 && !s0 ? check : null);
    output.SEF = reading?.sef ?? false;
    output.DEF = reading?.def ?? false;

    return [{ ticks: 0, output, state: { data, check } }];
  };
}

/** What the latches hold before anything is read. */
export const EDAC_INITIAL_STATE = { data: 0, check: 0 };

/** The config key that says which of the two the device is. */
const PINOUT = "pinout";

/**
 * One device that is the data sheet's part, or the stand-in it was before.
 *
 * A device placed now is the part. A file saved before has no `pinout`, the
 * device having had no config then, and reads as the stand-in: its wires name
 * the stand-in's pins, and it goes on doing what it did.
 */
export function withSimplifiedPinout(datasheet: DeviceDefinition, simplified: DeviceDefinition): DeviceDefinition {
  const isSimplified = (config: ReadonlyMap<string, unknown>) => config.get(PINOUT) === "simplified";
  const DatasheetComponent = datasheet.Component;
  const SimplifiedComponent = simplified.Component;

  function Component(props: DeviceComponentProps) {
    return isSimplified(props.context.config) ? <SimplifiedComponent {...props} /> : <DatasheetComponent {...props} />;
  }
  Component.displayName = `Component${datasheet.displayName}`;

  return {
    ...datasheet,
    getInitialConfig: () => ({ [PINOUT]: "datasheet" }),
    getSavedConfigDefaults: () => ({ [PINOUT]: "simplified" }),
    getConfigMetadata: () => ({
      [PINOUT]: {
        type: "select",
        options: ["datasheet", "simplified"],
        label: "Pinout",
        description: "datasheet: the part as its data sheet has it. simplified: the stand-in this device was before, for sheets saved with it.",
      },
    }),
    getLayout: (config) => (isSimplified(config) ? simplified : datasheet).getLayout(config),
    compute: (context) => (isSimplified(context.config) ? simplified : datasheet).compute(context),
    Component,
  };
}
