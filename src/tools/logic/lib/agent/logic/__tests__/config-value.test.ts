/**
 * How a call's text is read for a setting that takes one of a few values.
 *
 * The panel lists them. A call names one: spelled as the list has it, or in
 * other capitals, and anything else is refused with the list.
 */
import { AgentToolError } from "@/core/agent/lib/registry";
import { configValue } from "@/tools/logic/lib/agent/logic/describe";
import { getDeviceDefinition } from "@/tools/logic/lib/devices/index";

const read = (type: string, key: string, text: string, current: unknown = undefined) => configValue(getDeviceDefinition(type)!, current, key, text);
const refusal = (type: string, key: string, text: string) => {
  try {
    read(type, key, text);
  } catch (error) {
    expect((error as AgentToolError).code).toBe("invalid-input");
    return (error as AgentToolError).message;
  }
  throw new Error("It was taken.");
};

describe("the devices whose setting is a choice", () => {
  it.each([
    ["EDGE_DETECTOR", "mode", ["rising", "falling", "both"]],
    ["BREAKPOINT", "edgeMode", ["level", "edge"]],
    ["TRUTH_TABLE_INPUT", "label", ["A", "B", "C", "D", "E", "F", "G", "H"]],
  ])("%s lists what its %s takes", (type, key, options) => {
    expect(getDeviceDefinition(type)!.getConfigMetadata!()[key]).toMatchObject({ type: "select", options });
  });
});

describe("configValue for a choice", () => {
  it("takes one of them as it is spelled", () => {
    expect(read("EDGE_DETECTOR", "mode", "both")).toBe("both");
    expect(read("TRUTH_TABLE_INPUT", "label", "C")).toBe("C");
  });

  it("takes one in other capitals, and sets it as the list spells it", () => {
    expect(read("EDGE_DETECTOR", "mode", "Falling")).toBe("falling");
    expect(read("TRUTH_TABLE_INPUT", "label", "b")).toBe("B");
  });

  it("refuses anything else, and names what the setting takes", () => {
    expect(refusal("EDGE_DETECTOR", "mode", "rise")).toBe('mode is rising, falling or both, not "rise".');
    expect(refusal("BREAKPOINT", "edgeMode", "sometimes")).toBe('edgeMode is level or edge, not "sometimes".');
    expect(refusal("TRUTH_TABLE_INPUT", "label", "Q")).toBe('label is A, B, C, D, E, F, G or H, not "Q".');
  });
});

/*
 * A Schematic device's sub-sheet is a file in the panel. A call has no file
 * picker: it gives the sheet's text, as it always did.
 */
describe("configValue for a sub-sheet", () => {
  it("takes the sheet's text as it is given", () => {
    const sheet = '{"devices":[],"connections":[],"nextDeviceId":0}';

    expect(read("SCHEMATIC", "schematicJson", sheet, "")).toBe(sheet);
    expect(read("SCHEMATIC", "schematicJson", "", sheet)).toBe("");
  });
});
