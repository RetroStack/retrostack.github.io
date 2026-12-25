/**
 * A file that is no disk does not mount as one.
 *
 * JV1 has no header, so its format takes anything: that is how a real JV1
 * image is told from nothing at all. It also meant that any file mounted. A
 * page of text went into the drive as a disk of no tracks, and the "unknown
 * disk format" error never fired.
 */
import { createDiskImage } from "@/tools/ide/lib/core/emulator/disk/detect";
import { registerAllPlugins } from "@/tools/ide/lib/core/register-plugins";
import { blankDisk } from "@/tools/ide/lib/blank-disk";

registerAllPlugins();

const TEXT = new TextEncoder().encode("This is a page of notes, and no disk at all. ".repeat(3));

describe("a file with no tracks in it", () => {
  it("is refused, read by its content or as JV1", () => {
    // Read by its content, as a .dsk is; and as JV1, as every name but .jv3 and .dmk is.
    for (const format of ["", "jv1"]) {
      expect(() => createDiskImage(TEXT, format)).toThrow("The file holds no tracks, so it is not a disk image. DMK, JV1 and JV3 images are read.");
    }
  });

  it("is refused when it is empty", () => {
    expect(() => createDiskImage(new Uint8Array(0), "jv1")).toThrow(/holds no tracks/);
  });
});

describe("a real image", () => {
  it("still mounts, a headerless JV1 among them", () => {
    expect(createDiskImage(blankDisk("jv1", 35).data, "jv1").tracks).toBe(35);
    expect(createDiskImage(blankDisk("jv1", 35).data, "").tracks).toBe(35);
    expect(createDiskImage(blankDisk("jv3", 40).data, "jv3").tracks).toBe(40);
  });

  it("mounts with one track, the least a disk can have", () => {
    expect(createDiskImage(new Uint8Array(10 * 256), "jv1").tracks).toBe(1);
  });
});
