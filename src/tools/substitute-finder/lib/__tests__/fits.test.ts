/**
 * Where a fit's part is in the catalogue.
 *
 * The address was a guess, the part's key in lower case, so a substitute the
 * catalogue describes under another address was listed with no way to it.
 */
import type { FootprintRow } from "@/tools/substitute-finder/lib/load";
import type { Fit } from "@/tools/substitute-finder/lib/substitution/search";
import { describeFit } from "../fits";

const socket: FootprintRow = { key: "2716", part: "2716", pins: 24, names: "", category: "eprom", categoryClass: "memory", tier: "single", vendors: "" };

const fit = (key: string): Fit => ({
  candidate: { key, part: key, pinCount: 24, names: [], category: "eprom", categoryClass: "memory" },
  outcome: "drop-in",
  offset: 0,
  matched: 24,
  tieOffs: [],
  reworks: [],
  sameFunction: true,
  needsCarrier: false,
});

describe("a fit's page in the catalogue", () => {
  it("is the entry that describes the part, whatever its address", () => {
    expect(describeFit(fit("M2716"), socket).catalog).toBe("/resources/components/2716");
  });

  it("is the first of them where the catalogue has several, and none where it has none", () => {
    expect(describeFit(fit("51256"), socket).catalog).toBe("/resources/components/51256");
    expect(describeFit(fit("NO-SUCH-PART"), socket).catalog).toBeNull();
  });
});
