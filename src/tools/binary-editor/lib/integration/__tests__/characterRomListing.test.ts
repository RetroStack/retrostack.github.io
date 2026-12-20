/**
 * The binary editor's character-ROM cross-listing, against the real storage.
 *
 * The existing `useBinaryLibrary` tests mock the character editor's storage
 * module wholesale, which is exactly why a change to that storage could empty
 * this listing without a single test failing. This one runs the real thing over
 * an in-memory filesystem.
 *
 * Two regressions it exists to catch, both from the move to the filesystem:
 *
 * 1. The adapter calls `getAll` and never calls `initialize`. A storage that
 *    required an explicit open threw, and the user saw no character ROMs.
 * 2. `getAll` briefly returned metadata-only summaries. Every ROM then listed
 *    as zero bytes with "0 characters", because the size is computed from the
 *    payload.
 */

import { CharacterRomAdapter } from "@/tools/binary-editor/lib/integration/characterRomAdapter";
// The documented cross-tool exception the binary editor already relies on at
// runtime; see `loadDefaultAdapter` in useBinaryLibrary.
// eslint-disable-next-line no-restricted-imports
import { VfsCharacterSetStorage } from "@/tools/character-editor/lib/storage/vfsCharacterSetStorage";
import { createDefaultConfig, type SerializedCharacterSet } from "@/core/lib/rom/types";
import { FileSystem } from "@/core/vfs/lib/FileSystem";
import { MemoryBackend } from "@/core/vfs/lib/MemoryBackend";
import { VfsJournal } from "@/core/vfs/lib/journal";
import { createMemoryStorage } from "@/core/lib/storage/interfaces";

/** Eight characters of 8x8, so the size and the count are both checkable. */
const ROM_BYTES = 64;

function characterSet(name: string): SerializedCharacterSet {
  return {
    metadata: {
      id: "",
      name,
      description: "",
      source: "",
      manufacturer: "Commodore",
      system: "PET",
      chip: "",
      locale: "",
      createdAt: 0,
      updatedAt: 0,
      isBuiltIn: false,
    },
    config: { ...createDefaultConfig(), width: 8, height: 8 },
    binaryData: Buffer.alloc(ROM_BYTES, 0xaa).toString("base64"),
  };
}

async function withSets(names: string[]) {
  const fs = new FileSystem(new MemoryBackend(), {
    journal: new VfsJournal(createMemoryStorage()),
  });
  await fs.initialize();

  const seeder = new VfsCharacterSetStorage(fs);
  for (const name of names) await seeder.save(characterSet(name));

  // Deliberately *not* initialised: this is how the binary editor gets one.
  const storage = new VfsCharacterSetStorage(fs);
  return new CharacterRomAdapter({
    getAll: () => storage.getAll(),
    getById: (id) => storage.getById(id),
    save: (set) => storage.save(set),
  });
}

describe("the binary editor's character ROM listing", () => {
  it("lists the character sets without anyone having called initialize", async () => {
    const adapter = await withSets(["PET", "VIC"]);

    const documents = await adapter.getAllAsSerializedBinaryDocuments();

    expect(documents.map((one) => one.metadata.name).sort()).toEqual(["PET", "VIC"]);
  });

  it("reports each ROM's real size, not zero", async () => {
    const adapter = await withSets(["PET"]);

    const [document] = await adapter.getAllAsSerializedBinaryDocuments();

    expect(document.metadata.fileSize).toBe(ROM_BYTES);
  });

  it("describes how many characters are in it", async () => {
    const adapter = await withSets(["PET"]);

    const [document] = await adapter.getAllAsSerializedBinaryDocuments();

    expect(document.metadata.description).toContain("8 characters");
  });

  it("carries the bytes, which the card renders from", async () => {
    const adapter = await withSets(["PET"]);

    const [document] = await adapter.getAllAsSerializedBinaryDocuments();

    expect(document.binaryData).toBe(characterSet("PET").binaryData);
  });

  it("links each document back to the set it came from", async () => {
    const adapter = await withSets(["PET"]);

    const [document] = await adapter.getAllAsSerializedBinaryDocuments();

    expect(document.metadata.id).toBe(`char-${document.metadata.linkedCharacterSetId}`);
    expect(document.metadata.origin).toBe("character-editor");
  });

  it("opens one for editing, bytes and all", async () => {
    const adapter = await withSets(["PET"]);
    const [listed] = await adapter.getAllAsSerializedBinaryDocuments();

    const opened = await adapter.getAsBinaryDocument(listed.metadata.linkedCharacterSetId!);

    expect(opened?.data.length).toBe(ROM_BYTES);
  });

  it("writes an edit back to the character set", async () => {
    const adapter = await withSets(["PET"]);
    const [listed] = await adapter.getAllAsSerializedBinaryDocuments();
    const opened = (await adapter.getAsBinaryDocument(listed.metadata.linkedCharacterSetId!))!;
    opened.data[0] = 0x55;

    await adapter.syncToCharacterSet(opened);

    const [again] = await adapter.getAllAsSerializedBinaryDocuments();
    expect(again.binaryData).not.toBe(listed.binaryData);
  });

  it("lists nothing, rather than failing, when there are no sets", async () => {
    const adapter = await withSets([]);

    expect(await adapter.getAllAsSerializedBinaryDocuments()).toEqual([]);
  });

  describe("writing a ROM's edit back, against the real storage", () => {
    it("stores the edited bytes in the same set, which then reads back from either tool", async () => {
      const adapter = await withSets(["PET", "VIC"]);
      const listed = await adapter.getAllAsSerializedBinaryDocuments();
      const setId = listed.find((one) => one.metadata.name === "PET")!.metadata.linkedCharacterSetId!;
      const rom = (await adapter.getAsBinaryDocument(setId))!;
      const edited = new Uint8Array(rom.data);
      edited[0] = 0x3c;

      expect(await adapter.syncToCharacterSet({ ...rom, data: edited })).toBe(setId);

      // One set per name still, under the id it had, with the new bytes.
      const after = await adapter.getAllAsSerializedBinaryDocuments();
      expect(after.map((one) => one.metadata.name).sort()).toEqual(["PET", "VIC"]);
      const again = (await adapter.getAsBinaryDocument(setId))!;
      expect(again.id).toBe(rom.id);
      expect([again.data[0], again.data[1], again.data.length]).toEqual([0x3c, 0xaa, ROM_BYTES]);
      // The other set is untouched.
      const other = after.find((one) => one.metadata.name === "VIC")!;
      expect(other.binaryData).toBe(characterSet("VIC").binaryData);
    });
  });
});
