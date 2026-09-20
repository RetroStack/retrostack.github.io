/**
 * The part key, checked against the corpus's own pinned expectations.
 *
 * Every case below is lifted from tests/test_part_keys.py in the datasheet
 * corpus, which pins norm_part(). This is a mirror of that function, so the
 * test is a mirror of that test: if these drift, the site and the corpus
 * disagree about what a part is called and no cross-reference lines up.
 */
import { partKey, samePart } from "@/resources/catalog/lib/partKey";

describe("partKey", () => {
  it("keeps a single letter that is not a vendor prefix", () => {
    // A leading letter before three characters is the logic family or the type
    // series, not the vendor: F373 is a 74F373 printed without its 74, and
    // V150..V181 are ITT tuner diodes on one catalogue page.
    for (const printed of ["F373", "S373", "F175", "V160", "V181", "Z8", "V96P"]) {
      expect(partKey(printed)).toBe(printed.toUpperCase());
    }
    expect(partKey("Z-80")).toBe("Z80");
  });

  it("folds a multi-letter vendor prefix, which is what the key is for", () => {
    const cases: Array<[string, string]> = [
      ["uA741", "741"],
      ["µA741", "741"],
      ["LM741", "741"],
      ["ITT741", "741"],
      ["SN7400", "7400"],
      ["T7400", "7400"],
      ["N74LS00", "74LS00"],
      ["T74LS166", "74LS166"],
      ["DM74LS166", "74LS166"],
      ["P2764", "2764"],
      ["V53C261", "53C261"],
      ["N8T10", "8T10"],
      ["KS54HCTLS42", "74HCTLS42"],
    ];
    for (const [printed, key] of cases) {
      expect([printed, partKey(printed)]).toEqual([printed, key]);
    }
  });

  it("folds 54-series onto 74-series after the prefix comes off", () => {
    expect(partKey("SN54160")).toBe("74160");
    expect(partKey("54LS00")).toBe("74LS00");
    // ITT5400 and ITT7400 are the same die at two temperature grades.
    expect(partKey("ITT5400")).toBe(partKey("ITT7400"));
  });

  it("tries the longest prefix first", () => {
    // TMS before T, or TMS2716 keys as MS2716.
    expect(partKey("TMS2716")).toBe("2716");
    expect(partKey("MSM27C1024")).toBe("27C1024");
  });

  it("is empty for an empty name, and never matches on empty", () => {
    expect(partKey("")).toBe("");
    expect(samePart("", "")).toBe(false);
    expect(samePart("SN74LS00", "T74LS00")).toBe(true);
    expect(samePart("74LS00", "74LS08")).toBe(false);
  });
});
