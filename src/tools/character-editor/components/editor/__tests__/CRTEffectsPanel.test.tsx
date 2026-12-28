/**
 * The CRT effects panel: scanlines and glow for the preview and for an
 * exported sheet. There were two panels, one for each, the same but for the
 * preview's pixel aspect ratio; an export is a still image with square
 * pixels and is not offered one.
 */
import { fireEvent, render, screen } from "@testing-library/react";
import { DEFAULT_CRT_SETTINGS, type CRTSettings } from "@/tools/character-editor/lib/data/crtSettings";
import { CRTEffectsPanel } from "../CRTEffectsPanel";

const open = () => fireEvent.click(screen.getByRole("button", { name: "CRT Effects" }));

/** An export's effects: the four that a still image has. */
const EXPORT_DEFAULTS = {
  scanlines: DEFAULT_CRT_SETTINGS.scanlines,
  scanlinesIntensity: DEFAULT_CRT_SETTINGS.scanlinesIntensity,
  bloom: DEFAULT_CRT_SETTINGS.bloom,
  bloomIntensity: DEFAULT_CRT_SETTINGS.bloomIntensity,
};
type ExportEffects = typeof EXPORT_DEFAULTS;

describe("the CRT effects panel", () => {
  it("is closed until it is asked for", () => {
    render(<CRTEffectsPanel settings={DEFAULT_CRT_SETTINGS} onChange={jest.fn()} />);

    expect(screen.getByRole("button", { name: "CRT Effects" })).toHaveAttribute("aria-expanded", "false");
    expect(screen.queryAllByRole("switch")).toHaveLength(0);

    open();

    expect(screen.getByRole("button", { name: "CRT Effects" })).toHaveAttribute("aria-expanded", "true");
    expect(screen.getAllByRole("switch")).toHaveLength(2);
  });

  it("offers the pixel aspect ratio to a preview, and reports the one chosen", () => {
    const onChange = jest.fn<void, [CRTSettings]>();
    render(<CRTEffectsPanel settings={DEFAULT_CRT_SETTINGS} onChange={onChange} defaultCollapsed={false} />);

    fireEvent.click(screen.getByRole("button", { name: "Select pixel aspect ratio" }));
    fireEvent.click(screen.getByRole("option", { name: /PAL/ }));

    expect(onChange).toHaveBeenCalledWith({ ...DEFAULT_CRT_SETTINGS, pixelAspectRatio: "pal" });
  });

  it("does not offer it to an export, and gives an export its four effects back and nothing more", () => {
    const onChange = jest.fn<void, [ExportEffects]>();
    render(<CRTEffectsPanel showAspectRatio={false} settings={EXPORT_DEFAULTS} onChange={onChange} defaultCollapsed={false} />);

    expect(screen.queryByText("Pixel Aspect Ratio")).toBeNull();

    fireEvent.click(screen.getAllByRole("switch")[0]!);

    expect(onChange).toHaveBeenCalledWith({ scanlines: true, scanlinesIntensity: 50, bloom: true, bloomIntensity: 40 });
    expect(Object.keys(onChange.mock.calls[0]![0])).not.toContain("pixelAspectRatio");
  });

  it("shows an effect's intensity only while the effect is on", () => {
    const { rerender } = render(<CRTEffectsPanel settings={{ ...DEFAULT_CRT_SETTINGS, scanlines: false, bloom: false }} onChange={jest.fn()} defaultCollapsed={false} />);
    expect(document.querySelectorAll('input[type="range"]')).toHaveLength(0);

    rerender(<CRTEffectsPanel settings={{ ...DEFAULT_CRT_SETTINGS, scanlines: true, bloom: true }} onChange={jest.fn()} defaultCollapsed={false} />);
    expect(document.querySelectorAll('input[type="range"]')).toHaveLength(2);
  });

  it("offers Reset for an intensity that is not the default, and resets to the default", () => {
    const onChange = jest.fn<void, [CRTSettings]>();
    const changed: CRTSettings = { ...DEFAULT_CRT_SETTINGS, scanlines: true, scanlinesIntensity: 80, bloom: true };
    render(<CRTEffectsPanel settings={changed} onChange={onChange} defaultCollapsed={false} />);

    // Glow is at its default of 40: only scanlines has something to reset.
    const resets = screen.getAllByRole("button", { name: "Reset" });
    expect(resets).toHaveLength(1);
    fireEvent.click(resets[0]!);

    expect(onChange).toHaveBeenCalledWith({ ...changed, scanlinesIntensity: 50 });
  });
});

// The switches and sliders had text beside them and no name: two switches, and two sliders both called Intensity.
describe("the CRT effects panel's fields, by their labels", () => {
  it("names each switch by the effect it turns on, and each slider by the effect it is the strength of", () => {
    render(<CRTEffectsPanel settings={{ ...DEFAULT_CRT_SETTINGS, scanlines: true, bloom: true, scanlinesIntensity: 40, bloomIntensity: 70 }} onChange={jest.fn()} defaultCollapsed={false} />);

    expect(screen.getByRole("switch", { name: "Scanlines" })).toHaveAttribute("aria-checked", "true");
    expect(screen.getByRole("switch", { name: "Bloom / Glow" })).toHaveAttribute("aria-checked", "true");
    expect(screen.getByRole("slider", { name: "Scanlines intensity" })).toHaveValue("40");
    expect(screen.getByRole("slider", { name: "Bloom intensity" })).toHaveValue("70");
  });

  it("turns an effect on once when its label is clicked", () => {
    const onChange = jest.fn<void, [CRTSettings]>();
    render(<CRTEffectsPanel settings={{ ...DEFAULT_CRT_SETTINGS, scanlines: false }} onChange={onChange} defaultCollapsed={false} />);

    fireEvent.click(screen.getByText("Scanlines"));

    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange.mock.calls[0][0].scanlines).toBe(true);
  });
});
