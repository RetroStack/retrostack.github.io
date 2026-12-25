/** @jest-environment node */
/*
 * How a script ends when it cannot go on. The entry points did it four ways:
 * a message and exit 1, the whole Error with its stack, a bare stack from an
 * uncaught throw, and `process.exitCode`. A stack trace is not the answer to
 * "the corpus is not checked out".
 */
import { fail, listed, runMain } from "../cli";

class Exited extends Error {
  constructor(readonly code: number) {
    super(`exit ${code}`);
  }
}

let errors: jest.SpyInstance;
beforeEach(() => {
  errors = jest.spyOn(console, "error").mockImplementation(() => {});
  jest.spyOn(process, "exit").mockImplementation(((code?: number) => {
    throw new Exited(code ?? 0);
  }) as never);
  delete process.env.DEBUG;
});
afterEach(() => jest.restoreAllMocks());

const printed = () => errors.mock.calls.map((call) => call.join(" "));

/** Runs a main to its end, and gives the exit code it ended in (or undefined, for none). */
async function ended(main: () => void | Promise<void>): Promise<number | undefined> {
  const exit = process.exit as unknown as jest.Mock;
  // The exit is thrown out of the handler; what matters is that it was asked for.
  await runMain("demo", main).catch(() => {});
  return exit.mock.calls[0]?.[0] as number | undefined;
}

describe("fail", () => {
  it("says which script and what went wrong, on stderr, and exits 1", () => {
    expect(() => fail("generate:catalog", "Missing research/lists/catalog.json")).toThrow(new Exited(1));
    expect(printed()).toEqual(["[generate:catalog] Missing research/lists/catalog.json"]);
  });

  it("exits with the code it is given: 2 for a command that was called wrongly", () => {
    expect(() => fail("schematics:note", "usage: npm run schematics:note -- --project <id>", 2)).toThrow(new Exited(2));
  });
});

describe("runMain", () => {
  it("leaves a script that finishes alone", async () => {
    expect(await ended(() => {})).toBeUndefined();
    expect(printed()).toEqual([]);
  });

  it("turns a throw into one line and exit 1, with no stack", async () => {
    expect(
      await ended(() => {
        throw new Error("--repository needs --commit");
      }),
    ).toBe(1);
    expect(printed()).toEqual(["[demo] --repository needs --commit"]);
  });

  it("does the same for a main that fails later", async () => {
    expect(await ended(async () => Promise.reject(new Error("Download failed (404)")))).toBe(1);
    expect(printed()).toEqual(["[demo] Download failed (404)"]);
  });

  it("prints what was thrown when it is not an Error", async () => {
    expect(
      await ended(() => {
        throw "plain words";
      }),
    ).toBe(1);
    expect(printed()).toEqual(["[demo] plain words"]);
  });

  it("gives the stack as well when DEBUG is set, for whoever is fixing the script", async () => {
    process.env.DEBUG = "1";
    await ended(() => {
      throw new Error("boom");
    });

    expect(printed()[0]).toMatch(/^Error: boom\n\s+at /);
    expect(printed()[1]).toBe("[demo] boom");
  });
});

// "20 problems" were shown of however many there were, with nothing to say more had been left out.
describe("listed", () => {
  it("lists every item when they fit", () => {
    expect(listed(["a", "b"])).toBe("  - a\n  - b");
  });

  it("says how many it left out", () => {
    const many = Array.from({ length: 57 }, (_, at) => `problem ${at + 1}`);

    expect(listed(many).split("\n")).toHaveLength(21);
    expect(listed(many).split("\n").at(-1)).toBe("  (the first 20 of 57)");
    expect(listed(many, 2)).toBe("  - problem 1\n  - problem 2\n  (the first 2 of 57)");
  });
});
