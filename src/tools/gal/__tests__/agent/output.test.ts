import { AgentToolError } from "@/core/agent/lib/registry";
import { compileSummary, describeOutput } from "@/tools/gal/lib/agent/output";
import { getChipConfig } from "@/tools/gal/lib/compiler/constants";
import { compile } from "@/tools/gal/lib/compiler/index";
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
    expect(pins.find((pin) => pin.name === "W")).toEqual({ pin: 18, name: "W", type: "OUTPUT", negated: false, olmc: 6 });
    expect(pins.find((pin) => pin.pin === 10)?.type).toBe("GND");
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
