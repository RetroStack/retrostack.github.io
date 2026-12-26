/**
 * Tape converter store: conversions are guarded, progressive and cache metadata only.
 *
 * "Convert All" used to run 34 full-tape renders synchronously on the main thread with no
 * try/catch — a throw left the button on "Converting…" forever — and kept every WAV blob
 * in memory. Bytes are now regenerated on download; the cache remembers size and name.
 */

jest.mock("@/tools/ide/lib/tape-converter/convert", () => {
  const actual = jest.requireActual<typeof import("@/tools/ide/lib/tape-converter/convert")>(
    "@/tools/ide/lib/tape-converter/convert",
  );
  return {
    ...actual,
    // CSW rendering blows up; WAV keeps working — so one row fails and the rest proceed.
    transitionsToCsw: () => {
      throw new Error("csw boom");
    },
  };
});

import { useTapeConverterStore, buildConversion } from "@/tools/ide/store/tape-converter-store";
import { encodingAdapters } from "@/tools/ide/lib/tape-converter/encoding-adapters";

const adapter = encodingAdapters[0];
const payload = new Uint8Array([0x55, 0xaa, 0x01, 0x02]);

beforeEach(() => {
  useTapeConverterStore.getState().reset();
  useTapeConverterStore.setState({
    inputFileName: "tape.cas",
    parsedClockHz: adapter.referenceClockHz,
    _transitions: adapter.encode(payload, adapter.referenceClockHz),
    decodedBytes: payload,
  });
});

describe("single conversions", () => {
  it("records size and filename, never the bytes", () => {
    useTapeConverterStore.getState().convertDirect("wav");
    const entry = useTapeConverterStore.getState().conversionCache.get("direct-wav");
    expect(entry?.filename).toBe("tape.wav");
    expect(entry?.size).toBeGreaterThan(44);
    expect(entry).not.toHaveProperty("blob");
    expect(useTapeConverterStore.getState().convertingId).toBeNull();
  });

  it("a throwing conversion clears convertingId and records the error", () => {
    useTapeConverterStore.getState().convertDirect("csw");
    const s = useTapeConverterStore.getState();
    expect(s.convertingId).toBeNull();
    expect(s.conversionCache.has("direct-csw")).toBe(false);
    expect(s.conversionErrors.get("direct-csw")).toBe("csw boom");
  });

  it("regenerates identical bytes on demand for the download", () => {
    const a = buildConversion(useTapeConverterStore.getState(), "direct-wav");
    const b = buildConversion(useTapeConverterStore.getState(), "direct-wav");
    expect("bytes" in a && "bytes" in b && Buffer.compare(a.bytes, b.bytes)).toBe(0);
    const re = buildConversion(useTapeConverterStore.getState(), `re-${adapter.id}-wav`);
    expect("bytes" in re && re.filename).toBe(`tape_${adapter.id}.wav`);
    expect(buildConversion(useTapeConverterStore.getState(), "re-no-such-adapter-wav")).toHaveProperty("error");
  });
});

describe("convertAll", () => {
  it("covers every target, yields between items, and keeps going past failures", async () => {
    await useTapeConverterStore.getState().convertAll();
    const s = useTapeConverterStore.getState();
    expect(s.convertingId).toBeNull();
    // 2 direct + 2 per adapter, each either converted or failed — never silently skipped.
    expect(s.conversionCache.size + s.conversionErrors.size).toBe(2 + 2 * encodingAdapters.length);
    expect(s.conversionCache.get("direct-wav")?.size).toBeGreaterThan(0);
    expect(s.conversionErrors.get("direct-csw")).toBe("csw boom");
    for (const entry of s.conversionCache.values()) expect(entry).not.toHaveProperty("blob");
  });
});

describe("convertAll, for a tape that decoded to no bytes", () => {
  it("makes the two files of the tape itself, and no re-encodings of nothing", async () => {
    // It asked whether there were decoded bytes, and an empty array is one:
    // every encoding got a tape of its leader alone.
    useTapeConverterStore.setState({ decodedBytes: new Uint8Array(0), conversionCache: new Map(), conversionErrors: new Map() });

    await useTapeConverterStore.getState().convertAll();

    const s = useTapeConverterStore.getState();
    expect([...s.conversionCache.keys(), ...s.conversionErrors.keys()].sort()).toEqual(["direct-csw", "direct-wav"]);
  });
});

describe("convertAll, when another tape is opened while it runs", () => {
  /** The store as it is once another tape has been opened: its own transitions, and nothing converted yet. */
  function openAnother() {
    useTapeConverterStore.setState({
      inputFileName: "other.cas",
      _transitions: adapter.encode(new Uint8Array([0x01, 0x02, 0x03]), adapter.referenceClockHz),
      decodedBytes: new Uint8Array([0x01, 0x02, 0x03]),
      conversionCache: new Map(),
      conversionErrors: new Map(),
    });
  }

  it("stops, and leaves the new tape with nothing it was not asked for", async () => {
    // The run only looked for there being a tape. With another one open it
    // went on, and filled that tape's list with conversions and "csw boom"s
    // from a Convert All nobody had pressed for it.
    const run = useTapeConverterStore.getState().convertAll();
    openAnother();
    await run;

    const s = useTapeConverterStore.getState();
    expect([s.inputFileName, [...s.conversionCache.keys()], [...s.conversionErrors.keys()], s.convertingId]).toEqual(["other.cas", [], [], null]);
  });

  it("stops when the tape is replaced part of the way through, too", async () => {
    const run = useTapeConverterStore.getState().convertAll();
    // Let the first two through, then open the other tape.
    while (useTapeConverterStore.getState().conversionCache.size + useTapeConverterStore.getState().conversionErrors.size < 2) {
      await new Promise((resolve) => setTimeout(resolve, 0));
    }
    openAnother();
    await run;

    const s = useTapeConverterStore.getState();
    expect([s.conversionCache.size, s.conversionErrors.size, s.convertingId]).toEqual([0, 0, null]);
  });

  it("says which one it is on before it starts on it, so the page can show it", async () => {
    // The mark was set and cleared around the work without a pause between: no frame ever showed it.
    const run = useTapeConverterStore.getState().convertAll();

    expect(useTapeConverterStore.getState().convertingId).toBe("direct-wav");

    await run;
    expect(useTapeConverterStore.getState().convertingId).toBeNull();
  });
});

describe("loadFile", () => {
  it("reports a failed read as a parse error instead of waiting forever", async () => {
    const gone = { name: "gone.cas", arrayBuffer: () => Promise.reject(new Error("NotReadableError")) } as unknown as File;
    useTapeConverterStore.getState().loadFile(gone);
    await new Promise((r) => setTimeout(r, 0));
    expect(useTapeConverterStore.getState()).toMatchObject({
      inputFileName: "gone.cas",
      parseError: expect.stringMatching(/"gone\.cas".*NotReadableError/),
    });
  });
});

/*
 * A tape's reader may leave something out of the tape: a block it does not
 * know, a choice it cannot offer. It said nothing, and the converted file was
 * the tape without it.
 */
describe("what a reader left out of the tape", () => {
  const header = [...new TextEncoder().encode("ZXTape!"), 0x1a, 1, 20];
  const TONE = [0x12, 0x78, 0x08, 100, 0];
  const SELECT = [0x28, 5, 0, 1, 1, 0, 1, 0x41];

  it("is kept with the tape, for the page and the agent to say", () => {
    useTapeConverterStore.getState().openTape("game.tzx", Uint8Array.from([...header, ...TONE, ...SELECT, ...TONE]));

    const state = useTapeConverterStore.getState();
    expect(state.parseError).toBeNull();
    expect(state.transitionCount).toBe(200);
    expect(state.parseWarnings).toEqual(["TZX block 28 (select block) offers a choice of what to load, which is not offered here: the tape is played straight through."]);
  });

  it("goes when another tape is opened, or none is", () => {
    useTapeConverterStore.getState().openTape("game.tzx", Uint8Array.from([...header, ...TONE, ...SELECT]));
    useTapeConverterStore.getState().openTape("whole.tzx", Uint8Array.from([...header, ...TONE]));
    expect(useTapeConverterStore.getState().parseWarnings).toEqual([]);

    useTapeConverterStore.getState().openTape("game.tzx", Uint8Array.from([...header, ...TONE, ...SELECT]));
    useTapeConverterStore.getState().openTape("notes.tzx", new TextEncoder().encode("not a tape"));
    expect(useTapeConverterStore.getState().parseWarnings).toEqual([]);

    useTapeConverterStore.getState().openTape("game.tzx", Uint8Array.from([...header, ...TONE, ...SELECT]));
    useTapeConverterStore.getState().reset();
    expect(useTapeConverterStore.getState().parseWarnings).toEqual([]);
  });
});
