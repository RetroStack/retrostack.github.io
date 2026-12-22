/** @jest-environment jsdom */

/**
 * The id a patterned fill names.
 *
 * A shape's fill is `url(#id)` and the pattern is defined under that id, one
 * set of patterns a colour. The id was built from the colour with
 * `encodeURIComponent`, so `#ff0000` gave `pattern-dots-%23ff0000` on both
 * sides. A browser decodes the fragment of a `url()` before it looks the id
 * up: Chromium and Firefox looked for `pattern-dots-#ff0000`, found nothing
 * and painted no fill (checked in both; WebKit does not decode and painted).
 * An id of letters, digits, `_` and `-` reads the same decoded or not.
 */
import { render } from "@testing-library/react";
import { FillPatternDefs, getFillValue } from "@/tools/logic/components/decorations/FillPatternDefs";
import type { FillPattern } from "@/tools/logic/lib/types";

const PATTERNS: FillPattern[] = ["diagonal-lines", "cross-hatch", "horizontal-lines", "vertical-lines", "dots"];
const idOf = (fill: string) => /^url\(#(.+)\)$/.exec(fill)![1];

describe("the id of a fill pattern", () => {
  it.each(["#ff0000", "#FFF", "rgb(255, 0, 0)", "red", "hsl(0 100% 50% / 0.5)", "var(--retro-cyan)"])("is one a url() finds, for the colour %s", (colour) => {
    const { container } = render(
      <svg>
        <FillPatternDefs colors={[colour]} />
      </svg>,
    );

    for (const pattern of PATTERNS) {
      const id = idOf(getFillValue(pattern, colour)!);
      expect(id).toMatch(/^[A-Za-z][A-Za-z0-9_-]*$/);
      expect(container.querySelector(`pattern[id="${id}"]`)).not.toBeNull();
    }
  });

  it("is a different one for each colour and each pattern", () => {
    const colours = ["#ff0000", "#ff0001", "ff0000", "rgb(255,0,0)", "rgb(255, 0, 0)", "#FF0000"];
    const ids = colours.flatMap((colour) => PATTERNS.map((pattern) => idOf(getFillValue(pattern, colour)!)));

    expect(new Set(ids).size).toBe(colours.length * PATTERNS.length);
  });

  it("is not used for a solid fill, which is the colour itself", () => {
    expect(getFillValue("solid", "#ff0000")).toBe("#ff0000");
    expect(getFillValue(undefined, "#ff0000")).toBe("#ff0000");
    expect(getFillValue("dots", undefined)).toBeUndefined();
  });
});
