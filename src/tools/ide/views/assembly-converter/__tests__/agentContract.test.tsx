/**
 * The Assembly Converter's agent tools, run against the real page and store.
 */
import "@/tools/ide/testing/dom-setup";
import { act, screen } from "@testing-library/react";
import { runAgentContracts, type AgentContractContext } from "@/core/agent/testing/runAgentContracts";
import { ASMCONV_SPECS } from "@/tools/ide/lib/agent/asmconv/specs";
import { CONVERTER_EXAMPLES } from "@/tools/ide/lib/converter-examples";
import { useConverterStore } from "@/tools/ide/store/converter-store";
import { Page } from "@/tools/ide/views/assembly-converter/Page";
import { downloads } from "@/core/lib/__tests__/moduleMocks";
import { FileSystem } from "@/core/vfs/lib/FileSystem";
import { getFileSystem } from "@/core/vfs/lib/instance";

jest.mock("@/layout/views/Header", () => ({ Header: () => null }));
jest.mock("@/layout/views/Footer", () => ({ Footer: () => null }));
jest.mock("@/core/lib/download", () => jest.requireActual("@/core/lib/__tests__/moduleMocks").downloadModule());

const Z80 = "START:  LD      A,(HL)\n        INC     HL\n        JP      START\n";
const AS_8080 = "START:\tMOV A,M\n\tINX H\n\tJMP START";

/** The two panes: the editable source and the read-only output. */
const panes = () => screen.getAllByRole("textbox") as HTMLTextAreaElement[];
const output = (result: { ok: boolean; result?: unknown }) => (result.result as { output: { text: string } }).output.text;

/** Text that is nobody's example: what a user has typed into the source pane. */
const MINE = "; my routine\n\tLD A,1\n\tRET";
const typed = async ({ call }: AgentContractContext) => {
  // Over an empty pane, so this asks nothing itself.
  expect(await call("asmconv_convert", { source: MINE, from: "z80-zilog", to: "z80-modern" })).toMatchObject({ ok: true });
};

beforeEach(() => {
  downloads.length = 0;
});

/** Puts back a Files read that a case slowed down. */
let restoreRead: (() => void) | null = null;
afterEach(() => {
  restoreRead?.();
  restoreRead = null;
});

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
        // The page keeps no history: source that is replaced is gone. The
        // call replaced whatever the user had typed without a word.
        name: "replaces source the user typed only once they confirm",
        input: { source: Z80, from: "z80-zilog", to: "i8080-intel" },
        arrange: typed,
        assert: (result, ctx) => {
          expect(ctx.asked.map((request) => request.confirmation.title)).toEqual(["Replace the Source?"]);
          expect(output(result)).toBe(AS_8080);
          expect(panes()[0].value).toBe(Z80);
        },
      },
      {
        // The page was paste in, copy out: a file had no way in but as text typed into the call.
        name: "converts a source file, in place of source: its lines however they end",
        input: { file: { name: "loop.asm", text: Z80.replace(/\n/g, "\r\n") }, from: "z80-zilog", to: "i8080-intel" },
        confirm: false,
        assert: (result) => {
          expect(output(result)).toBe(AS_8080);
          expect(panes()[0].value).toBe(Z80);
        },
      },
      {
        name: "asks before a file replaces source the user typed",
        input: { file: { name: "loop.asm", base64: Buffer.from(Z80).toString("base64") }, from: "z80-zilog", to: "i8080-intel" },
        confirm: false,
        arrange: typed,
        assert: (result) => {
          expect(result).toMatchObject({ ok: false, error: { code: "declined" } });
          expect(panes()[0].value).toBe(MINE);
        },
      },
      {
        // A file is read between the question and the write: the pane was empty when the call was checked.
        name: "does not replace what the user typed while the file was being read: the call is refused, to be asked about next time",
        input: { file: { path: "/Programs/loop.asm" }, from: "z80-zilog", to: "i8080-intel" },
        confirm: false,
        arrange: async () => {
          const fs = await getFileSystem();
          await fs.ensureFolder("/Programs");
          await fs.writeFile("/Programs/loop.asm", { encoding: "text", data: Z80 });
          const read = FileSystem.prototype.readFile;
          const spy = jest.spyOn(FileSystem.prototype, "readFile").mockImplementation(async function (this: FileSystem, path: string) {
            act(() => useConverterStore.getState().setInputSource(MINE));
            return read.call(this, path);
          });
          restoreRead = () => spy.mockRestore();
        },
        assert: (result) => {
          expect(result).toEqual({
            ok: false,
            error: { code: "conflict", message: "The source pane has changed since this call was checked. Call again, and the user is asked first." },
          });
          expect(panes()[0].value).toBe(MINE);
        },
      },
      {
        name: "converts a file from Files, by its path, into an empty pane without asking",
        input: { file: { path: "/Programs/plain.asm" }, from: "z80-zilog", to: "i8080-intel" },
        confirm: false,
        arrange: async () => {
          const fs = await getFileSystem();
          await fs.ensureFolder("/Programs");
          await fs.writeFile("/Programs/plain.asm", { encoding: "text", data: Z80 });
        },
        assert: (result) => expect(output(result)).toBe(AS_8080),
      },
      {
        name: "refuses a file that is not text, in the page's words",
        input: { file: { name: "game.bin", base64: Buffer.from([0x3e, 0x00, 0xc9]).toString("base64") } },
        confirm: false,
        assert: (result) => expect(result).toEqual({ ok: false, error: { code: "invalid-input", message: '"game.bin" is not a text file, so it is not opened as a program.' } }),
      },
      {
        name: "wants the source one way: as text, or as a file",
        input: { source: Z80, file: { name: "loop.asm", text: Z80 } },
        confirm: false,
        assert: (result) => expect(result).toEqual({ ok: false, error: { code: "invalid-input", message: "Give the source as source or as file, not both." } }),
      },
      {
        name: "asks nothing to convert again what is already there",
        input: { to: "z80-modern" },
        confirm: false,
        arrange: typed,
        assert: (result, ctx) => {
          expect(result).toMatchObject({ ok: true });
          expect(ctx.asked).toEqual([]);
          expect(panes()[0].value).toBe(MINE);
        },
      },
      {
        name: "asks nothing to replace an example nobody has changed",
        input: { source: Z80, from: "z80-zilog", to: "i8080-intel" },
        confirm: false,
        arrange: async ({ call }) => {
          expect(await call("asmconv_load_example", { name: CONVERTER_EXAMPLES[0].label })).toMatchObject({ ok: true });
        },
        assert: (result, ctx) => {
          expect(ctx.asked).toEqual([]);
          expect(panes()[0].value).toBe(Z80);
        },
      },
      {
        name: "turns Z80 into 8080 mnemonics and shows both sides, without asking over an empty pane",
        input: { source: Z80, from: "z80-zilog", to: "i8080-intel" },
        confirm: false,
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
    asmconv_export_output: [
      {
        name: "returns the converted output as the file Download saves, without saving it",
        input: {},
        arrange: async ({ call }) => {
          expect(await call("asmconv_convert", { source: Z80, from: "z80-zilog", to: "i8080-intel" })).toMatchObject({ ok: true });
        },
        assert: (result) => {
          expect(result).toMatchObject({ ok: true, result: { name: "converted-i8080-intel.asm", text: AS_8080, downloaded: false, nextOffset: null } });
          expect(downloads).toEqual([]);
        },
      },
      {
        name: "saves it when asked to",
        input: { download: true },
        arrange: async ({ call }) => {
          expect(await call("asmconv_convert", { source: Z80, from: "z80-zilog", to: "i8080-intel" })).toMatchObject({ ok: true });
        },
        assert: async (result) => {
          expect(result).toMatchObject({ ok: true, result: { name: "converted-i8080-intel.asm", downloaded: true } });
          expect(downloads.map((download) => download.name)).toEqual(["converted-i8080-intel.asm"]);
          expect(await downloads[0]!.blob.text()).toBe(AS_8080);
        },
      },
      {
        name: "says there is nothing to export before anything has been converted",
        input: {},
        assert: (result) => expect(result).toEqual({ ok: false, error: { code: "conflict", message: "There is no converted output yet; asmconv_convert makes it." } }),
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
        // The reason was the one entry of "warnings", as if something had been converted.
        name: "says why, where the page holds a pair of CPUs that cannot be converted",
        input: { which: "output" },
        arrange: () => {
          useConverterStore.setState({ inputSource: "  LDA #$01\n", fromCpu: "m6502", fromVariant: "m6502-standard", toCpu: "z80", toVariant: "z80-zilog" });
          useConverterStore.getState().doConvert();
        },
        assert: (result) =>
          expect(result).toMatchObject({ ok: true, result: { text: "", warnings: [], error: expect.stringContaining("MOS 6502 code cannot be converted to Zilog Z80") } }),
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
        name: "loads an example over source the user typed only once they confirm",
        input: { name: CONVERTER_EXAMPLES[2].label },
        arrange: typed,
        assert: (result, ctx) => {
          expect(ctx.asked.map((request) => request.confirmation.title)).toEqual(["Replace the Source?"]);
          expect(panes()[0].value).toBe(CONVERTER_EXAMPLES[2].code);
        },
      },
      {
        name: "asks nothing to load one example over another",
        input: { name: CONVERTER_EXAMPLES[2].label },
        confirm: false,
        arrange: async ({ call }) => {
          expect(await call("asmconv_load_example", { name: CONVERTER_EXAMPLES[0].label })).toMatchObject({ ok: true });
        },
        assert: (result, ctx) => {
          expect(ctx.asked).toEqual([]);
          expect(panes()[0].value).toBe(CONVERTER_EXAMPLES[2].code);
        },
      },
      {
        name: "loads the 6502 example and keeps a target it can convert to, without asking over an empty pane",
        input: { name: CONVERTER_EXAMPLES[2].label },
        confirm: false,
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
      {
        name: "asks nothing to swap away an example nobody has changed, or an empty pane",
        input: {},
        confirm: false,
        arrange: async ({ call }) => {
          expect(await call("asmconv_swap")).toMatchObject({ ok: true });
          expect(await call("asmconv_load_example", { name: CONVERTER_EXAMPLES[0].label })).toMatchObject({ ok: true });
        },
        assert: (result, ctx) => {
          expect(result).toMatchObject({ ok: true });
          expect(ctx.asked).toEqual([]);
        },
      },
    ],
  },
});
