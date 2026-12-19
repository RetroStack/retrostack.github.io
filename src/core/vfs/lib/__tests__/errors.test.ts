import { VfsError, codeForDomException, isVfsError } from "../errors";

describe("VfsError", () => {
  it("carries the code, target and cause callers branch on", () => {
    const cause = new Error("underlying");
    const error = new VfsError("LOCKED", "It is locked.", "/Songs/intro.rsong.json", cause);

    expect(error.code).toBe("LOCKED");
    expect(error.target).toBe("/Songs/intro.rsong.json");
    expect(error.cause).toBe(cause);
    expect(error.message).toBe("It is locked.");
  });

  it("names itself so it is recognisable in a stack trace", () => {
    expect(new VfsError("IO", "boom").name).toBe("VfsError");
  });

  it("is a real Error, so existing error boundaries handle it", () => {
    expect(new VfsError("IO", "boom")).toBeInstanceOf(Error);
  });
});

describe("isVfsError", () => {
  it("narrows an unknown value", () => {
    expect(isVfsError(new VfsError("EXISTS", "x"))).toBe(true);
    expect(isVfsError(new Error("x"))).toBe(false);
    expect(isVfsError("not an error")).toBe(false);
    expect(isVfsError(null)).toBe(false);
  });

  it("matches one specific code when asked", () => {
    const error = new VfsError("READ_ONLY", "x");
    expect(isVfsError(error, "READ_ONLY")).toBe(true);
    expect(isVfsError(error, "LOCKED")).toBe(false);
  });
});

describe("codeForDomException", () => {
  function domError(name: string): Error {
    const error = new Error(name);
    error.name = name;
    return error;
  }

  it("maps a unique-index violation to EXISTS, which is what it means here", () => {
    // The only unique index is [parentId, nameKey], so a ConstraintError is
    // always a duplicate name.
    expect(codeForDomException(domError("ConstraintError"))).toBe("EXISTS");
  });

  it("maps a refused write to QUOTA_EXCEEDED", () => {
    expect(codeForDomException(domError("QuotaExceededError"))).toBe("QUOTA_EXCEEDED");
    // Firefox's older name for the same thing, which used to read as a plain IO failure.
    expect(codeForDomException(domError("NS_ERROR_DOM_QUOTA_REACHED"))).toBe("QUOTA_EXCEEDED");
  });

  it("maps a missing store or record to NOT_FOUND", () => {
    expect(codeForDomException(domError("NotFoundError"))).toBe("NOT_FOUND");
  });

  it("falls back to IO for anything else, including a non-Error", () => {
    expect(codeForDomException(domError("TransactionInactiveError"))).toBe("IO");
    expect(codeForDomException("a string")).toBe("IO");
    expect(codeForDomException(undefined)).toBe("IO");
  });
});
