import { expandMacros, buildMacroVars } from "@/tools/ide/lib/macro-expand";
import type { MachineConfig } from "@/tools/ide/lib/types/machine-config";

describe("expandMacros", () => {
  it("replaces known macros", () => {
    expect(expandMacros("ORG {$ORG}", { ORG: "0x4000" })).toBe("ORG 0x4000");
  });

  it("leaves unknown macros unchanged", () => {
    expect(expandMacros("LD A, {$FOO}", {})).toBe("LD A, {$FOO}");
  });

  it("handles multiple occurrences", () => {
    const result = expandMacros("{$ORG}\n{$ORG}", { ORG: "0x4000" });
    expect(result).toBe("0x4000\n0x4000");
  });

  it("works inside expressions", () => {
    expect(expandMacros("LD HL, {$ORG} + 10", { ORG: "0x4000" })).toBe(
      "LD HL, 0x4000 + 10",
    );
  });

  it("replaces multiple different macros", () => {
    const result = expandMacros("{$ORG} {$CLOCK}", {
      ORG: "0x4000",
      CLOCK: "1780000",
    });
    expect(result).toBe("0x4000 1780000");
  });

  it("does not match lowercase or missing dollar sign", () => {
    expect(expandMacros("{$org} {ORG}", { ORG: "0x4000" })).toBe(
      "{$org} {ORG}",
    );
  });
});

describe("buildMacroVars", () => {
  const config: MachineConfig = {
    id: "test",
    name: "Test",
    description: "",
    cpu: "z80",
    cpuLabel: "Zilog Z80",
    defaultSyntax: "z80-zilog",
    clockSpeedHz: 1780000,
    components: [
      { type: "generic-rom", id: "rom", config: { start: 0, size: 0x3000 } },
      {
        type: "generic-ram",
        id: "ram",
        config: { start: 0x4000, size: 0xc000 },
      },
      {
        type: "video-ram",
        id: "vram",
        config: { start: 0x3c00, size: 0x400 },
      },
    ],
    roms: [],
    programLoad: { address: "0x4000" },
  };

  it("includes ORG from loadAddress", () => {
    const vars = buildMacroVars("0x4000", config);
    expect(vars.ORG).toBe("0x4000");
  });

  it("extracts CLOCK as decimal", () => {
    const vars = buildMacroVars("0x4000", config);
    expect(vars.CLOCK).toBe("1780000");
  });

  it("extracts ROM start and size", () => {
    const vars = buildMacroVars("0x4000", config);
    expect(vars.ROMSTART).toBe("0x0000");
    expect(vars.ROMSIZE).toBe("0x3000");
  });

  it("extracts RAM start and size", () => {
    const vars = buildMacroVars("0x4000", config);
    expect(vars.RAMSTART).toBe("0x4000");
    expect(vars.RAMSIZE).toBe("0xC000");
  });

  it("extracts video RAM start and size", () => {
    const vars = buildMacroVars("0x4000", config);
    expect(vars.VIDRAM).toBe("0x3C00");
    expect(vars.VIDSIZE).toBe("0x0400");
  });

  it("reads a component's address in any form the machine configs take", () => {
    // "3C00h" was read as decimal as far as it went: {$VIDRAM} came out 0x0003.
    const written = {
      ...config,
      components: [
        { type: "generic-rom", id: "rom", config: { start: "$0000", size: "3000h" } },
        { type: "generic-ram", id: "ram", config: { start: "4000h", size: "0xC000" } },
        { type: "video-ram", id: "vram", config: { start: "3C00h", size: "$400" } },
      ],
    } as MachineConfig;

    expect(buildMacroVars("0x4000", written)).toMatchObject({
      ROMSTART: "0x0000",
      ROMSIZE: "0x3000",
      RAMSTART: "0x4000",
      RAMSIZE: "0xC000",
      VIDRAM: "0x3C00",
      VIDSIZE: "0x0400",
    });
  });

  it("handles null config gracefully", () => {
    const vars = buildMacroVars("0x8000", null);
    expect(vars.ORG).toBe("0x8000");
    expect(vars.CLOCK).toBeUndefined();
    expect(vars.ROMSTART).toBeUndefined();
  });

  it("skips VIDRAM when no video-ram component exists", () => {
    const noVram: MachineConfig = {
      ...config,
      components: [
        { type: "generic-rom", id: "rom", config: { start: 0, size: 0x2000 } },
        {
          type: "generic-ram",
          id: "ram",
          config: { start: 0x2000, size: 0xe000 },
        },
      ],
    };
    const vars = buildMacroVars("0x2000", noVram);
    expect(vars.VIDRAM).toBeUndefined();
    expect(vars.VIDSIZE).toBeUndefined();
  });
});
