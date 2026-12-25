/**
 * "Why can't I hear this?" in the Issues panel.
 *
 * The answer stayed on the panel after the selection it was about had moved
 * on, and after the panel had been closed and opened again: an explanation of
 * one track's silence under another track's name. It did not say which track
 * it was about either, and several of its answers ("…including this one") do
 * not name one.
 */
import { fireEvent, render, screen } from "@testing-library/react";
import { IssuesPanel } from "../IssuesPanel";
import { twoChipSong } from "@/tools/chiptune/lib/model/__tests__/songFixtures";

jest.mock("@/core/hooks/useFocusTrap", () => ({ useFocusTrap: () => ({ current: null }) }));

function song() {
  const base = twoChipSong();
  // The first track is muted, so there is something to explain about it.
  return { ...base, tracks: base.tracks.map((track, index) => (index === 0 ? { ...track, muted: true } : track)) };
}

function mount(props: Partial<React.ComponentProps<typeof IssuesPanel>> = {}) {
  const current = song();
  const all = { song: current, isOpen: true, onClose: jest.fn(), selectedTrackId: current.tracks[0].id, selectedClipId: null, onGoTo: jest.fn(), ...props };
  const view = render(<IssuesPanel {...all} />);
  return { ...view, current, rerender: (next: Partial<typeof all>) => view.rerender(<IssuesPanel {...all} {...next} />) };
}

const ask = () => fireEvent.click(screen.getByRole("button", { name: /Why can.t I hear this\?/ }));
/** The answer. The list below it says much the same of a muted track, so it is found by what it is, not by its words. */
const answer = () => screen.queryByRole("status");

describe("the Issues panel's explanation", () => {
  it("says which track it is about", () => {
    const { current } = mount();

    expect(screen.getByText(`About "${current.tracks[0].name}"`)).toBeInTheDocument();
    ask();
    expect(answer()).toHaveTextContent("is muted. Unmute it on the track rail.");
  });

  it("goes when another track is selected, since it was not about that one", () => {
    const { current, rerender } = mount();
    ask();
    expect(answer()).toHaveTextContent("is muted. Unmute it on the track rail.");

    rerender({ selectedTrackId: current.tracks[1].id });

    expect(answer()).toBeNull();
    expect(screen.getByText(`About "${current.tracks[1].name}"`)).toBeInTheDocument();
  });

  it("goes when the panel is closed and opened again", () => {
    const { rerender } = mount();
    ask();

    fireEvent.click(screen.getByRole("button", { name: /close/i }));
    rerender({ isOpen: false });
    rerender({ isOpen: true });

    expect(answer()).toBeNull();
  });
});
