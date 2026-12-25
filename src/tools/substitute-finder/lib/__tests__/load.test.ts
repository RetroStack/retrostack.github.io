/**
 * Loading and searching the footprint table.
 */
import {
  findPackages,
  FOOTPRINTS_URL,
  loadFootprints,
  resetFootprints,
  searchRows,
  toCandidate,
  toSocket,
  type FootprintRow,
} from "@/tools/substitute-finder/lib/load";

function row(overrides: Partial<FootprintRow> = {}): FootprintRow {
  return {
    key: "2764",
    part: "2764",
    pins: 28,
    names: "VPP|A12|A7|A6|A5|A4|A3|A2|A1|A0|D0|D1|D2|GND|D3|D4|D5|D6|D7|/CE|A10|/OE|A11|A9|A8|NC|/PGM|VCC",
    category: "eprom",
    categoryClass: "memory",
    description: "8192 x 8 EPROM",
    depth: 8192,
    width: 8,
    tier: "single",
    vendors: "INTEL,SEEQ",
    ...overrides,
  };
}

describe("findPackages", () => {
  const rows = [row(), row({ key: "6506", part: "6506", pins: 28 }), row({ key: "6506", part: "6506", pins: 40 }), row({ key: "TS27C64", part: "TS27C64" })];

  it("finds every package of a part, by its name whatever the case", () => {
    expect(findPackages(rows, " 6506 ").map((found) => found.pins)).toEqual([28, 40]);
    expect(findPackages(rows, "ts27c64").map((found) => found.part)).toEqual(["TS27C64"]);
  });

  it("finds nothing for a name that is only the start of one", () => {
    // A search would offer these; a part named outright is that part or nothing.
    expect(findPackages(rows, "27")).toEqual([]);
    expect(findPackages(rows, "")).toEqual([]);
  });
});

describe("loadFootprints", () => {
  beforeEach(resetFootprints);

  it("fetches once and reuses the result", async () => {
    const rows = [row()];
    const fetcher = jest.fn().mockResolvedValue({ ok: true, json: async () => rows });
    await loadFootprints(fetcher as unknown as typeof fetch);
    await loadFootprints(fetcher as unknown as typeof fetch);
    expect(fetcher).toHaveBeenCalledTimes(1);
    expect(fetcher).toHaveBeenCalledWith(FOOTPRINTS_URL);
  });

  it("lets a retry through after a failure", async () => {
    // The table is a static file; the usual reason to miss it is being offline,
    // and a cached rejected promise would make that permanent for the session.
    const failing = jest.fn().mockResolvedValue({ ok: false, status: 404, statusText: "Not Found" });
    await expect(loadFootprints(failing as unknown as typeof fetch)).rejects.toThrow("Could not load /data/corpus/footprints.json (HTTP 404)");
    const working = jest.fn().mockResolvedValue({ ok: true, json: async () => [row()] });
    await expect(loadFootprints(working as unknown as typeof fetch)).resolves.toHaveLength(1);
  });
});

describe("searchRows", () => {
  const rows = [
    row({ key: "2764", part: "2764" }),
    row({ key: "27640", part: "27640" }),
    row({ key: "6116", part: "6116", pins: 24, description: "2048 x 8 static RAM", depth: 2048 }),
  ];

  it("puts an exact part number first, then prefixes", () => {
    expect(searchRows(rows, "2764").map((r) => r.part)).toEqual(["2764", "27640"]);
  });

  it("falls back to the description", () => {
    expect(searchRows(rows, "static RAM").map((r) => r.part)).toEqual(["6116"]);
  });

  it("says nothing until there is something to go on", () => {
    expect(searchRows(rows, "2")).toEqual([]);
    expect(searchRows(rows, " ")).toEqual([]);
  });
});

describe("row conversion", () => {
  it("splits the joined pin names back out", () => {
    const candidate = toCandidate(row());
    expect(candidate.names).toHaveLength(28);
    expect(candidate.names[0]).toBe("VPP");
    expect(candidate.names[27]).toBe("VCC");
    expect(candidate).toMatchObject({ pinCount: 28, memDepth: 8192, memWidthBits: 8 });
  });

  it("leaves absent fields absent rather than undefined-valued", () => {
    const candidate = toCandidate(row({ description: undefined, code: undefined, depth: undefined }));
    expect("description" in candidate).toBe(false);
    expect("functionCode" in candidate).toBe(false);
    expect("memDepth" in candidate).toBe(false);
  });

  it("makes a socket that keeps what decides function", () => {
    expect(toSocket(row({ code: "00" }))).toMatchObject({ functionCode: "00", category: "eprom", pinCount: 28 });
  });
});
