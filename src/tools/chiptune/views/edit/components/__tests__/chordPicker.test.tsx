/**
 * The chord picker as a popover that can be used and left by keyboard.
 *
 * It opened under the lane and stayed until its Close button was found: a
 * press anywhere else left it up, Escape stopped the song instead of closing
 * it, nothing put the focus in it, and when it closed the focus was wherever
 * it had been, or nowhere.
 */
import { useState } from "react";
import { fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ChordLane, ChordRailHeader } from "../ChordLane";
import { DEFAULT_LANE_HEIGHT, type ArrangementScale } from "@/tools/chiptune/lib/arrangementGeometry";
import { makeSong } from "@/tools/chiptune/lib/model/__tests__/fixtures";
import type { ChordEvent, ChordQuality } from "@/tools/chiptune/lib/types";

const SCALE: ArrangementScale = { pixelsPerRow: 4, laneHeight: DEFAULT_LANE_HEIGHT, rowsPerBar: 16 };
const CHORDS: ChordEvent[] = [
  { id: "c1", startRow: 0, lengthRows: 16, root: 0, quality: "major" },
  { id: "c2", startRow: 16, lengthRows: 16, root: 7, quality: "major" },
];

/** The rail's add button and the lane, with the page's state between them. */
function Studio({ onStopped }: { onStopped?: () => void }) {
  const [chords, setChords] = useState(CHORDS);
  const [isAdding, setIsAdding] = useState(false);
  return (
    // Escape is the studio's Stop, heard on the whole page.
    <div onKeyDown={(event) => event.key === "Escape" && onStopped?.()}>
      <ChordRailHeader readOnly={false} isAdding={isAdding} onAddingChange={setIsAdding} />
      <ChordLane
        song={makeSong({ chords })}
        scale={SCALE}
        width={400}
        readOnly={false}
        isAdding={isAdding}
        onAddingChange={setIsAdding}
        onAddChord={(startRow, lengthRows, root, quality) => setChords((now) => [...now, { id: `c${now.length + 1}`, startRow, lengthRows, root, quality }])}
        onChangeChord={(id, root: number, quality: ChordQuality) => setChords((now) => now.map((chord) => (chord.id === id ? { ...chord, root, quality } : chord)))}
        onRemoveChord={() => {}}
        onAuditionChord={() => {}}
      />
      <button>The piano roll</button>
    </div>
  );
}

const picker = () => screen.queryByRole("dialog", { name: "Choose a Chord" });
const addButton = () => screen.getByTitle("Add a chord");
const chord = (name: RegExp) => within(screen.getByTestId("chord-lane")).getAllByRole("button", { name })[0]!;

function mount() {
  const onStopped = jest.fn();
  render(<Studio onStopped={onStopped} />);
  return { user: userEvent.setup(), onStopped };
}

describe("the chord picker", () => {
  it("is a dialog, and takes the focus when it opens", async () => {
    const { user } = mount();
    expect(picker()).toBeNull();

    await user.click(chord(/^C/));

    expect(picker()).not.toBeNull();
    expect(picker()!.contains(document.activeElement)).toBe(true);
  });

  // Any Chord offers twelve roots, and the one whose chords are listed was a color.
  it("says which root the chords listed are built on", async () => {
    const { user } = mount();
    await user.click(chord(/^C/));
    const any = within(picker()!).queryByRole("button", { name: "Any chord" });
    if (any) await user.click(any);

    const roots = within(within(picker()!).getByRole("group", { name: "Root" })).getAllByRole("button");
    const chosen = () => roots.filter((root) => root.getAttribute("aria-pressed") === "true").map((root) => root.textContent);
    expect(roots).toHaveLength(12);
    expect(chosen()).toEqual(["C"]);

    await user.click(roots[2]!);
    expect(chosen()).toEqual([roots[2]!.textContent]);
  });

  it("closes on Escape from inside, without stopping the song, and gives the focus back to the chord", async () => {
    const { user, onStopped } = mount();
    await user.click(chord(/^C/));

    await user.keyboard("{Escape}");

    expect(picker()).toBeNull();
    expect(onStopped).not.toHaveBeenCalled();
    expect(chord(/^C/)).toHaveFocus();
  });

  it("closes for a press anywhere else", async () => {
    const { user } = mount();
    await user.click(chord(/^C/));

    await user.click(screen.getByRole("button", { name: "The piano roll" }));

    expect(picker()).toBeNull();
    // The press took the focus where it landed; it is not pulled back.
    expect(screen.getByRole("button", { name: "The piano roll" })).toHaveFocus();
  });

  it("still closes when the chord that opened it is pressed again", async () => {
    // Its press is not one from outside: taken for one, the picker closed and the click opened it again.
    const { user } = mount();
    await user.click(chord(/^C/));
    expect(picker()).not.toBeNull();

    await user.click(chord(/^C/));

    expect(picker()).toBeNull();
  });

  it("moves to another chord when that one is pressed", async () => {
    const { user } = mount();
    await user.click(chord(/^C/));

    await user.click(chord(/^G/));

    expect(picker()).not.toBeNull();
    expect(chord(/^G/)).toHaveAttribute("aria-expanded", "true");
    expect(chord(/^C/)).toHaveAttribute("aria-expanded", "false");
  });

  // The lane could be emptied one chord at a time, though the model clears it in one.
  it("clears the lane from the rail, where there is a chord to clear", () => {
    const onClear = jest.fn();
    const { rerender } = render(<ChordRailHeader readOnly={false} isAdding={false} onAddingChange={() => {}} hasChords onClear={onClear} />);

    fireEvent.click(screen.getByRole("button", { name: "Clear All Chords" }));
    expect(onClear).toHaveBeenCalledTimes(1);

    rerender(<ChordRailHeader readOnly={false} isAdding={false} onAddingChange={() => {}} hasChords={false} onClear={onClear} />);
    expect(screen.queryByRole("button", { name: "Clear All Chords" })).toBeNull();
    rerender(<ChordRailHeader readOnly isAdding={false} onAddingChange={() => {}} hasChords onClear={onClear} />);
    expect(screen.queryByRole("button", { name: "Clear All Chords" })).toBeNull();
  });

  it("opens and closes from the rail's add button", async () => {
    const { user } = mount();

    await user.click(addButton());
    expect(picker()).not.toBeNull();
    expect(addButton()).toHaveAttribute("aria-expanded", "true");

    await user.click(addButton());
    expect(picker()).toBeNull();
  });

  it("gives the focus back to the add button once a chord is chosen, ready for the next", async () => {
    const { user } = mount();
    await user.click(addButton());

    // A song with no key offers every root and every quality.
    fireEvent.click(within(picker()!).getByRole("button", { name: "F" }));
    fireEvent.click(within(picker()!).getByRole("button", { name: "Fm" }));

    expect(picker()).toBeNull();
    expect(within(screen.getByTestId("chord-lane")).getByRole("button", { name: /^Fm/ })).toBeInTheDocument();
    expect(addButton()).toHaveFocus();
  });

  it("gives the focus back from its Close button", async () => {
    const { user } = mount();
    await user.click(chord(/^G/));

    await user.click(within(picker()!).getByRole("button", { name: "Close" }));

    expect(picker()).toBeNull();
    expect(chord(/^G/)).toHaveFocus();
  });
});
