/**
 * The guard every reader of stored or pasted JSON starts with. Five modules
 * each had this one written out under four names.
 */
import { isRecord } from "../guards";

describe("isRecord", () => {
  it("takes an object as JSON gives one", () => {
    expect(isRecord({})).toBe(true);
    expect(isRecord({ name: "a", nested: { list: [] } })).toBe(true);
    expect(isRecord(JSON.parse('{"version":1}'))).toBe(true);
  });

  it("refuses null, which `typeof` calls an object", () => {
    expect(isRecord(null)).toBe(false);
  });

  it("refuses an array, whose keys are positions and not names", () => {
    expect(isRecord([])).toBe(false);
    expect(isRecord([{ name: "a" }])).toBe(false);
  });

  it.each([
    ["undefined", undefined],
    ["a string", "{}"],
    ["a number", 1],
    ["a boolean", true],
    ["a function", () => ({})],
  ])("refuses %s", (_name, value) => {
    expect(isRecord(value)).toBe(false);
  });

  it("lets what it took be read by key without a cast", () => {
    const parsed: unknown = JSON.parse('{"id":"x","count":2}');

    // The assignment below only compiles if the guard narrowed `parsed`.
    const id = isRecord(parsed) ? parsed.id : undefined;

    expect(id).toBe("x");
  });
});
