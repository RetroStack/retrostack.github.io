/** @jest-environment node */
import type { Rgba } from "@/tools/schematics/lib/kicad/common/KicadTypes";
import { brightened, darkened, desaturate, mix, toCss, withAlpha } from "@/tools/schematics/lib/render/core/color";

// KiCad Default theme F.Cu colour.
const F_CU: Rgba = [200, 52, 52, 1];

describe("KiCad colour maths", () => {
  it("brightens a highlighted net halfway to white (highlight_factor 0.5)", () => {
    expect(brightened(F_CU, 0.5)).toEqual([227.5, 153.5, 153.5, 1]);
  });

  it("darkens everything else by half", () => {
    expect(darkened(F_CU, 0.5)).toEqual([100, 26, 26, 1]);
  });

  it("mixes towards another colour, keeping the original alpha", () => {
    expect(mix([200, 0, 0, 0.6], [255, 255, 255, 1], 0.5)).toEqual([227.5, 127.5, 127.5, 0.6]);
    expect(mix(F_CU, [0, 0, 0, 1], 1)).toEqual(F_CU);
  });

  it("desaturates to the HSL lightness grey", () => {
    expect(desaturate(F_CU)).toEqual([126, 126, 126, 1]);
  });

  it("replaces alpha and formats CSS colours", () => {
    expect(withAlpha(F_CU, 0.15)).toEqual([200, 52, 52, 0.15]);
    expect(toCss([227.5, 153.5, 153.4, 0.6])).toBe("rgba(228, 154, 153, 0.6)");
  });
});
