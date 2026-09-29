/** @jest-environment node */
import { flag, option, options, slug } from "../cliArgs";

const ARGS = ["--project", "trs80", "--probe", "C1=Z40:6", "--probe", "C2=net:/CLK", "--synthetic", "--title"];

describe("command-line options", () => {
  it("reads single, repeated and flag options", () => {
    expect(option(ARGS, "--project")).toBe("trs80");
    expect(options(ARGS, "--probe")).toEqual(["C1=Z40:6", "C2=net:/CLK"]);
    expect([flag(ARGS, "--synthetic"), flag(ARGS, "--replace")]).toEqual([true, false]);
    expect(option(ARGS, "--title")).toBeUndefined();
  });
});

describe("slug", () => {
  it("turns a title into an id", () => {
    expect(slug("Z80 clock at Z40 pin 6 (CLK)")).toBe("z80-clock-at-z40-pin-6-clk");
  });
});
