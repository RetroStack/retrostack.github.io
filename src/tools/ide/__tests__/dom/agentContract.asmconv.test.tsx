/**
 * The Assembly Converter's agent tools, run against the real page and store.
 */
import "./setup";
import { screen } from "@testing-library/react";
import { runAgentContracts } from "@/core/agent/testing/runAgentContracts";
import { ASMCONV_SPECS } from "@/tools/ide/lib/agent/asmconv/specs";
import { CONVERTER_EXAMPLES } from "@/tools/ide/lib/converter-examples";
import { useConverterStore } from "@/tools/ide/store/converter-store";
import { Page } from "@/tools/ide/views/assembly-converter/Page";

jest.mock("@/layout/views/Header", () => ({ Header: () => null }));
jest.mock("@/layout/views/Footer", () => ({ Footer: () => null }));

const Z80 = "START:  LD      A,(HL)\n        INC     HL\n        JP      START\n";
const AS_8080 = "START:\tMOV A,M\n\tINX H\n\tJMP START";

/** The two panes: the editable source and the read-only output. */
const panes = () => screen.getAllByRole("textbox") as HTMLTextAreaElement[];
const output = (result: { ok: boolean; result?: unknown }) => (result.result as { output: { text: string } }).output.text;

runAgentContracts({
  surface: "/tools/assembly-converter",
  specs: ASMCONV_SPECS,
  render: () => <Page />,
  snapshot: () => ({ ...useConverterStore.getState() }),
  cases: {
    asmconv_list_syntaxes: [
      {
        name: "lists every CPU's syntaxes and what each converts to",
        input: {},
        assert: (result) => {
          const { cpus, current } = (result.ok ? result.result : {}) as {
            cpus: { cpu: string; syntaxes: { syntax: string }[]; convertsTo: string[] }[];
            current: { from: string; to: string };
          };
          expect(cpus.flatMap((cpu) => cpu.syntaxes)).toHaveLength(13);
          expect(cpus.find((cpu) => cpu.cpu === "z80")?.convertsTo).toEqual(expect.arrayContaining(["z80", "i8080"]));
          expect(cpus.find((cpu) => cpu.cpu === "m6502")?.convertsTo).toEqual(["m6502"]);
          expect(current).toEqual({ from: "z80-zilog", to: "z80-modern" });
        },
      },
    ],
    asmconv_convert: [
      {
        name: "turns Z80 into 8080 mnemonics and shows both sides",
        input: { source: Z80, from: "z80-zilog", to: "i8080-intel" },
        assert: (result) => {
          expect(result).toMatchObject({ ok: true, result: { from: { cpu: "z80" }, to: { cpu: "i8080", syntax: "i8080-intel" }, nodes: 3, warnings: [] } });
          expect(output(result)).toBe(AS_8080);
          expect(panes().map((pane) => pane.value)).toEqual([Z80, AS_8080]);
        },
      },
      {
        name: "detects the source's syntax when asked, as Detect does",
        input: { source: CONVERTER_EXAMPLES[2].code, from: "auto", to: "m6502-ca65" },
        assert: (result) => {
          expect(result).toMatchObject({ ok: true, result: { from: { cpu: "m6502", syntax: "m6502-standard" }, detected: { syntax: "m6502-standard", confidence: 1 } } });
          expect(output(result)).toContain("ADC");
        },
      },
      {
        name: "refuses CPUs that cannot convert, and leaves the page as it was",
        input: { source: "LDA #$01", from: "m6502-standard", to: "z80-modern" },
        assert: (result) => {
          expect(result).toMatchObject({ ok: false, error: { code: "conflict" } });
          expect(useConverterStore.getState()).toMatchObject({ inputSource: "", fromVariant: "z80-zilog", toVariant: "z80-modern" });
        },
      },
    ],
    asmconv_get_text: [
      {
        name: "reads the output Copy would copy",
        input: { which: "output" },
        arrange: async ({ call }) => {
          await call("asmconv_convert", { source: Z80, from: "z80-zilog", to: "i8080-intel" });
        },
        assert: (result) => expect(result).toMatchObject({ ok: true, result: { text: AS_8080, nextOffset: null, warnings: [] } }),
      },
      {
        name: "reads the source pane",
        input: { which: "source", limit: 5 },
        arrange: async ({ call }) => {
          await call("asmconv_convert", { source: Z80 });
        },
        assert: (result) => expect(result).toMatchObject({ ok: true, result: { text: "START", nextOffset: 5 } }),
      },
    ],
    asmconv_load_example: [
      {
        name: "loads the 6502 example and keeps a target it can convert to",
        input: { name: CONVERTER_EXAMPLES[2].label },
        assert: (result) => {
          expect(result).toMatchObject({ ok: true, result: { from: { cpu: "m6502" }, to: { cpu: "m6502" } } });
          expect(panes()[0].value).toBe(CONVERTER_EXAMPLES[2].code);
          expect(output(result)).toContain("CLC");
        },
      },
    ],
    asmconv_swap: [
      {
        name: "converts the output back the other way",
        input: {},
        arrange: async ({ call }) => {
          await call("asmconv_convert", { source: Z80, from: "z80-zilog", to: "i8080-intel" });
        },
        assert: (result) => {
          expect(result).toMatchObject({ ok: true, result: { from: { syntax: "i8080-intel" }, to: { syntax: "z80-zilog" } } });
          expect(output(result)).toBe("START:\tLD A,(HL)\n\tINC HL\n\tJP START");
          expect(panes()[0].value).toBe(AS_8080);
        },
      },
    ],
  },
});
