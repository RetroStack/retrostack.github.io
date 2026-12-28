/**
 * The tape and disk converter views.
 *
 * Every component in both trees was at 0 %. Their libraries are covered — the
 * conversion matrices live in `tape-converter-adapters.test.ts` and
 * `disk-converter-matrix.test.ts` — so what is under test here is the page: what
 * it shows before a file arrives, what it does with one that is not a tape or a
 * disk, and what reaches the download.
 *
 * Both views drive a zustand store, so files are handed to the store rather
 * than pushed through a `FileReader` the test would then have to await.
 */
import "@/tools/ide/testing/dom-setup";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { useTapeConverterStore } from "@/tools/ide/store/tape-converter-store";
import { useDiskConverterStore } from "@/tools/ide/store/disk-converter-store";
import { formatFileSize } from "@/core/lib/utils/formatting";
import { getEncodingAdapter } from "@/tools/ide/lib/tape-converter/encoding-adapters";
import {
  detectAndParse as detectTape,
  transitionsToWav,
  ensureFormatsRegistered,
} from "@/tools/ide/lib/tape-converter/convert";
import { convertDisk, detectAndParse as detectDisk } from "@/tools/ide/lib/disk-converter/convert";
import { Page as TapePage } from "@/tools/ide/views/tape-converter/Page";
import { Page as DiskPage } from "@/tools/ide/views/disk-converter/Page";
import { convertOpenImage, openDiskImage } from "@/tools/ide/lib/disk-converter/session";
import { jv3Image, sectorsOf } from "@/tools/ide/testing/disk-fixtures";
import { downloads } from "@/core/lib/__tests__/moduleMocks";

jest.mock("@/core/lib/download", () => jest.requireActual("@/core/lib/__tests__/moduleMocks").downloadModule());
jest.mock("@/layout/views/Header", () => ({ Header: () => null }));
jest.mock("@/layout/views/Footer", () => ({ Footer: () => null }));

ensureFormatsRegistered();

beforeEach(() => {
  downloads.length = 0;
});

/** Bytes exercising every bit position. */
function sample(n: number): Uint8Array {
  return new Uint8Array(Array.from({ length: n }, (_, i) => (i * 13 + 1) & 0xff));
}

// ---------------------------------------------------------------------------
// Tape converter
// ---------------------------------------------------------------------------

/** A WAV holding a known payload in a known encoding. */
function kcsWav(bytes = sample(16)): Uint8Array {
  const adapter = getEncodingAdapter("kcs")!;
  return transitionsToWav(adapter.encode(bytes, adapter.referenceClockHz), adapter.referenceClockHz);
}

/** Put a parsed tape into the store, the way `loadFile` would. */
function seedTape(data: Uint8Array, filename: string) {
  const parsed = detectTape(data, filename);
  if ("error" in parsed) {
    act(() => {
      useTapeConverterStore.setState({
        inputFileName: filename,
        inputFileSize: data.length,
        parseError: parsed.error,
      });
    });
    return;
  }
  act(() => {
    useTapeConverterStore.setState({
      inputFileName: filename,
      inputFileSize: data.length,
      formatId: parsed.formatId,
      formatName: parsed.formatName,
      transitionCount: parsed.transitions.length,
      parsedClockHz: parsed.clockHz,
      parseError: null,
      _transitions: parsed.transitions,
      _inputData: data,
    });
  });
}

describe("the tape converter, before a file", () => {
  it("invites a file", () => {
    render(<TapePage />);
    expect(screen.getByText(/Drop a tape file here/)).toBeInTheDocument();
  });

  it("shows no conversion controls yet", () => {
    render(<TapePage />);
    expect(screen.queryByText(/Direct/i)).not.toBeInTheDocument();
  });

  it("lists the formats and encodings it supports", () => {
    render(<TapePage />);
    // The nine containers and the TRS-80's own .cas.
    expect(screen.getByText(/Supported Input Formats \(10\)/)).toBeInTheDocument();
    expect(screen.getByText(/Supported Encodings \(16\)/)).toBeInTheDocument();
  });

  it("names every encoding in the reference table", () => {
    render(<TapePage />);
    fireEvent.click(screen.getByText(/Supported Encodings \(16\)/));

    // The table is built from `encodingAdapters`, so a new adapter appears
    // without the reference being edited.
    expect(screen.getByText("TRS-80 CAS")).toBeInTheDocument();
  });
});

describe("the tape converter, with a tape", () => {
  it("names the file and the format it detected", () => {
    render(<TapePage />);
    seedTape(kcsWav(), "tape.wav");

    expect(screen.getByText("tape.wav")).toBeInTheDocument();
    // "WAV" appears as the detected format, as a conversion target, and in the
    // format reference, so this only asserts it is named at all.
    expect(screen.getAllByText(/WAV/i).length).toBeGreaterThan(0);
  });

  it("reports the transition count", () => {
    render(<TapePage />);
    seedTape(kcsWav(), "tape.wav");

    const count = useTapeConverterStore.getState().transitionCount;
    expect(count).toBeGreaterThan(0);
    expect(screen.getByText(count.toLocaleString())).toBeInTheDocument();
  });

  it("offers the two direct conversions", () => {
    render(<TapePage />);
    seedTape(kcsWav(), "tape.wav");

    expect(screen.getAllByText(/WAV/).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/CSW/).length).toBeGreaterThan(0);
  });

  it("converts to WAV and offers the result for download", async () => {
    render(<TapePage />);
    seedTape(kcsWav(), "tape.wav");

    fireEvent.click(screen.getByRole("button", { name: "Convert & Download WAV" }));
    // The button says so while the work is in hand: it never did.
    expect(screen.getByRole("button", { name: "Converting..." })).toBeDisabled();

    await waitFor(() => expect(downloads.map((download) => download.name)).toEqual(["tape.wav"]));
    // Converted once: what was downloaded is the size the page then shows.
    expect(useTapeConverterStore.getState().conversionCache.get("direct-wav")!.size).toBe(downloads[0].blob.size);
    expect(screen.getByRole("button", { name: "Download WAV" })).toBeEnabled();
  });

  it("converts to CSW under the source's base name", async () => {
    render(<TapePage />);
    seedTape(kcsWav(), "recording.wav");

    fireEvent.click(screen.getByRole("button", { name: "Convert & Download CSW" }));

    await waitFor(() => expect(downloads.map((download) => download.name)).toEqual(["recording.csw"]));
  });

  // A conversion's size was the tooltip of its button in the table of encodings, which a touch screen never shows.
  it("writes an encoding's size in its row once it is converted", async () => {
    render(<TapePage />);
    seedTape(kcsWav(), "tape.wav");
    act(() => useTapeConverterStore.getState().setSourceEncoding("kcs"));
    const row = (await screen.findAllByRole("row")).find((entry) => within(entry).queryAllByRole("button", { name: "WAV" }).length > 0)!;

    fireEvent.click(within(row).getByRole("button", { name: "WAV" }));

    await waitFor(() => expect(downloads).toHaveLength(1));
    expect(within(row).getByText(formatFileSize(downloads[0].blob.size))).toBeInTheDocument();
  });

  it("asks the user to choose an encoding for a WAV, which implies none", () => {
    render(<TapePage />);
    seedTape(kcsWav(), "tape.wav");

    // A WAV is a transport, not an encoding: the same file could hold any of
    // the sixteen, so the cross-encoding panel needs a choice first.
    expect(useTapeConverterStore.getState().sourceEncodingId).toBeNull();
  });

  it("decodes once the encoding is chosen, and shows the bytes", async () => {
    const original = sample(16);
    render(<TapePage />);
    seedTape(kcsWav(original), "tape.wav");

    act(() => {
      useTapeConverterStore.getState().setSourceEncoding("kcs");
    });

    await waitFor(() => expect(useTapeConverterStore.getState().decodedBytes).not.toBeNull());
    expect([...useTapeConverterStore.getState().decodedBytes!]).toEqual([...original]);
  });

  it("shows the hex dump only once there are bytes to dump", async () => {
    render(<TapePage />);
    seedTape(kcsWav(), "tape.wav");
    expect(screen.queryByText(/^0000$/)).not.toBeInTheDocument();

    act(() => {
      useTapeConverterStore.getState().setSourceEncoding("kcs");
    });
    await waitFor(() => expect(useTapeConverterStore.getState().decodedBytes).not.toBeNull());

    act(() => {
      useTapeConverterStore.getState().setActiveTab("hex");
    });

    await waitFor(() => expect(screen.getAllByText(/[0-9A-F]{2}/).length).toBeGreaterThan(0));
  });

  it("reports a file it cannot parse instead of a tape with no transitions", () => {
    render(<TapePage />);
    seedTape(new TextEncoder().encode("not a tape"), "notes.txt");

    expect(screen.getByText(/Unrecognized file format/)).toBeInTheDocument();
  });

  it("says which formats it does read, of a file that is none of them", () => {
    const result = detectTape(new TextEncoder().encode("not a tape"), "notes.txt");

    expect(result).toEqual({ error: expect.stringMatching(/^Unrecognized file format: notes\.txt\. This converter reads .*TZX.*WAV/) });
  });

  it("shows why an encoding could not be made, where the cell said only ERR", () => {
    render(<TapePage />);
    seedTape(kcsWav(), "tape.wav");
    act(() => {
      useTapeConverterStore.setState({ decodedBytes: sample(16), conversionErrors: new Map([["re-kcs-wav", "Encode failed with KCS (300 baud): no room"]]) });
    });

    // The reason was the button's tooltip, which a touch screen never shows.
    expect(screen.getByRole("alert")).toHaveTextContent(`${getEncodingAdapter("kcs")!.name} to WAV: Encode failed with KCS (300 baud): no room`);
  });

  it("clears everything on reset", () => {
    render(<TapePage />);
    seedTape(kcsWav(), "tape.wav");

    act(() => {
      useTapeConverterStore.getState().reset();
    });

    expect(screen.getByText(/Drop a tape file here/)).toBeInTheDocument();
  });
});

// ---------------------------------------------------------------------------
// Disk converter
// ---------------------------------------------------------------------------

/** A JV1 image whose sectors carry their own index. */
function jv1(tracks = 2): Uint8Array {
  const data = new Uint8Array(tracks * 10 * 256);
  for (let i = 0; i < tracks * 10; i += 1) data.fill((i + 1) & 0xff, i * 256, (i + 1) * 256);
  return data;
}

/** Hand a disk to the view's own drop zone. */
function dropDisk(data: Uint8Array, name: string) {
  const input = document.querySelector("input[type='file']") as HTMLInputElement;
  fireEvent.change(input, { target: { files: [new File([Buffer.from(data)], name)] } });
}

describe("the disk converter, before a file", () => {
  it("invites a disk image", () => {
    render(<DiskPage />);
    expect(screen.getByText(/Drop a disk image here/)).toBeInTheDocument();
  });

  it("offers no conversion targets yet", () => {
    render(<DiskPage />);
    expect(screen.queryByRole("button", { name: /JV3/ })).not.toBeInTheDocument();
  });
});

describe("the disk converter, with a disk", () => {
  /** Open the disk as `handleFile` does once the read completes. */
  function seedDisk(data: Uint8Array, name: string) {
    act(() => openDiskImage(name, data));
  }

  it("names the format and the geometry it read", () => {
    render(<DiskPage />);
    seedDisk(jv1(), "disk.jv1");

    expect(screen.getByText("disk.jv1")).toBeInTheDocument();
    // The format is named both in the info panel and on its own target button.
    expect(screen.getAllByText(/JV1/).length).toBeGreaterThan(0);
  });

  it("reports the track and sector counts", () => {
    render(<DiskPage />);
    seedDisk(jv1(3), "disk.jv1");

    const info = useDiskConverterStore.getState().inputDiskInfo!;
    expect(info.tracks).toBe(3);
    expect(screen.getByText(String(info.tracks))).toBeInTheDocument();
  });

  it("offers the other two formats as targets", () => {
    render(<DiskPage />);
    seedDisk(jv1(), "disk.jv1");

    expect(screen.getAllByText(/JV3/).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/DMK/).length).toBeGreaterThan(0);
  });

  it("converts and downloads under the source's base name", () => {
    render(<DiskPage />);
    seedDisk(jv1(), "kernal.jv1");

    fireEvent.click(screen.getByRole("button", { name: /JV3/ }));

    expect(downloads[0].name).toBe("kernal.jv3");
  });

  // A button read "JV3 (flexible) (.jv3)" under "Convert to:", and what it did was download a file.
  it("says on each button that it downloads, and what", () => {
    render(<DiskPage />);
    seedDisk(jv1(), "disk.jv1");

    expect(screen.getByRole("button", { name: "Download JV3 (.jv3)" })).toBeEnabled();
    expect(screen.getByRole("button", { name: "Download DMK (.dmk)" })).toBeEnabled();
    expect(screen.queryByRole("button", { name: /JV1/ })).toBeNull();
  });

  it("says why a conversion failed under the buttons, and stops saying it once one works", () => {
    render(<DiskPage />);
    seedDisk(jv1(), "disk.jv1");
    act(() => {
      convertOpenImage("nosuchformat");
    });

    const failure = screen.getByRole("alert");
    expect(failure).toHaveTextContent(/.+/);
    // Under the buttons, in the disk's own panel: the disk is still open, and its details still shown.
    expect(screen.getByRole("button", { name: "Download JV3 (.jv3)" }).compareDocumentPosition(failure) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(screen.getByText("disk.jv1")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Download JV3 (.jv3)" }));

    expect(screen.queryByRole("alert")).toBeNull();
    expect(downloads).toHaveLength(1);
  });

  // Images of all three formats are passed around as .dsk, and the page's list of formats did not mention it.
  it("says what a .dsk file is among the formats it reads", () => {
    render(<DiskPage />);

    expect(screen.getByText("DSK").parentElement).toHaveTextContent(/JV1, JV3 (and|or) DMK/);
  });

  it("downloads bytes that parse back as the requested format", async () => {
    render(<DiskPage />);
    seedDisk(jv1(), "disk.jv1");

    fireEvent.click(screen.getByRole("button", { name: /DMK/ }));

    const bytes = new Uint8Array(await downloads[0].blob.arrayBuffer());
    const parsed = detectDisk(bytes, "out.dmk");
    expect("error" in parsed ? parsed.error : parsed.formatId).toBe("dmk");
  });

  it("preserves the sector data through the download", async () => {
    render(<DiskPage />);
    const source = jv1();
    seedDisk(source, "disk.jv1");

    fireEvent.click(screen.getByRole("button", { name: /JV3/ }));

    const bytes = new Uint8Array(await downloads[0].blob.arrayBuffer());
    const parsed = detectDisk(bytes, "out.jv3");
    if ("error" in parsed) throw new Error(parsed.error);
    expect(parsed.disk.readSector(0, 1)?.[0]).toBe(2);
  });

  it("says nothing more of a conversion that loses nothing", () => {
    render(<DiskPage />);
    seedDisk(jv1(), "disk.jv1");

    expect(screen.queryByRole("list", { name: "What converting this disk would lose" })).toBeNull();
    expect(screen.getByRole("button", { name: /DMK/ })).toBeEnabled();
  });

  it("says beside the button what a conversion would leave behind, and still makes it", () => {
    // Side 1 was dropped without a word, and the page called DMK "highest fidelity".
    render(<DiskPage />);
    seedDisk(jv3Image([...sectorsOf(2, 10), ...sectorsOf(2, 10, { side: 1 })]), "two-sided.jv3");

    const notes = screen.getByRole("list", { name: "What converting this disk would lose" });
    expect(within(notes).getAllByText("Side 1 (20 sectors): left out. Only side 0 is converted.")).toHaveLength(2);
    const dmk = screen.getByRole("button", { name: /DMK/ });
    expect(dmk).toBeEnabled();
    expect(dmk).toHaveAccessibleDescription(/Side 1 \(20 sectors\): left out/);

    fireEvent.click(dmk);
    expect(downloads.map((download) => download.name)).toEqual(["two-sided.dmk"]);
  });

  it("does not offer a conversion that could not be read back, and says why", () => {
    // A JV1 was written from a disk of eighteen sectors a track, and read back scrambled.
    render(<DiskPage />);
    seedDisk(jv3Image(sectorsOf(2, 18, { doubleDensity: true })), "double.jv3");

    const jv1Button = screen.getByRole("button", { name: /JV1/ });
    expect(jv1Button).toBeDisabled();
    expect(jv1Button).toHaveAccessibleDescription(/JV1 holds 10 sectors of 256 bytes on every track and nothing else\. This disk has 18 sectors a track\./);

    fireEvent.click(jv1Button);
    expect(downloads).toEqual([]);
  });

  it("offers a double-density disk as a DMK, which was refused while every DMK track was written single density", () => {
    render(<DiskPage />);
    seedDisk(jv3Image(sectorsOf(2, 18, { doubleDensity: true })), "double.jv3");

    const dmk = screen.getByRole("button", { name: /DMK/ });
    expect(dmk).toBeEnabled();
    // The JV1 has its note; the DMK loses nothing, and has none.
    expect(document.getElementById("conversion-note-jv1")).not.toBeNull();
    expect(document.getElementById("conversion-note-dmk")).toBeNull();
    expect(dmk).not.toHaveAccessibleDescription();

    fireEvent.click(dmk);
    expect(downloads.map((download) => download.name)).toEqual(["double.dmk"]);
  });

  it("says what the converter writes, where it claimed the formats' own fidelity for itself", () => {
    render(<DiskPage />);

    expect(screen.getByText(/one side, in 256-byte sectors with normal data marks; and single density, except a DMK, which keeps each sector's own/)).toBeInTheDocument();
    expect(screen.queryByText(/Highest fidelity/)).toBeNull();
  });

  it("explains a file that is not a disk rather than offering to convert it", () => {
    render(<DiskPage />);
    seedDisk(new TextEncoder().encode("this is prose, not a disk image at all"), "prose.jv1");

    expect(screen.getByText(/not a disk image|Could not read/i)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /JV3/ })).not.toBeInTheDocument();
  });

  it("takes a file through the drop zone's own input", async () => {
    render(<DiskPage />);

    dropDisk(jv1(), "dropped.jv1");

    await waitFor(() => expect(screen.getByText("dropped.jv1")).toBeInTheDocument());
  });

  it("clears everything on reset", () => {
    render(<DiskPage />);
    seedDisk(jv1(), "disk.jv1");

    act(() => {
      useDiskConverterStore.getState().reset();
    });

    expect(screen.getByText(/Drop a disk image here/)).toBeInTheDocument();
  });

  it("falls back to headerless JV1 for a source format it does not know", () => {
    /*
     * `diskFormatRegistry.create` takes the hint as a preference, not a
     * requirement, and JV1 accepts anything - so a bad source id does not
     * throw, it silently reads the file as a headerless JV1 and converts. The
     * catch in `handleConvert` is therefore only reachable through an
     * unsupported *target*. Pinned as it stands.
     */
    render(<DiskPage />);
    seedDisk(jv1(), "disk.jv1");
    act(() => {
      useDiskConverterStore.setState({ inputFormatId: "not-a-format" });
    });

    fireEvent.click(screen.getByRole("button", { name: /JV3/ }));

    expect(downloads).toHaveLength(1);
    expect(useDiskConverterStore.getState().parseError).toBeNull();
  });

  it("reports an unsupported target rather than downloading nothing", () => {
    render(<DiskPage />);
    seedDisk(jv1(), "disk.jv1");

    // The one path that does reach the catch: `convertDisk`'s default arm.
    expect(() => convertDisk(jv1(), "jv1", "not-a-format")).toThrow(/Unsupported target format/);
  });
});

describe("the conversion the two views share", () => {
  it("agrees with the library the disk view calls", async () => {
    // The view is a thin shell over `convertDisk`; this pins that it passes the
    // source format through rather than re-detecting and possibly differing.
    render(<DiskPage />);
    const source = jv1();
    act(() => openDiskImage("disk.jv1", source));

    fireEvent.click(screen.getByRole("button", { name: /JV3/ }));

    const viaView = new Uint8Array(await downloads[0].blob.arrayBuffer());
    expect(Array.from(viaView)).toEqual(Array.from(convertDisk(source, "jv1", "jv3")));
  });
});
