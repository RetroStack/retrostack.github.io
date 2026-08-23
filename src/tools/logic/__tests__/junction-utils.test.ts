/**
 * planWireRemoval is the one description of what removing wires means for the
 * runtime's connections and for the junctions those wires met at. deleteWire
 * used to carry this logic inline and deleteDevice had none of it, so a
 * device's wires left their junctions holding dead wire ids and the runtime
 * holding pairs that only existed through those junctions (#20).
 */

import { planWireRemoval } from "@/tools/logic/lib/junction-utils";
import type { CompositePin, Junction, JunctionId, WireId, WireSegment } from "@/tools/logic/lib/types";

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

    expect(plan.connectionsToRemove).toEqual([
      { from: B, to: A },
      { from: A, to: B },
    ]);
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
