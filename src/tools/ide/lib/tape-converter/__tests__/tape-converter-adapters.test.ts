/**
 * The tape converter's encoding adapters and container formats.
 *
 * `cassette-encodings.test.ts` round-trips twelve codecs at the TRS-80's clock.
 * This is the layer the converter actually uses: the sixteen **adapters**, each
 * at its **own reference clock**, plus the nine container formats and what each
 * does with a file that is not one.
 *
 * The distinction matters. An adapter names a clock, and an encoder that only
 * works at 1,774,080 Hz would pass the codec suite and fail here.
 */
import {
  encodingAdapters,
  getEncodingAdapter,
} from "@/tools/ide/lib/tape-converter/encoding-adapters";
import {
  detectAndParse,
  ensureFormatsRegistered,
  transitionsToWav,
  transitionsToCsw,
  decodeWithEncoding,
  reEncode,
  getImpliedEncoding,
  estimateDuration,
  formatDuration,
} from "@/tools/ide/lib/tape-converter/convert";
import { FORMAT_TO_ENCODING } from "@/tools/ide/lib/tape-converter/constants";
import { cassetteFormatRegistry } from "@/tools/ide/lib/core/emulator/cassette/cassette-format-registry";

ensureFormatsRegistered();

/** Bytes exercising every bit position, both parities and the extremes. */
function sample(n: number): Uint8Array {
  return new Uint8Array(Array.from({ length: n }, (_, i) => (i * 13 + 1) & 0xff));
}

const CONTAINERS = cassetteFormatRegistry.getAll();

describe("the adapter list", () => {
  it("matches the count the UI prints", () => {
    /*
     * Three places state this number: the adapters file header says
     * "17 encodings", `FormatReference.tsx` says "Supported Encodings (16)",
     * and the array has 16 entries. Two of the three are prose and drift
     * silently; this is the one that cannot.
     */
    expect(encodingAdapters).toHaveLength(16);
  });

  it("gives every adapter a unique id", () => {
    const ids = encodingAdapters.map((a) => a.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("gives every adapter a name, a system, a method and a clock", () => {
    for (const adapter of encodingAdapters) {
      expect(adapter.name.length).toBeGreaterThan(0);
      expect(adapter.system.length).toBeGreaterThan(0);
      expect(adapter.method.length).toBeGreaterThan(0);
      expect(adapter.referenceClockHz).toBeGreaterThan(0);
    }
  });

  it("looks an adapter up by id", () => {
    expect(getEncodingAdapter("kcs")?.id).toBe("kcs");
  });

  it("returns nothing for an id it does not have", () => {
    expect(getEncodingAdapter("not-an-encoding")).toBeUndefined();
  });

  it("has no adapter left on the fallback clock", () => {
    // `ref()` falls back to 1 MHz and "Unknown" for an id missing from
    // REFERENCE_CLOCKS, which would silently give an encoding the wrong
    // timings rather than failing.
    for (const adapter of encodingAdapters) {
      expect(adapter.system).not.toBe("Unknown");
    }
  });
});

/**
 * Adapters whose round trip is not byte-identical, and why.
 *
 * Named individually rather than allowed by a blanket tolerance: a genuine
 * regression must not be able to hide inside a general exemption, and the list
 * itself is asserted below so it cannot grow quietly.
 */
const NOT_BYTE_IDENTICAL: Record<string, string> = {
  ti99: "writes fixed 64-byte records, zero-padded and stored twice — decode returns the whole record",
};

const IDENTICAL = encodingAdapters.filter((a) => !(a.id in NOT_BYTE_IDENTICAL));

it("keeps the not-byte-identical list to the one adapter that earns it", () => {
  expect(Object.keys(NOT_BYTE_IDENTICAL).sort()).toEqual(["ti99"]);
  for (const id of Object.keys(NOT_BYTE_IDENTICAL)) {
    expect(getEncodingAdapter(id)).toBeDefined();
    expect(NOT_BYTE_IDENTICAL[id].length).toBeGreaterThan(20);
  }
});

describe.each(IDENTICAL.map((a) => [a.id, a] as const))("%s", (_id, adapter) => {
  it.each([[[0x80, 0x01, 0x02]], [[0xa2, 0x55, 0x00, 0xff]]])("round-trips %j, whose first byte has its top bit set", (data) => {
    const back = adapter.decode(adapter.encode(Uint8Array.from(data), adapter.referenceClockHz), adapter.referenceClockHz);

    expect([...back]).toEqual(data);
  });

  it.each([1, 8, 40])("round-trips %i byte(s) at its own reference clock", (n) => {
    const data = sample(n);

    const back = adapter.decode(adapter.encode(data, adapter.referenceClockHz), adapter.referenceClockHz);

    expect([...back]).toEqual([...data]);
  });

  it("round-trips the extreme byte values", () => {
    const data = new Uint8Array([0x00, 0xff, 0x80, 0x01, 0x55, 0xaa, 0x7f, 0xfe]);

    const back = adapter.decode(adapter.encode(data, adapter.referenceClockHz), adapter.referenceClockHz);

    expect([...back]).toEqual([...data]);
  });

  it("produces transitions that advance in time", () => {
    const transitions = adapter.encode(sample(8), adapter.referenceClockHz);

    expect(transitions.length).toBeGreaterThan(0);
    for (let i = 1; i < transitions.length; i += 1) {
      expect(transitions[i].tState).toBeGreaterThanOrEqual(transitions[i - 1].tState);
    }
  });

  it("encodes to WAV and to CSW without throwing", () => {
    const transitions = adapter.encode(sample(8), adapter.referenceClockHz);

    expect(transitionsToWav(transitions, adapter.referenceClockHz).length).toBeGreaterThan(0);
    expect(transitionsToCsw(transitions, adapter.referenceClockHz).length).toBeGreaterThan(0);
  });
});

describe("TI-99, which pads rather than round-trips", () => {
  const adapter = getEncodingAdapter("ti99")!;

  it("returns a whole 64-byte record containing the payload", () => {
    // The format writes fixed records, zero-padded and stored twice for error
    // correction. Not a defect — but it means the generic round trip cannot
    // apply, which is why it is listed above rather than exempted silently.
    const data = sample(8);

    const back = adapter.decode(adapter.encode(data, adapter.referenceClockHz), adapter.referenceClockHz);

    expect(back.length).toBe(64);
    expect([...back.subarray(0, 8)]).toEqual([...data]);
    expect([...back.subarray(8)].every((b) => b === 0)).toBe(true);
  });

  it("is exact for a payload that fills a record", () => {
    const data = sample(64);

    const back = adapter.decode(adapter.encode(data, adapter.referenceClockHz), adapter.referenceClockHz);

    expect([...back]).toEqual([...data]);
  });
});

describe("apple1-aci decodes its own output", () => {
  /*
   * It was the one encoding of the sixteen that did not: it encoded happily
   * and decoded to nothing, at every clock. Its decoder looked for a header of
   * short cycles, and the header is long ones. It also had the bits the wrong
   * way round - a 1 is the 1 kHz cycle on an Apple I tape, not the 2 kHz one -
   * which the round trip alone could not have shown; apple1-cassette.test.ts
   * holds it to what the card's own ROM writes.
   */
  const adapter = getEncodingAdapter("apple1-aci")!;

  it("gives back the eight bytes it encoded", () => {
    const transitions = adapter.encode(sample(8), adapter.referenceClockHz);

    expect([...adapter.decode(transitions, adapter.referenceClockHz)]).toEqual([...sample(8)]);
  });

  it.each([1_000_000, 1_774_080, 2_000_000])("does so at a clock of %i Hz as well as its own", (clock) => {
    expect([...adapter.decode(adapter.encode(sample(8), clock), clock)]).toEqual([...sample(8)]);
  });
});

describe("the container formats", () => {
  it("registers nine of them", () => {
    expect(CONTAINERS).toHaveLength(9);
  });

  it("gives every container a unique id and at least one extension", () => {
    const ids = CONTAINERS.map((f) => f.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const format of CONTAINERS) {
      expect(format.extensions.length).toBeGreaterThan(0);
    }
  });

  it.each(CONTAINERS.map((f) => [f.id, f] as const))(
    "%s refuses a file of prose carrying its extension",
    (id, format) => {
      /*
       * A file the user has just dropped in, not a tape they chose to mount.
       * Detection runs `strict`, so an extension-only match has to prove
       * itself - without that, any file named `.tap` came back as
       * "TAP (Commodore), 127 transitions" and was offered for conversion.
       */
      const prose = new TextEncoder().encode(
        "This is an ordinary sentence and is certainly not a cassette tape image of any kind.",
      );

      const result = detectAndParse(prose, `prose${format.extensions[0]}`);

      // Detection refuses it, or parsing does, or it parses to nothing, which
      // is refused too: a tape of no signal used to be opened, and converted
      // to a file of no bytes.
      expect("error" in result ? result.error.length : 0).toBeGreaterThan(0);
      expect(id).toBe(format.id);
    },
  );

  describe("a file that is its format and holds no signal", () => {
    /** A WAV header for one second of silence-shaped data at `bits` a sample. */
    function wav(bits: number): Uint8Array {
      const dataSize = 44_100 * (bits / 8);
      const file = new Uint8Array(44 + dataSize);
      const view = new DataView(file.buffer);
      file.set(new TextEncoder().encode("RIFF"), 0);
      view.setUint32(4, 36 + dataSize, true);
      file.set(new TextEncoder().encode("WAVEfmt "), 8);
      view.setUint32(16, 16, true);
      view.setUint16(20, 1, true);
      view.setUint16(22, 1, true);
      view.setUint32(24, 44_100, true);
      view.setUint32(28, 44_100 * (bits / 8), true);
      view.setUint16(32, bits / 8, true);
      view.setUint16(34, bits, true);
      file.set(new TextEncoder().encode("data"), 36);
      view.setUint32(40, dataSize, true);
      // A square wave in the top byte of each sample, so that a reader of this width would find a tone.
      for (let sample = 0; sample < 44_100; sample++) file[44 + sample * (bits / 8) + bits / 8 - 1] = Math.floor(sample / 18) % 2 ? 0x60 : 0xa0;
      return file;
    }

    const NO_AUDIO = { error: expect.stringMatching(/^"tape\.wav" was detected as WAV.* but decoded to no audio\.$/) };

    it("is refused, and said to have decoded to no audio: a recording of silence", () => {
      const silent = wav(16);
      silent.fill(0, 44);

      expect(detectAndParse(silent, "tape.wav")).toEqual(NO_AUDIO);
    });

    it("is refused in the same words where its sound is compressed, which is not read", () => {
      const compressed = wav(16);
      new DataView(compressed.buffer).setUint16(20, 2, true); // ADPCM

      expect(detectAndParse(compressed, "tape.wav")).toEqual(NO_AUDIO);
    });

    // This was the example of a file with no signal: a recorder's 24 bits were not read.
    it("is opened at 24 bits, to the tone the 16-bit file has", () => {
      const deep = detectAndParse(wav(24), "tape.wav");
      const plain = detectAndParse(wav(16), "tape.wav");

      expect("error" in deep ? deep.error : deep.transitions).toEqual("error" in plain ? plain.error : plain.transitions);
    });

    it("is still opened when it holds a signal: the same tone at 16 bits", () => {
      const result = detectAndParse(wav(16), "tape.wav");

      expect("error" in result ? result.error : result.transitions.length).toBeGreaterThan(1000);
    });
  });

  it("refuses an unrecognised file outright", () => {
    const result = detectAndParse(new TextEncoder().encode("hello"), "notes.txt");

    expect("error" in result).toBe(true);
    expect((result as { error: string }).error).toContain("notes.txt");
  });

  it("refuses an empty file", () => {
    expect("error" in detectAndParse(new Uint8Array(0), "empty.wav")).toBe(true);
  });

  it("parses a WAV it wrote itself", () => {
    const adapter = getEncodingAdapter("kcs")!;
    const wav = transitionsToWav(adapter.encode(sample(16), adapter.referenceClockHz), adapter.referenceClockHz);

    const result = detectAndParse(wav, "tape.wav");

    expect("error" in result).toBe(false);
    expect((result as { formatId: string }).formatId).toBe("wav");
  });

  it("parses a CSW it wrote itself", () => {
    const adapter = getEncodingAdapter("kcs")!;
    const csw = transitionsToCsw(adapter.encode(sample(16), adapter.referenceClockHz), adapter.referenceClockHz);

    const result = detectAndParse(csw, "tape.csw");

    expect("error" in result).toBe(false);
    expect((result as { formatId: string }).formatId).toBe("csw");
  });
});

describe("implied versus manual encoding", () => {
  it("names the encoding for each container that carries one", () => {
    for (const [formatId, encoding] of Object.entries(FORMAT_TO_ENCODING)) {
      expect(getImpliedEncoding(formatId)).toBe(encoding);
    }
  });

  it("names none for the three the user has to choose for", () => {
    // CSW, WAV and DDP are transports, not encodings: the same WAV could hold
    // any of the sixteen, so the tool cannot guess.
    for (const formatId of ["csw", "wav", "ddp"]) {
      expect(getImpliedEncoding(formatId)).toBeNull();
    }
  });

  it("names an implied encoding that is a real adapter", () => {
    for (const encoding of Object.values(FORMAT_TO_ENCODING)) {
      expect(getEncodingAdapter(encoding)).toBeDefined();
    }
  });

  it("decodes a WAV once the user picks the encoding it was made with", () => {
    const adapter = getEncodingAdapter("kcs")!;
    const original = sample(16);
    const wav = transitionsToWav(adapter.encode(original, adapter.referenceClockHz), adapter.referenceClockHz);
    const parsed = detectAndParse(wav, "tape.wav");
    if ("error" in parsed) throw new Error(parsed.error);

    const bytes = decodeWithEncoding(parsed.transitions, "kcs", parsed.clockHz);

    expect("error" in bytes).toBe(false);
    expect([...(bytes as Uint8Array)]).toEqual([...original]);
  });

  describe("a tape saved as audio and opened again", () => {
    // The WAV writer took each sample's level from where the sample starts,
    // and the last sample starts before the tape's last change: that edge was
    // never written. A Spectrum bit is two pulses, so a saved Spectrum WAV
    // lost its last bit's second pulse, and with it the checksum and a byte.
    const through = (adapterId: string, write: typeof transitionsToWav, name: string) => {
      const adapter = getEncodingAdapter(adapterId)!;
      const original = sample(24);
      const file = write(adapter.encode(original, adapter.referenceClockHz), adapter.referenceClockHz);
      const parsed = detectAndParse(file, name);
      if ("error" in parsed) throw new Error(parsed.error);
      const bytes = decodeWithEncoding(parsed.transitions, adapterId, parsed.clockHz);
      if (!(bytes instanceof Uint8Array)) throw new Error(bytes.error);
      return { original: [...original], decoded: [...bytes] };
    };

    /**
     * Encodings a 44.1 kHz WAV cannot carry, and why. `it.failing`, so that
     * the list cannot outlive its reason: the case fails the suite the day
     * the round trip starts to work.
     */
    const TOO_FINE_FOR_THE_WAV: Record<string, string> = {
      atari: "half a cycle of its two tones is 4.1 and 5.5 samples, which come out as 4 or 5 and 5 or 6: the decoder cannot tell them apart",
    };

    it.each(IDENTICAL.map((adapter) => adapter.id).filter((id) => !(id in TOO_FINE_FOR_THE_WAV)))("%s comes back from a WAV as the bytes it was", (id) => {
      const { original, decoded } = through(id, transitionsToWav, "tape.wav");

      expect(decoded).toEqual(original);
    });

    it.failing.each(Object.keys(TOO_FINE_FOR_THE_WAV))("%s does not come back from a WAV yet", (id) => {
      const { original, decoded } = through(id, transitionsToWav, "tape.wav");

      expect(decoded).toEqual(original);
    });

    it.each(IDENTICAL.map((adapter) => adapter.id))("%s comes back from a CSW as the bytes it was", (id) => {
      const { original, decoded } = through(id, transitionsToCsw, "tape.csw");

      expect(decoded).toEqual(original);
    });
  });

  it("does not throw when the wrong encoding is picked", () => {
    // The failure a user hits by choosing the wrong entry in the dropdown: it
    // comes back short or empty, or as a named error - never as an exception
    // that takes the page down.
    const adapter = getEncodingAdapter("kcs")!;
    const wav = transitionsToWav(adapter.encode(sample(16), adapter.referenceClockHz), adapter.referenceClockHz);
    const parsed = detectAndParse(wav, "tape.wav");
    if ("error" in parsed) throw new Error(parsed.error);

    expect(() => decodeWithEncoding(parsed.transitions, "c64", parsed.clockHz)).not.toThrow();
  });

  it("names an encoding it does not have rather than throwing", () => {
    const result = decodeWithEncoding([], "not-an-encoding", 1_000_000);

    expect(result).toEqual({ error: "Unknown encoding: not-an-encoding" });
  });

  it("re-encodes decoded bytes into another encoding, at that one's clock", () => {
    const target = getEncodingAdapter("cuts")!;

    const result = reEncode(sample(16), "cuts");

    expect("error" in result).toBe(false);
    const { transitions, clockHz } = result as { transitions: unknown[]; clockHz: number };
    expect(clockHz).toBe(target.referenceClockHz);
    expect(transitions.length).toBeGreaterThan(0);
  });

  it("names an unknown target encoding rather than throwing", () => {
    expect(reEncode(sample(4), "not-an-encoding")).toEqual({
      error: "Unknown encoding: not-an-encoding",
    });
  });
});

describe("the readouts", () => {
  it("estimates a duration that grows with the tape", () => {
    const adapter = getEncodingAdapter("kcs")!;
    const short = adapter.encode(sample(8), adapter.referenceClockHz);
    const long = adapter.encode(sample(64), adapter.referenceClockHz);

    expect(estimateDuration(long, adapter.referenceClockHz)).toBeGreaterThan(
      estimateDuration(short, adapter.referenceClockHz),
    );
  });

  it("reports zero for an empty tape", () => {
    expect(estimateDuration([], 1_000_000)).toBe(0);
  });

  it("renders a duration in minutes and seconds", () => {
    expect(formatDuration(0)).toMatch(/0/);
    expect(formatDuration(90)).toMatch(/1|90/);
  });
});
