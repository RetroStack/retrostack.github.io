/**
 * Tape converter store: conversions are guarded, progressive and cache metadata only.
 *
 * "Convert All" used to run 34 full-tape renders synchronously on the main thread with no
 * try/catch — a throw left the button on "Converting…" forever — and kept every WAV blob
 * in memory. Bytes are now regenerated on download; the cache remembers size and name.
 */

jest.mock("@/tools/ide/views/tape-converter/convert", () => {
  const actual = jest.requireActual<typeof import("@/tools/ide/views/tape-converter/convert")>(
    "@/tools/ide/views/tape-converter/convert",
  );
  return {
    ...actual,
    // CSW rendering blows up; WAV keeps working — so one row fails and the rest proceed.
    transitionsToCsw: () => {
      throw new Error("csw boom");
    },
  };
});

import { useTapeConverterStore, buildConversion } from "@/tools/ide/views/tape-converter/store";
import { encodingAdapters } from "@/tools/ide/views/tape-converter/encoding-adapters";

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
