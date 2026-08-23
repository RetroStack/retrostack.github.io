import { nextIdFrom, parseIdNumber } from "@/tools/logic/lib/id-generators";

describe("parseIdNumber", () => {
  it("reads the numeric suffix", () => {
    expect(parseIdNumber("W12", "W")).toBe(12);
    expect(parseIdNumber("D0", "D")).toBe(0);
  });

  it("rejects ids of another family or shape", () => {
    expect(parseIdNumber("J3", "W")).toBeNull();
    expect(parseIdNumber("W", "W")).toBeNull();
    expect(parseIdNumber("Wx1", "W")).toBeNull();
  });
});

describe("nextIdFrom", () => {
  it("continues past the highest id in use, not the count", () => {
    // The reproducer: three wires created, the first deleted. Counting gives 2
    // and hands back W2, which is live - Map.set would overwrite it.
    expect(nextIdFrom(["W1", "W2"], "W")).toBe(3);
  });

  it("starts at zero for an empty schematic", () => {
    expect(nextIdFrom([], "W")).toBe(0);
  });

  it("honours a stored counter that is ahead of the surviving ids", () => {
    // Legitimate when the highest-numbered entity was deleted before saving.
    expect(nextIdFrom(["W0"], "W", 9)).toBe(9);
  });

  it("ignores a stored counter that is behind", () => {
    expect(nextIdFrom(["W0", "W5"], "W", 2)).toBe(6);
  });

  it("ignores ids it cannot parse", () => {
    expect(nextIdFrom(["W0", "junk", "W3"], "W")).toBe(4);
  });
});
