import { MAX_ID_NUMBER, formatId, isIdNumber, nextIdFrom, parseIdNumber } from "@/tools/logic/lib/id-generators";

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

describe("numbers an id cannot count on from", () => {
  it("are not taken from an id", () => {
    // 1e20 + 1 is 1e20: the "next" id would be the one it was counted from.
    expect(nextIdFrom(["W3", "W100000000000000000000"], "W")).toBe(4);
    expect(nextIdFrom(["W100000000000000000000"], "W")).toBe(0);
  });

  it("are not taken from a stored counter", () => {
    expect(nextIdFrom(["W3"], "W", 1e21)).toBe(4);
    expect(nextIdFrom(["W3"], "W", 2 ** 53)).toBe(4);
    expect(nextIdFrom(["W3"], "W", -5)).toBe(4);
  });

  it("are every number that leaves no room to count: the limit is short of 2^53 by 2^32", () => {
    expect(MAX_ID_NUMBER).toBe(Number.MAX_SAFE_INTEGER - 2 ** 32);
    expect(isIdNumber(MAX_ID_NUMBER)).toBe(true);
    expect(isIdNumber(MAX_ID_NUMBER + 1)).toBe(false);
    expect(isIdNumber(0)).toBe(true);
    expect(isIdNumber(-1)).toBe(false);
    expect(isIdNumber(1.5)).toBe(false);
    expect(isIdNumber("7")).toBe(false);
    expect(nextIdFrom([`W${MAX_ID_NUMBER}`], "W")).toBe(MAX_ID_NUMBER + 1);
  });
});

describe("formatId", () => {
  it("spells an id as its prefix and its number, which is what parseIdNumber reads back", () => {
    for (const [prefix, id] of [["W", "W0"], ["J", "J3"], ["R", "R12"], ["G", "G1"], ["D", "D7"], ["S", "S40"]] as const) {
      const number = Number(id.slice(1));

      expect(formatId(prefix, number)).toBe(id);
      expect(parseIdNumber(formatId(prefix, number), prefix)).toBe(number);
    }
  });

  it("hands out the id after the highest in use", () => {
    expect(formatId("W", nextIdFrom(["W0", "W5", "J9"], "W"))).toBe("W6");
  });
});
