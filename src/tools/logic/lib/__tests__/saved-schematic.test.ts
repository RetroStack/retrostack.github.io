/**
 * The saved-schematic file format: what Save writes and Open reads.
 *
 * A document must survive a round trip intact, an older file must still
 * open, and anything else - a newer format, a foreign file, a showcase
 * schematic, a device the build does not know, a config a device refuses -
 * must be refused with a message that says why.
 */

import * as fs from "fs";
import * as path from "path";
import { LogicRuntime } from "@/tools/logic/lib/LogicRuntime";
import { parseSchematicJson } from "@/tools/logic/lib/schematic-parser";
import {
  SAVED_SCHEMATIC_FORMAT,
  SAVED_SCHEMATIC_VERSION,
  buildSavedSchematic,
  parseSavedSchematic,
  unwrapRuntime,
} from "@/tools/logic/lib/saved-schematic";
import type {
  BezierDecoration,
  Decoration,
  DecorationId,
  DeviceId,
  DevicePosition,
  GroupId,
  Junction,
  JunctionId,
  SavedSchematic,
  SavedSchematicKind,
  SelectionGroup,
  WireId,
  WireSegment,
} from "@/tools/logic/lib/types";
import { parseRotation } from "@/tools/logic/lib/transform-utils";
import { SNIFFER_COLORS, type SavedSniffer, type SnifferId } from "@/tools/logic/lib/types";

/** The parts a document was built from, to build another like it. */
function partsOf(document: SavedSchematic) {
  return {
    kind: document.kind,
    runtime: document.runtime,
    positions: new Map(Object.entries(document.positions)) as Map<DeviceId, DevicePosition>,
    wires: new Map(document.wires.map((wire) => [wire.id, wire as WireSegment])),
    junctions: new Map(document.junctions.map((junction) => [junction.id, junction as Junction])),
    decorations: new Map<DecorationId, Decoration>(),
    groups: new Map<GroupId, SelectionGroup>(),
    nextWireId: document.nextWireId ?? 0,
    nextJunctionId: document.nextJunctionId ?? 0,
    nextDecorationId: 0,
    nextGroupId: 0,
  };
}

function readFixture(name: string): string {
  return fs.readFileSync(path.join(__dirname, "fixtures", name), "utf-8");
}

function parseOk(json: string) {
  const result = parseSavedSchematic(json);
  expect(result.success).toBe(true);
  if (!result.success) throw new Error(result.error);
  return result.data;
}

function parseError(json: string): string {
  const result = parseSavedSchematic(json);
  expect(result.success).toBe(false);
  return result.success ? "" : result.error;
}

/** SHEET_INPUT(A) -> BUFFER, wired through a junction. */
function buildCircuit() {
  const runtime = new LogicRuntime();
  const input = runtime.addDevice("SHEET_INPUT", { label: "A" });
  const buffer = runtime.addDevice("BUFFER");
  runtime.addConnection({ deviceId: input, pinName: "OUT" }, { deviceId: buffer, pinName: "IN" });
  return { runtime, input, buffer };
}

/**
 * A document with one of everything: a transformed device, a wire on each
 * side of a junction, a multi-segment bezier and a group.
 */
function buildDocument(kind: SavedSchematicKind = "circuit"): SavedSchematic {
  const { runtime, input, buffer } = buildCircuit();

  const positions = new Map<DeviceId, DevicePosition>([
    [input, { x: 100, y: 200 }],
    [buffer, { x: 300, y: 200, transform: { rotation: 90, flipH: true, flipV: false } }],
  ]);
  const wires = new Map<WireId, WireSegment>([
    [
      "W0",
      {
        id: "W0",
        points: [{ x: 120, y: 200 }, { x: 200, y: 200 }],
        fromPin: { deviceId: input, pinName: "OUT" },
        toJunction: "J0",
      },
    ],
    [
      "W1",
      {
        id: "W1",
        points: [{ x: 200, y: 200 }, { x: 280, y: 200 }],
        fromJunction: "J0",
        toPin: { deviceId: buffer, pinName: "IN" },
      },
    ],
  ]);
  const junctions = new Map<JunctionId, Junction>([
    ["J0", { id: "J0", position: { x: 200, y: 200 }, wireIds: ["W0", "W1"] }],
  ]);
  const bezier: BezierDecoration = {
    id: "R0",
    type: "bezier",
    style: { strokeColor: "#fff", strokeWidth: 2, opacity: 1 },
    rotation: 45,
    start: { x: 0, y: 0 },
    end: { x: 30, y: 0 },
    controlPoint1: { x: 5, y: 10 },
    controlPoint2: { x: 15, y: 10 },
    points: [{ x: 0, y: 0 }, { x: 10, y: 5 }, { x: 30, y: 0 }],
    controlPoints: [
      { cp1: { x: 5, y: 10 }, cp2: { x: 15, y: 10 } },
      { cp1: { x: 12, y: -8 }, cp2: { x: 18, y: -8 } },
    ],
  };
  const decorations = new Map<DecorationId, Decoration>([["R0", bezier]]);
  const groups = new Map<GroupId, SelectionGroup>([
    ["G0", { id: "G0", deviceIds: [input, buffer], decorationIds: ["R0"] }],
  ]);

  return buildSavedSchematic({
    kind,
    runtime: runtime.serialize({ includeState: kind === "snapshot" }),
    positions,
    wires,
    junctions,
    decorations,
    groups,
    nextWireId: 7,
    nextJunctionId: 1,
    nextDecorationId: 1,
    nextGroupId: 1,
  });
}

/** A format-2 document around the given runtime, every other section empty. */
function documentAround(runtime: unknown, overrides: Record<string, unknown> = {}): string {
  return JSON.stringify({
    format: SAVED_SCHEMATIC_FORMAT,
    version: SAVED_SCHEMATIC_VERSION,
    kind: "circuit",
    runtime,
    positions: {},
    wires: [],
    junctions: [],
    decorations: [],
    groups: [],
    ...overrides,
  });
}

/** A runtime section around hand-written device entries, valid or not. */
function runtimeWith(devices: unknown[]): Record<string, unknown> {
  return { nextDeviceId: devices.length, devices, connections: [] };
}

describe("saved schematic round trip", () => {
  it("reads back exactly what was written", () => {
    const document = buildDocument();
    const { document: restored, migratedFrom } = parseOk(JSON.stringify(document));

    expect(migratedFrom).toBeUndefined();
    expect(restored).toEqual(JSON.parse(JSON.stringify(document)));
    // The pieces the old loader used to lose or never checked.
    expect(restored.positions.D1.transform).toEqual({ rotation: 90, flipH: true, flipV: false });
    expect(restored.wires[0].toJunction).toBe("J0");
    expect(restored.junctions[0].wireIds).toEqual(["W0", "W1"]);
    expect(restored.decorations[0].points).toHaveLength(3);
    expect(restored.groups[0].decorationIds).toEqual(["R0"]);
    expect(restored.nextWireId).toBe(7);
  });

  it("writes a circuit without device state and a snapshot with it", () => {
    const circuit = buildDocument("circuit");
    expect(circuit.kind).toBe("circuit");
    expect(circuit.runtime.devices.every((device) => device.state === undefined)).toBe(true);
    expect(circuit.runtime.tickCount).toBeUndefined();

    const snapshot = buildDocument("snapshot");
    expect(snapshot.kind).toBe("snapshot");
    expect(snapshot.runtime.devices.every((device) => device.state !== undefined)).toBe(true);
    expect(snapshot.runtime.tickCount).toBe(0);
    expect(parseOk(JSON.stringify(snapshot)).document.kind).toBe("snapshot");
  });

  it("puts the format marker first so a file is recognisable at a glance", () => {
    const json = JSON.stringify(buildDocument(), null, 2);
    expect(json.startsWith(`{\n  "format": "webgal-schematic",\n  "version": 2,`)).toBe(true);
  });
});

describe("older and foreign files", () => {
  it("migrates a version-1 file, treating missing sections as empty", () => {
    const { document, migratedFrom } = parseOk(readFixture("half-adder.json"));

    expect(migratedFrom).toBe(1);
    expect(document.format).toBe(SAVED_SCHEMATIC_FORMAT);
    expect(document.version).toBe(SAVED_SCHEMATIC_VERSION);
    expect(document.kind).toBe("circuit");
    expect(document.runtime.devices).toHaveLength(6);
    expect(document.runtime.connections).toHaveLength(6);
    expect(document.positions).toEqual({});
    expect(document.wires).toEqual([]);
    expect(document.junctions).toEqual([]);
    expect(document.decorations).toEqual([]);
    expect(document.groups).toEqual([]);
  });

  it("reads a version-1 file whose devices carry state as a snapshot", () => {
    const v1 = JSON.parse(readFixture("half-adder.json"));
    v1.runtime.tickCount = 12;
    for (const device of v1.runtime.devices) {
      device.state = { input: {}, output: {}, state: {} };
    }

    const { document, migratedFrom } = parseOk(JSON.stringify(v1));
    expect(migratedFrom).toBe(1);
    expect(document.kind).toBe("snapshot");
    expect(document.runtime.tickCount).toBe(12);
  });

  it("refuses a file from a newer format rather than half-reading it", () => {
    const json = documentAround(buildCircuit().runtime.serialize(), { version: 99 });
    expect(parseError(json)).toMatch(/newer version of the Logic Simulator/);
  });

  it("refuses a file in another format", () => {
    expect(parseError(JSON.stringify({ format: "kicad-schematic", version: 2 }))).toMatch(/Not a Logic Simulator schematic/);
  });

  it("refuses a showcase schematic with a hint about what it is", () => {
    const showcase = JSON.stringify({
      version: 1,
      nextDeviceId: 1,
      devices: [{ id: "D0", type: "AND", x: 0, y: 0 }],
      connections: [],
    });
    expect(parseError(showcase)).toMatch(/showcase/);
  });

  it("refuses things that are not documents at all", () => {
    expect(parseError("not json")).toMatch(/Invalid JSON/);
    expect(parseError("[]")).toMatch(/Not a Logic Simulator schematic/);
    expect(parseError("{}")).toMatch(/Not a Logic Simulator schematic/);
    expect(parseError(JSON.stringify({ version: 2, runtime: {} }))).toMatch(/format marker/);
  });
});

describe("validation on load", () => {
  it("runs each device's own config check", () => {
    // FREE_CLOCK refuses a period under 2; the old loader never asked.
    const json = documentAround(
      runtimeWith([{ id: "D0", type: "FREE_CLOCK", config: { period: 1 }, pinConfig: {} }]),
    );
    const error = parseError(json);
    expect(error).toMatch(/D0/);
    expect(error).toMatch(/Period must be at least 2/);
  });

  // An id is a letter and a number, and the next one is counted from the
  // largest. Past 2^53 a number has no next: 1e20 + 1 is 1e20, and `W${1e20}`
  // is the id it was counted from. Every wire drawn after opening such a
  // file took the place of the one before it.
  it.each([
    ["wire", { wires: [{ id: "W100000000000000000000", fromPin: { deviceId: "D0", pinName: "OUT" }, toPin: { deviceId: "D1", pinName: "IN" }, points: [{ x: 0, y: 0 }, { x: 10, y: 0 }] }] }],
    ["junction", { junctions: [{ id: "J100000000000000000000", position: { x: 0, y: 0 }, wireIds: [] }] }],
    ["group", { groups: [{ id: "G100000000000000000000", deviceIds: [], decorationIds: [] }] }],
  ])("refuses a %s whose id has a number too large to count on from", (_kind, section) => {
    const json = documentAround(runtimeWith([{ id: "D0", type: "VCC", config: {}, pinConfig: {} }, { id: "D1", type: "LED", config: {}, pinConfig: {} }]), section);

    expect(parseError(json)).toMatch(/100000000000000000000' has a number too large for an id/);
  });

  it("refuses a device whose id has such a number, and takes one that is only large", () => {
    const refused = documentAround(runtimeWith([{ id: "D100000000000000000000", type: "VCC", config: {}, pinConfig: {} }]));
    const taken = documentAround({ nextDeviceId: 4000000001, devices: [{ id: "D4000000000", type: "VCC", config: {}, pinConfig: {} }], connections: [] });

    expect(parseError(refused)).toMatch(/Device id 'D100000000000000000000' has a number too large for an id/);
    expect(parseSavedSchematic(taken)).toMatchObject({ success: true });
  });

  it.each([
    ["nextWireId", 1e21],
    ["nextWireId", -1],
    ["nextJunctionId", 1.5],
    ["nextDecorationId", 2 ** 53],
    ["nextGroupId", Number.MAX_SAFE_INTEGER],
  ])("refuses the counter %s at %d, and says which it is", (counter, value) => {
    expect(parseError(documentAround(runtimeWith([]), { [counter]: value }))).toBe(`'${counter}' must be a whole number from 0 to 9007194959773695`);
  });

  it("refuses a device counter that is no number to count from", () => {
    for (const nextDeviceId of [1e21, -1, 0.5]) {
      expect(parseError(documentAround({ nextDeviceId, devices: [], connections: [] }))).toBe("'runtime.nextDeviceId' must be a whole number from 0 to 9007194959773695");
    }
  });

  // A pin was looked up with `in`, which finds what every object inherits:
  // toString and constructor passed for pins. The wire was then drawn to a
  // point that is not a number, saved with nulls for it, and the file was
  // refused the next time it was opened.
  it.each(["toString", "constructor", "hasOwnProperty", "__proto__"])("refuses a connection to a pin called %s, which no device has", (pinName) => {
    const runtime = {
      nextDeviceId: 2,
      devices: [{ id: "D0", type: "VCC", config: {}, pinConfig: {} }, { id: "D1", type: "LED", config: {}, pinConfig: {} }],
      connections: [{ from: { deviceId: "D0", pinName: "OUT" }, to: { deviceId: "D1", pinName } }],
    };

    expect(parseError(documentAround(runtime))).toMatch(new RegExp(`'D1'.*'${pinName}'|'${pinName}'.*'D1'`));
  });

  it("refuses a drawn wire to such a pin", () => {
    const runtime = {
      nextDeviceId: 2,
      devices: [{ id: "D0", type: "VCC", config: {}, pinConfig: {} }, { id: "D1", type: "LED", config: {}, pinConfig: {} }],
      connections: [{ from: { deviceId: "D0", pinName: "OUT" }, to: { deviceId: "D1", pinName: "IN" } }],
    };
    const wire = { id: "W0", fromPin: { deviceId: "D0", pinName: "OUT" }, toPin: { deviceId: "D1", pinName: "toString" }, points: [{ x: 0, y: 0 }, { x: 10, y: 0 }] };
    const sections = { positions: { D0: { x: 0, y: 0 }, D1: { x: 100, y: 0 } }, wires: [wire] };

    expect(parseError(documentAround(runtime, sections))).toBe("Wire 'W0': toPin names pin 'toString', which device 'D1' does not have");
    // The same wire to the LED's own pin is taken.
    wire.toPin.pinName = "IN";
    expect(parseSavedSchematic(documentAround(runtime, sections))).toMatchObject({ success: true });
  });

  it("refuses a device type this build does not know", () => {
    const json = documentAround(
      runtimeWith([{ id: "D0", type: "NOT_A_REAL_DEVICE", config: {}, pinConfig: {} }]),
    );
    expect(parseError(json)).toMatch(/Unknown device type: 'NOT_A_REAL_DEVICE'/);
  });

  it("refuses duplicate device ids", () => {
    const device = { id: "D0", type: "AND", config: {}, pinConfig: {} };
    expect(parseError(documentAround(runtimeWith([device, { ...device }])))).toMatch(/Duplicate device id: 'D0'/);
  });

  it("refuses a device id with a hyphen in it, and says why", () => {
    // The runtime keys a pin as "<device>-<pin>" and reads the device back
    // as everything before the first hyphen. A device called U1-A was
    // therefore read as U1: deleting U1 took U1-A's connections with it.
    const device = (id: string) => ({ id, type: "AND", config: {}, pinConfig: {} });

    const refusal = parseError(documentAround(runtimeWith([device("U1"), device("U1-A")])));

    expect(refusal).toContain("'U1-A'");
    expect(refusal).toContain("-");
    expect(refusal).toMatch(/hyphen/i);
  });

  it("still takes a device id that is not of the editor's own D<number> form", () => {
    const device = (id: string) => ({ id, type: "AND", config: {}, pinConfig: {} });

    const parsed = parseOk(documentAround(runtimeWith([device("U1"), device("IC_2"), device("gate.a")])));

    expect(parsed.document.runtime.devices.map((entry: { id: string }) => entry.id)).toEqual(["U1", "IC_2", "gate.a"]);
  });

  it("refuses a hyphenated id in a showcase schematic too", () => {
    const showcase = JSON.stringify({ version: 1, nextDeviceId: 1, devices: [{ id: "U1-A", type: "AND", x: 0, y: 0 }], connections: [] });

    const parsed = parseSchematicJson(showcase);

    expect(parsed.success).toBe(false);
    expect(parsed.success ? "" : parsed.error).toMatch(/hyphen/i);
  });

  it("refuses a connection to a pin the device does not have", () => {
    const runtime = buildCircuit().runtime.serialize();
    runtime.connections.push({
      from: { deviceId: "D0", pinName: "OUT" },
      to: { deviceId: "D1", pinName: "NOPE" },
    });
    expect(parseError(documentAround(runtime))).toMatch(/pin 'NOPE' does not exist on device 'D1'/);
  });

  it("refuses a circuit whose devices carry state", () => {
    const runtime = buildCircuit().runtime.serialize({ includeState: true });
    expect(parseError(documentAround(runtime, { kind: "circuit" }))).toMatch(/kind/);
  });

  it("brings a negative device rotation into range and refuses a non-quarter turn", () => {
    const runtime = buildCircuit().runtime.serialize();
    const withRotation = (rotation: number) =>
      documentAround(runtime, { positions: { D0: { x: 0, y: 0, transform: { rotation } } } });

    expect(parseOk(withRotation(-90)).document.positions.D0.transform?.rotation).toBe(270);
    expect(parseError(withRotation(45))).toMatch(/rotation/i);
  });

  it("refuses a position without numeric coordinates", () => {
    const runtime = buildCircuit().runtime.serialize();
    expect(parseError(documentAround(runtime, { positions: { D0: { x: "1", y: 2 } } }))).toMatch(/Position of 'D0'/);
  });
});

describe("document entities", () => {
  /** The one-of-everything document, written out and altered on the way back in. */
  function altered(mutate: (document: SavedSchematic) => void): string {
    const document: SavedSchematic = JSON.parse(JSON.stringify(buildDocument()));
    mutate(document);
    return JSON.stringify(document);
  }

  it("keeps a wire end that is floating", () => {
    const { document } = parseOk(altered((d) => { delete d.wires[0].fromPin; }));
    expect(document.wires[0].fromPin).toBeUndefined();
  });

  it.each<[string, (document: SavedSchematic) => void, RegExp]>([
    ["a position for a device the circuit does not have", (d) => { d.positions.D7 = { x: 0, y: 0 }; }, /Position of 'D7'.*does not have/],
    ["a wire ending on a device the circuit does not have", (d) => { d.wires[1].toPin = { deviceId: "D7", pinName: "IN" }; }, /Wire 'W1': toPin names device 'D7'/],
    ["a wire ending on a pin the device does not have", (d) => { d.wires[1].toPin = { deviceId: "D1", pinName: "NOPE" }; }, /Wire 'W1': toPin names pin 'NOPE'.*'D1'/],
    ["a wire ending on a junction the file does not have", (d) => { d.wires[0].toJunction = "J9"; }, /Wire 'W0': toJunction names junction 'J9'/],
    ["a wire with a pin and a junction on the same end", (d) => { d.wires[0].toPin = { deviceId: "D1", pinName: "IN" }; }, /Wire 'W0' has both toPin and toJunction/],
    ["a wire with a single point", (d) => { d.wires[0].points = [{ x: 0, y: 0 }]; }, /Wire 'W0' must have at least two points/],
    ["a wire whose id is not of the form W<number>", (d) => { Object.assign(d.wires[0], { id: "wire-0" }); }, /Wire at index 0 must have an id of the form 'W<number>'/],
    ["two wires with one id", (d) => { d.wires[1].id = "W0"; }, /Duplicate wire id 'W0'/],
    ["a junction listing a wire the file does not have", (d) => { d.junctions[0].wireIds.push("W9"); }, /Junction 'J0' lists wire 'W9'/],
    ["a junction without a position", (d) => { Object.assign(d.junctions[0], { position: null }); }, /Junction 'J0' must have a position/],
    // One message for each reason: the three used to share "type 'bezier' is unknown or its geometry is missing".
    ["a decoration missing its geometry", (d) => { delete d.decorations[0].start; }, /^Decoration 'R0' \(bezier\) is missing part of its geometry, or holds something else where a number, a point or a text belongs$/],
    ["a decoration whose text is not text", (d) => { Object.assign(d.decorations[0], { type: "text", position: { x: 0, y: 0 }, text: {}, fontSize: 14, fontFamily: "sans-serif" }); }, /^Decoration 'R0' \(text\) is missing part of its geometry, or holds something else/],
    ["a decoration of a type this build does not draw", (d) => { Object.assign(d.decorations[0], { type: "blob" }); }, /^Decoration 'R0' is of type 'blob', which this version does not know$/],
    ["an image that points outside the file", (d) => { Object.assign(d.decorations[0], { type: "image", position: { x: 0, y: 0 }, width: 40, height: 30, imageData: "https://example.com/a.png" }); }, /^Decoration 'R0' is an image that is not stored in the file/],
    ["a group naming a device the circuit does not have", (d) => { d.groups[0].deviceIds.push("D7"); }, /Group 'G0' lists device 'D7'/],
    ["a group naming a decoration the file does not have", (d) => { d.groups[0].decorationIds.push("R9"); }, /Group 'G0' lists decoration 'R9'/],
    ["a group whose id is not of the form G<number>", (d) => { Object.assign(d.groups[0], { id: 7 }); }, /Group at index 0 must have an id/],
  ])("refuses %s", (_, mutate, message) => {
    expect(parseError(altered(mutate))).toMatch(message);
  });

  it("opens a file with an image frame that has no picture in it yet", () => {
    // The image tool draws the frame first and the picture is chosen after.
    // Saved in between, the file was refused as a whole, as a decoration of
    // unknown type.
    const text = altered((d) => {
      Object.assign(d.decorations[0], { type: "image", position: { x: 0, y: 0 }, width: 40, height: 30, imageData: "" });
    });

    expect(parseSavedSchematic(text)).toMatchObject({ success: true });
  });
});

/** The flat showcase shape parseSchematicJson reads: devices carry x/y. */
function showcaseWithRotation(rotation: number): string {
  return JSON.stringify({
    version: 1,
    nextDeviceId: 1,
    devices: [{ id: "D0", type: "AND", x: 0, y: 0, transform: { rotation, flipH: false, flipV: false } }],
    connections: [],
  });
}

/*
 * The sniffers were no part of the file: a sheet set up for debugging, with
 * its probes named, opened again with none.
 */
describe("saved sniffers", () => {
  const SNIFFERS: SavedSniffer[] = [
    { target: { deviceId: "D1", pinName: "OUT" }, name: "Buffered", color: SNIFFER_COLORS[0] },
    { target: { deviceId: "D0", pinName: "OUT" }, name: "D0-OUT", color: SNIFFER_COLORS[1] },
  ];
  /** The one-of-everything document with a `sniffers` section put in by hand. */
  const withSniffers = (sniffers: unknown) => JSON.stringify({ ...JSON.parse(JSON.stringify(buildDocument())), sniffers });

  it("reads back the sniffers a document was written with: each one's pin, name and colour, in order", () => {
    const document = buildSavedSchematic({ ...partsOf(buildDocument()), sniffers: SNIFFERS.map((sniffer, index) => ({ id: `S${index + 4}` as SnifferId, ...sniffer })) });

    // Not the ids: a file's sniffers are numbered as they are read.
    expect(document.sniffers).toEqual(SNIFFERS);
    expect(parseOk(JSON.stringify(document)).document.sniffers).toEqual(SNIFFERS);
  });

  it("writes a name of any length as its first hundred characters, which is what the reader takes", () => {
    const document = buildSavedSchematic({ ...partsOf(buildDocument()), sniffers: [{ ...SNIFFERS[0], name: "n".repeat(140) }] });

    expect(document.sniffers![0].name).toBe("n".repeat(100));
    expect(parseOk(JSON.stringify(document)).document.sniffers).toEqual(document.sniffers);
  });

  it("writes no section for a sheet with none, and reads a file without one as having none", () => {
    const document = buildDocument();

    expect("sniffers" in document).toBe(false);
    expect(parseOk(JSON.stringify(document)).document.sniffers).toBeUndefined();
    expect(parseOk(withSniffers([])).document.sniffers).toEqual([]);
  });

  it.each<[string, unknown, RegExp]>([
    ["a sniffers section that is no list", { S0: SNIFFERS[0] }, /'sniffers' must be an array/],
    ["a sniffer on a device the circuit does not have", [{ ...SNIFFERS[0], target: { deviceId: "D7", pinName: "OUT" } }], /Sniffer at index 0: its target names device 'D7', which the circuit does not have/],
    ["a sniffer on a pin the device does not have", [SNIFFERS[0], { ...SNIFFERS[1], target: { deviceId: "D0", pinName: "NOPE" } }], /Sniffer at index 1: its target names pin 'NOPE', which device 'D0' does not have/],
    ["a sniffer with no target", [{ name: "Loose", color: SNIFFER_COLORS[0] }], /Sniffer at index 0: its target must name a device and a pin/],
    ["a sniffer whose name is not text", [{ ...SNIFFERS[0], name: 7 }], /Sniffer at index 0 must have a name of up to 100 characters/],
    ["a sniffer with a name past a hundred characters", [{ ...SNIFFERS[0], name: "n".repeat(101) }], /Sniffer at index 0 must have a name of up to 100 characters/],
  ])("refuses %s", (_, sniffers, message) => {
    expect(parseError(withSniffers(sniffers))).toMatch(message);
  });

  it("gives a sniffer one of the sniffers' own colours where the file names another: a colour is drawn as it is given", () => {
    const { document } = parseOk(withSniffers([SNIFFERS[0], { ...SNIFFERS[1], color: "url(https://example.test/paint.svg#p)" }, { ...SNIFFERS[1], color: undefined }]));

    expect(document.sniffers!.map((sniffer) => sniffer.color)).toEqual([SNIFFER_COLORS[0], SNIFFER_COLORS[1], SNIFFER_COLORS[2]]);
  });
});

describe("snapshots", () => {
  const EMPTY_SECTIONS = {
    positions: new Map(),
    wires: new Map(),
    junctions: new Map(),
    decorations: new Map(),
    groups: new Map(),
    nextWireId: 0,
    nextJunctionId: 0,
    nextDecorationId: 0,
    nextGroupId: 0,
  };

  /** A D flip-flop clocked once with D high: Q is true only because of its state. */
  function latchedFlipFlop() {
    const runtime = new LogicRuntime();
    const flipFlop = runtime.addDevice("D_FLIP_FLOP");
    runtime.triggerInput(flipFlop, "D", true);
    runtime.triggerInput(flipFlop, "CLK", false);
    runtime.loop();
    runtime.triggerInput(flipFlop, "CLK", true);
    runtime.loop();
    expect(runtime.getDevice(flipFlop)?.context.output.get("Q")).toBe(true);
    return { runtime, flipFlop };
  }

  it("restores device state and the tick count from a snapshot without re-settling", () => {
    const { runtime, flipFlop } = latchedFlipFlop();
    const tickCount = runtime.getTickCount();
    expect(tickCount).toBeGreaterThan(0);

    const saved = buildSavedSchematic({
      ...EMPTY_SECTIONS,
      kind: "snapshot",
      runtime: runtime.serialize({ includeState: true }),
    });
    const { document } = parseOk(JSON.stringify(saved));
    const reopened = LogicRuntime.fromSerialized(document.runtime);

    // No loop() in between: the state must come from the file, not from settling.
    const device = reopened.getDevice(flipFlop);
    expect(device?.context.output.get("Q")).toBe(true);
    expect(device?.context.state.get("q")).toBe(true);
    expect(reopened.getTickCount()).toBe(tickCount);
  });

  it("opens the same circuit saved without state at its power-on values", () => {
    const { runtime, flipFlop } = latchedFlipFlop();

    const saved = buildSavedSchematic({ ...EMPTY_SECTIONS, kind: "circuit", runtime: runtime.serialize() });
    const { document } = parseOk(JSON.stringify(saved));
    const reopened = LogicRuntime.fromSerialized(document.runtime);

    expect(reopened.getTickCount()).toBe(0);
    expect(reopened.getDevice(flipFlop)?.context.state.get("q")).toBe(false);
    reopened.loop();
    expect(reopened.getDevice(flipFlop)?.context.output.get("Q")).toBe(false);
  });
});

describe("parseRotation", () => {
  it("brings any quarter turn into 0-270 and refuses everything else", () => {
    expect(parseRotation(-90)).toBe(270);
    expect(parseRotation(360)).toBe(0);
    expect(parseRotation(450)).toBe(90);
    expect(parseRotation(-0)).toBe(0);
    expect(parseRotation(45)).toBeNull();
    expect(parseRotation(90.5)).toBeNull();
    expect(parseRotation("90")).toBeNull();
    expect(parseRotation(NaN)).toBeNull();
  });
});

describe("device rotation in the showcase parser", () => {
  it("brings a negative rotation into range", () => {
    const result = parseSchematicJson(showcaseWithRotation(-90));
    expect(result.success).toBe(true);
    if (!result.success) return;
    expect(result.data.positions.get("D0")?.transform?.rotation).toBe(270);
  });

  it("rejects a rotation that is not a quarter turn", () => {
    const result = parseSchematicJson(showcaseWithRotation(45));
    expect(result.success).toBe(false);
    if (result.success) return;
    expect(result.error).toMatch(/rotation/i);
  });
});

describe("unwrapRuntime", () => {
  it("finds the runtime in a saved document of either version", () => {
    const document = buildDocument();
    expect(unwrapRuntime(JSON.parse(JSON.stringify(document)))).toEqual(document.runtime);

    const v1 = JSON.parse(readFixture("half-adder.json"));
    expect(unwrapRuntime(v1)).toBe(v1.runtime);
  });

  it("accepts a bare runtime and the flat showcase shape as they are", () => {
    const bare = buildCircuit().runtime.serialize();
    expect(unwrapRuntime(bare)).toBe(bare);

    const showcase = { version: 1, nextDeviceId: 1, devices: [{ id: "D0", type: "AND", x: 0, y: 0 }], connections: [] };
    expect(unwrapRuntime(showcase)).toBe(showcase);
  });

  it("returns null when there is no runtime to be found", () => {
    expect(unwrapRuntime({})).toBeNull();
    expect(unwrapRuntime({ runtime: { devices: [] } })).toBeNull();
    expect(unwrapRuntime([])).toBeNull();
    expect(unwrapRuntime(null)).toBeNull();
    expect(unwrapRuntime("{}")).toBeNull();
  });
});
