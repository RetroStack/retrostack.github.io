/**
 * The arrangement miniature on a library card.
 *
 * jsdom has no layout, so this cannot measure the collapse that made the preview
 * render as an empty box. What it can pin is the cause: the root has to declare
 * a width, because the card hosts it in a `flex justify-center` slot that sizes
 * its child by content, and a lane's only children are absolutely positioned.
 * The visual baselines cover the rendered result.
 */

import { render, screen } from "@testing-library/react";

import { SongPreview } from "@/tools/chiptune/components/library/SongPreview";
import { toSerializedSong } from "@/tools/chiptune/lib/storage/interfaces";
import { audibleSong, twoChipSong } from "@/tools/chiptune/lib/model/__tests__/songFixtures";
import { createSong } from "@/tools/chiptune/lib/model/defaults";
import { resetTestIds } from "@/tools/chiptune/lib/model/__tests__/fixtures";

beforeEach(resetTestIds);

function preview(song = audibleSong()) {
  const { container } = render(<SongPreview song={toSerializedSong(song)} />);
  return container.firstElementChild as HTMLElement;
}

describe("SongPreview", () => {
  it("stretches to its host, so the lanes have a width to lay out against", () => {
    expect(preview().className).toContain("w-full");
  });

  it("stretches in the empty state too", () => {
    render(<SongPreview song={toSerializedSong(createSong("Empty"))} />);

    expect(screen.getByText("No tracks yet").className).toContain("w-full");
  });

  it("draws one lane per track", () => {
    expect(preview(twoChipSong()).children).toHaveLength(2);
  });

  it("gives every clip a block positioned along the song", () => {
    const lane = preview().firstElementChild as HTMLElement;
    const block = lane.firstElementChild as HTMLElement;

    expect(block.style.left).toMatch(/%$/);
    expect(block.style.width).toMatch(/%$/);
  });

  it("is hidden from assistive technology, since the card already names the song", () => {
    expect(preview().getAttribute("aria-hidden")).toBe("true");
  });
});
