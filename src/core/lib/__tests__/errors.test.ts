/**
 * errorMessage: the text of whatever a catch block was handed.
 * asError: the same thing as an Error to throw on.
 */
import { asError, errorMessage } from "../errors";

describe("errorMessage", () => {
  it("is an Error's message, whatever kind of Error", () => {
    expect(errorMessage(new Error("The file is truncated."))).toBe("The file is truncated.");
    expect(errorMessage(new TypeError("x is not a function"))).toBe("x is not a function");
    expect(errorMessage(new DOMException("The quota has been exceeded.", "QuotaExceededError"))).toBe("The quota has been exceeded.");
  });

  it("prefers the Error's message to the fallback", () => {
    expect(errorMessage(new Error("Line 12: unknown mnemonic"), "Could not assemble.")).toBe("Line 12: unknown mnemonic");
  });

  it("is the fallback for anything thrown that is not an Error", () => {
    expect(errorMessage("boom", "Could not read that file.")).toBe("Could not read that file.");
    expect(errorMessage(undefined, "Could not read that file.")).toBe("Could not read that file.");
    expect(errorMessage({ code: 3 }, "Could not read that file.")).toBe("Could not read that file.");
  });

  it("is the thrown value as a string where there is no fallback", () => {
    expect(errorMessage("boom")).toBe("boom");
    expect(errorMessage(404)).toBe("404");
    expect(errorMessage(null)).toBe("null");
    expect(errorMessage(undefined)).toBe("undefined");
  });

  it("keeps an empty fallback and an empty message as they are", () => {
    // What the inline expression did: neither is replaced by something else.
    expect(errorMessage("boom", "")).toBe("");
    expect(errorMessage(new Error(""), "Could not read that file.")).toBe("");
  });
});

describe("asError", () => {
  class CodedError extends Error {
    readonly code = "EXISTS";
  }

  it("hands back an Error as it is, so its class, its stack and what it carries survive a rethrow", () => {
    const caught = new CodedError("A file of that name exists.");

    expect(asError(caught, "Failed to save")).toBe(caught);
  });

  it("makes an Error with the fallback's words of anything else, and keeps what was thrown as its cause", () => {
    const made = asError("quota", "Failed to save");

    expect(made).toBeInstanceOf(Error);
    expect(made.message).toBe("Failed to save");
    expect(made.cause).toBe("quota");
  });
});
