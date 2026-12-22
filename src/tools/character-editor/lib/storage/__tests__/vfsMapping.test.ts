/**
 * The mapping is where a character set stops being a record and becomes a file.
 * Everything the library filters on, and everything the editor needs to reopen
 * a set unchanged, passes through here.
 */

import {
  base64ByteLength,
  base64ToBytes,
  bytesToBase64,
  characterCountFromFacets,
  displayNameOf,
  facetsFor,
  fileNameFor,
  metaFor,
  payloadFor,
  toSerialized,
  toSummary,
} from "../vfsMapping";
import { createDefaultConfig, type SerializedCharacterSet } from "@/core/lib/rom/types";
import type { VfsNode } from "@/core/vfs/lib/types";

function set(overrides: Partial<SerializedCharacterSet["metadata"]> = {}): SerializedCharacterSet {
  return {
    metadata: {
      id: "cs1",
      name: "PET",
      description: "The stock PET generator",
      source: "archive",
      manufacturer: "Commodore",
      system: "PET",
      chip: "901447-10",
      locale: "English",
      createdAt: 1,
      updatedAt: 2,
      isBuiltIn: false,
      ...overrides,
    },
    config: { ...createDefaultConfig(), width: 8, height: 8 },
    // Two characters at 8x8.
    binaryData: bytesToBase64(new Uint8Array(16)),
  };
}

function node(overrides: Partial<VfsNode> = {}): VfsNode {
  return {
    id: "n1",
    parentId: "root",
    kind: "file",
    name: "PET.chr",
    path: "/Character ROMs/PET.chr",
    ext: "chr",
    typeId: "character-rom",
    toolId: "character-editor",
    size: 16,
    createdAt: 100,
    updatedAt: 200,
    readOnly: false,
    locked: false,
    origin: "user",
    builtinKey: "",
    builtinVersion: 0,
    isPinned: false,
    tags: [],
    facets: facetsFor(set()),
    ...overrides,
  };
}

describe("facets", () => {
  it("carries what the library filters on", () => {
    expect(facetsFor(set())).toEqual({
      width: 8,
      height: 8,
      characterCount: 2,
      manufacturer: "Commodore",
      system: "PET",
      chip: "901447-10",
      locale: "English",
      source: "archive",
    });
  });

  it("stays inside the sixteen a node may carry", () => {
    const full = set({ origin: "binary" });
    expect(Object.keys(facetsFor(full)).length).toBeLessThanOrEqual(16);
  });

  it("omits a field the user never filled in, rather than bucketing on empty", () => {
    const facets = facetsFor(set({ manufacturer: "", chip: "" }));

    expect(facets).not.toHaveProperty("manufacturer");
    expect(facets).not.toHaveProperty("chip");
  });

  it("counts the characters, so the library sorts without decoding a ROM", () => {
    const wide = set();
    wide.config = { ...wide.config, width: 8, height: 16 };
    wide.binaryData = bytesToBase64(new Uint8Array(64));

    expect(facetsFor(wide).characterCount).toBe(4);
  });

  it("reports no characters for a config that has no size", () => {
    const broken = set();
    broken.config = { ...broken.config, width: 0, height: 0 };

    expect(facetsFor(broken).characterCount).toBe(0);
  });
});

describe("the payload", () => {
  it("is the ROM itself, so the file downloads as a usable ROM", () => {
    const rom = set();
    rom.binaryData = bytesToBase64(new Uint8Array([1, 2, 255]));

    const payload = payloadFor(rom);

    expect(payload.encoding).toBe("bytes");
    expect([...(payload.data as Uint8Array)]).toEqual([1, 2, 255]);
  });
});

describe("names", () => {
  it("gives a set the tool's extension", () => {
    expect(fileNameFor("PET")).toBe("PET.chr");
  });

  it("does not double an extension the user already typed", () => {
    expect(fileNameFor("PET.chr")).toBe("PET.chr");
  });

  it("accepts the extension in any case", () => {
    expect(fileNameFor("PET.CHR")).toBe("PET.CHR");
  });

  it("replaces what a file name cannot hold, so a name from a share link still saves", () => {
    expect(fileNameFor("a/b\\c\u0001d")).toBe("a-b-c-d.chr");
  });

  it("keeps a very long name inside what the filesystem accepts", () => {
    const name = fileNameFor("x".repeat(400));
    expect(name).toBe(`${"x".repeat(200)}.chr`);
  });

  it("names an unnamed set rather than producing a bare extension", () => {
    expect(fileNameFor("   ")).toBe("Untitled.chr");
  });

  it("shows the name without the extension", () => {
    expect(displayNameOf(node({ name: "PET.chr" }))).toBe("PET");
  });

  it("leaves a name that has no extension alone", () => {
    expect(displayNameOf(node({ name: "PET" }))).toBe("PET");
  });
});

describe("reading a set back", () => {
  it("round-trips everything the editor needs", () => {
    const original = set();
    const stored = node({ facets: facetsFor(original) });

    const restored = toSerialized(
      stored,
      { meta: metaFor(original), notes: [] },
      base64ToBytes(original.binaryData),
    );

    expect(restored.config).toEqual(original.config);
    expect(restored.binaryData).toBe(original.binaryData);
    expect(restored.metadata.manufacturer).toBe("Commodore");
    expect(restored.metadata.description).toBe("The stock PET generator");
  });

  it("takes identity, name and timestamps from the node, not from what was stored", () => {
    const restored = toSerialized(node(), { meta: metaFor(set()), notes: [] }, new Uint8Array());

    expect(restored.metadata.id).toBe("n1");
    expect(restored.metadata.name).toBe("PET");
    expect(restored.metadata.createdAt).toBe(100);
    expect(restored.metadata.updatedAt).toBe(200);
  });

  it("calls bundled content built in", () => {
    const restored = toSerialized(
      node({ readOnly: true, origin: "builtin", builtinVersion: 3 }),
      { meta: {}, notes: [] },
      new Uint8Array(),
    );

    expect(restored.metadata.isBuiltIn).toBe(true);
    expect(restored.metadata.builtInVersion).toBe(3);
  });

  it("omits a built-in version for a set that has none", () => {
    const restored = toSerialized(node(), { meta: {}, notes: [] }, new Uint8Array());
    expect(restored.metadata.builtInVersion).toBeUndefined();
  });

  it("carries the lock a file was given in Files, and says nothing of it otherwise", () => {
    expect(toSummary(node({ locked: true })).metadata.isLocked).toBe(true);
    expect("isLocked" in toSummary(node({ locked: false })).metadata).toBe(false);
    expect(toSerialized(node({ locked: true }), { meta: {}, notes: [] }, new Uint8Array()).metadata.isLocked).toBe(true);
  });

  it("carries the user-owned fields through", () => {
    const restored = toSerialized(
      node({ isPinned: true, tags: ["favourite"] }),
      {
        meta: {},
        notes: [{ id: "n", text: "check row 3", createdAt: 1, updatedAt: 1 }],
      },
      new Uint8Array(),
    );

    expect(restored.metadata.isPinned).toBe(true);
    expect(restored.metadata.tags).toEqual(["favourite"]);
    expect(restored.metadata.notes).toEqual([
      { id: "n", text: "check row 3", createdAt: 1, updatedAt: 1 },
    ]);
  });

  it("keeps copy lineage, which is in meta rather than a facet", () => {
    const copied = set();
    copied.metadata.copiedFromId = "cs0";
    copied.metadata.copiedFromName = "PET (original)";

    const restored = toSerialized(node(), { meta: metaFor(copied), notes: [] }, new Uint8Array());

    expect(restored.metadata.copiedFromId).toBe("cs0");
    expect(restored.metadata.copiedFromName).toBe("PET (original)");
  });

  describe("a file that was not written by this tool", () => {
    it("falls back to a config that can be rendered rather than failing", () => {
      const stray = node({ facets: { width: 8, height: 16 } });

      const restored = toSerialized(stray, { meta: {}, notes: [] }, new Uint8Array(32));

      expect(restored.config.width).toBe(8);
      expect(restored.config.height).toBe(16);
      expect(restored.config.bitDirection).toBe(createDefaultConfig().bitDirection);
    });

    it("falls back to the default size when there are no facets at all", () => {
      const stray = node({ facets: {} });

      const restored = toSerialized(stray, { meta: {}, notes: [] }, new Uint8Array(8));

      expect(restored.config).toEqual(createDefaultConfig());
    });
  });
});

describe("a summary, for a library card", () => {
  it("describes the set without reading its ROM", () => {
    const summary = toSummary(node());

    expect(summary.metadata.name).toBe("PET");
    expect(summary.metadata.manufacturer).toBe("Commodore");
    expect(summary.binaryData).toBe("");
  });

  it("reports the character count from its facet, since the ROM was not read", () => {
    expect(characterCountFromFacets(node().facets)).toBe(2);
  });

  it("reports no characters where nothing recorded them", () => {
    expect(characterCountFromFacets({})).toBe(0);
  });
});

describe("base64", () => {
  it("round-trips bytes", () => {
    const bytes = new Uint8Array([0, 1, 127, 128, 255]);
    expect([...base64ToBytes(bytesToBase64(bytes))]).toEqual([...bytes]);
  });

  it("handles an empty ROM at both ends", () => {
    expect(bytesToBase64(new Uint8Array())).toBe("");
    expect(base64ToBytes("")).toHaveLength(0);
  });

  it("encodes a ROM too large for one call-stack's worth of arguments", () => {
    // `String.fromCharCode(...bytes)` overflows well below this size.
    const large = new Uint8Array(200_000).fill(7);

    const round = base64ToBytes(bytesToBase64(large));

    expect(round).toHaveLength(200_000);
    expect(round[199_999]).toBe(7);
  });

  it("measures a payload without decoding it", () => {
    for (const length of [0, 1, 2, 3, 16, 4096]) {
      expect(base64ByteLength(bytesToBase64(new Uint8Array(length)))).toBe(length);
    }
  });
});
