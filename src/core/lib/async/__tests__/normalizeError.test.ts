/**
 * Error Normalization Tests
 */

import { normalizeError } from "../normalizeError";

describe("normalizeError", () => {
  it("extracts message from Error instance", () => {
    const error = new Error("Something went wrong");
    expect(normalizeError(error)).toBe("Something went wrong");
  });

  it("returns string error as-is", () => {
    expect(normalizeError("Direct error message")).toBe("Direct error message");
  });

  it("extracts message from object with message property", () => {
    const errorLike = { message: "Error from object" };
    expect(normalizeError(errorLike)).toBe("Error from object");
  });

  it("returns default message for null", () => {
    expect(normalizeError(null)).toBe("An error occurred");
  });

  it("returns default message for undefined", () => {
    expect(normalizeError(undefined)).toBe("An error occurred");
  });

  it("returns default message for number", () => {
    expect(normalizeError(42)).toBe("An error occurred");
  });

  it("returns default message for object without message", () => {
    expect(normalizeError({ code: 500 })).toBe("An error occurred");
  });

  it("returns default message for empty object", () => {
    expect(normalizeError({})).toBe("An error occurred");
  });

  it("uses custom default message when provided", () => {
    expect(normalizeError(null, "Custom default")).toBe("Custom default");
  });

  it("extracts message from TypeError", () => {
    const error = new TypeError("Type error occurred");
    expect(normalizeError(error)).toBe("Type error occurred");
  });

  it("extracts message from RangeError", () => {
    const error = new RangeError("Range error occurred");
    expect(normalizeError(error)).toBe("Range error occurred");
  });

  it("returns empty string error as-is", () => {
    expect(normalizeError("")).toBe("");
  });

  it("handles Error with empty message", () => {
    const error = new Error("");
    expect(normalizeError(error)).toBe("");
  });

  it("ignores non-string message property", () => {
    const obj = { message: 123 };
    expect(normalizeError(obj)).toBe("An error occurred");
  });
});
