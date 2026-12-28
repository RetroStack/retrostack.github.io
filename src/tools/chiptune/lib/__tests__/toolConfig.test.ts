/**
 * Where a song opens, and where songs are exported.
 *
 * A song's id went into the address as it stood, at four places that each
 * wrote the address out by hand. Only the agent's navigation wrote it as one
 * value. The four go through these two now, and the agent's goes through
 * them too.
 */
import { chiptunePageHref } from "@/tools/chiptune/lib/agent/navigation";
import { editHref, exportHref } from "@/tools/chiptune/lib/toolConfig";

describe("where a song opens and is exported", () => {
  it("is the editor with the song's id, and the export page with one id or several", () => {
    expect(editHref("song-1")).toBe("/tools/chiptune-studio/edit/?id=song-1");
    expect(exportHref(["song-1"])).toBe("/tools/chiptune-studio/export/?id=song-1");
    expect(exportHref(["a", "b", "c"])).toBe("/tools/chiptune-studio/export/?id=a,b,c");
  });

  it("writes an id into the address as one value, whatever is in it", () => {
    expect(editHref("x&id=y z")).toBe("/tools/chiptune-studio/edit/?id=x%26id%3Dy%20z");
    expect(exportHref(["a&b", "c#d"])).toBe("/tools/chiptune-studio/export/?id=a%26b,c%23d");
    expect(new URL(editHref("x&id=y z"), "https://example.test").searchParams.get("id")).toBe("x&id=y z");
    expect(new URL(exportHref(["a&b", "c#d"]), "https://example.test").searchParams.get("id")).toBe("a&b,c#d");
  });

  it("is where the agent's navigation goes too", () => {
    expect(chiptunePageHref("edit", "x&id=y")).toBe(editHref("x&id=y"));
    expect(chiptunePageHref("export", "a&b,c")).toBe(exportHref(["a&b", "c"]));
  });
});
