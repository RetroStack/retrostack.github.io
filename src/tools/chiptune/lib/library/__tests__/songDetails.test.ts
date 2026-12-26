/**
 * A song's details, as the library's Edit Metadata and the agent store them.
 *
 * The library searches a song's description, author and tags and filters by
 * the last two, and nothing could set any of them: a song had only what it
 * was imported with.
 */
import { songDetailsFrom } from "../songDetails";

describe("songDetailsFrom", () => {
  it("takes the details without the space around them", () => {
    expect(songDetailsFrom({ name: "  Night Drive ", description: " A slow one. ", author: " Ada ", tags: [" night ", "slow"] })).toEqual({
      name: "Night Drive",
      description: "A slow one.",
      author: "Ada",
      tags: ["night", "slow"],
    });
  });

  it("keeps nothing of a description or an author with nothing in it, so the song has none", () => {
    const details = songDetailsFrom({ description: "   ", author: "" });

    expect(details).toEqual({ description: undefined, author: undefined });
    // Named, so that laid over the song's details they take the old ones away.
    expect(Object.keys(details!)).toEqual(["description", "author"]);
  });

  it("keeps a tag once, however it is written, and no tag with nothing in it", () => {
    expect(songDetailsFrom({ tags: ["Night", "night ", "", "  ", "slow"] })).toEqual({ tags: ["Night", "slow"] });
    expect(songDetailsFrom({ tags: [] })).toEqual({ tags: [] });
  });

  it("changes only what it is given", () => {
    expect(songDetailsFrom({ tags: ["night"] })).toEqual({ tags: ["night"] });
    expect(songDetailsFrom({})).toEqual({});
  });

  it("holds the name to what a song's name may be, and takes none with nothing in it", () => {
    expect(songDetailsFrom({ name: "x".repeat(140) })?.name).toHaveLength(100);
    expect(songDetailsFrom({ name: "   ", tags: ["night"] })).toBeNull();
  });
});
