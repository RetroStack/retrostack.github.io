/**
 * Where a new file goes, from a path: the answers a Save As dialog gives,
 * for a caller that has no dialog.
 */
import { VfsError } from "@/core/vfs/lib/errors";
import type { FileSystem } from "@/core/vfs/lib/FileSystem";
import { createMemoryFileSystem } from "@/core/vfs/lib/instance";
import { newFileTarget } from "../newFileTarget";

let fs: FileSystem;

beforeEach(async () => {
  fs = await createMemoryFileSystem();
  await fs.ensureFolder("/GAL");
  await fs.writeFile("/GAL/taken.pld", { encoding: "text", data: "somebody's design" }, { typeId: "gal-source" });
});

const refusal = (path: string, typeId = "gal-source") => {
  try {
    newFileTarget(fs, path, typeId);
  } catch (error) {
    expect(error).toBeInstanceOf(VfsError);
    return [(error as VfsError).code, (error as VfsError).message];
  }
  return null;
};

describe("newFileTarget", () => {
  it("gives the folder, the name and the type of a file that can be made", () => {
    expect(newFileTarget(fs, "/GAL/decoder.pld", "gal-source")).toEqual({ path: "/GAL/decoder.pld", folder: "/GAL", name: "decoder.pld", typeId: "gal-source", overwrites: false });
  });

  it("adds the type's extension to a name that has none of the type's, and keeps one the type may have", () => {
    expect(newFileTarget(fs, "/GAL/decoder", "gal-source").name).toBe("decoder.pld");
    expect(newFileTarget(fs, "/GAL/decoder.gal", "gal-source").name).toBe("decoder.gal");
    expect(newFileTarget(fs, "/GAL/decoder.txt", "gal-source").name).toBe("decoder.txt.pld");
    // A type whose extension has a dot of its own.
    expect(newFileTarget(fs, "/GAL/adder", "schematic").name).toBe("adder.wgl.json");
    expect(newFileTarget(fs, "/GAL/adder.json", "schematic").name).toBe("adder.json");
  });

  it("never gives a file that is there, under the name as it would be saved", () => {
    expect(refusal("/GAL/taken.pld")).toEqual(["EXISTS", '"/GAL/taken.pld" is already there. Give another name, or open that file and save to it.']);
    expect(refusal("/GAL/taken")?.[0]).toBe("EXISTS");
    // Nor a folder's name.
    expect(refusal("/GAL", "schematic")).toBeNull();
    expect(fs.stat("/GAL.wgl.json")).toBeNull();
  });

  it("makes no folder: one that is not there is said", () => {
    expect(refusal("/No such folder/decoder.pld")).toEqual(["NOT_FOUND", 'There is no folder "/No such folder" in Files.']);
    expect(refusal("/GAL/taken.pld/inside.pld")?.[0]).toBe("NOT_FOUND");
    expect(fs.stat("/No such folder")).toBeNull();
  });

  it("refuses a name a file cannot have, a path that is not absolute, and the root", () => {
    expect(refusal("/GAL/ decoder .pld")?.[0]).toBe("INVALID_NAME");
    expect(refusal("GAL/decoder.pld")?.[0]).toBe("INVALID_PATH");
    expect(refusal("/")?.[0]).toBe("INVALID_PATH");
  });
});
