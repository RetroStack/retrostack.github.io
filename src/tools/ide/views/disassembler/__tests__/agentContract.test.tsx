/**
 * The Disassembler's agent tools, run against the real page.
 */
import "@/tools/ide/testing/dom-setup";
import { screen } from "@testing-library/react";
import type { AgentResult } from "@/core/agent/lib/registry";
import { resultOf, runAgentContracts, type AgentContractContext } from "@/core/agent/testing/runAgentContracts";
import { DISASM_SPECS } from "@/tools/ide/lib/agent/disasm/specs";
import { Page } from "@/tools/ide/views/disassembler/Page";
import { downloads } from "@/core/lib/__tests__/moduleMocks";

jest.mock("@/core/lib/download", () => jest.requireActual("@/core/lib/__tests__/moduleMocks").downloadModule());
jest.mock("@/layout/views/Header", () => ({ Header: () => null }));
jest.mock("@/layout/views/Footer", () => ({ Footer: () => null }));

beforeEach(() => {
  downloads.length = 0;
});

/** LD A,1 · LD (4000h),A · JP C000h */
const PROGRAM = Buffer.from([0x3e, 0x01, 0x32, 0x00, 0x40, 0xc3, 0x00, 0xc0]).toString("base64");

const open = async ({ call }: AgentContractContext) => {
  await call("disasm_open_file", { file: { name: "game.rom", base64: PROGRAM } });
};

/** The listing as the page shows it. */
const shown = () => document.querySelector("[class*='font-mono'][class*='leading-4']")?.textContent ?? "";
const dropdown = (name: string) => screen.getByRole("button", { name });
const addressField = () => screen.getByPlaceholderText("0000") as HTMLInputElement;

const result = (outcome: AgentResult) => resultOf<Record<string, unknown> & { listing: { text: string } }>(outcome);

runAgentContracts({
  surface: "/tools/disassembler",
  specs: DISASM_SPECS,
  render: () => <Page />,
  snapshot: () => document.body.textContent,
  cases: {
    disasm_open_file: [
      {
        name: "loads a binary and the page lists it",
        input: { file: { name: "game.rom", base64: PROGRAM } },
        assert: (outcome) => {
          expect(outcome).toEqual({
            ok: true,
            result: { loaded: true, size: 8, cpu: "z80", syntax: "z80-zilog", address: "0000", labels: false, instructions: 3, capped: false, container: "raw", entry: null },
          });
          expect(shown()).toContain("JP0C000h");
          expect(screen.getByText(/game\.rom/)).toBeInTheDocument();
          expect(screen.getByText("3 instructions")).toBeInTheDocument();
        },
      },
      {
        // Every file was bytes at 0000: a HEX file's text was listed as code.
        name: "reads an Intel HEX file as what it holds, at the address its records give",
        input: { file: { name: "game.hex", text: ":03700000C300705A\n:00000001FF\n" } },
        assert: (outcome) => {
          expect(outcome).toMatchObject({ ok: true, result: { loaded: true, size: 3, address: "7000", instructions: 1, container: "intel-hex", entry: null } });
          expect(shown()).toContain("7000C3 00 70JP");
          expect(addressField().value).toBe("7000");
        },
      },
      {
        // A PRG's two bytes of load address were listed as its first instruction.
        name: "reads a Commodore PRG from the address in its first two bytes",
        input: { file: { name: "game.prg", base64: Buffer.from([0x01, 0x08, 0xc3, 0x01, 0x08]).toString("base64") } },
        assert: (outcome) => {
          expect(outcome).toMatchObject({ ok: true, result: { size: 3, address: "0801", instructions: 1, container: "prg", entry: null } });
          expect(shown().startsWith("0801C3 01 08JP")).toBe(true);
        },
      },
      {
        name: "reads a TRS-80 CMD's blocks where they go, and says where it starts",
        input: { file: { name: "game.cmd", base64: Buffer.from([0x01, 0x05, 0x00, 0x70, 0xc3, 0x00, 0x70, 0x02, 0x02, 0x00, 0x70]).toString("base64") } },
        assert: (outcome) => expect(outcome).toMatchObject({ ok: true, result: { size: 3, address: "7000", container: "cmd", entry: "7000" } }),
      },
      {
        name: "says why a damaged file cannot be read, as the page does, and loads nothing",
        input: { file: { name: "game.hex", text: ":03700000C3007000\n:00000001FF\n" } },
        assert: (outcome) => {
          expect(outcome).toMatchObject({ ok: false, error: { code: "invalid-input", message: expect.stringContaining("Checksum mismatch") } });
          expect(screen.getByText("No file loaded")).toBeInTheDocument();
          expect(screen.getByText(/Intel HEX parse error/)).toBeInTheDocument();
        },
      },
      {
        name: "refuses a file with no contents, and the page stays empty",
        input: { file: { name: "game.rom" } },
        assert: (outcome) => {
          expect(outcome).toMatchObject({ ok: false, error: { code: "invalid-input" } });
          expect(screen.getByText("No file loaded")).toBeInTheDocument();
        },
      },
    ],
    disasm_set_options: [
      {
        // The listing and the export named where a program jumps to by address alone.
        name: "turns labels on, and the listing and the export name the places the program jumps to",
        input: { labels: true },
        arrange: async ({ call }) => {
          // JP 0004h · NOP · JP 0000h
          await call("disasm_open_file", { file: { name: "loop.rom", base64: Buffer.from([0xc3, 0x04, 0x00, 0x00, 0xc3, 0x00, 0x00]).toString("base64") } });
        },
        assert: async (outcome, { call }) => {
          expect(outcome).toMatchObject({ ok: true, result: { labels: true, instructions: 3 } });
          expect(screen.getByRole("switch", { name: "Labels" })).toHaveAttribute("aria-checked", "true");
          expect(shown()).toContain("L0004:");
          const listed = result(await call("disasm_get_listing", {}));
          expect(listed.listing.text.split("\n").slice(0, 2)).toEqual(["L0000:", "0000  C3 04 00    JP    L0004"]);
          const exported = resultOf<{ text: string }>(await call("disasm_export_asm", {}));
          expect(exported.text).toContain("JP      L0000");
        },
      },
      {
        name: "moves the binary to C000 and writes operands in Modern syntax, as the controls do",
        input: { address: "C000", syntax: "z80-modern" },
        arrange: open,
        assert: (outcome) => {
          expect(outcome).toMatchObject({ ok: true, result: { cpu: "z80", syntax: "z80-modern", address: "C000", instructions: 3 } });
          expect(addressField().value).toBe("C000");
          expect(dropdown("Syntax")).toHaveTextContent("Modern");
          expect(shown()).toContain("C005C3 00 C0JP0xC000");
        },
      },
      {
        name: "starts a new CPU on its default syntax",
        input: { cpu: "m6502" },
        arrange: open,
        assert: (outcome) => {
          expect(outcome).toMatchObject({ ok: true, result: { cpu: "m6502", syntax: "m6502-standard" } });
          expect(dropdown("CPU")).toHaveTextContent("MOS 6502");
        },
      },
      {
        name: "refuses a syntax the CPU does not have, and changes nothing",
        input: { cpu: "m6502", syntax: "z80-zilog", address: "C000" },
        arrange: open,
        assert: (outcome) => {
          expect(outcome).toMatchObject({ ok: false, error: { code: "invalid-input", message: expect.stringContaining("m6502-standard") } });
          expect(dropdown("CPU")).toHaveTextContent("Zilog Z80");
          expect(addressField().value).toBe("0000");
        },
      },
    ],
    disasm_get_listing: [
      {
        name: "reads the listing the page shows, in the chosen syntax, with the file and the CPU's syntaxes",
        input: {},
        arrange: async (ctx) => {
          await open(ctx);
          await ctx.call("disasm_set_options", { address: "C000" });
        },
        assert: (outcome) => {
          const { listing, ...rest } = result(outcome);
          expect(listing.text.split("\n")).toEqual(["C000  3E 01       LD    A,01h", "C002  32 00 40    LD    (4000h),A", "C005  C3 00 C0    JP    0C000h"]);
          expect(rest).toMatchObject({ name: "game.rom", address: "C000", instructions: 3 });
          expect((rest.syntaxes as { syntax: string }[]).map((own) => own.syntax)).toEqual([
            "z80-zilog",
            "z80-modern",
            "z80-edtasm",
            "z80-tdl",
            "z80-sjasm",
            "z80-tasm",
          ]);
        },
      },
      {
        name: "says when nothing is loaded",
        input: {},
        assert: (outcome) =>
          expect(outcome).toMatchObject({ ok: true, result: { name: null, loaded: false, instructions: 0, listing: { text: "", total: 0 } } }),
      },
    ],
    disasm_export_asm: [
      {
        name: "returns the .asm source Export writes, without saving it",
        input: {},
        arrange: open,
        assert: (outcome) => {
          expect(outcome).toMatchObject({ ok: true, result: { name: "game.asm", downloaded: false, nextOffset: null } });
          expect(result(outcome).text).toBe(
            [
              "; Disassembly of game.rom",
              "; CPU: Zilog Z80",
              "; Syntax: Zilog",
              "; Generated by Retro Assembly IDE",
              "",
              "        .ORG     0000h",
              "",
              "        LD      A,01h           ; 0000: 3E 01",
              "        LD      (4000h),A       ; 0002: 32 00 40",
              "        JP      0C000h          ; 0005: C3 00 C0",
              "",
            ].join("\n"),
          );
          expect(downloads).toEqual([]);
        },
      },
      {
        name: "saves the file through the browser's download when asked",
        input: { download: true },
        arrange: open,
        assert: (outcome) => {
          expect(outcome).toMatchObject({ ok: true, result: { name: "game.asm", downloaded: true } });
          expect(downloads.map((download) => download.name)).toEqual(["game.asm"]);
        },
      },
      {
        name: "refuses when no binary is loaded, as the disabled button does",
        input: {},
        assert: (outcome) => {
          expect(outcome).toMatchObject({ ok: false, error: { code: "conflict" } });
          expect(downloads).toEqual([]);
        },
      },
    ],
  },
});
