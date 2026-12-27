import { AgentToolError } from "@/core/agent/lib/registry";
import { compileSummary, describeOutput } from "@/tools/gal/lib/agent/output";
import { getChipConfig } from "@/tools/gal/lib/compiler/constants";
import { compile } from "@/tools/gal/lib/compiler/compile";
import { EXAMPLES } from "@/tools/gal/lib/examples";

/** Simple Gates: W = A*B*C, /X = D*E, Y = F+G, Z = H*I + J*K on a GAL16V8. */
const gates = compile(EXAMPLES[0].code);
const broken = compile("GAL16V8\nBroken\n\nA B C D E F G H I GND\nJ K L M N O P Q R VCC\n\nQ = A * NOPE\n\nDESCRIPTION:\n");

describe("compileSummary", () => {
  it("gives the device, mode and the checksums the JEDEC file carries", () => {
    const summary = compileSummary(gates);
    expect(summary).toEqual({ success: true, galType: "GAL16V8", mode: "MODE1", fuseChecksum: "2152", fileChecksum: "55EE", outputs: 4 });
    if (gates.success) {
      expect(gates.jedecText).toContain("*C2152");
      expect(gates.jedecText.trimEnd().toUpperCase().endsWith("55EE")).toBe(true);
    }
  });

  it("gives every error with its line when the source does not compile", () => {
    const summary = compileSummary(broken);
    expect(summary.success).toBe(false);
    if (!summary.success) {
      expect(summary.errors.length).toBeGreaterThan(0);
      expect(summary.errors[0]).toEqual({ line: expect.any(Number), column: expect.any(Number), message: expect.stringMatching(/\S/) });
    }
  });
});

describe("describeOutput", () => {
  it("traces each output's equation back from the fuses, one line each", () => {
    const olmcs = describeOutput(gates, "olmcs") as { name: string; equation: string | null; type: string }[];
    expect(olmcs.filter((olmc) => olmc.equation).map((olmc) => olmc.equation)).toEqual([
      "Z = H * I + J * K",
      "Y = F + G",
      "X = /(D * E)",
      "W = C * B * A",
    ]);
    expect(olmcs.find((olmc) => olmc.name === "A")?.type).toBe("INPUT");
  });

  it("lists the six product terms the equations need, out of the device's 64 rows", () => {
    const terms = describeOutput(gates, "terms") as { rows: number; unused: number; active: { expression: string }[] };
    expect(terms.rows).toBe(64);
    expect(terms.unused).toBe(58);
    expect(terms.active.map((term) => term.expression).sort()).toEqual(["C * B * A", "D * E", "F", "G", "H * I", "J * K"].sort());
  });

  it("describes a fuse: in W's product term, exactly A, B and C stay connected", () => {
    const columns = getChipConfig("GAL16V8").numColumns;
    const terms = describeOutput(gates, "terms") as { active: { row: number; expression: string }[] };
    const row = terms.active.find((term) => term.expression === "C * B * A")?.row ?? -1;
    const intact = Array.from({ length: columns }, (_, column) => describeOutput(gates, "fuse", { fuse: row * columns + column }) as {
      state: string;
      signalName: string;
      isComplement: boolean;
    }).filter((fuse) => fuse.state === "intact");
    expect(intact.map((fuse) => `${fuse.isComplement ? "/" : ""}${fuse.signalName}`).sort()).toEqual(["A", "B", "C"]);
  });

  it("refuses a fuse outside the matrix, naming the range", () => {
    expect(() => describeOutput(gates, "fuse", { fuse: 2048 })).toThrow(
      new AgentToolError("invalid-input", 'Give "fuse" as a fuse index from 0 to 2047 for part "fuse".'),
    );
    expect(() => describeOutput(gates, "fuse")).toThrow(AgentToolError);
  });

  it("gives the pin table as the device sees it", () => {
    const pins = describeOutput(gates, "pins") as { pin: number; name: string; type: string; olmc: number | null }[];
    expect(pins).toHaveLength(20);
    // W is an output the device feeds back: in the GAL16V8's simple mode, pin 18 enters the array at columns 10 and 11.
    expect(pins.find((pin) => pin.name === "W")).toEqual({ pin: 18, name: "W", type: "OUTPUT", negated: false, olmc: 6, columns: { true: 10, complement: 11 }, feedback: true });
    // Pin 2 is the first input, at columns 0 and 1, and is no feedback.
    expect(pins.find((pin) => pin.pin === 2)).toMatchObject({ columns: { true: 0, complement: 1 } });
    expect(pins.find((pin) => pin.pin === 2)).not.toHaveProperty("feedback");
    expect(pins.find((pin) => pin.pin === 10)?.type).toBe("GND");
    expect(pins.find((pin) => pin.pin === 10)).not.toHaveProperty("columns");
  });

  it("pages the JEDEC text", () => {
    const first = describeOutput(gates, "jedec", { limit: 80 }) as { text: string; nextOffset: number | null; total: number };
    expect(first.text).toHaveLength(80);
    expect(first.nextOffset).toBe(80);
    if (gates.success) expect(first.total).toBe(gates.jedecText.length);
  });

  it("asks for a source that compiles before giving anything but the summary", () => {
    expect(() => describeOutput(broken, "jedec")).toThrow(expect.objectContaining({ code: "conflict" }));
    expect(describeOutput(broken, "summary")).toMatchObject({ success: false });
  });
});

describe("describeOutput on control rows and constant terms", () => {
  // Y1.T = B, Y1.E = /A; Y2.T = C + D; Y3.T = /G, Y3.E = E * F.
  const tristate = compile(EXAMPLES.find((example) => /Y1\.E\s*=/.test(example.code))!.code);
  const constant = compile(["GAL16V8", "Const", "", "A  B  C  D  E  F  G  H  I  GND", "J  NC NC NC NC NC NC NC Y  VCC", "", "Y = VCC", "", "DESCRIPTION", ""].join("\n"));

  it("gives a tristate output's equation without its enable, which was ORed into it", () => {
    const olmcs = describeOutput(tristate, "olmcs") as { name: string; equation: string | null }[];
    const equation = (name: string) => olmcs.find((olmc) => olmc.name === name)?.equation;

    expect(equation("Y1")).toBe("Y1 = B");
    expect(equation("Y2")).toBe("Y2 = C + D");
    expect(equation("Y3")).toBe("Y3 = /G");
  });

  it("says which of the active rows are an output's terms and which its enable", () => {
    const terms = describeOutput(tristate, "terms") as { active: { olmc: number; term: number; expression: string | null; role: string }[] };
    const byRole = (role: string) => terms.active.filter((term) => term.role === role).map((term) => term.expression).sort();

    expect(byRole("output")).toEqual(["/G", "B", "C", "D"]);
    expect(byRole("E")).toEqual(["/A", "E * F"]);
    expect(terms.active.filter((term) => term.role === "E").every((term) => term.term === 0)).toBe(true);
  });

  it("counts the GAL22V10's AR and SP rows among its 132, and reads their equations", () => {
    // 130 rows were reported: the ten macrocells', without the two terms that are every register's.
    const v10 = compile(EXAMPLES.find((example) => example.galType === "GAL22V10")!.code);
    const terms = describeOutput(v10, "terms") as { rows: number; unused: number; active: { olmc: number | null; row: number; expression: string | null; role: string }[] };

    expect(terms.rows).toBe(132);
    expect(terms.rows - terms.unused).toBe(terms.active.length);
    expect(terms.active.filter((term) => term.role === "AR" || term.role === "SP")).toEqual([
      // No macrocell's: they act on all ten.
      { olmc: null, term: 0, row: 0, expression: "F * AsyncRe", role: "AR" },
      { olmc: null, term: 0, row: 131, expression: "SyncPre", role: "SP" },
    ]);
  });

  it("reports an active-low output with no term as 1: /Y = GND holds the pin high", () => {
    // No term is ever true, and the output is inverted. It was reported as "Y = 0", polarity ignored.
    const low = compile(["GAL16V8", "Const", "", "A  B  C  D  E  F  G  H  I  GND", "J  NC NC NC NC NC NC Z  Y  VCC", "", "/Y = GND", "Z = GND", "", "DESCRIPTION", ""].join("\n"));
    const olmcs = describeOutput(low, "olmcs") as { name: string; equation: string | null }[];

    expect(olmcs.find((olmc) => olmc.name === "Y")?.equation).toBe("Y = 1");
    expect(olmcs.find((olmc) => olmc.name === "Z")?.equation).toBe("Z = 0");
  });

  it("reports Y = VCC as 1, where it said 0, and counts its row as one in use", () => {
    const olmcs = describeOutput(constant, "olmcs") as { name: string; equation: string | null }[];
    const terms = describeOutput(constant, "terms") as { rows: number; unused: number; active: { expression: string | null; role: string }[] };

    expect(olmcs.find((olmc) => olmc.name === "Y")?.equation).toBe("Y = 1");
    expect(terms.active).toEqual([expect.objectContaining({ expression: "1", role: "output" })]);
    expect(terms.unused).toBe(terms.rows - 1);
  });
});
