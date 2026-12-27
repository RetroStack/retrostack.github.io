/**
 * The Tape Converter's agent tools, run against the real page and store.
 */
import "@/tools/ide/testing/dom-setup";
import { screen, within } from "@testing-library/react";
import { resultOf, runAgentContracts, type AgentContractContext } from "@/core/agent/testing/runAgentContracts";
import { TAPE_SPECS } from "@/tools/ide/lib/agent/tape/specs";
import { detectAndParse, ensureFormatsRegistered, transitionsToWav } from "@/tools/ide/lib/tape-converter/convert";
import { encodingAdapters, getEncodingAdapter } from "@/tools/ide/lib/tape-converter/encoding-adapters";
import { hexDumpText } from "@/tools/ide/lib/tape-converter/hex-dump";
import { useTapeConverterStore } from "@/tools/ide/store/tape-converter-store";
import { Page } from "@/tools/ide/views/tape-converter/Page";
import { downloads } from "@/core/lib/__tests__/moduleMocks";

jest.mock("@/core/lib/download", () => jest.requireActual("@/core/lib/__tests__/moduleMocks").downloadModule());
jest.mock("@/layout/views/Header", () => ({ Header: () => null }));
jest.mock("@/layout/views/Footer", () => ({ Footer: () => null }));
// jsdom draws no canvas; the waveform is a picture, and nothing here reads it.
jest.mock("@/tools/ide/views/tape-converter/components/WaveformPreview", () => ({ __esModule: true, default: () => null }));

ensureFormatsRegistered();

beforeEach(() => {
  downloads.length = 0;
});

/** A WAV of these bytes in this encoding, base64-encoded, as an agent hands it over. */
function wav(encoding: string, bytes: Uint8Array): string {
  const adapter = getEncodingAdapter(encoding)!;
  return Buffer.from(transitionsToWav(adapter.encode(bytes, adapter.referenceClockHz), adapter.referenceClockHz)).toString("base64");
}

/**
 * Sixteen bytes that are no program. They were once picked for being bytes no
 * BASIC lister would claim, when the Commodore one took most data, letters
 * included; text is what they are now, to hold the listers to that.
 */
const PAYLOAD = new Uint8Array(Buffer.from("HELLO, TAPE 1982"));
/** What follows the sync byte on a Level II SYSTEM tape: a header naming TEST, a block, and where to start. */
const TRS80_DATA = new Uint8Array([0x55, 0x54, 0x45, 0x53, 0x54, 0x20, 0x20, 0x3c, 0x02, 0x00, 0x70, 0xc9, 0x00, 0x39, 0x78, 0x00, 0x70]);
/** BBC BASIC: 10 PRINT "HI" (a line of ten bytes), then the end of the program. */
const BBC_PROGRAM = new Uint8Array([0x0d, 0x00, 0x0a, 0x0a, 0xf1, ...Buffer.from(' "HI"'), 0x0d, 0xff]);

/** A TZX of two tones of a hundred pulses, with a block between them that no reader of the format knows. */
const TZX_WITH_AN_UNKNOWN_BLOCK = Buffer.from([
  ...Buffer.from("ZXTape!"), 0x1a, 1, 20,
  0x12, 0x78, 0x08, 100, 0,
  0x4b, 1, 0, 0, 0, 9,
  0x12, 0x78, 0x08, 100, 0,
]).toString("base64");

/** A Coleco Adam data pack: 256 blocks of 1,024 bytes, each full of its own number. */
const DATA_PACK = Buffer.from(Uint8Array.from({ length: 256 * 1024 }, (_, i) => i >> 10)).toString("base64");
const openPack = async ({ call }: AgentContractContext) => {
  await call("tape_open_file", { file: { name: "games.ddp", base64: DATA_PACK } });
};

const openKcs = async ({ call }: AgentContractContext) => {
  await call("tape_open_file", { file: { name: "data.wav", base64: wav("kcs", PAYLOAD) } });
};
const decodeKcs = async (ctx: AgentContractContext) => {
  await openKcs(ctx);
  await ctx.call("tape_set_encoding", { encoding: "kcs" });
};
const decodeBasic = async ({ call }: AgentContractContext) => {
  await call("tape_open_file", { file: { name: "hello.wav", base64: wav("bbc-micro", BBC_PROGRAM) } });
  await call("tape_set_encoding", { encoding: "bbc-micro" });
};


runAgentContracts({
  surface: "/tools/tape-converter",
  specs: TAPE_SPECS,
  render: () => <Page />,
  snapshot: () => ({ ...useTapeConverterStore.getState() }),
  callTimeoutMs: 30_000,
  cases: {
    tape_open_file: [
      {
        name: "opens a WAV and the page shows it, waiting for an encoding, as a WAV implies none",
        input: { file: { name: "data.wav", base64: wav("kcs", PAYLOAD) } },
        assert: (outcome) => {
          expect(outcome).toMatchObject({ ok: true, result: { format: { id: "wav" }, encoding: null, decodedBytes: null, tabs: ["waveform"], warnings: [] } });
          expect(screen.queryByRole("list", { name: "What was left out of the tape" })).toBeNull();
          expect((resultOf(outcome).transitions as number) > 0).toBe(true);
          expect(screen.getByText("data.wav")).toBeInTheDocument();
          expect(screen.getByText(/Select a source encoding/)).toBeInTheDocument();
        },
      },
      {
        // The reader stepped over what it could not play without a word; the tape came back shorter and nothing said so.
        name: "says what the reader left out of a tape, as the page does",
        input: { file: { name: "game.tzx", base64: TZX_WITH_AN_UNKNOWN_BLOCK } },
        assert: (outcome) => {
          const warning = "TZX block 4B is not one this reader plays, so the tape is played without it.";
          expect(outcome).toMatchObject({ ok: true, result: { format: { id: "tzx" }, transitions: 200, warnings: [warning] } });
          expect(within(screen.getByRole("list", { name: "What was left out of the tape" })).getByText(warning)).toBeInTheDocument();
        },
      },
      {
        // It was "Unrecognized file format": the codec was there, and no reader for the file.
        name: "opens a TRS-80 .cas, and decodes it at once",
        input: { file: { name: "game.cas", base64: Buffer.from([...new Array<number>(255).fill(0x00), 0xa5, ...TRS80_DATA]).toString("base64") } },
        assert: (outcome) => {
          expect(outcome).toMatchObject({ ok: true, result: { format: { id: "cas-trs80", name: "CAS (TRS-80)" }, encoding: "trs80-cas", decodedBytes: TRS80_DATA.length, tabs: ["waveform", "hex"] } });
          expect(screen.getByText("CAS (TRS-80)")).toBeInTheDocument();
        },
      },
      {
        // A block's checksum was taken off and never looked at: a damaged recording decoded as clean data.
        name: "decodes a tape whose checksum fails, and says so beside the bytes, as the page does",
        input: { file: { name: "damaged.tap", base64: Buffer.from([5, 0, 0xff, 0x10, 0x20, 0x30, 0x00]).toString("base64") } },
        assert: (outcome) => {
          const problem = "Block 1 of 1 fails its checksum: the tape has 00 where the block's bytes make FF.";
          expect(outcome).toMatchObject({ ok: true, result: { encoding: "zx-spectrum", decodedBytes: 3, decodeError: null, decodeProblems: [problem] } });
          expect(within(screen.getByRole("list", { name: "What the tape's own checks say" })).getByText(problem)).toBeInTheDocument();
        },
      },
      {
        name: "says nothing of a tape whose checksum holds",
        input: { file: { name: "sound.tap", base64: Buffer.from([5, 0, 0xff, 0x10, 0x20, 0x30, 0xff]).toString("base64") } },
        assert: (outcome) => {
          expect(outcome).toMatchObject({ ok: true, result: { encoding: "zx-spectrum", decodedBytes: 3, decodeProblems: [] } });
          expect(screen.queryByRole("list", { name: "What the tape's own checks say" })).toBeNull();
        },
      },
      {
        // It opened with a waveform and nothing else: the signal made of a pack is the converter's own, and no encoding reads it.
        name: "opens a data pack with its bytes shown, as no encoding is needed to read a file that is its data",
        input: { file: { name: "games.ddp", base64: DATA_PACK } },
        assert: (outcome) => {
          expect(outcome).toMatchObject({ ok: true, result: { format: { id: "ddp" }, encoding: null, decodedBytes: 262_144, decodeError: null, basic: null, tabs: ["waveform", "hex"] } });
          expect(screen.getByRole("tab", { name: "Hex Dump" })).toBeInTheDocument();
          expect(screen.getByRole("button", { name: "Source encoding" })).toHaveTextContent("None: the file is its data");
          expect(screen.queryByText(/Select a source encoding/)).toBeNull();
        },
      },
      {
        name: "says why a file is not a tape, as the page does",
        input: { file: { name: "notes.tap", text: "not a tape" } },
        assert: (outcome) => {
          expect(outcome).toMatchObject({ ok: false, error: { code: "invalid-input" } });
          expect(screen.getByText(useTapeConverterStore.getState().parseError!)).toBeInTheDocument();
        },
      },
    ],
    tape_get_tape: [
      {
        name: "reads the input panel and the decode, once an encoding is chosen",
        input: {},
        arrange: decodeKcs,
        assert: (outcome) =>
          expect(outcome).toMatchObject({
            ok: true,
            result: { open: true, name: "data.wav", format: { id: "wav" }, encoding: "kcs", decodedBytes: 16, error: null, tabs: ["waveform", "hex"], conversions: [] },
          }),
      },
      {
        name: "says when no tape is open",
        input: {},
        assert: (outcome) => expect(outcome).toMatchObject({ ok: true, result: { open: false, name: null, format: null, tabs: [] } }),
      },
    ],
    tape_list_formats: [
      {
        name: "lists the reference's formats, every encoding, the clocks and the two outputs",
        input: {},
        assert: (outcome) => {
          const { inputs, encodings, clocks, outputs } = resultOf(outcome) as Record<string, { id?: string }[]>;
          // The nine containers, and the TRS-80's own .cas.
          expect(inputs).toHaveLength(10);
          expect(inputs).toContainEqual({ format: "CAS (TRS-80)", extensions: ".cas", systems: "TRS-80 Model I, III and 4" });
          expect(encodings.map((encoding) => encoding.id)).toEqual(encodingAdapters.map((adapter) => adapter.id));
          expect(clocks.length).toBeGreaterThan(0);
          expect(outputs.map((output) => output.id)).toEqual(["wav", "csw", "raw"]);
        },
      },
    ],
    tape_set_encoding: [
      {
        name: "decodes the tape in the chosen encoding, as the dropdown does",
        input: { encoding: "kcs" },
        arrange: openKcs,
        assert: (outcome) => {
          expect(outcome).toMatchObject({ ok: true, result: { encoding: "kcs", decodedBytes: 16, decodeError: null, decodeProblems: [], tabs: ["waveform", "hex"] } });
          expect(Array.from(useTapeConverterStore.getState().decodedBytes ?? [])).toEqual(Array.from(PAYLOAD));
          expect(screen.getByRole("tab", { name: "Hex Dump" })).toBeInTheDocument();
        },
      },
      {
        name: "decodes nothing for none, as the dropdown's empty choice does",
        input: { encoding: "none" },
        arrange: decodeKcs,
        assert: (outcome) => expect(outcome).toMatchObject({ ok: true, result: { encoding: null, decodedBytes: null, tabs: ["waveform"] } }),
      },
      {
        name: "shows a data pack's bytes again for none, which is the file itself",
        input: { encoding: "none" },
        arrange: async (ctx) => {
          await openPack(ctx);
          useTapeConverterStore.setState({ sourceEncodingId: "kcs", decodedBytes: null });
        },
        assert: (outcome) => expect(outcome).toMatchObject({ ok: true, result: { encoding: null, decodedBytes: 262_144, tabs: ["waveform", "hex"] } }),
      },
      {
        name: "refuses when no tape is open",
        input: { encoding: "kcs" },
        assert: (outcome) => expect(outcome).toMatchObject({ ok: false, error: { code: "conflict" } }),
      },
    ],
    tape_get_content: [
      {
        name: "reads the decoded bytes as the Hex Dump tab lists them",
        input: { tab: "hex" },
        arrange: decodeKcs,
        assert: (outcome) => expect(outcome).toMatchObject({ ok: true, result: { bytes: 16, text: hexDumpText(PAYLOAD), nextOffset: null } }),
      },
      {
        name: "reads the BASIC listing the tape decoded to",
        input: { tab: "basic" },
        arrange: decodeBasic,
        assert: (outcome) => expect(outcome).toMatchObject({ ok: true, result: { variant: "BBC BASIC", text: '10 PRINT "HI"' } }),
      },
      {
        name: "says when the data holds no BASIC",
        input: { tab: "basic" },
        arrange: decodeKcs,
        assert: (outcome) => expect(outcome).toMatchObject({ ok: false, error: { code: "conflict" } }),
      },
    ],
    tape_set_view: [
      {
        name: "shows the hex dump, as its tab does",
        input: { tab: "hex" },
        arrange: decodeKcs,
        assert: (outcome) => {
          expect(outcome).toEqual({ ok: true, result: { tab: "hex" } });
          // In the hex dump's own panel: the summary beside it gives the same size in the same words now.
          expect(within(screen.getByRole("tabpanel", { name: "Hex Dump" })).getByText("16 bytes")).toBeInTheDocument();
        },
      },
      {
        name: "refuses a tab the page does not offer",
        input: { tab: "basic" },
        arrange: decodeKcs,
        assert: (outcome) => {
          expect(outcome).toMatchObject({ ok: false, error: { code: "conflict", message: expect.stringContaining("waveform, hex") } });
          expect(useTapeConverterStore.getState().activeTab).toBe("waveform");
        },
      },
    ],
    tape_convert_tape: [
      {
        name: "converts to CSW as it is, returns the file, and the page notes its size",
        input: { to: "csw" },
        arrange: openKcs,
        assert: (outcome) => {
          expect(outcome).toMatchObject({ ok: true, result: { name: "data.csw", downloaded: false } });
          const bytes = new Uint8Array(Buffer.from(resultOf(outcome).base64 as string, "base64"));
          const parsed = detectAndParse(bytes, "data.csw");
          expect("error" in parsed ? parsed.error : parsed.formatId).toBe("csw");
          expect(useTapeConverterStore.getState().conversionCache.get("direct-csw")).toEqual({ filename: "data.csw", size: bytes.length });
          expect(downloads).toEqual([]);
        },
      },
      {
        name: "re-encodes the decoded data for another system and saves it, as its button does",
        input: { to: "wav", encoding: "c64", download: true },
        arrange: decodeKcs,
        assert: (outcome) => {
          expect(outcome).toMatchObject({ ok: true, result: { name: "data_c64.wav", downloaded: true } });
          expect(downloads.map((download) => download.name)).toEqual(["data_c64.wav"]);
        },
      },
      {
        name: "refuses to re-encode before anything is decoded",
        input: { to: "wav", encoding: "c64" },
        arrange: openKcs,
        assert: (outcome) => expect(outcome).toMatchObject({ ok: false, error: { code: "conflict" } }),
      },
      {
        // The converter wrote WAV and CSW: what a tape decoded to could be read a page at a time and not had as a file.
        name: "gives a recording of a TRS-80 tape as the .cas an emulator loads",
        input: { to: "raw" },
        arrange: async ({ call }) => {
          await call("tape_open_file", { file: { name: "game.wav", base64: wav("trs80-cas", TRS80_DATA) } });
          await call("tape_set_encoding", { encoding: "trs80-cas" });
        },
        assert: (outcome) => {
          expect(outcome).toMatchObject({ ok: true, result: { name: "game.cas", downloaded: false } });
          const bytes = [...Buffer.from(resultOf(outcome).base64 as string, "base64")];
          // The leader, the sync byte, and the data.
          expect(bytes).toEqual([...new Array<number>(255).fill(0x00), 0xa5, ...TRS80_DATA]);
          expect(useTapeConverterStore.getState().conversionCache.get("raw-trs80-cas")).toEqual({ filename: "game.cas", size: bytes.length });
        },
      },
      {
        name: "gives any other tape's decoded bytes as they are, and saves them when asked",
        input: { to: "raw", download: true },
        arrange: decodeKcs,
        assert: async (outcome) => {
          expect(outcome).toMatchObject({ ok: true, result: { name: "data.bin", downloaded: true } });
          expect(downloads.map((download) => download.name)).toEqual(["data.bin"]);
          expect([...new Uint8Array(await downloads[0]!.blob.arrayBuffer())]).toEqual([...PAYLOAD]);
        },
      },
      {
        name: "refuses the decoded bytes before anything is decoded",
        input: { to: "raw" },
        arrange: openKcs,
        assert: (outcome) => expect(outcome).toMatchObject({ ok: false, error: { code: "conflict", message: expect.stringContaining("tape_set_encoding") } }),
      },
      {
        name: "refuses an encoding with the decoded bytes, which are not re-encoded",
        input: { to: "raw", encoding: "c64" },
        arrange: decodeKcs,
        assert: (outcome) => expect(outcome).toMatchObject({ ok: false, error: { code: "invalid-input" } }),
      },
    ],
    tape_convert_all: [
      {
        name: "makes every conversion the page offers, and lists each size",
        input: {},
        arrange: decodeKcs,
        assert: (outcome) => {
          const made = resultOf(outcome).conversions as { to: string; encoding: string | null; size?: number; error?: string }[];
          expect(made).toHaveLength(2 + encodingAdapters.length * 2);
          expect(made).toContainEqual({ to: "wav", encoding: null, name: "data.wav", size: expect.any(Number) });
          expect(made.every((conversion) => conversion.size !== undefined || conversion.error !== undefined)).toBe(true);
          expect(downloads).toEqual([]);
        },
      },
    ],
  },
});
