/**
 * The program in the editor: saving it under a name, opening a saved one,
 * sharing it and downloading it.
 *
 * All four took the assembly buffer whatever the editor was showing. In BASIC
 * mode Save stored the assembly program under the name the user gave their
 * BASIC one, Share linked to it and Ctrl+Shift+S downloaded it as `.asm`.
 */
import "@/tools/ide/testing/dom-setup";
import {
  builtBinaryFile,
  downloadBuiltBinary,
  downloadProgram,
  openSavedProgram,
  openShare,
  programFileName,
  saveProgramAs,
  shareLink,
} from "@/tools/ide/lib/programs";
import { downloadBinary, downloadSource, loadNamedSource, saveNamedSource, saveSource } from "@/tools/ide/lib/persistence";
import { decodeShareUrl } from "@/tools/ide/lib/url-share";
import { useEditorStore } from "@/tools/ide/store/editor-store";
import type { AssemblerResult } from "@/tools/ide/lib/types/assembler";

jest.mock("@/tools/ide/lib/persistence", () => ({
  ...jest.requireActual("@/tools/ide/lib/persistence"),
  downloadSource: jest.fn(),
  downloadBinary: jest.fn(),
}));

const MACHINE = "trs80-model1";
const savedKey = (name: string) => `retrostack-ide-saved:${name}`;
const editor = () => useEditorStore.getState();

/** The editor on the TRS-80 with a program in each buffer, in the mode given. */
function setup(mode: "assembly" | "basic") {
  editor().hydrate();
  useEditorStore.setState({
    machineId: MACHINE,
    basicDialect: "trs80-level2",
    editorMode: mode,
    source: "; THE ASSEMBLY PROGRAM",
    basicSource: "10 REM THE BASIC PROGRAM",
    dirty: false,
    basicDirty: false,
  });
}

const decode = (url: string) => decodeShareUrl(url.slice(url.indexOf("#")))!;

beforeEach(() => {
  jest.mocked(downloadSource).mockClear();
  jest.mocked(downloadBinary).mockClear();
});

describe("saving under a name", () => {
  it("stores the BASIC program in BASIC mode, and says which it is", () => {
    setup("basic");
    useEditorStore.setState({ dirty: true, fileName: "kept" });

    expect(saveProgramAs("hello").ok).toBe(true);

    expect(loadNamedSource("hello")).toEqual({ source: "10 REM THE BASIC PROGRAM", machineId: MACHINE, mode: "basic" });
    // The name is the BASIC program's. The assembly buffer keeps its own.
    expect(editor().fileName).toBe("kept");
  });

  it("stores the assembly program in assembly mode, byte for byte as before", () => {
    setup("assembly");

    saveProgramAs("blinker");

    // No mode field: what is stored for an assembly program does not change.
    expect(localStorage.getItem(savedKey("blinker"))).toBe(
      JSON.stringify({ source: "; THE ASSEMBLY PROGRAM", machineId: MACHINE }),
    );
    expect(editor().fileName).toBe("blinker");
  });

  it("reports a save that did not land, and names nothing after it", () => {
    setup("assembly");
    const spy = jest.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new DOMException("full", "QuotaExceededError");
    });
    try {
      expect(saveProgramAs("blinker").ok).toBe(false);
    } finally {
      spy.mockRestore();
    }
    expect(editor().fileName).toBeNull();
  });
});

describe("opening a saved program", () => {
  it("puts a BASIC program in the BASIC buffer and shows it", () => {
    setup("assembly");
    saveNamedSource("hello", "10 REM SAVED", MACHINE, "basic");

    expect(openSavedProgram("hello")).toBe("opened");

    expect(editor()).toMatchObject({
      editorMode: "basic",
      basicSource: "10 REM SAVED",
      basicDirty: false,
      // The assembly program is not what was opened, and is left alone.
      source: "; THE ASSEMBLY PROGRAM",
    });
  });

  it("opens one saved before programs had a mode as assembly, and shows that", () => {
    setup("basic");
    localStorage.setItem(savedKey("old"), JSON.stringify({ source: "; SAVED LONG AGO", machineId: MACHINE }));

    expect(openSavedProgram("old")).toBe("opened");

    expect(editor()).toMatchObject({
      editorMode: "assembly",
      source: "; SAVED LONG AGO",
      fileName: "old",
      basicSource: "10 REM THE BASIC PROGRAM",
    });
  });

  it("keeps the machine's BASIC when the program is for the machine already selected", () => {
    // Opening reset the dialect to "not known yet" - which only a machine
    // change fills in again. The Basic button went, and a BASIC build did nothing.
    setup("assembly");
    saveNamedSource("blinker", "; SAVED", MACHINE);

    openSavedProgram("blinker");

    expect(editor().basicDialect).toBe("trs80-level2");
  });

  it("brings a BASIC program's own machine with it, with that machine's assembly program", () => {
    setup("assembly");
    saveSource("c64", "; THE C64'S OWN");
    saveNamedSource("hello", "10 REM FOR THE C64", "c64", "basic");

    openSavedProgram("hello");

    expect(editor()).toMatchObject({
      machineId: "c64",
      editorMode: "basic",
      basicSource: "10 REM FOR THE C64",
      source: "; THE C64'S OWN",
      // Not known until the C64's config has loaded.
      basicDialect: null,
    });
  });

  it("says which of the two it could not do", () => {
    setup("assembly");
    saveNamedSource("alien", "; X", "no-such-machine");

    expect(openSavedProgram("missing")).toBe("not-found");
    expect(openSavedProgram("alien")).toBe("unknown-machine");
    expect(editor().source).toBe("; THE ASSEMBLY PROGRAM");
  });
});

describe("sharing", () => {
  it("links to the BASIC program in BASIC mode", () => {
    setup("basic");

    const shared = decode(shareLink().url);

    expect(shared).toMatchObject({ machineId: MACHINE, mode: "basic", basicSource: "10 REM THE BASIC PROGRAM" });
    // The assembly program was not what the user shared.
    expect(shared.source).toBe("");
  });

  it("links to the assembly program in assembly mode, in the shape every link so far has", () => {
    setup("assembly");

    expect(decode(shareLink().url)).toEqual({
      source: "; THE ASSEMBLY PROGRAM",
      machineId: MACHINE,
      cpu: editor().cpu,
      syntax: editor().syntaxVariant,
    });
  });

  it("opens a BASIC link into the BASIC buffer, shown, and leaves the assembly program alone", () => {
    setup("basic");
    const link = decode(shareLink().url);
    useEditorStore.setState({ editorMode: "assembly", basicSource: "10 REM SOMETHING ELSE" });

    expect(openShare(link)).toBe(true);

    expect(editor()).toMatchObject({
      editorMode: "basic",
      basicSource: "10 REM THE BASIC PROGRAM",
      source: "; THE ASSEMBLY PROGRAM",
      basicDialect: "trs80-level2",
    });
  });

  it("opens an assembly link into the assembly buffer and shows it, from BASIC mode too", () => {
    setup("basic");

    expect(openShare({ source: "; SHARED", machineId: MACHINE, cpu: "z80", syntax: "z80-zilog" })).toBe(true);

    expect(editor()).toMatchObject({ editorMode: "assembly", source: "; SHARED", basicSource: "10 REM THE BASIC PROGRAM" });
  });

  it("writes what the link replaces first", () => {
    setup("basic");
    useEditorStore.setState({ basicSource: "10 REM TYPED A MOMENT AGO", basicDirty: true });

    openShare({ source: "", machineId: MACHINE, cpu: "z80", syntax: "z80-zilog", mode: "basic", basicSource: "10 REM SHARED" });

    expect(localStorage.getItem(`retrostack-ide-basic-source:${MACHINE}`)).toBe("10 REM TYPED A MOMENT AGO");
  });
});

describe("downloading", () => {
  it("downloads the BASIC program as .bas in BASIC mode", () => {
    setup("basic");

    expect(programFileName()).toBe(`${MACHINE}.bas`);
    downloadProgram();

    expect(downloadSource).toHaveBeenCalledWith("10 REM THE BASIC PROGRAM", `${MACHINE}.bas`);
  });

  it("downloads the assembly program as .asm in assembly mode", () => {
    setup("assembly");

    downloadProgram();

    expect(downloadSource).toHaveBeenCalledWith("; THE ASSEMBLY PROGRAM", `${MACHINE}.asm`);
  });

  it("offers no binary in BASIC mode: the one in hand is the assembly program's", () => {
    const binary = new Uint8Array([0x3e, 0x01]);
    const built = { success: true, binary, segments: [{ address: 0x4000, bytes: binary }], errors: [] } as unknown as AssemblerResult;
    setup("basic");
    useEditorStore.setState({ assemblyResult: built });

    expect(downloadBuiltBinary()).toBe(false);
    expect(downloadBinary).not.toHaveBeenCalled();

    useEditorStore.setState({ editorMode: "assembly" });
    expect(downloadBuiltBinary()).toBe(true);
    expect(downloadBinary).toHaveBeenCalledWith(built.binary, `${MACHINE}.bin`);
  });

  it("offers none before a build has succeeded", () => {
    setup("assembly");

    expect(downloadBuiltBinary()).toBe(false);
  });

  /*
   * The file was the bytes alone, whatever the machine: a C64 cannot LOAD
   * that, nor a TRS-80's DOS run it. A machine says which file its programs
   * are, and the download is that unless another is asked for.
   */
  it("is the machine's own kind of file, with the address the program loads at", () => {
    const binary = new Uint8Array([0xc3, 0x00, 0x70]);
    const built = { success: true, binary, origin: 0x7000, segments: [{ address: 0x7000, bytes: binary }], errors: [] } as unknown as AssemblerResult;
    setup("assembly");
    useEditorStore.setState({ assemblyResult: built, programFormat: "cmd" });

    expect(downloadBuiltBinary()).toBe(true);

    expect(downloadBinary).toHaveBeenCalledWith(new Uint8Array([0x01, 0x05, 0x00, 0x70, 0xc3, 0x00, 0x70, 0x02, 0x02, 0x00, 0x70]), `${MACHINE}.cmd.bin`);
  });

  it("is another kind when one is asked for, named for it", () => {
    const binary = new Uint8Array([0xc3, 0x00, 0x70]);
    const built = { success: true, binary, origin: 0x7000, segments: [{ address: 0x7000, bytes: binary }], errors: [] } as unknown as AssemblerResult;
    setup("assembly");
    useEditorStore.setState({ assemblyResult: built, programFormat: "cmd" });

    expect(downloadBuiltBinary("hex")).toBe(true);
    expect(downloadBuiltBinary("bin")).toBe(true);

    expect(jest.mocked(downloadBinary).mock.calls.map(([bytes, name]) => [new TextDecoder().decode(bytes).slice(0, 9), name])).toEqual([
      [":03700000", `${MACHINE}.hex`],
      [expect.any(String), `${MACHINE}.bin`],
    ]);
    expect(builtBinaryFile("prg")).toEqual({ bytes: new Uint8Array([0x00, 0x70, 0xc3, 0x00, 0x70]), name: `${MACHINE}.prg`, format: "prg" });
  });
});
