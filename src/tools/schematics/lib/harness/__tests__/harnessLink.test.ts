/** @jest-environment node */
import { readFileSync } from "node:fs";
import path from "node:path";
import { boardHref, decodeHarnessLink, HARNESS_BOARDS, MAX_LINK_PARTS, type HarnessLink } from "@/tools/schematics/lib/harness/harnessLink";
import { parseRefList } from "@/tools/schematics/lib/viewer/partMarks";

const DATA = path.join(process.cwd(), "public/data/schematics");

/** The marks of a link that opens a board, as [ref, state] in the link's order. */
function marksOf(link: HarnessLink): [string, string][] {
  if (link.kind !== "board") throw new Error(`expected a board, got ${JSON.stringify(link)}`);
  return [...link.marks];
}

const reasonOf = (search: string) => {
  const link = decodeHarnessLink(search);
  return link.kind === "problem" ? link.reason : `not a problem: ${link.kind}`;
};

describe("the vectors the harness shares (test/test_map_link)", () => {
  it("reads two parts to a character, the odd one's pad ignored", () => {
    expect(marksOf(decodeHarnessLink("?v=1&b=g&p=Z1-3&s=E_"))).toEqual([
      ["Z1", "suspect"],
      ["Z2", "tested-good"],
      ["Z3", "not-reached"],
    ]);
    expect(marksOf(decodeHarnessLink("?v=1&b=k&p=SW1-2.Z4&s=Tv"))).toEqual([
      ["SW1", "not-tested"],
      ["SW2", "partly-tested"],
      ["Z4", "seen-working"],
    ]);
    expect(marksOf(decodeHarnessLink("?v=1&b=i&p=J2.Z1-2&s=xH"))).toEqual([
      ["J2", "by-eye"],
      ["Z1", "undecided"],
      ["Z2", "suspect"],
    ]);
  });
});

describe("decodeHarnessLink", () => {
  it("opens the board in the viewer, its parts marked and the board alone open, as the viewer writes its own address", () => {
    const link = decodeHarnessLink("?v=1&b=g&p=Z1-3&s=E_");
    expect(link).toMatchObject({ kind: "board", board: HARNESS_BOARDS.g });
    expect(link.kind === "board" && link.href).toBe("/tools/schematics/trs80-model-i-g-e1/?mark=suspect%3AZ1&mark=tested-good%3AZ2&mark=not-reached%3AZ3&panes=board");
    expect(boardHref(HARNESS_BOARDS.i!, new Map())).toBe("/tools/schematics/trs80-model-i-expansion-interface-rev-d/?panes=board");
  });

  it("leads a bare link, the harness's Help code, to the user guide, whatever else it carries", () => {
    expect(decodeHarnessLink("")).toEqual({ kind: "guide" });
    expect(decodeHarnessLink("?utm_source=qr")).toEqual({ kind: "guide" });
  });

  it("ignores parameters it does not know", () => {
    expect(decodeHarnessLink("?v=1&b=g&p=Z1&s=A&x=9").kind).toBe("board");
  });

  it("says why a link cannot be read, in one sentence, and names the board where it knows it", () => {
    expect(reasonOf("?b=g&p=Z1&s=A")).toBe("This link has no version, so it cannot be read.");
    expect(reasonOf("?v=one&b=g&p=Z1&s=A")).toBe("This link's version is not a number, so it cannot be read.");
    expect(reasonOf("?v=0&b=g&p=Z1&s=A")).toBe("This link's version is not a number, so it cannot be read.");
    expect(decodeHarnessLink("?v=2&b=k&p=Z1&s=A")).toEqual({
      kind: "problem",
      reason: "This link was made by a newer test harness than this site can read.",
      board: HARNESS_BOARDS.k,
    });
    expect(reasonOf("?v=1&p=Z1&s=A")).toBe("This link names no board.");
    expect(reasonOf("?v=1&b=e&p=Z1&s=A")).toBe("This link names a board this site does not know: e.");
    expect(reasonOf("?v=1&b=toString&p=Z1&s=A")).toBe("This link names a board this site does not know: toString.");
    expect(reasonOf("?v=1&b=g&s=A")).toBe("This link lists no parts.");
    expect(reasonOf("?v=1&b=g&p=Z1.z2&s=A")).toBe("This link's parts cannot be read: z2 is not a part or a run of parts.");
    expect(reasonOf("?v=1&b=g&p=Z1-3.Z2&s=AA")).toBe("This link's parts cannot be read: names Z2 twice.");
    expect(reasonOf(`?v=1&b=g&p=Z1-${MAX_LINK_PARTS + 1}&s=A`)).toBe(`This link lists more than ${MAX_LINK_PARTS} parts.`);
    expect(reasonOf("?v=1&b=g&p=Z1")).toBe("This link holds no states.");
    expect(reasonOf("?v=1&b=g&p=Z1-2&s=A%3D")).toBe("This link holds a character that is not a state: =.");
    expect(reasonOf("?v=1&b=g&p=Z1-59&s=" + "A".repeat(29))).toBe("This link holds states for 58 parts but lists 59.");
    expect(decodeHarnessLink("?v=1&b=g&p=Z1&s=").kind === "problem" && decodeHarnessLink("?v=1&b=g&p=Z1&s=")).toMatchObject({ board: HARNESS_BOARDS.g });
  });

  it("takes exactly 512 parts", () => {
    expect(decodeHarnessLink(`?v=1&b=g&p=Z1-${MAX_LINK_PARTS}&s=${"A".repeat(MAX_LINK_PARTS / 2)}`).kind).toBe("board");
  });
});

describe("the boards a link can name", () => {
  const index = JSON.parse(readFileSync(path.join(DATA, "index.json"), "utf8")) as { projects: { id: string }[] };
  const footprints = (projectId: string) => new Set([...readFileSync(path.join(DATA, projectId, "generated/board.json"), "utf8").matchAll(/"reference":"([^"]+)"/g)].map((m) => m[1]));

  it("are all hosted", () => {
    for (const board of Object.values(HARNESS_BOARDS)) expect(index.projects.map((project) => project.id)).toContain(board.projectId);
  });

  // The harness's tables, as its test_map_link holds them: what each names on each board. A part the
  // committed board lacks would be skipped by the viewer, uncoloured; this fails first.
  it.each([
    ["g", "J4.Q1-6.R50-51.R58.Y1.Z1-76", "Rev G"],
    ["g", "J4.Q1-6.R51.R58.Y1.Z1-76", "Rev G with an interface"],
    ["k", "SW1-65.Z1-4", "the keyboard"],
    ["i", "Q1-3.R19.R26-27.Y1.Z1-51", "the interface beside a Rev G"],
    ["i", "J2.Q1-3.R19.R26-27.Y1.Z1-51", "the interface alone"],
  ])("name only footprints of the committed board: %s %s (%s)", (code, parts) => {
    const list = parseRefList(parts, ".", true);
    expect(list.ok).toBe(true);
    const onBoard = footprints(HARNESS_BOARDS[code]!.projectId);
    expect(list.ok && list.refs.filter((ref) => !onBoard.has(ref))).toEqual([]);
  });
});
