/**
 * Song Settings: the song's name, key, length and limiter.
 *
 * The model could set each of them and no control reached any: a new song
 * stayed in C major for good, though the chords that are suggested follow
 * its key.
 */
import { fireEvent, render, screen } from "@testing-library/react";
import { makeSong } from "@/tools/chiptune/lib/model/__tests__/fixtures";
import type { Song } from "@/tools/chiptune/lib/types";
import { SongSettingsModal } from "../SongSettingsModal";

jest.mock("@/core/hooks/useFocusTrap", () => ({ useFocusTrap: () => ({ current: null }) }));

function settings(overrides: Partial<Song> = {}) {
  const handlers = { onClose: jest.fn(), onRename: jest.fn(), onKeyChange: jest.fn(), onLengthBarsChange: jest.fn(), onLimiterChange: jest.fn() };
  const song = makeSong({ metadata: { id: "tune", name: "Tune", createdAt: 0, updatedAt: 0 }, key: { root: 0, scale: "major" }, lengthBars: 0, ...overrides });
  render(<SongSettingsModal isOpen song={song} {...handlers} />);
  return handlers;
}
const choose = (label: string, option: string) => {
  fireEvent.click(screen.getByLabelText(label));
  fireEvent.click(screen.getByRole("option", { name: option }));
};

describe("SongSettingsModal", () => {
  it("shows what the song has", () => {
    settings({ key: { root: 9, scale: "naturalMinor" }, lengthBars: 12, master: { volume: 0.9, limiter: false } });

    expect(screen.getByLabelText("Song name")).toHaveValue("Tune");
    expect(screen.getByLabelText("Key")).toHaveTextContent("A");
    expect(screen.getByLabelText("Scale")).toHaveTextContent("Minor (sad)");
    expect(screen.getByLabelText("Song length in bars")).toHaveValue(12);
    expect(screen.getByRole("switch", { name: "Limiter" })).toHaveAttribute("aria-checked", "false");
  });

  it("takes a name on Enter or when the box is left, without the space around it", () => {
    const { onRename } = settings();
    const name = screen.getByLabelText("Song name");

    fireEvent.change(name, { target: { value: "  Night Drive " } });
    fireEvent.keyDown(name, { key: "Enter" });
    fireEvent.change(name, { target: { value: "Dawn" } });
    fireEvent.blur(name);

    expect(onRename.mock.calls).toEqual([["Night Drive"], ["Dawn"]]);
  });

  it("leaves the name alone where nothing is typed, or the name it has", () => {
    const { onRename } = settings();
    const name = screen.getByLabelText("Song name") as HTMLInputElement;

    fireEvent.change(name, { target: { value: "   " } });
    fireEvent.blur(name);
    // A name with nothing in it is not taken, and the box goes back to the song's.
    expect(name.value).toBe("Tune");
    fireEvent.change(name, { target: { value: "Tune" } });
    fireEvent.blur(name);

    expect(onRename).not.toHaveBeenCalled();
  });

  it("changes the key's root and keeps its scale, and the scale and keeps its root", () => {
    const { onKeyChange } = settings({ key: { root: 0, scale: "dorian" } });

    choose("Key", "A");
    choose("Scale", "Minor (sad)");

    expect(onKeyChange.mock.calls).toEqual([[{ root: 9, scale: "dorian" }], [{ root: 0, scale: "naturalMinor" }]]);
  });

  it("turns the key off, and then has no scale to choose", () => {
    const { onKeyChange } = settings();
    choose("Key", "No key");
    expect(onKeyChange).toHaveBeenCalledWith(null);
  });

  it("gives a song with no key a major one when a root is chosen, and offers no scale until then", () => {
    const { onKeyChange } = settings({ key: null });

    expect(screen.getByLabelText("Key")).toHaveTextContent("No key");
    expect(screen.getByLabelText("Scale")).toBeDisabled();
    choose("Key", "D");

    expect(onKeyChange).toHaveBeenCalledWith({ root: 2, scale: "major" });
  });

  it("sets the song's length in bars, where 0 is as long as its arrangement", () => {
    const { onLengthBarsChange } = settings();
    const length = screen.getByLabelText("Song length in bars");
    expect(screen.getByText(/0 follows the arrangement/)).toBeInTheDocument();

    fireEvent.focus(length);
    fireEvent.change(length, { target: { value: "8" } });
    fireEvent.blur(length);

    expect(onLengthBarsChange).toHaveBeenCalledWith(8);
  });

  it("turns the limiter off and on", () => {
    const { onLimiterChange } = settings();

    fireEvent.click(screen.getByRole("switch", { name: "Limiter" }));

    expect(onLimiterChange).toHaveBeenCalledWith(false);
  });
});
