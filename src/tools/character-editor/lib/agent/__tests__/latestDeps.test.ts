/**
 * An import awaits its file before it saves. What the page held when the
 * call began (its save, its name check, its router) may have been replaced by
 * then, so a binding hands the importer these as they are when each is used.
 */
import { latestDeps, type ImportDeps } from "../imports";
import type { CharacterSet } from "@/tools/character-editor/lib/types";

const page = (label: string, log: string[]): ImportDeps => ({
  save: async (set) => {
    log.push(`${label} saved ${set.metadata.name}`);
    return `${label}-id`;
  },
  nameExists: async (name) => {
    log.push(`${label} checked ${name}`);
    return label === "second";
  },
  push: (href) => log.push(`${label} went to ${href}`),
});

const SET = { metadata: { name: "Font" } } as CharacterSet;

describe("latestDeps", () => {
  it("uses what the page holds at the moment of use, not at the moment it was made", async () => {
    const log: string[] = [];
    const latest = { current: page("first", log) };
    const deps = latestDeps(latest);

    // The call has begun; the page renders again before the file is read.
    latest.current = page("second", log);

    expect(await deps.nameExists("Font")).toBe(true);
    expect(await deps.save(SET)).toBe("second-id");
    deps.push("/tools/character-rom-editor/edit?id=second-id");

    expect(log).toEqual(["second checked Font", "second saved Font", "second went to /tools/character-rom-editor/edit?id=second-id"]);
  });

  it("is the page's own functions while nothing has changed", async () => {
    const log: string[] = [];
    const deps = latestDeps({ current: page("first", log) });

    expect(await deps.nameExists("Font")).toBe(false);
    expect(await deps.save(SET)).toBe("first-id");
  });
});
