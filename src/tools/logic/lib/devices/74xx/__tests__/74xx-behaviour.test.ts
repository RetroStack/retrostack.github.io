/**
 * Pins every 74xx device's behaviour and metadata to a snapshot.
 *
 * The 74xx corpus is being moved onto a `defineDipDevice()` factory one
 * subfolder at a time. The layout snapshot (`74xx-layouts.test.ts`) proves no
 * pin moves; this one proves nothing else changes either: the definition's
 * metadata, its initial state, and what `compute` answers - for every declared
 * truth-table input set and for the probes the declared tests never send
 * (no inputs at all, every input null, every input false, every input true).
 * Each device's null handling drifted independently when the files were
 * hand-copied; the migration preserves that drift rather than unifying it,
 * and this snapshot is what holds it to that.
 *
 * The snapshot file is committed; never run `-u` during the migration - an
 * intentional behaviour change is its own commit with its own snapshot update.
 */
import { IC_74XX_DEVICES } from "@/tools/logic/lib/devices/74xx";
import type { DeviceDefinition } from "@/tools/logic/lib/devices/device-definition";
import type { DeviceContext, LogicValue, SignalValue } from "@/tools/logic/lib/types";

function encode(value: unknown): string {
  if (value === true) return "1";
  if (value === false) return "0";
  if (value === null) return "Z";
  if (value === undefined) return "U";
  if (typeof value === "object") {
    return `{${Object.entries(value as Record<string, unknown>)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([k, v]) => `${k}=${encode(v)}`)
      .join(",")}}`;
  }
  return JSON.stringify(value);
}

function toMap(record: Record<string, unknown> | undefined): Map<string, unknown> {
  return new Map(Object.entries(record ?? {}));
}

function makeContext(definition: DeviceDefinition, input: Map<string, SignalValue>): DeviceContext {
  return {
    input,
    output: new Map(),
    state: toMap(definition.getInitialState?.()),
    config: toMap(definition.getInitialConfig?.()),
    pinConfig: new Map(),
  };
}

/** One compute call, rendered as `ticks:outputs|state`, or the error it throws. */
function probe(definition: DeviceDefinition, input: Map<string, SignalValue>): string {
  const context = makeContext(definition, input);
  let results: ReturnType<DeviceDefinition["compute"]>;
  try {
    results = definition.compute(context);
  } catch (error) {
    return `throws(${error instanceof Error ? error.message : String(error)})`;
  }
  const state = [...context.state.entries()].sort(([a], [b]) => a.localeCompare(b));
  const rendered =
    results === null
      ? "null"
      : results.map((r) => `${r.ticks}:${encode(r.output)}`).join(";");
  return `${rendered}|${encode(Object.fromEntries(state))}`;
}

function inputPins(definition: DeviceDefinition): string[] {
  return Object.entries(definition.getLayout(toMap(definition.getInitialConfig?.())).pins)
    .filter(([, pin]) => pin.direction === "input" || pin.direction === "bidirectional")
    .map(([name]) => name)
    .sort((a, b) => a.localeCompare(b));
}

function describeBehaviour(definition: DeviceDefinition): string[] {
  const lines: string[] = [];
  const testCases = (definition.testCases ?? {}) as Record<string, unknown>;
  const declared = Object.entries(testCases)
    .map(([k, v]) => `${k}=${Array.isArray(v) ? v.length : typeof v}`)
    .join(",");
  const showcase = definition.showcaseSchematic;
  lines.push(
    `meta ${definition.displayName}|${definition.category}|basic=${encode(definition.isBasic)}|ttl=${encode(definition.ttl)}|fanout=${definition.fanout}|role=${definition.role ?? "-"}|${definition.description ?? ""}`,
  );
  lines.push(`state ${encode(definition.getInitialState?.())} config ${encode(definition.getInitialConfig?.())}`);
  lines.push(
    `showcase ${showcase ? `${showcase.title}|${showcase.width}x${showcase.height}|devices=${showcase.schematic.devices.length}|connections=${showcase.schematic.connections.length}` : "-"} tests ${declared}`,
  );

  const pins = inputPins(definition);
  const uniform = (value: LogicValue) => new Map<string, SignalValue>(pins.map((p) => [p, value]));
  lines.push(`empty ${probe(definition, new Map())}`);
  lines.push(`null ${probe(definition, uniform(null))}`);
  lines.push(`false ${probe(definition, uniform(false))}`);
  lines.push(`true ${probe(definition, uniform(true))}`);

  const truthTable = (testCases.truthTable as Array<{ inputs: Record<string, SignalValue> }> | undefined) ?? [];
  truthTable.forEach((testCase, index) => {
    const input = new Map<string, SignalValue>(
      Object.entries(testCase.inputs).filter(([name]) => !name.startsWith("<")),
    );
    lines.push(`case${index} ${encode(testCase.inputs)} -> ${probe(definition, input)}`);
  });
  return lines;
}

const devices = Object.entries(IC_74XX_DEVICES).sort(([a], [b]) => a.localeCompare(b));

describe("74xx behaviour", () => {
  it("covers every registered 74xx device", () => {
    expect(devices.length).toBe(192);
  });

  it.each(devices)("%s", (_type, definition) => {
    expect(describeBehaviour(definition)).toMatchSnapshot();
  });
});
