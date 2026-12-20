/**
 * The 8085 boards assemble for the 8085.
 *
 * They shared the 8080's syntax, and the syntax is what picks the instruction
 * table: RIM and SIM, the two instructions the 8085 adds, were unknown on the
 * two machines that have them.
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { assemble } from "@/tools/ide/lib/assembler-service";
import { registerAllCpus } from "@/tools/ide/lib/cpu/register-all";
import { getCpu } from "@/tools/ide/lib/cpu/registry";
import type { MachineConfig } from "@/tools/ide/lib/types/machine-config";

const machine = (id: string) => JSON.parse(readFileSync(path.join(process.cwd(), `src/tools/ide/lib/machines/${id}.json`), "utf8")) as MachineConfig;

const build = (source: string, id: string) => {
  const result = assemble(source, machine(id).defaultSyntax);
  return { errors: result.errors.map((error) => error.message), bytes: [...result.binary], cpu: result.cpu };
};

describe.each(["sdk85", "sbc85"])("the %s", (id) => {
  it("assembles RIM and SIM in the syntax it opens with", () => {
    expect(build("  RIM\n  SIM\n", id)).toEqual({ errors: [], bytes: [0x20, 0x30], cpu: "i8085" });
  });

  it("assembles what the 8080 has as it did", () => {
    expect(build("  ORG 2000H\nSTART:\n  MVI A,42H\n  STA 2100H\n  JMP START\n", id).bytes).toEqual([0x3e, 0x42, 0x32, 0x00, 0x21, 0xc3, 0x00, 0x20]);
  });

  it("opens with a syntax that is its own CPU's", () => {
    registerAllCpus();
    const config = machine(id);

    expect(getCpu(config.cpu).syntaxProfiles.map((profile) => profile.variant)).toContain(config.defaultSyntax);
  });
});

describe("the 8080 machines", () => {
  it.each(["altair8800", "imsai8080"])("still have no RIM on the %s, whose processor has none", (id) => {
    const { errors, cpu } = build("  RIM\n", id);

    expect(cpu).toBe("i8080");
    expect(errors.join(" ")).toMatch(/RIM/);
  });
});
