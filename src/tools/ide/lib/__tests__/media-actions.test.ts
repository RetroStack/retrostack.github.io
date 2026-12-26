/**
 * What the cassette deck and the floppy drives do with a tape or a disk.
 *
 * The two panels and the agent's tools each wrote these out: name the medium
 * in its store, then tell the machine. They act through one place now, and
 * this holds it to the order and the arguments the panels used. A tape is
 * the exception: the machine is asked first, and the deck names what it took.
 */
import { createBlankDisk, diskProblem, downloadDisk, ejectCassette, ejectDisk, loadCassette, loadDisk, readDisk } from "@/tools/ide/lib/media-actions";
import { downloads } from "@/core/lib/__tests__/moduleMocks";
import { blankDisk } from "@/tools/ide/lib/blank-disk";
import { useToastStore } from "@/tools/ide/store/toast-store";
import { useActionsStore } from "@/tools/ide/store/actions-store";
import { useCassetteStore } from "@/tools/ide/store/cassette-store";
import { useDiskStore } from "@/tools/ide/store/disk-store";
import type { WorkerEvent } from "@/tools/ide/lib/core/emulator/worker/protocol";

jest.mock("@/core/lib/download", () => jest.requireActual("@/core/lib/__tests__/moduleMocks").downloadModule());

const BYTES = new Uint8Array([0x55, 0xaa]);
/** A disk a drive takes: one track, read as JV1 or by its content. And one in JV3. */
const DISK = new Uint8Array(10 * 256);
const JV3 = blankDisk("jv3", 35).data;

/** What happened, in order: what the machine was told, and what the store held at that moment. */
let log: string[];

beforeEach(() => {
  log = [];
  useCassetteStore.getState().setFileName(null);
  useDiskStore.getState().reset();
  useActionsStore.setState({
    onCassetteEject: () => log.push(`machine: tape out, deck names ${useCassetteStore.getState().fileName}`),
    onDiskLoad: (drive, data, format) => log.push(`machine: disk in ${drive}, ${data.length} bytes, format "${format}", drive names ${useDiskStore.getState().drives[drive]!.fileName}`),
    onDiskEject: (drive) => log.push(`machine: disk out of ${drive}, drive names ${useDiskStore.getState().drives[drive]!.fileName}`),
  });
});

afterEach(() => {
  useActionsStore.setState({ onCassetteEject: null, onDiskLoad: null, onDiskEject: null, onDiskSave: null });
});

/*
 * A tape was named in the deck, then given to the machine, and nothing waited
 * for the machine to read it: the deck named a tape the machine had refused,
 * and what a reader left out of a tape reached no one. The machine is asked,
 * and the deck shows what it answers.
 */
describe("the cassette deck", () => {
  /** What the machine answers a tape with. */
  let machineSays: WorkerEvent;

  beforeEach(() => {
    machineSays = { type: "cassetteState", mode: "playing", position: 0, length: 5000, clockHz: 1000, warnings: [] };
    useCassetteStore.getState().reset();
    useActionsStore.setState({
      request: (command) => {
        if (command.type === "cassetteLoad") log.push(`machine: tape ${command.filename}, ${command.data.byteLength} bytes, deck names ${useCassetteStore.getState().fileName}`);
        return Promise.resolve(machineSays);
      },
    });
  });

  afterEach(() => useActionsStore.setState({ request: null }));

  it("gives the tape to the machine, and names it in the deck once the machine has read it", async () => {
    await loadCassette("game.cas", BYTES);

    expect(log).toEqual(["machine: tape game.cas, 2 bytes, deck names null"]);
    expect(useCassetteStore.getState()).toMatchObject({ fileName: "game.cas", mode: "playing", length: 5000, clockHz: 1000, warnings: [] });
  });

  it("gives the machine the tape's own bytes, where the tape is part of a larger buffer", async () => {
    const sent: number[][] = [];
    useActionsStore.setState({
      request: (command) => {
        if (command.type === "cassetteLoad") sent.push([...new Uint8Array(command.data)]);
        return Promise.resolve(machineSays);
      },
    });

    await loadCassette("part.cas", new Uint8Array([9, 9, 1, 2, 3, 9]).subarray(2, 5));

    expect(sent).toEqual([[1, 2, 3]]);
  });

  it("keeps what the tape's reader left out of it, for the deck to say", async () => {
    machineSays = { type: "cassetteState", mode: "playing", position: 0, length: 5000, clockHz: 1000, warnings: ["TZX block 4B is not one this reader plays, so the tape is played without it."] };

    await loadCassette("game.tzx", BYTES);

    expect(useCassetteStore.getState().warnings).toEqual(["TZX block 4B is not one this reader plays, so the tape is played without it."]);
  });

  it("leaves the deck as it was when the machine cannot read the tape, and gives the machine's reason", async () => {
    machineSays = { type: "cassetteState", mode: "playing", position: 0, length: 5000, clockHz: 1000, warnings: ["Something was left out."] };
    await loadCassette("first.tzx", BYTES);

    machineSays = { type: "error", message: 'Could not load "broken.tzx": it is cut short.' };
    await expect(loadCassette("broken.tzx", BYTES)).rejects.toThrow('Could not load "broken.tzx": it is cut short.');

    // The first tape is still in the machine's deck.
    expect(useCassetteStore.getState()).toMatchObject({ fileName: "first.tzx", warnings: ["Something was left out."] });
  });

  it("names no tape when no machine is running", async () => {
    useActionsStore.setState({ request: null });

    await expect(loadCassette("game.cas", BYTES)).rejects.toThrow("No machine is running.");

    expect(useCassetteStore.getState().fileName).toBeNull();
  });

  it("takes the tape from the machine, then forgets its name and what was said of it", async () => {
    machineSays = { type: "cassetteState", mode: "playing", position: 0, length: 5000, clockHz: 1000, warnings: ["Something was left out."] };
    await loadCassette("game.cas", BYTES);
    log.length = 0;

    ejectCassette();

    expect(log).toEqual(["machine: tape out, deck names game.cas"]);
    expect(useCassetteStore.getState()).toMatchObject({ fileName: null, warnings: [] });
  });
});

describe("the floppy drives", () => {
  it("names the disk in its drive, then gives it to the machine in the format its name says", () => {
    expect(loadDisk(2, "dos.jv3", JV3)).toBe(true);

    expect(log).toEqual([`machine: disk in 2, ${JV3.length} bytes, format "jv3", drive names dos.jv3`]);
  });

  it("leaves the format to the content for a .dsk, and takes any other name as JV1", () => {
    loadDisk(0, "dos.dsk", DISK);
    loadDisk(1, "dos.bin", DISK);

    expect(log).toEqual(['machine: disk in 0, 2560 bytes, format "", drive names dos.dsk', 'machine: disk in 1, 2560 bytes, format "jv1", drive names dos.bin']);
  });

  it("takes the format given over the one the name says", () => {
    loadDisk(0, "blank-35t.jv1", JV3, "jv3");

    expect(log).toEqual([`machine: disk in 0, ${JV3.length} bytes, format "jv3", drive names blank-35t.jv1`]);
  });

  /*
   * Any file went into a drive: JV1 has no header and takes everything. The
   * drive showed the file's name over a disk of no tracks.
   */
  describe("a file that is no disk", () => {
    it("is refused before the drive is given its name, and the machine is told nothing", () => {
      useToastStore.setState({ toasts: [] });

      expect(loadDisk(0, "notes.txt", BYTES)).toBe(false);

      expect(log).toEqual([]);
      expect(useDiskStore.getState().drives[0]!.fileName).toBeNull();
      expect(useToastStore.getState().toasts.map((toast) => `${toast.type}: ${toast.message}`)).toEqual([
        'error: Could not load "notes.txt": The file holds no tracks, so it is not a disk image. DMK, JV1 and JV3 images are read.',
      ]);
    });

    it("leaves the disk that was in the drive where it is, under its own name", () => {
      loadDisk(0, "dos.jv1", DISK);
      log.length = 0;

      loadDisk(0, "notes.txt", BYTES);

      expect(log).toEqual([]);
      expect(useDiskStore.getState().drives[0]!.fileName).toBe("dos.jv1");
    });

    it("is told apart from a disk without loading either", () => {
      expect(diskProblem("dos.jv1", DISK)).toBeNull();
      expect(diskProblem("notes.txt", BYTES)).toMatch(/^Could not load "notes\.txt": The file holds no tracks/);
      expect(log).toEqual([]);
    });
  });

  it("takes the disk from the machine, then forgets its name", () => {
    loadDisk(1, "dos.jv1", DISK);
    log.length = 0;

    ejectDisk(1);

    expect(log).toEqual(["machine: disk out of 1, drive names dos.jv1"]);
    expect(useDiskStore.getState().drives[1]!.fileName).toBeNull();
  });
});

/*
 * What a program writes to a disk, and every New Disk, was in the machine and
 * nowhere else: there was no way to take a disk out as a file.
 */
describe("a disk taken out as a file", () => {
  const WRITTEN = new Uint8Array([1, 2, 3]);
  beforeEach(() => {
    downloads.length = 0;
    useActionsStore.setState({
      onDiskSave: async (drive) => {
        log.push(`machine: asked for the disk in ${drive}`);
        return WRITTEN;
      },
    });
  });

  it("is the drive's disk as the machine holds it, under the name the drive shows", async () => {
    loadDisk(1, "games.jv1", DISK);
    log.length = 0;

    expect(await readDisk(1)).toEqual({ name: "games.jv1", bytes: WRITTEN });
    expect(log).toEqual(["machine: asked for the disk in 1"]);
  });

  it("is named for its drive where the drive has no name for it", async () => {
    expect(await readDisk(2)).toEqual({ name: "drive2.dsk", bytes: WRITTEN });
  });

  it("is downloaded under that name, with the machine's bytes", async () => {
    loadDisk(0, "dos.jv3", JV3);

    expect(await downloadDisk(0)).toBe(true);

    expect(downloads.map((download) => download.name)).toEqual(["dos.jv3"]);
    expect(new Uint8Array(await downloads[0]!.blob.arrayBuffer())).toEqual(WRITTEN);
  });

  it("says why when the machine has no disk to give, and downloads nothing", async () => {
    useActionsStore.setState({ onDiskSave: () => Promise.reject(new Error("Drive 3 holds no disk.")) });

    expect(await downloadDisk(3)).toBe(false);

    expect(downloads).toEqual([]);
    expect(useToastStore.getState().toasts.at(-1)).toMatchObject({ message: "Could not download the disk in drive 3: Drive 3 holds no disk.", type: "error" });
  });

  it("says so when no machine is there to ask", async () => {
    useActionsStore.setState({ onDiskSave: null });

    await expect(readDisk(0)).rejects.toThrow("No machine is running.");
  });
});

describe("a new blank disk", () => {
  it("goes into the first empty drive, named for its tracks and format", () => {
    useDiskStore.getState().setDrives([{ drive: 0, track: 0, loaded: true, active: false }]);

    expect(createBlankDisk("jv3", 40)).toEqual({ drive: 1, name: "blank-40t.jv3" });

    // 2901 header entries of three bytes and the write-protect byte, then 40 tracks of ten 256-byte sectors.
    expect(log).toEqual([`machine: disk in 1, ${2901 * 3 + 1 + 40 * 10 * 256} bytes, format "jv3", drive names blank-40t.jv3`]);
  });

  it("is not made when every drive holds a disk, and no drive is touched", () => {
    useDiskStore.setState({ drives: [0, 1, 2, 3].map((drive) => ({ drive, track: 0, loaded: true, active: false, fileName: `disk${drive}.dsk` })) });

    expect(createBlankDisk("jv1", 35)).toBeNull();

    expect(log).toEqual([]);
    expect(useDiskStore.getState().drives.map((d) => d.fileName)).toEqual(["disk0.dsk", "disk1.dsk", "disk2.dsk", "disk3.dsk"]);
  });
});
