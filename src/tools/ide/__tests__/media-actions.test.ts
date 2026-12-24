/**
 * What the cassette deck and the floppy drives do with a tape or a disk.
 *
 * The two panels and the agent's tools each wrote these out: name the medium
 * in its store, then tell the machine. They act through one place now, and
 * this holds it to the order and the arguments the panels used.
 */
import { createBlankDisk, ejectCassette, ejectDisk, loadCassette, loadDisk } from "@/tools/ide/lib/media-actions";
import { useActionsStore } from "@/tools/ide/store/actions-store";
import { useCassetteStore } from "@/tools/ide/store/cassette-store";
import { useDiskStore } from "@/tools/ide/store/disk-store";

const BYTES = new Uint8Array([0x55, 0xaa]);

/** What happened, in order: what the machine was told, and what the store held at that moment. */
let log: string[];

beforeEach(() => {
  log = [];
  useCassetteStore.getState().setFileName(null);
  useDiskStore.getState().reset();
  useActionsStore.setState({
    onCassetteLoad: (data, name) => log.push(`machine: tape ${name}, ${data.length} bytes, deck names ${useCassetteStore.getState().fileName}`),
    onCassetteEject: () => log.push(`machine: tape out, deck names ${useCassetteStore.getState().fileName}`),
    onDiskLoad: (drive, data, format) => log.push(`machine: disk in ${drive}, ${data.length} bytes, format "${format}", drive names ${useDiskStore.getState().drives[drive]!.fileName}`),
    onDiskEject: (drive) => log.push(`machine: disk out of ${drive}, drive names ${useDiskStore.getState().drives[drive]!.fileName}`),
  });
});

afterEach(() => {
  useActionsStore.setState({ onCassetteLoad: null, onCassetteEject: null, onDiskLoad: null, onDiskEject: null });
});

describe("the cassette deck", () => {
  it("names the tape, then gives it to the machine", () => {
    loadCassette("game.cas", BYTES);

    expect(log).toEqual(["machine: tape game.cas, 2 bytes, deck names game.cas"]);
  });

  it("takes the tape from the machine, then forgets its name", () => {
    loadCassette("game.cas", BYTES);
    log.length = 0;

    ejectCassette();

    expect(log).toEqual(["machine: tape out, deck names game.cas"]);
    expect(useCassetteStore.getState().fileName).toBeNull();
  });

  it("names the tape even when no machine is listening", () => {
    useActionsStore.setState({ onCassetteLoad: null });

    loadCassette("game.cas", BYTES);

    expect(useCassetteStore.getState().fileName).toBe("game.cas");
  });
});

describe("the floppy drives", () => {
  it("names the disk in its drive, then gives it to the machine in the format its name says", () => {
    loadDisk(2, "dos.jv3", BYTES);

    expect(log).toEqual(['machine: disk in 2, 2 bytes, format "jv3", drive names dos.jv3']);
  });

  it("leaves the format to the content for a .dsk, and takes any other name as JV1", () => {
    loadDisk(0, "dos.dsk", BYTES);
    loadDisk(1, "dos.bin", BYTES);

    expect(log).toEqual(['machine: disk in 0, 2 bytes, format "", drive names dos.dsk', 'machine: disk in 1, 2 bytes, format "jv1", drive names dos.bin']);
  });

  it("takes the format given over the one the name says", () => {
    loadDisk(0, "blank-35t.jv1", BYTES, "jv3");

    expect(log).toEqual(['machine: disk in 0, 2 bytes, format "jv3", drive names blank-35t.jv1']);
  });

  it("takes the disk from the machine, then forgets its name", () => {
    loadDisk(1, "dos.jv1", BYTES);
    log.length = 0;

    ejectDisk(1);

    expect(log).toEqual(["machine: disk out of 1, drive names dos.jv1"]);
    expect(useDiskStore.getState().drives[1]!.fileName).toBeNull();
  });
});

describe("a new blank disk", () => {
  it("goes into the first empty drive, named for its tracks and format", () => {
    useDiskStore.getState().setDrives([{ drive: 0, track: 0, loaded: true }]);

    expect(createBlankDisk("jv3", 40)).toEqual({ drive: 1, name: "blank-40t.jv3" });

    // 2901 header entries of three bytes and the write-protect byte, then 40 tracks of ten 256-byte sectors.
    expect(log).toEqual([`machine: disk in 1, ${2901 * 3 + 1 + 40 * 10 * 256} bytes, format "jv3", drive names blank-40t.jv3`]);
  });

  it("is not made when every drive holds a disk, and no drive is touched", () => {
    useDiskStore.setState({ drives: [0, 1, 2, 3].map((drive) => ({ drive, track: 0, loaded: true, fileName: `disk${drive}.dsk` })) });

    expect(createBlankDisk("jv1", 35)).toBeNull();

    expect(log).toEqual([]);
    expect(useDiskStore.getState().drives.map((d) => d.fileName)).toEqual(["disk0.dsk", "disk1.dsk", "disk2.dsk", "disk3.dsk"]);
  });
});
