/**
 * The Digital Analyzer's samples as a VCD file.
 *
 * The analyzer keeps what each sniffer read at each tick and could only
 * clear it. A value change dump (IEEE 1364) is the file GTKWave and
 * PulseView open.
 */
import { hasSamples, snifferTracesToVcd } from "@/tools/logic/lib/export/vcd";
import type { SignalValue, SnifferData, SnifferId } from "@/tools/logic/lib/types";

function trace(id: number, name: string, samples: [tick: number, value: SignalValue][]): SnifferData {
  return {
    sniffer: { id: `S${id}` as SnifferId, target: { deviceId: "D0", pinName: "OUT" }, name, color: "#22c55e" },
    samples: samples.map(([tick, value]) => ({ tick, value })),
  };
}

const lines = (vcd: string) => vcd.trimEnd().split("\n");

describe("snifferTracesToVcd", () => {
  it("writes the header, a $var for each sniffer, and a value where one changes", () => {
    const clock = trace(0, "CLK", [
      [0, false],
      [1, true],
      [2, false],
      [3, true],
    ]);
    const gate = trace(1, "Gate out", [
      [0, false],
      [1, false],
      [2, true],
      [3, true],
    ]);

    expect(lines(snifferTracesToVcd([clock, gate]))).toEqual([
      "$version RetroStack Logic Simulator $end",
      "$comment One time unit is one simulator tick. $end",
      "$timescale 1 ns $end",
      "$scope module logic $end",
      "$var wire 1 ! CLK $end",
      '$var wire 1 " Gate_out $end',
      "$upscope $end",
      "$enddefinitions $end",
      "#0",
      "$dumpvars",
      "0!",
      '0"',
      "$end",
      "#1",
      "1!",
      "#2",
      "0!",
      '1"',
      "#3",
      "1!",
      // So that a viewer draws the last tick as wide as the others.
      "#4",
    ]);
  });

  it("writes high impedance as z and an invalid value as x", () => {
    const pin = trace(0, "Y", [
      [5, null],
      [6, undefined],
      [7, true],
    ]);

    expect(lines(snifferTracesToVcd([pin])).slice(-9)).toEqual(["#5", "$dumpvars", "z!", "$end", "#6", "x!", "#7", "1!", "#8"]);
  });

  it("starts at the first tick any sniffer has, with x for one that has no sample yet", () => {
    const early = trace(0, "A", [
      [10, true],
      [11, true],
      [12, false],
    ]);
    const late = trace(1, "B", [[12, true]]);

    expect(lines(snifferTracesToVcd([early, late])).slice(8)).toEqual(["#10", "$dumpvars", "1!", 'x"', "$end", "#12", "0!", '1"', "#13"]);
  });

  it("writes a bus with numbered lines as a vector, its highest line first", () => {
    const bus = trace(0, "DATA", [
      [0, { "0": true, "1": false, "2": false, "3": true }],
      [1, { "0": false, "1": true, "2": null, "3": undefined }],
    ]);

    const vcd = lines(snifferTracesToVcd([bus]));
    expect(vcd).toContain("$var wire 4 ! DATA [3:0] $end");
    expect(vcd.slice(-6)).toEqual(["$dumpvars", "b1001 !", "$end", "#1", "bxz10 !", "#2"]);
  });

  /*
   * A bus's lines are named by its device's config, which a file sets. The
   * vector was as wide as its highest number: one line named 4000000000 was
   * four thousand million bits, written again for every sample.
   */
  it("takes numbers for line numbers only where they are every line from 0 up: any other is a name", () => {
    const one = trace(0, "WIDE", [[0, { "4000000000": true }]]);
    const sparse = trace(1, "SPARSE", [[0, { "0": true, "5": false }]]);
    const padded = trace(2, "PADDED", [[0, { "00": true, "01": false }]]);

    const vcd = lines(snifferTracesToVcd([one, sparse, padded]));
    expect(vcd.filter((line) => line.startsWith("$var"))).toEqual([
      "$var wire 1 ! WIDE_4000000000 $end",
      '$var wire 1 " SPARSE_0 $end',
      "$var wire 1 # SPARSE_5 $end",
      "$var wire 1 $ PADDED_00 $end",
      "$var wire 1 % PADDED_01 $end",
    ]);
    expect(vcd.slice(-9)).toEqual(["#0", "$dumpvars", "1!", '1"', "0#", "1$", "0%", "$end", "#1"]);
  });

  it("writes a bus with named lines as a signal for each, and a single line as a bit", () => {
    const named = trace(0, "CTRL", [
      [0, { RD: true, WR: false }],
      [1, { RD: true, WR: true }],
    ]);
    const single = trace(1, "ONE", [
      [0, { _: false }],
      [1, { _: true }],
    ]);

    const vcd = lines(snifferTracesToVcd([named, single]));
    expect(vcd.slice(4, 7)).toEqual(["$var wire 1 ! CTRL_RD $end", '$var wire 1 " CTRL_WR $end', "$var wire 1 # ONE $end"]);
    expect(vcd.slice(-10)).toEqual(["#0", "$dumpvars", "1!", '0"', "0#", "$end", "#1", '1"', "1#", "#2"]);
  });

  /*
   * A sniffer's name is the user's, or a file's. A reference in a VCD ends at
   * the first space, and "$end" ends the declaration.
   */
  it("keeps a name from writing anything but a name: one word of letters, digits and underscores", () => {
    const hostile = trace(0, "x $end $var wire 1 ! clk $end", [[0, true]]);
    const numbered = trace(1, "74LS00 pin 3", [[0, false]]);
    const blank = trace(2, "   ", [[0, false]]);

    const vars = lines(snifferTracesToVcd([hostile, numbered, blank])).filter((line) => line.startsWith("$var"));
    expect(vars).toEqual(["$var wire 1 ! x__end__var_wire_1___clk__end $end", '$var wire 1 " _74LS00_pin_3 $end', "$var wire 1 # S2 $end"]);
  });

  it("tells two lines of a bus apart where their names come to the same word, and names one that has no word by its place", () => {
    const bus = trace(0, "BUS", [[0, { "a b": true, a_b: false, $: false }]]);

    const vars = lines(snifferTracesToVcd([bus])).filter((line) => line.startsWith("$var"));
    expect(vars).toEqual(["$var wire 1 ! BUS_a_b $end", '$var wire 1 " BUS_a_b_2 $end', "$var wire 1 # BUS_2 $end"]);
  });

  it("tells two sniffers of one name apart", () => {
    const vars = lines(snifferTracesToVcd([trace(0, "OUT", [[0, true]]), trace(1, "OUT", [[0, false]]), trace(2, "OUT", [[0, false]])])).filter((line) => line.startsWith("$var"));

    expect(vars).toEqual(["$var wire 1 ! OUT $end", '$var wire 1 " OUT_2 $end', "$var wire 1 # OUT_3 $end"]);
  });

  it("gives every signal a code of its own past the ninety-four one character holds", () => {
    const many = Array.from({ length: 96 }, (_, i) => trace(i, `N${i}`, [[0, false]]));

    const codes = lines(snifferTracesToVcd(many))
      .filter((line) => line.startsWith("$var"))
      .map((line) => line.split(" ")[3]);
    expect(new Set(codes).size).toBe(96);
    expect(codes.slice(0, 2)).toEqual(["!", '"']);
    expect(codes[93]).toBe("~");
    expect(codes[94]).toHaveLength(2);
    for (const code of codes) expect(code).toMatch(/^[!-~]+$/);
  });
});

describe("hasSamples", () => {
  it("is whether any sniffer has read anything", () => {
    expect(hasSamples([])).toBe(false);
    expect(hasSamples([trace(0, "A", [])])).toBe(false);
    expect(hasSamples([trace(0, "A", []), trace(1, "B", [[3, true]])])).toBe(true);
  });
});
