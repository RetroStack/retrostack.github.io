/**
 * What is at the other end of a wire that meets a junction.
 */
import type { JunctionId, WireSegment } from "@/tools/logic/lib/types";
import { farEndLabel } from "@/tools/logic/lib/wire-ends";

const points = [
  { x: 0, y: 0 },
  { x: 10, y: 0 },
];
const J0 = "J0" as JunctionId;
const J1 = "J1" as JunctionId;
const refs = (deviceId: string) => (deviceId === "D0" ? "U1" : undefined);

describe("farEndLabel", () => {
  it("is the pin the wire comes from or goes to, named as the wire's own properties name it", () => {
    const fromPin: WireSegment = { id: "W0", points, fromPin: { deviceId: "D0", pinName: "OUT" }, toJunction: J0 };
    const toPin: WireSegment = { id: "W1", points, fromJunction: J0, toPin: { deviceId: "D1", pinName: "IN" } };

    expect(farEndLabel(fromPin, J0, refs)).toBe("D0 (U1)-OUT");
    expect(farEndLabel(toPin, J0, refs)).toBe("D1-IN");
  });

  it("is the other junction of a wire that runs between two", () => {
    const between: WireSegment = { id: "W2", points, fromJunction: J0, toJunction: J1 };

    expect(farEndLabel(between, J0, refs)).toBe("J1");
    expect(farEndLabel(between, J1, refs)).toBe("J0");
  });

  it("is an open end where the wire ends at nothing", () => {
    expect(farEndLabel({ id: "W3", points, fromJunction: J0 }, J0, refs)).toBe("Open end");
    expect(farEndLabel({ id: "W4", points, toJunction: J0 }, J0, refs)).toBe("Open end");
  });
});
