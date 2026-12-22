import { VfsIndex } from "../VfsIndex";
import { ROOT_ID, type VfsNodeRecord } from "../records";
import { fileRecord, folderRecord, resetTestIds, rootRecord } from "./helpers/records";

function indexWith(records: VfsNodeRecord[]): VfsIndex {
  const index = new VfsIndex();
  index.rebuild(records);
  return index;
}

describe("VfsIndex", () => {
  beforeEach(resetTestIds);

  describe("paths, derived rather than stored", () => {
    it("puts the root at /", () => {
      const index = indexWith([rootRecord()]);
      expect(index.pathOf(ROOT_ID)).toBe("/");
    });

    it("walks the graph upward to build a nested path", () => {
      const songs = folderRecord({ id: "songs", name: "Songs" });
      const demos = folderRecord({ id: "demos", parentId: "songs", name: "Demos" });
      const song = fileRecord({ id: "s1", parentId: "demos", name: "intro.rsong.json" });
      const index = indexWith([rootRecord(), songs, demos, song]);

      expect(index.pathOf("s1")).toBe("/Songs/Demos/intro.rsong.json");
    });

    it("reports an unreachable node as absent rather than inventing a path", () => {
      // The parent is missing, so the chain never reaches the root.
      const orphan = fileRecord({ id: "orphan", parentId: "gone" });
      const index = indexWith([rootRecord(), orphan]);

      expect(index.pathOf("orphan")).toBeNull();
      expect(index.getNode("orphan")).toBeNull();
    });

    it("survives a cycle without hanging", () => {
      const a = folderRecord({ id: "a", parentId: "b", name: "a" });
      const b = folderRecord({ id: "b", parentId: "a", name: "b" });
      const index = indexWith([rootRecord(), a, b]);

      expect(index.pathOf("a")).toBeNull();
    });

    it("renames a folder with a single upsert and every descendant follows", () => {
      const songs = folderRecord({ id: "songs", name: "Songs" });
      const song = fileRecord({ id: "s1", parentId: "songs", name: "intro.rsong.json" });
      const index = indexWith([rootRecord(), songs, song]);
      expect(index.pathOf("s1")).toBe("/Songs/intro.rsong.json");

      index.upsert({ ...songs, name: "Tunes", nameKey: "tunes" });

      expect(index.pathOf("songs")).toBe("/Tunes");
      expect(index.pathOf("s1")).toBe("/Tunes/intro.rsong.json");
    });

    it("moves a subtree with a single upsert", () => {
      const a = folderRecord({ id: "a", name: "A" });
      const b = folderRecord({ id: "b", name: "B" });
      const child = fileRecord({ id: "c", parentId: "a", name: "x.chr" });
      const index = indexWith([rootRecord(), a, b, child]);

      index.upsert({ ...a, parentId: "b" });

      expect(index.pathOf("c")).toBe("/B/A/x.chr");
    });
  });

  describe("resolution and duplicate names", () => {
    it("resolves a path segment by segment", () => {
      const songs = folderRecord({ id: "songs", name: "Songs" });
      const song = fileRecord({ id: "s1", parentId: "songs", name: "intro.rsong.json" });
      const index = indexWith([rootRecord(), songs, song]);

      expect(index.recordAt("/Songs/intro.rsong.json")?.id).toBe("s1");
      expect(index.recordAt("/")?.id).toBe(ROOT_ID);
      expect(index.recordAt("/Songs/missing")).toBeUndefined();
    });

    it("finds a sibling by name in one lookup, whatever the folder size", () => {
      const songs = folderRecord({ id: "songs", name: "Songs" });
      const song = fileRecord({ id: "s1", parentId: "songs", name: "Intro.rsong.json" });
      const index = indexWith([rootRecord(), songs, song]);

      expect(index.childIdByName("songs", "Intro.rsong.json")).toBe("s1");
    });

    it("treats a name differing only in case as the same name", () => {
      const songs = folderRecord({ id: "songs", name: "Songs" });
      const index = indexWith([rootRecord(), songs]);

      expect(index.childIdByName(ROOT_ID, "songs")).toBe("songs");
      expect(index.childIdByName(ROOT_ID, "SONGS")).toBe("songs");
    });

    it("frees the old name when a node is renamed", () => {
      const songs = folderRecord({ id: "songs", name: "Songs" });
      const index = indexWith([rootRecord(), songs]);

      index.upsert({ ...songs, name: "Tunes", nameKey: "tunes" });

      expect(index.childIdByName(ROOT_ID, "Songs")).toBeUndefined();
      expect(index.childIdByName(ROOT_ID, "Tunes")).toBe("songs");
    });
  });

  describe("descendants and ancestry", () => {
    const a = folderRecord({ id: "a", name: "A" });
    const b = folderRecord({ id: "b", parentId: "a", name: "B" });
    const leaf = fileRecord({ id: "leaf", parentId: "b", name: "x.chr" });

    it("collects a whole subtree, excluding the node itself", () => {
      const index = indexWith([rootRecord(), a, b, leaf]);
      expect(new Set(index.descendantsOf("a"))).toEqual(new Set(["b", "leaf"]));
      expect(index.descendantsOf("leaf")).toEqual([]);
    });

    it("recognises a node as its own ancestor, which is what blocks a move into itself", () => {
      const index = indexWith([rootRecord(), a, b, leaf]);
      expect(index.isAncestorOf("a", "a")).toBe(true);
      expect(index.isAncestorOf("a", "leaf")).toBe(true);
      expect(index.isAncestorOf("b", "a")).toBe(false);
    });
  });

  describe("listing", () => {
    it("puts folders before files, and pinned entries before both", () => {
      const folder = folderRecord({ id: "f", name: "zzz-folder" });
      const plain = fileRecord({ id: "p", name: "aaa.chr" });
      const pinned = fileRecord({ id: "pin", name: "mmm.chr", isPinned: true });
      const index = indexWith([rootRecord(), folder, plain, pinned]);

      const ids = index.list(ROOT_ID).nodes.map((n) => n.id);
      expect(ids).toEqual(["pin", "f", "p"]);
    });

    it("filters to one kind, which is what the folder tree asks for", () => {
      const folder = folderRecord({ id: "f", name: "sub" });
      const file = fileRecord({ id: "p", name: "a.chr" });
      const index = indexWith([rootRecord(), folder, file]);

      const result = index.list(ROOT_ID, { kinds: ["folder"] });
      expect(result.nodes.map((n) => n.id)).toEqual(["f"]);
    });

    it("sorts by a chosen field and direction", () => {
      const older = fileRecord({ id: "old", name: "a.chr", updatedAt: 10 });
      const newer = fileRecord({ id: "new", name: "b.chr", updatedAt: 20 });
      const index = indexWith([rootRecord(), older, newer]);

      const desc = index.list(ROOT_ID, { sort: { field: "updatedAt", direction: "desc" } });
      expect(desc.nodes.map((n) => n.id)).toEqual(["new", "old"]);
    });

    it("sorts by size and by creation time, not only by name", () => {
      const small = fileRecord({ id: "s", name: "b.chr", size: 10, createdAt: 200 });
      const large = fileRecord({ id: "l", name: "a.chr", size: 900, createdAt: 100 });
      const index = indexWith([rootRecord(), small, large]);

      expect(
        index.list(ROOT_ID, { sort: { field: "size", direction: "asc" } }).nodes.map((n) => n.id),
      ).toEqual(["s", "l"]);
      expect(
        index
          .list(ROOT_ID, { sort: { field: "createdAt", direction: "asc" } })
          .nodes.map((n) => n.id),
      ).toEqual(["l", "s"]);
    });

    it("breaks a tie on name, so equal values still order predictably", () => {
      const first = fileRecord({ id: "b", name: "b.chr", size: 100 });
      const second = fileRecord({ id: "a", name: "a.chr", size: 100 });
      const index = indexWith([rootRecord(), first, second]);

      const ids = index.list(ROOT_ID, { sort: { field: "size", direction: "asc" } }).nodes.map(
        (n) => n.id,
      );
      expect(ids).toEqual(["a", "b"]);
    });

    it("pages inside the index and still reports the true total", () => {
      const files = Array.from({ length: 50 }, (_, i) =>
        fileRecord({ id: `f${i}`, name: `file-${String(i).padStart(2, "0")}.chr` }),
      );
      const index = indexWith([rootRecord(), ...files]);

      const page = index.list(ROOT_ID, { offset: 20, limit: 5 });

      expect(page.total).toBe(50);
      expect(page.nodes).toHaveLength(5);
      expect(page.nodes[0].name).toBe("file-20.chr");
    });

    it("reflects a rename without needing a rebuild", () => {
      const file = fileRecord({ id: "f", name: "b.chr" });
      const other = fileRecord({ id: "o", name: "a.chr" });
      const index = indexWith([rootRecord(), file, other]);
      expect(index.list(ROOT_ID).nodes.map((n) => n.id)).toEqual(["o", "f"]);

      index.upsert({ ...file, name: "0.chr", nameKey: "0.chr" });

      expect(index.list(ROOT_ID).nodes.map((n) => n.id)).toEqual(["f", "o"]);
    });
  });

  describe("searching across folders", () => {
    const roms = folderRecord({ id: "roms", name: "Character ROMs" });
    const elsewhere = folderRecord({ id: "misc", name: "Misc" });
    const inFolder = fileRecord({
      id: "in",
      parentId: "roms",
      name: "c64.chr",
      typeId: "character-rom",
      facets: { manufacturer: "Commodore", width: 8 },
    });
    const outside = fileRecord({
      id: "out",
      parentId: "misc",
      name: "apple.rom",
      ext: "rom",
      typeId: "character-rom",
      facets: { manufacturer: "Apple", width: 8 },
    });
    const song = fileRecord({
      id: "song",
      parentId: "misc",
      name: "intro.rsong.json",
      ext: "rsong.json",
      typeId: "song",
    });
    const builtin = fileRecord({
      id: "builtin",
      parentId: "roms",
      name: "stock.chr",
      typeId: "character-rom",
      origin: "builtin",
    });

    function tree(): VfsIndex {
      return indexWith([rootRecord(), roms, elsewhere, inFolder, outside, song, builtin]);
    }

    it("finds every file of a type wherever it lives - the headline requirement", () => {
      const found = tree().search({ typeIds: ["character-rom"] });
      expect(new Set(found.nodes.map((n) => n.id))).toEqual(new Set(["in", "out", "builtin"]));
    });

    it("finds a file whose extension is not its type's usual one", () => {
      // apple.rom is a character generator saved with a ROM extension.
      const found = tree().search({ typeIds: ["character-rom"] });
      expect(found.nodes.map((n) => n.id)).toContain("out");
    });

    it("searches by extension when that is what the user remembers", () => {
      const found = tree().search({ extensions: ["chr"] });
      expect(new Set(found.nodes.map((n) => n.id))).toEqual(new Set(["in", "builtin"]));
    });

    it("accepts an extension in any case", () => {
      expect(tree().search({ extensions: ["CHR"] }).total).toBe(2);
    });

    it("intersects facets rather than unioning them", () => {
      const found = tree().search({
        typeIds: ["character-rom"],
        facets: { manufacturer: ["Commodore"], width: [8] },
      });
      expect(found.nodes.map((n) => n.id)).toEqual(["in"]);
    });

    it("returns nothing when facets cannot all be satisfied", () => {
      const found = tree().search({ facets: { manufacturer: ["Commodore"], width: [16] } });
      expect(found.total).toBe(0);
    });

    it("matches a name case-insensitively, anywhere in it", () => {
      expect(tree().search({ name: "C64" }).nodes.map((n) => n.id)).toEqual(["in"]);
      expect(tree().search({ name: "64" }).nodes.map((n) => n.id)).toEqual(["in"]);
    });

    it("restricts to a subtree when asked", () => {
      const found = tree().search({ typeIds: ["character-rom"], under: "/Character ROMs" });
      expect(new Set(found.nodes.map((n) => n.id))).toEqual(new Set(["in", "builtin"]));
    });

    it("returns nothing for a subtree that does not exist, rather than searching everywhere", () => {
      expect(tree().search({ under: "/Nowhere" })).toEqual({ nodes: [], total: 0 });
    });

    it("hides bundled content on request", () => {
      const found = tree().search({ typeIds: ["character-rom"], includeBuiltIns: false });
      expect(found.nodes.map((n) => n.id)).not.toContain("builtin");
    });

    it("never returns folders, which are not files", () => {
      const found = tree().search({});
      expect(found.nodes.every((node) => node.kind === "file")).toBe(true);
    });

    it("pages and reports the pre-page total", () => {
      const found = tree().search({ typeIds: ["character-rom"], limit: 1 });
      expect(found.total).toBe(3);
      expect(found.nodes).toHaveLength(1);
    });
  });

  describe("keeping derived structures in step", () => {
    it("drops a removed file out of every index it was in", () => {
      const file = fileRecord({ id: "f", facets: { manufacturer: "Commodore" } });
      const index = indexWith([rootRecord(), file]);
      expect(index.search({ typeIds: ["character-rom"] }).total).toBe(1);

      index.remove("f");

      expect(index.search({ typeIds: ["character-rom"] }).total).toBe(0);
      expect(index.search({ extensions: ["chr"] }).total).toBe(0);
      expect(index.search({ facets: { manufacturer: ["Commodore"] } }).total).toBe(0);
      expect(index.childIdByName(ROOT_ID, file.name)).toBeUndefined();
    });

    it("does not leave a stale entry when a file changes type", () => {
      const file = fileRecord({ id: "f", typeId: "character-rom" });
      const index = indexWith([rootRecord(), file]);

      index.upsert({ ...file, typeId: "binary-rom" });

      expect(index.search({ typeIds: ["character-rom"] }).total).toBe(0);
      expect(index.search({ typeIds: ["binary-rom"] }).total).toBe(1);
    });

    it("does not leave a stale entry when facets change", () => {
      const file = fileRecord({ id: "f", facets: { manufacturer: "Commodore" } });
      const index = indexWith([rootRecord(), file]);

      index.upsert({ ...file, facets: { manufacturer: "Apple" } });

      expect(index.search({ facets: { manufacturer: ["Commodore"] } }).total).toBe(0);
      expect(index.search({ facets: { manufacturer: ["Apple"] } }).total).toBe(1);
    });

    it("ignores a remove for a node it does not hold", () => {
      const index = indexWith([rootRecord()]);
      expect(() => index.remove("nothing")).not.toThrow();
    });

    it("reports what is in use, for the browser's filters", () => {
      const index = indexWith([
        rootRecord(),
        fileRecord({ id: "a", ext: "chr", typeId: "character-rom" }),
        fileRecord({ id: "b", ext: "rsong.json", typeId: "song" }),
      ]);

      expect(index.extensionsInUse()).toEqual(["chr", "rsong.json"]);
      expect(index.typeIdsInUse()).toEqual(["character-rom", "song"]);
    });

    it("totals payload bytes and counts, excluding the root", () => {
      const index = indexWith([
        rootRecord(),
        folderRecord({ id: "d", name: "Songs" }),
        fileRecord({ id: "a", size: 100 }),
        fileRecord({ id: "b", size: 250 }),
      ]);

      expect(index.totals()).toEqual({ bytes: 350, files: 2, folders: 1 });
    });

    /*
     * A record whose folder is missing has no path, so no listing shows it and
     * nothing can act on it. Search and the space meter counted it anyway: a
     * total larger than the files returned, and bytes nobody could free.
     */
    describe("a file whose folder is missing", () => {
      const withALostFile = () =>
        indexWith([
          rootRecord(),
          fileRecord({ id: "kept", name: "a.chr", size: 100 }),
          fileRecord({ id: "lost", parentId: "no-such-folder", name: "b.chr", size: 250 }),
        ]);

      it("is not counted by a search, so the total is the files it returns", () => {
        const result = withALostFile().search({ typeIds: ["character-rom"] });

        expect(result.nodes.map((node) => node.id)).toEqual(["kept"]);
        expect(result.total).toBe(1);
      });

      it("is not counted by a search paged past it", () => {
        const result = withALostFile().search({ offset: 1, limit: 10 });

        expect(result).toEqual({ nodes: [], total: 1 });
      });

      it("is not counted in the space the files take", () => {
        expect(withALostFile().totals()).toEqual({ bytes: 100, files: 1, folders: 0 });
      });

      it("is reported, so the filesystem can put it back within reach", () => {
        expect(withALostFile().orphans().map((record) => record.id)).toEqual(["lost"]);
      });

      it("is reported once for a lost folder, not for everything inside it", () => {
        const index = indexWith([
          rootRecord(),
          folderRecord({ id: "lost-folder", parentId: "no-such-folder", name: "Old" }),
          fileRecord({ id: "inside", parentId: "lost-folder", name: "c.chr" }),
        ]);

        expect(index.orphans().map((record) => record.id)).toEqual(["lost-folder"]);
      });
    });

    it("empties completely on clear", () => {
      const index = indexWith([rootRecord(), fileRecord({ id: "a" })]);
      index.clear();

      expect(index.size).toBe(0);
      expect(index.search({}).total).toBe(0);
      expect(index.pathOf("a")).toBeNull();
    });
  });
});
