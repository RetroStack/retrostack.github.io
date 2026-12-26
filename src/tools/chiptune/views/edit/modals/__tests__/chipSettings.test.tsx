/**
 * Chip Settings: what a track's chip is and how it is set.
 *
 * The instrument panel says a SID's filter "belongs to the track", and the
 * track had nowhere to set it.
 */
import { fireEvent, render, screen } from "@testing-library/react";
import { AY_CLOCKS } from "@/tools/chiptune/lib/audio/chips/ay";
import { SID_CLOCKS } from "@/tools/chiptune/lib/audio/chips/sid";
import { ayTrack, sidTrack } from "@/tools/chiptune/lib/model/__tests__/songFixtures";
import type { Track } from "@/tools/chiptune/lib/types";
import { ChipSettingsModal } from "../ChipSettingsModal";

jest.mock("@/core/hooks/useFocusTrap", () => ({ useFocusTrap: () => ({ current: null }) }));

function mount(track: Track | null) {
  const handlers = { onClose: jest.fn(), onChange: jest.fn() };
  render(<ChipSettingsModal isOpen track={track} {...handlers} />);
  return handlers;
}
const choose = (label: string, option: string) => {
  fireEvent.click(screen.getByLabelText(label));
  fireEvent.click(screen.getByRole("option", { name: option }));
};
const slide = (label: string, value: number) => fireEvent.change(screen.getByLabelText(label), { target: { value: String(value) } });

describe("ChipSettingsModal on a SID track", () => {
  const track = () => sidTrack({ name: "Bass" });

  it("says whose chip it is and shows what it is set to", () => {
    mount(track());

    expect(screen.getByRole("dialog", { name: "Chip Settings" })).toHaveTextContent("Bass");
    expect(screen.getByLabelText("Model")).toHaveTextContent("6581");
    expect(screen.getByLabelText("Clock")).toHaveTextContent("PAL C64");
    expect(screen.getByLabelText("Filter curve")).toHaveTextContent("6581, average");
    expect(screen.getByLabelText("Cutoff")).toHaveValue("1400");
    expect(screen.getByLabelText("Resonance")).toHaveValue("5");
    expect(screen.getByLabelText("Volume")).toHaveValue("15");
    expect(screen.getByRole("switch", { name: "Low-pass" })).toHaveAttribute("aria-checked", "true");
    expect(screen.getByRole("switch", { name: "Band-pass" })).toHaveAttribute("aria-checked", "false");
    expect(screen.getByRole("switch", { name: "High-pass" })).toHaveAttribute("aria-checked", "false");
  });

  it("sets the filter's cutoff and resonance, and the chip's volume", () => {
    const { onChange } = mount(track());

    slide("Cutoff", 800);
    slide("Resonance", 12);
    slide("Volume", 9);

    expect(onChange.mock.calls).toEqual([[{ filter: { cutoff: 800 } }], [{ filter: { resonance: 12 } }], [{ volume: 9 }]]);
  });

  it("switches each of the filter's three bands by itself", () => {
    const { onChange } = mount(track());

    fireEvent.click(screen.getByRole("switch", { name: "Low-pass" }));
    fireEvent.click(screen.getByRole("switch", { name: "Band-pass" }));
    fireEvent.click(screen.getByRole("switch", { name: "High-pass" }));

    expect(onChange.mock.calls).toEqual([[{ filter: { lowpass: false } }], [{ filter: { bandpass: true } }], [{ filter: { highpass: true } }]]);
  });

  it("chooses the model, the filter's curve and the clock", () => {
    const { onChange } = mount(track());

    choose("Model", "8580");
    choose("Filter curve", "8580, linear");
    choose("Clock", "NTSC C64 (1.022727 MHz)");

    expect(onChange.mock.calls).toEqual([[{ model: "8580" }], [{ filterCharacter: "8580-linear" }], [{ clockHz: SID_CLOCKS.ntsc }]]);
  });

  it("has none of an AY's settings", () => {
    mount(track());

    expect(screen.queryByLabelText("Chip")).toBeNull();
    expect(screen.queryByLabelText("Stereo")).toBeNull();
  });
});

describe("ChipSettingsModal on an AY track", () => {
  const track = () => ayTrack({ name: "Lead" });

  it("shows the chip, its clock and its stereo, and none of a SID's settings", () => {
    mount(track());

    expect(screen.getByRole("dialog", { name: "Chip Settings" })).toHaveTextContent("Lead");
    expect(screen.getByLabelText("Chip")).toHaveTextContent("AY-3-8910");
    expect(screen.getByLabelText("Clock")).toHaveTextContent("ZX Spectrum");
    expect(screen.getByLabelText("Stereo")).toHaveTextContent("Mono");
    expect(screen.queryByLabelText("Cutoff")).toBeNull();
    expect(screen.queryByLabelText("Model")).toBeNull();
  });

  it("chooses the chip, the stereo and a machine's clock", () => {
    const { onChange } = mount(track());

    choose("Chip", "YM2149");
    choose("Stereo", "ACB");
    choose("Clock", "Atari ST (2 MHz)");

    expect(onChange.mock.calls).toEqual([[{ variant: "ym2149" }], [{ stereoMode: "acb" }], [{ clockHz: AY_CLOCKS.atariSt }]]);
  });

  it("takes a clock of no machine as a number of hertz, and shows it as its own choice", () => {
    const { onChange } = mount(ayTrack({ name: "Lead", chipConfig: { kind: "ay", variant: "ay-3-8910", clockHz: 1_500_000, stereoMode: "mono" } }));

    expect(screen.getByLabelText("Clock")).toHaveTextContent("Custom (1.5 MHz)");
    const hertz = screen.getByLabelText("Clock in hertz");
    expect(hertz).toHaveValue(1_500_000);
    fireEvent.focus(hertz);
    fireEvent.change(hertz, { target: { value: "1250000" } });
    fireEvent.blur(hertz);

    expect(onChange).toHaveBeenCalledWith({ clockHz: 1_250_000 });
  });
});

describe("ChipSettingsModal with no track", () => {
  it("shows nothing: the track it was opened for is gone", () => {
    mount(null);

    expect(screen.queryByRole("dialog")).toBeNull();
  });
});
