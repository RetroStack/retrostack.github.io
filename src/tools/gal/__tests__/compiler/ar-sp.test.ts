import { compile } from "@/tools/gal/lib/compiler/index";
import { formatError } from "@/tools/gal/lib/compiler/errors";
import type { CompileResult } from "@/tools/gal/lib/compiler/types";
import { rowLiterals } from "@/tools/gal/__tests__/compiler/helpers/readBack";

/**
 * AR and SP are the GAL22V10's asynchronous reset and synchronous preset: on
 * that chip they are words of the language, each defined by one equation.
 * No other chip has them, and there they are names like any other. They were
 * treated as the 22V10's words on every chip: a pin could be named SP on a
 * GAL16V8, but its equation was set aside as "the SP term" of a chip that
 * has none, and nothing was burned for it.
 */

function compiled(source: string): CompileResult {
  const result = compile(source);
  if (!result.success) throw new Error(result.errors.map(formatError).join("\n"));
  return result;
}

const failure = (source: string) => {
  const result = compile(source);
  return result.success ? [] : result.errors.map((error) => [error.code, error.line]);
};

describe("AR and SP on a chip that has no such terms", () => {
  const gal16v8 = (pins: [string, string], ...equations: string[]) => ["GAL16V8", "ArSp", "", ...pins, "", ...equations, "", "DESCRIPTION", ""].join("\n");

  it("burns the equations of pins named AR and SP, as those of any pin", () => {
    const result = compiled(gal16v8(["A  B  C  D  E  F  G  H  I  GND", "J  NC NC NC NC NC AR SP Y  VCC"], "SP = A * B", "AR = C + D", "Y = E"));

    // Pin 18 is SP, pin 17 is AR: nothing was burned for either.
    expect(rowLiterals(result, 18, 0)).toEqual(["A", "B"]);
    expect([rowLiterals(result, 17, 0), rowLiterals(result, 17, 1)]).toEqual([["C"], ["D"]]);
    expect(rowLiterals(result, 19, 0)).toEqual(["E"]);
  });

  it("reads them in an equation as the inputs they are, negated or not", () => {
    const result = compiled(gal16v8(["A  B  C  D  E  F  G  SP AR GND", "J  NC NC NC NC NC NC NC Y  VCC"], "Y = SP * /AR"));

    expect(rowLiterals(result, 19, 0)).toEqual(["SP", "/AR"]);
  });

  it("lets one be declared active low, as any pin can be", () => {
    const result = compiled(gal16v8(["A  B  C  D  E  F  G  /SP I  GND", "J  NC NC NC NC NC NC NC Y  VCC"], "Y = SP * A"));

    // SP names the signal that is true when the pin is low.
    expect(rowLiterals(result, 19, 0)).toEqual(["A", "/SP"]);
  });

  it("does the same on the GAL20RA10", () => {
    const source = ["GAL20RA10", "ArSp", "", "/PL A  B  C  D  E  F  G  H  I  J  GND", "/OE NC NC NC NC NC NC NC SP AR Y  VCC", "", "AR = A * B", "SP = C", "Y = AR + SP", "", "DESCRIPTION", ""].join("\n");
    const result = compiled(source);

    // Output terms come after the four control rows there.
    expect(rowLiterals(result, 22, 4)).toEqual(["A", "B"]);
    expect(rowLiterals(result, 21, 4)).toEqual(["C"]);
  });
});

describe("AR and SP on the GAL22V10", () => {
  const gal22v10 = (...equations: string[]) =>
    ["GAL22V10", "22V10", "", "Clock   A       B  C  D  E       F       NC NC NC NC GND", "SyncPre AsyncRe NC NC NC Enable2 Enable1 Y4 Y3 Y2 Y1 VCC", "", "Y1.R  = A * B", ...equations, "", "DESCRIPTION", ""].join("\n");

  it("takes one equation for each", () => {
    expect(compile(gal22v10("AR = F * AsyncRe", "SP = SyncPre"))).toMatchObject({ success: true });
  });

  it.each([
    ["AR", ["AR = F * AsyncRe", "AR = A"]],
    ["SP", ["SP = SyncPre", "SP = B"]],
  ])("refuses a second %s equation, where the second replaced the first without a word", (_name, equations) => {
    // Lines 8 and 9 hold the two; the second is the one at fault.
    expect(failure(gal22v10(...equations))).toEqual([[40, 9]]);
  });

  it("does not take one of each for a pair", () => {
    expect(failure(gal22v10("AR = A", "SP = B", "AR = C"))).toEqual([[40, 10]]);
  });

  it.each([
    ["/AR = A", 32, "a negated AR as an output"],
    ["Y2 = A * /SP", 32, "a negated SP in an equation"],
    ["Y2 = A * AR", 31, "AR in an equation"],
  ])("refuses %s (error %d: %s)", (equation, code) => {
    expect(failure(gal22v10(equation))).toEqual([[code, 8]]);
  });

  it("refuses AR as a pin's name", () => {
    const source = ["GAL22V10", "22V10", "", "Clock A B C D E F NC NC NC AR GND", "NC NC NC NC NC NC NC NC NC NC Y1 VCC", "", "Y1 = A", "", "DESCRIPTION", ""].join("\n");

    expect(failure(source)).toEqual([[18, 4]]);
  });
});
