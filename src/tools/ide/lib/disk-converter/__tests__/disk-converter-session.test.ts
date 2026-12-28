import { detectAndParse } from "@/tools/ide/lib/disk-converter/convert";
import { convertOpenImage, openDiskImage } from "@/tools/ide/lib/disk-converter/session";
import { useDiskConverterStore } from "@/tools/ide/store/disk-converter-store";

/** A JV1 image whose sectors carry their own index. */
function jv1(tracks = 2): Uint8Array {
  const data = new Uint8Array(tracks * 10 * 256);
  for (let i = 0; i < tracks * 10; i += 1) data.fill((i + 1) & 0xff, i * 256, (i + 1) * 256);
  return data;
}

beforeEach(() => useDiskConverterStore.getState().reset());

describe("opening a disk image", () => {
  it("reads its format and geometry", () => {
    openDiskImage("games.jv1", jv1(3));
    expect(useDiskConverterStore.getState()).toMatchObject({
      inputFileName: "games.jv1",
      inputFileSize: 7680,
      inputFormatId: "jv1",
      inputDiskInfo: { tracks: 3, sectorsPerTrack: 10 },
      parseError: null,
    });
  });

  it("says why a file is not a disk image, and offers no format", () => {
    openDiskImage("prose.jv1", new TextEncoder().encode("this is prose, not a disk image at all"));
    const state = useDiskConverterStore.getState();
    expect(state.inputFormatId).toBeNull();
    expect(state.parseError).toMatch(/.+/);
  });
});

describe("converting the open image", () => {
  it("returns the image in the target format, named after the source", () => {
    openDiskImage("games.jv1", jv1());
    const converted = convertOpenImage("jv3");
    expect(converted?.fileName).toBe("games.jv3");
    const parsed = detectAndParse(converted!.bytes, converted!.fileName);
    if ("error" in parsed) throw new Error(parsed.error);
    expect(parsed.formatId).toBe("jv3");
    expect(parsed.disk.readSector(0, 1)?.[0]).toBe(2);
  });

  it("returns nothing when no image is open", () => {
    expect(convertOpenImage("jv3")).toBeNull();
  });

  /*
   * A failed conversion was written where a file that could not be read is:
   * over the page, as if the disk had not opened. And it stayed there. The
   * next conversion worked, downloaded its file, and the error still stood.
   */
  it("records why a conversion failed as the conversion's error, not as the file's", () => {
    openDiskImage("games.jv1", jv1());

    expect(convertOpenImage("nosuchformat")).toBeNull();

    expect(useDiskConverterStore.getState().convertError).toMatch(/.+/);
    expect(useDiskConverterStore.getState().parseError).toBeNull();
  });

  it("takes a conversion's error back when the next one is tried", () => {
    openDiskImage("games.jv1", jv1());
    convertOpenImage("nosuchformat");

    expect(convertOpenImage("jv3")).not.toBeNull();

    expect(useDiskConverterStore.getState().convertError).toBeNull();
  });

  it("takes it back when another disk is opened, and when the disk is cleared", () => {
    openDiskImage("games.jv1", jv1());
    convertOpenImage("nosuchformat");
    openDiskImage("other.jv1", jv1());
    expect(useDiskConverterStore.getState().convertError).toBeNull();

    convertOpenImage("nosuchformat");
    useDiskConverterStore.getState().reset();
    expect(useDiskConverterStore.getState().convertError).toBeNull();
  });
});
