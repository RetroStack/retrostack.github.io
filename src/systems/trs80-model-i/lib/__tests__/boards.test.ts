/** @jest-environment node */
import { readFileSync } from "node:fs";
import path from "node:path";
import { MODEL_I_BOARDS, viewerHref } from "@/systems/trs80-model-i/lib/boards";
import { REVISIONS } from "@/systems/trs80-model-i/lib/revisions";

/** The viewer's committed index, which the route reads to fill the cards. */
const hosted: { id: string; title: string }[] = JSON.parse(
  readFileSync(path.join(process.cwd(), "public/data/schematics/index.json"), "utf8"),
).projects;

const ids = MODEL_I_BOARDS.map((board) => board.projectId);

describe("the Model I boards", () => {
  it("are all projects the viewer hosts, each listed once", () => {
    const hostedIds = new Set(hosted.map((project) => project.id));
    for (const id of ids) expect(hostedIds).toContain(id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("include every board a revision names", () => {
    for (const revision of REVISIONS) for (const id of revision.projectIds) expect(ids).toContain(id);
  });

  it("prefer one build of each main board family, as the central README does", () => {
    const preferred = MODEL_I_BOARDS.filter((board) => board.preferred).map((board) => board.projectId);
    expect(preferred).toEqual(["trs80-model-i-g-e1", "trs80-model-i-jap50-e1"]);
    // The revision section names the same Japanese board.
    const japanese = REVISIONS.find((revision) => revision.projectIds.includes("trs80-model-i-jap50-e1"))!;
    const title = hosted.find((project) => project.id === "trs80-model-i-jap50-e1")!.title;
    expect(title.endsWith(japanese.preferred!)).toBe(true);
  });

  it("open in the viewer at their stable address", () => {
    expect(viewerHref("trs80-model-i-g-e1")).toBe("/tools/schematics/trs80-model-i-g-e1/");
  });
});
