/**
 * What a song's card offers in its menu, for a song of the user's and for a built-in one.
 */
import { cleanup, render, screen } from "@testing-library/react";
import { choose, handlers, offered } from "@/core/library/lib/__tests__/cardMenuTestKit";
import { toSongListItem } from "@/tools/chiptune/lib/library/listItem";
import { makeMetadata, makeSong, resetTestIds } from "@/tools/chiptune/lib/model/__tests__/fixtures";
import { toSerializedSong } from "@/tools/chiptune/lib/storage/interfaces";
import { SongCard } from "../SongCard";

beforeEach(resetTestIds);

const song = (overrides: { isBuiltIn?: boolean; isPinned?: boolean }) => ({ ...toSongListItem(toSerializedSong(makeSong({ metadata: makeMetadata({ name: "Demo" }) }))), ...overrides });

function menuOf(overrides: { isBuiltIn?: boolean; isPinned?: boolean }, given: Partial<ReturnType<typeof handlers>> = handlers()) {
  render(<SongCard item={song(overrides)} {...given} />);
  const items = offered();
  cleanup();
  return items;
}

describe("a song card's button", () => {
  // A built-in song opens read-only, and its button said "Edit" all the same.
  it("says Open for a built-in song and Edit for one of the user's own", () => {
    render(<SongCard item={song({ isBuiltIn: true })} {...handlers()} />);
    expect(screen.getByRole("button", { name: "Open" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Edit" })).toBeNull();
    cleanup();

    render(<SongCard item={song({ isBuiltIn: false })} {...handlers()} />);
    expect(screen.getByRole("button", { name: "Edit" })).toBeInTheDocument();
  });
});

describe("a song card's menu", () => {
  it("offers everything for a song of the user's own, in this order, and calls opening it Open", () => {
    expect(menuOf({ isBuiltIn: false, isPinned: false })).toEqual([
      { label: "Pin to top" },
      { label: "Open" },
      { label: "Rename" },
      { label: "Edit Metadata" },
      { label: "Export" },
      { label: "Duplicate" },
      { label: "Delete", danger: true },
    ]);
  });

  it("offers to unpin a pinned song", () => {
    expect(menuOf({ isPinned: true })[0]).toEqual({ label: "Unpin" });
  });

  it("leaves out what a built-in song cannot have done to it", () => {
    expect(menuOf({ isBuiltIn: true }).map((item) => item.label)).toEqual(["Pin to top", "Open", "Export", "Duplicate"]);
  });

  it("offers only what it was given a handler for", () => {
    const { onEdit, onDelete } = handlers();

    expect(menuOf({ isBuiltIn: false }, { onEdit, onDelete }).map((item) => item.label)).toEqual(["Open", "Delete"]);
    expect(menuOf({}, {})).toEqual([]);
  });

  it("calls the handler of the item chosen", () => {
    const given = handlers();
    render(<SongCard item={song({ isBuiltIn: false })} {...given} />);

    choose("Open");
    choose("Rename");

    expect(given.onEdit).toHaveBeenCalledTimes(1);
    expect(given.onRename).toHaveBeenCalledTimes(1);
    expect(given.onDelete).not.toHaveBeenCalled();
  });
});
