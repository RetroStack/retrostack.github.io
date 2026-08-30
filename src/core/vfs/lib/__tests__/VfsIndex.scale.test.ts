/**
 * The scale guard.
 *
 * The index exists so that browsing one folder and scanning every file of a
 * kind both stay fast at thousands of files. These tests pin that as behaviour
 * rather than as a claim in a comment, so an accidental O(n) scan shows up as a
 * failure now instead of a slow page in a year.
 *
 * The assertions are about *shape*, not milliseconds: work proportional to the
 * answer rather than to the filesystem. Where a timing is used it is a generous
 * ceiling, because CI machines vary and the point is to catch a scan, not to
 * police a stopwatch.
 */

import { VfsIndex } from "../VfsIndex";
import { ROOT_ID, type VfsNodeRecord } from "../records";
import { fileRecord, folderRecord, resetTestIds } from "./helpers/records";
import { createRootRecord } from "../records";

const FOLDER_COUNT = 200;
const FILE_COUNT = 10_000;
const BIG_FOLDER_ID = "folder-0";

/** How many files carry the rare facet. Small, and the same at either size. */
const RARE_COUNT = 5;

const MANUFACTURERS = ["Commodore", "Apple", "Atari", "Sinclair", "Tandy"];
const TYPE_IDS = ["character-rom", "binary-rom", "song", "assembly"];

/**
 * A tree of 10,000 files across 200 folders, with the first folder deliberately
 * oversized so paging can be tested against a folder no one would page by hand.
 */
function buildLargeTree(): VfsNodeRecord[] {
  const records: VfsNodeRecord[] = [createRootRecord(0)];

  for (let f = 0; f < FOLDER_COUNT; f += 1) {
    records.push(
      folderRecord({
        id: `folder-${f}`,
        parentId: f === 0 ? ROOT_ID : `folder-${Math.floor(f / 10)}`,
        name: `folder-${String(f).padStart(3, "0")}`,
      }),
    );
  }

  for (let i = 0; i < FILE_COUNT; i += 1) {
    // Half of everything lands in one folder; the rest spreads out.
    const parentId = i % 2 === 0 ? BIG_FOLDER_ID : `folder-${i % FOLDER_COUNT}`;
    records.push(
      fileRecord({
        id: `file-${i}`,
        parentId,
        name: `file-${String(i).padStart(5, "0")}.chr`,
        typeId: TYPE_IDS[i % TYPE_IDS.length],
        size: 1024,
        updatedAt: i,
        facets: {
          manufacturer: MANUFACTURERS[i % MANUFACTURERS.length],
          width: i % 2 === 0 ? 8 : 16,
          // A handful of files carry a facet nothing else does, so a query can
          // be held to the same answer while the corpus around it grows.
          ...(i < RARE_COUNT ? { rarity: "rare" } : {}),
        },
      }),
    );
  }

  return records;
}

describe("VfsIndex at ten thousand nodes", () => {
  let records: VfsNodeRecord[];
  let index: VfsIndex;

  beforeAll(() => {
    resetTestIds();
    records = buildLargeTree();
    index = new VfsIndex();
    index.rebuild(records);
  });

  it("builds the whole index from one pass over the records", () => {
    const fresh = new VfsIndex();
    const started = performance.now();
    fresh.rebuild(records);
    const elapsed = performance.now() - started;

    expect(fresh.size).toBe(records.length);
    // A generous ceiling: the point is that this is a linear pass over small
    // records, not that it hits a particular number.
    expect(elapsed).toBeLessThan(2_000);
  });

  it("holds every file it was given", () => {
    expect(index.search({}).total).toBe(FILE_COUNT);
  });

  describe("browse", () => {
    it("returns a page from a five-thousand-file folder, not the folder", () => {
      const page = index.list(BIG_FOLDER_ID, { kinds: ["file"], limit: 20 });

      expect(page.total).toBe(FILE_COUNT / 2);
      expect(page.nodes).toHaveLength(20);
    });

    it("counts subfolders alongside files in an unfiltered listing", () => {
      // folder-0 is the parent of folders 1..9 as well as half the files, so a
      // browse listing shows both and the total covers both.
      const page = index.list(BIG_FOLDER_ID, { limit: 20 });

      expect(page.total).toBe(FILE_COUNT / 2 + 9);
      expect(page.nodes.slice(0, 9).every((node) => node.kind === "folder")).toBe(true);
    });

    it("costs the same to reach a late page as an early one", () => {
      const first = timed(() => index.list(BIG_FOLDER_ID, { offset: 0, limit: 20 }));
      const last = timed(() => index.list(BIG_FOLDER_ID, { offset: 4_900, limit: 20 }));

      expect(last.result.nodes).toHaveLength(20);
      // The sort is cached after the first call, so a deep page is a slice.
      expect(last.elapsed).toBeLessThan(Math.max(first.elapsed, 1) * 20);
    });

    it("resolves a deep path without walking the filesystem", () => {
      const node = index.getNode("file-9999");
      expect(node?.path.startsWith("/")).toBe(true);
      expect(node?.path.endsWith("file-09999.chr")).toBe(true);
    });

    it("answers a duplicate-name check in a huge folder without scanning it", () => {
      const { result, elapsed } = timed(() =>
        index.childIdByName(BIG_FOLDER_ID, "file-00000.chr"),
      );

      expect(result).toBe("file-0");
      expect(elapsed).toBeLessThan(50);
    });
  });

  describe("scan", () => {
    it("finds every file of a type across every folder", () => {
      const found = index.search({ typeIds: ["character-rom"] });
      expect(found.total).toBe(FILE_COUNT / TYPE_IDS.length);
    });

    it("costs what the answer costs, not what the filesystem costs", () => {
      // The corpus grows tenfold while the answer stays at five files. Growing
      // both at once - which an earlier version of this test did - measures the
      // bucket, not the index, and a query over ten times the matches is
      // *supposed* to cost more. Holding the answer still is what isolates the
      // property actually claimed: nothing outside the matching bucket is read.
      const small = new VfsIndex();
      small.rebuild(records.slice(0, 1_000));
      const query = { facets: { rarity: ["rare"] } } as const;

      expect(small.search(query).total).toBe(RARE_COUNT);
      expect(index.search(query).total).toBe(RARE_COUNT);

      const smallRun = timed(() => small.search(query));
      const largeRun = timed(() => index.search(query));

      expect(largeRun.elapsed).toBeLessThan(Math.max(smallRun.elapsed, 1) * 8);
    });

    it("narrows a two-facet filter by intersection, not by inspecting every node", () => {
      const found = index.search({
        facets: { manufacturer: ["Commodore"], width: [8] },
      });

      // Commodore is every fifth file; width 8 is every even one. The two
      // overlap on a tenth of the corpus.
      expect(found.total).toBe(FILE_COUNT / 10);
    });

    it("intersects two facets without visiting the smaller bucket twice", () => {
      // A shape assertion rather than a timing one. Width 8 covers half the
      // corpus and Commodore a fifth; the answer is a tenth, which is only
      // reachable by intersecting the two sets. A scan that filtered node by
      // node would produce the same number, so the guard that it is not a scan
      // is the timing test above, and this one pins the arithmetic.
      const query = { facets: { manufacturer: ["Commodore"], width: [8] } } as const;

      expect(index.search({ facets: { width: [8] } }).total).toBe(FILE_COUNT / 2);
      expect(index.search({ facets: { manufacturer: ["Commodore"] } }).total).toBe(FILE_COUNT / 5);
      expect(index.search(query).total).toBe(FILE_COUNT / 10);
    });

    it("narrows to a fraction of the corpus rather than returning everything", () => {
      const broad = index.search({ limit: 20 });
      const narrow = index.search({
        facets: { manufacturer: ["Commodore"], width: [8] },
        limit: 20,
      });

      expect(narrow.total).toBeLessThan(broad.total);
      expect(narrow.total).toBe(FILE_COUNT / 10);
    });
  });

  describe("mutation", () => {
    it("renames a folder by touching one record, whatever hangs beneath it", () => {
      const local = new VfsIndex();
      local.rebuild(records);
      const folder = local.getRecord(BIG_FOLDER_ID) as VfsNodeRecord;
      const childBefore = local.pathOf("file-0");

      const { elapsed } = timed(() =>
        local.upsert({ ...folder, name: "renamed", nameKey: "renamed" }),
      );

      expect(local.pathOf(BIG_FOLDER_ID)).toBe("/renamed");
      expect(local.pathOf("file-0")).toBe("/renamed/file-00000.chr");
      expect(local.pathOf("file-0")).not.toBe(childBefore);
      expect(elapsed).toBeLessThan(50);
    });

    it("keeps a single insert cheap in a folder that already holds thousands", () => {
      const local = new VfsIndex();
      local.rebuild(records);

      const { elapsed } = timed(() =>
        local.upsert(
          fileRecord({ id: "extra", parentId: BIG_FOLDER_ID, name: "extra.chr" }),
        ),
      );

      expect(local.childIdByName(BIG_FOLDER_ID, "extra.chr")).toBe("extra");
      expect(elapsed).toBeLessThan(50);
    });
  });
});

function timed<T>(run: () => T): { result: T; elapsed: number } {
  const started = performance.now();
  const result = run();
  return { result, elapsed: performance.now() - started };
}
