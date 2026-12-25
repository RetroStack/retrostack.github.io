/**
 * Fetching and filtering the corpus index.
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import {
  DATABOOK_COUNT,
  INDEX_URL,
  citeDatabook,
  filterParts,
  loadIndex,
  loadShard,
  resetCorpusCache,
  shardUrl,
  type CorpusIndex,
  type CorpusIndexRow,
  type DatabookRow,
} from "@/resources/datasheets/lib/load";

function row(overrides: Partial<CorpusIndexRow> = {}): CorpusIndexRow {
  return {
    key: "2764",
    part: "2764",
    category: "eprom",
    categoryClass: "memory",
    description: "8192 x 8 EPROM, 250 ns",
    pins: [28],
    vendors: ["INTEL", "SEEQ"],
    tier: "single",
    shard: "0a",
    ...overrides,
  };
}

const ok = (body: unknown) => ({ ok: true, json: async () => body });

describe("loading", () => {
  beforeEach(resetCorpusCache);

  it("fetches the index once", async () => {
    const fetcher = jest.fn().mockResolvedValue(ok({ databooks: [], parts: [row()] }));
    await loadIndex(fetcher as unknown as typeof fetch);
    await loadIndex(fetcher as unknown as typeof fetch);
    expect(fetcher).toHaveBeenCalledTimes(1);
    expect(fetcher).toHaveBeenCalledWith(INDEX_URL);
  });

  it("fetches each shard once, and only the ones asked for", async () => {
    // 7 MB of readings across 64 shards; opening one part must not pull the
    // other 63.
    const fetcher = jest.fn().mockResolvedValue(ok({}));
    await loadShard("0a", fetcher as unknown as typeof fetch);
    await loadShard("0a", fetcher as unknown as typeof fetch);
    await loadShard("1b", fetcher as unknown as typeof fetch);
    expect(fetcher.mock.calls.map((c) => c[0])).toEqual([shardUrl("0a"), shardUrl("1b")]);
  });

  it("lets a retry through after a failure", async () => {
    const failing = jest.fn().mockResolvedValue({ ok: false, status: 503, statusText: "Unavailable" });
    await expect(loadIndex(failing as unknown as typeof fetch)).rejects.toThrow("Could not load /data/corpus/index.json (HTTP 503)");
    const working = jest.fn().mockResolvedValue(ok({ databooks: [], parts: [] }));
    await expect(loadIndex(working as unknown as typeof fetch)).resolves.toEqual({ databooks: [], parts: [] });
  });
});

describe("DATABOOK_COUNT", () => {
  // The page's heading and the route's description say this number; the index is where it comes from.
  it("is the number of databooks in the index that ships", () => {
    const shipped = JSON.parse(readFileSync(path.join(process.cwd(), "public/data/corpus/index.json"), "utf8")) as CorpusIndex;

    expect(DATABOOK_COUNT).toBe(shipped.databooks.length);
  });
});

describe("filterParts", () => {
  const rows = [
    row(),
    row({
      key: "74LS00",
      part: "74LS00",
      category: "gate",
      categoryClass: "logic",
      description: "Quad 2-input NAND gate, 74LS",
      pins: [14],
      vendors: ["SGS-THOMSON"],
    }),
    row({
      key: "6116",
      part: "6116",
      category: "sram",
      description: "2048 x 8 static RAM",
      pins: [24],
      vendors: ["HITACHI"],
    }),
  ];

  it("matches part numbers, descriptions and vendors", () => {
    expect(filterParts(rows, { query: "6116" }).rows.map((r) => r.key)).toEqual(["6116"]);
    expect(filterParts(rows, { query: "NAND" }).rows.map((r) => r.key)).toEqual(["74LS00"]);
    expect(filterParts(rows, { query: "hitachi" }).rows.map((r) => r.key)).toEqual(["6116"]);
  });

  it("narrows by kind and by package", () => {
    expect(filterParts(rows, { categoryClass: "logic" }).rows.map((r) => r.key)).toEqual(["74LS00"]);
    expect(filterParts(rows, { pinCount: 24 }).rows.map((r) => r.key)).toEqual(["6116"]);
  });

  it("stops at the limit rather than rendering the whole corpus, and still counts every match", () => {
    // The count used to be whatever the limit let through, so a list cut short read as a short list.
    expect(filterParts(rows, {}, 2)).toEqual({ rows: rows.slice(0, 2), total: 3 });
    expect(filterParts(rows, { query: "6116" }, 2)).toMatchObject({ total: 1 });
  });
});

describe("citeDatabook", () => {
  const book: DatabookRow = {
    id: "1991_SGS-THOMSON_Low_Power",
    title: "SGS-THOMSON Low Power",
    publisher: "SGS-THOMSON",
    year: 1991,
    devices: 10,
  };

  it("does not say the publisher twice when the title already does", () => {
    expect(citeDatabook(book, book.id)).toBe("SGS-THOMSON Low Power (1991)");
  });

  it("names the publisher when the title does not, and copes with no year", () => {
    // Three of the 74 books carry no year, including the largest.
    const ti: DatabookRow = { id: "TI", title: "TI", publisher: "TEXAS INSTRUMENTS", devices: 312 };
    expect(citeDatabook(ti, ti.id)).toBe("TEXAS INSTRUMENTS TI");
  });

  it("falls back to the folder name for a book it does not know", () => {
    expect(citeDatabook(undefined, "1984_Mostek")).toBe("1984_Mostek");
  });
});
