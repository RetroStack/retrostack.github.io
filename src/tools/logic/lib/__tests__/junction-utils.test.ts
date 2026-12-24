/**
 * planWireRemoval is the one description of what removing wires means for the
 * runtime's connections and for the junctions those wires met at. deleteWire
 * used to carry this logic inline and deleteDevice had none of it, so a
 * device's wires left their junctions holding dead wire ids and the runtime
 * holding pairs that only existed through those junctions (#20).
 */

import { mergeWiresAtJunction, netOfJunction, planWireRemoval, relistReplacedWires, splitWireAtPointForJunction } from "@/tools/logic/lib/junction-utils";
import type { CompositePin, DeviceId, Junction, JunctionId, Point, WireId, WireSegment } from "@/tools/logic/lib/types";

const pin = (deviceId: string, pinName: string): CompositePin => ({ deviceId: deviceId as CompositePin["deviceId"], pinName });

const A = pin("D1", "OUT");
const B = pin("D2", "IN");
const C = pin("D3", "IN");
const J1 = "J1" as JunctionId;

function wire(id: string, ends: Partial<Omit<WireSegment, "id" | "points">>): WireSegment {
  return { id: id as WireId, points: [{ x: 0, y: 0 }, { x: 10, y: 0 }], ...ends };
}

function junction(id: JunctionId, wireIds: string[]): Junction {
  return { id, position: { x: 10, y: 0 }, wireIds: wireIds as WireId[] };
}

function toMap<T extends { id: string }>(items: T[]): Map<T["id"], T> {
  return new Map(items.map((item) => [item.id, item]));
}

/** A source pin A feeding B and C through junction J1: W1 A->J1, W2 J1->B, W3 J1->C. */
function fanOut() {
  const wires = toMap([
    wire("W1", { fromPin: A, toJunction: J1 }),
    wire("W2", { fromJunction: J1, toPin: B }),
    wire("W3", { fromJunction: J1, toPin: C }),
  ]);
  const junctions = toMap([junction(J1, ["W1", "W2", "W3"])]);
  return { wires, junctions };
}

describe("planWireRemoval", () => {
  it("removes the runtime connection of a direct pin-to-pin wire and touches no junction", () => {
    const wires = toMap([wire("W1", { fromPin: A, toPin: B })]);

    const plan = planWireRemoval(["W1" as WireId], wires, new Map());

    expect(plan.connectionsToRemove).toEqual([{ from: A, to: B }]);
    expect(plan.junctionUpdates).toEqual([]);
    expect(plan.pendingOps).toEqual([]);
  });

  it("drops every pair a junction wire formed and rebuilds the junction that keeps two wires", () => {
    const { wires, junctions } = fanOut();

    const plan = planWireRemoval(["W1" as WireId], wires, junctions);

    // A fed B and C only through J1; both directions are dropped, as deleteWire did.
    expect(plan.connectionsToRemove).toEqual([
      { from: A, to: B },
      { from: B, to: A },
      { from: A, to: C },
      { from: C, to: A },
    ]);
    expect(plan.junctionUpdates).toEqual([{ junctionId: J1, wireIds: ["W1"] }]);
    expect(plan.pendingOps).toEqual([{ junctionId: J1, operation: "rebuild" }]);
  });

  it("cleans up a junction left with a single wire", () => {
    const wires = toMap([
      wire("W1", { fromPin: A, toJunction: J1 }),
      wire("W2", { fromJunction: J1, toPin: B }),
    ]);
    const junctions = toMap([junction(J1, ["W1", "W2"])]);

    const plan = planWireRemoval(["W2" as WireId], wires, junctions);

    expect(pairs(plan)).toEqual(["D1>D2", "D2>D1"]);
    expect(plan.pendingOps).toEqual([{ junctionId: J1, operation: "cleanup" }]);
  });

  it("counts every removed wire against the junction when several go at once", () => {
    // Deleting device D1 and D2 together (or a device with two wires into one
    // junction) takes W1 and W2 out of J1 in one operation: one wire remains,
    // so the junction must be cleaned up, not rebuilt around a dead wire id.
    const { wires, junctions } = fanOut();

    const plan = planWireRemoval(["W1", "W2"] as WireId[], wires, junctions);

    expect(plan.junctionUpdates).toEqual([{ junctionId: J1, wireIds: ["W1", "W2"] }]);
    expect(plan.pendingOps).toEqual([{ junctionId: J1, operation: "cleanup" }]);
    // Each pair appears once even though both of its wires are going.
    const keys = plan.connectionsToRemove.map((c) => `${c.from.deviceId}>${c.to.deviceId}`);
    expect(new Set(keys).size).toBe(keys.length);
    expect(keys).toEqual(expect.arrayContaining(["D1>D2", "D2>D1", "D1>D3", "D3>D1", "D2>D3", "D3>D2"]));
  });

  it("ignores wire ids that do not exist", () => {
    const { wires, junctions } = fanOut();

    const plan = planWireRemoval(["W9" as WireId], wires, junctions);

    expect(plan).toEqual({ connectionsToRemove: [], junctionUpdates: [], pendingOps: [] });
  });
});

/*
 * A net through two junctions: A feeds B from J1 and, over the wire from J1
 * to J2, C and D. The connections of a junction were worked out from the pins
 * one wire away from it, so the wire between the junctions brought nothing:
 * J2 joined C and D to each other and to no output.
 */
const D = pin("D4", "IN");
const J2 = "J2" as JunctionId;
function chained() {
  const wires = toMap([
    wire("W1", { fromPin: A, toJunction: J1 }),
    wire("W2", { fromJunction: J1, toPin: B }),
    wire("W3", { fromJunction: J1, toJunction: J2 }),
    wire("W4", { fromJunction: J2, toPin: C }),
    wire("W5", { fromPin: D, toJunction: J2 }),
  ]);
  const junctions = toMap([junction(J1, ["W1", "W2", "W3"]), junction(J2, ["W3", "W4", "W5"])]);
  return { wires, junctions };
}
const pairs = (plan: ReturnType<typeof planWireRemoval>) => plan.connectionsToRemove.map(({ from, to }) => `${from.deviceId}>${to.deviceId}`).sort();

describe("netOfJunction", () => {
  it("is the pins one wire away for a junction that stands alone", () => {
    const { wires, junctions } = fanOut();

    expect(netOfJunction(J1, wires, junctions)).toEqual({ junctionIds: [J1], wireIds: ["W1", "W2", "W3"], pins: [A, B, C] });
  });

  it("goes on through a wire from junction to junction, from either end", () => {
    const { wires, junctions } = chained();

    expect(netOfJunction(J2, wires, junctions).pins).toEqual(expect.arrayContaining([A, B, C, D]));
    expect(netOfJunction(J2, wires, junctions).pins).toHaveLength(4);
    expect(netOfJunction(J1, wires, junctions).junctionIds.sort()).toEqual([J1, J2]);
    expect(netOfJunction(J1, wires, junctions).wireIds.sort()).toEqual(["W1", "W2", "W3", "W4", "W5"]);
  });

  it("goes by what the wires say as well as by what the junctions list, and passes over a listed wire that is gone", () => {
    const { wires, junctions } = chained();
    // J2 has lost W3 from its list and lists a wire that no longer exists.
    junctions.set(J2, junction(J2, ["W4", "W5", "W99"]));

    const net = netOfJunction(J2, wires, junctions);

    expect(net.pins).toHaveLength(4);
    expect(net.wireIds.sort()).toEqual(["W1", "W2", "W3", "W4", "W5"]);
  });

  it("is nothing for a junction that is not there", () => {
    const { wires, junctions } = fanOut();

    expect(netOfJunction("J9" as JunctionId, wires, junctions)).toEqual({ junctionIds: [], wireIds: [], pins: [] });
  });

  it("ends in a ring of junctions", () => {
    const wires = toMap([wire("W1", { fromPin: A, toJunction: J1 }), wire("W2", { fromJunction: J1, toJunction: J2 }), wire("W3", { fromJunction: J2, toJunction: J1 }), wire("W4", { fromJunction: J2, toPin: B })]);
    const junctions = toMap([junction(J1, ["W1", "W2", "W3"]), junction(J2, ["W2", "W3", "W4"])]);

    expect(netOfJunction(J1, wires, junctions).pins).toEqual([A, B]);
  });
});

describe("planWireRemoval on a net through two junctions", () => {
  it("separates the two sides when the wire between the junctions goes, and keeps each side joined", () => {
    const { wires, junctions } = chained();

    const plan = planWireRemoval(["W3" as WireId], wires, junctions);

    // A and B on one side, C and D on the other: every pair across, both ways, and no pair within a side.
    expect(pairs(plan)).toEqual(["D1>D3", "D1>D4", "D2>D3", "D2>D4", "D3>D1", "D3>D2", "D4>D1", "D4>D2"]);
    expect(plan.pendingOps).toEqual(
      expect.arrayContaining([
        { junctionId: J1, operation: "rebuild" },
        { junctionId: J2, operation: "rebuild" },
      ]),
    );
  });

  it("separates one pin from the whole net when its own wire goes, the far side included", () => {
    const { wires, junctions } = chained();

    const plan = planWireRemoval(["W4" as WireId], wires, junctions);

    // C leaves; it was joined to A and B through the other junction as much as to D.
    expect(pairs(plan)).toEqual(["D1>D3", "D2>D3", "D3>D1", "D3>D2", "D3>D4", "D4>D3"]);
  });

  it("separates nothing when the pin has another wire to the same net", () => {
    const { wires, junctions } = chained();
    wires.set("W6" as WireId, wire("W6", { fromPin: C, toJunction: J1 }));
    junctions.set(J1, junction(J1, ["W1", "W2", "W3", "W6"]));

    expect(pairs(planWireRemoval(["W4" as WireId], wires, junctions))).toEqual([]);
  });

  it("leaves the pair of a pin-to-pin wire that stays, whatever else joined the two", () => {
    const { wires, junctions } = chained();
    wires.set("W6" as WireId, wire("W6", { fromPin: A, toPin: C }));

    expect(pairs(planWireRemoval(["W4" as WireId], wires, junctions))).not.toContain("D1>D3");
  });
});

describe("relistReplacedWires", () => {
  it("has a junction list the half that reaches it, in place of the wire that was cut", () => {
    // W2 (J1 to B) is cut by a new junction J2 into W7 (J1 to J2) and W8 (J2 to B).
    const { junctions } = fanOut();
    const halves = [wire("W7", { fromJunction: J1, toJunction: J2 }), wire("W8", { fromJunction: J2, toPin: B })];

    const relisted = relistReplacedWires(junctions, ["W2" as WireId], halves);

    expect(relisted.get(J1)!.wireIds).toEqual(["W1", "W7", "W3"]);
    expect(junctions.get(J1)!.wireIds).toEqual(["W1", "W2", "W3"]);
  });

  it("has a junction list the one wire two were merged into, once", () => {
    const junctions = toMap([junction(J1, ["W1", "W2", "W3"])]);
    const merged = [wire("W9", { fromJunction: J1, toJunction: J1 })];

    expect(relistReplacedWires(junctions, ["W2", "W3"] as WireId[], merged).get(J1)!.wireIds).toEqual(["W1", "W9"]);
  });

  it("returns the same map when nothing listed the wire", () => {
    const { junctions } = fanOut();

    expect(relistReplacedWires(junctions, ["W50" as WireId], [wire("W51", { fromJunction: J1, toPin: B })])).toBe(junctions);
  });
});

const at = (x: number, y: number): Point => ({ x, y });

/** A wire by the path it takes. */
function path(points: Point[], rest: Partial<WireSegment> = {}): WireSegment {
  return { id: "W0" as WireId, points, ...rest };
}

describe("splitting a wire at a junction", () => {
  const junction = "J0" as JunctionId;
  const straight = path([at(0, 0), at(200, 0)], { fromPin: { deviceId: "D0" as DeviceId, pinName: "OUT" } });

  it("cuts it in two, each half carrying the junction", () => {
    const result = splitWireAtPointForJunction(straight, at(100, 0), junction, "W1" as WireId, "W2" as WireId);

    expect(result).toMatchObject({ type: "split" });
    const [first, second] = (result as { wires: [WireSegment, WireSegment] }).wires;
    expect(first.points[first.points.length - 1]).toEqual(at(100, 0));
    expect(first.toJunction).toBe(junction);
    expect(second.points[0]).toEqual(at(100, 0));
    expect(second.fromJunction).toBe(junction);
    // The halves inherit the original's pin attachments at their outer ends.
    expect(first.fromPin).toEqual(straight.fromPin);
  });

  it("cuts a wire that is 2 off the grid on its own line", () => {
    const offGrid = path([at(0, 92), at(200, 92)]);

    const result = splitWireAtPointForJunction(offGrid, at(100, 92), junction, "W1" as WireId, "W2" as WireId);

    const [first, second] = (result as { wires: [WireSegment, WireSegment] }).wires;
    expect(first.points).toEqual([at(0, 92), at(100, 92)]);
    expect(second.points).toEqual([at(100, 92), at(200, 92)]);
  });

  it("reports a vertex rather than splitting at a point that is already one", () => {
    const bent = path([at(0, 0), at(100, 0), at(100, 100)]);

    expect(splitWireAtPointForJunction(bent, at(0, 0), junction, "W1" as WireId, "W2" as WireId)).toMatchObject({
      type: "vertex",
      isWireStart: true,
    });
    expect(splitWireAtPointForJunction(bent, at(100, 100), junction, "W1" as WireId, "W2" as WireId)).toMatchObject({
      type: "vertex",
      isWireEnd: true,
    });
    expect(splitWireAtPointForJunction(bent, at(100, 0), junction, "W1" as WireId, "W2" as WireId)).toMatchObject({
      type: "vertex",
      isWireStart: false,
      isWireEnd: false,
    });
  });

  it("reports nothing for a point that is not on the wire", () => {
    expect(
      splitWireAtPointForJunction(straight, at(100, 400), junction, "W1" as WireId, "W2" as WireId),
    ).toBeNull();
  });
});

describe("junction membership", () => {
  const junction = "J0" as JunctionId;

  it("merges the two wires that met there back into one", () => {
    const first = path([at(0, 0), at(100, 0)], {
      id: "W1" as WireId,
      fromPin: { deviceId: "D0" as DeviceId, pinName: "OUT" },
      toJunction: junction,
    });
    const second = path([at(100, 0), at(200, 0)], {
      id: "W2" as WireId,
      fromJunction: junction,
      toPin: { deviceId: "D1" as DeviceId, pinName: "IN" },
    });

    const merged = mergeWiresAtJunction(first, second, junction, "W9" as WireId)!;

    expect(merged.id).toBe("W9");
    expect(merged.points[0]).toEqual(at(0, 0));
    expect(merged.points[merged.points.length - 1]).toEqual(at(200, 0));
    // The junction is gone, so neither end may still refer to it.
    expect(merged.fromJunction).toBeUndefined();
    expect(merged.toJunction).toBeUndefined();
    expect(merged.fromPin).toEqual(first.fromPin);
    expect(merged.toPin).toEqual(second.toPin);
  });

  it("refuses to merge wires that do not both meet the junction", () => {
    const first = path([at(0, 0), at(100, 0)], { id: "W1" as WireId, toJunction: junction });
    const unrelated = path([at(100, 0), at(200, 0)], { id: "W2" as WireId });

    expect(mergeWiresAtJunction(first, unrelated, junction, "W9" as WireId)).toBeNull();
  });
});
