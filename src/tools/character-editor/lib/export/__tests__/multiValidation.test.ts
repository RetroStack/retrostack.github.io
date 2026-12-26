import {
  isModeAvailable,
  validateBankedOptions,
  validateInterleavedOptions,
  validateLayoutOptions,
  validateMirroredOptions,
  validatePackOptions,
  validatePageAlignedOptions,
  validateRomCount,
  validateSlotOptions,
  validateSplitOptions,
} from "@/tools/character-editor/lib/export/multiValidation";
import {
  LAYOUT_MODE_INFO,
  getDefaultBankedOptions,
  getDefaultInterleavedOptions,
  getDefaultMirroredOptions,
  getDefaultPackOptions,
  getDefaultPageAlignedOptions,
  getDefaultSlotOptions,
  getDefaultSplitOptions,
} from "@/tools/character-editor/lib/export/multiTypes";
import type { RomEntry } from "@/tools/character-editor/lib/export/multi";
import type { LayoutMode } from "@/tools/character-editor/lib/export/multiTypes";
import { createMockCharacters, createMockConfig } from "@/tools/character-editor/lib/__tests__/testUtils";

/**
 * What the export wizard allows, refuses and warns about. This is the layer
 * that stops a user burning a ROM that cannot work - a set too large for its
 * slot, a mirror target below the ROM's own size, an interleave of one ROM -
 * and it had three tests covering ten exported validators.
 *
 * A refusal that does not fire is a bad ROM; a refusal that fires wrongly is a
 * feature the user cannot reach. Both directions are asserted throughout.
 */

const ALL_MODES: LayoutMode[] = [
  "pack",
  "slot",
  "page-aligned",
  "banked",
  "interleaved",
  "mirrored",
  "split",
];

function rom(name: string, size: number): RomEntry {
  return {
    id: `id-${name}`,
    characterSetId: `set-${name}`,
    name,
    characters: createMockCharacters(1, 8, 8),
    config: createMockConfig(),
    size,
    color: "#ff0000",
  };
}

const one = [rom("A", 1024)];
const two = [rom("A", 1024), rom("B", 1024)];

describe("validateRomCount", () => {
  it.each<LayoutMode>(["pack", "slot", "page-aligned", "banked"])(
    "accepts any number of ROMs in %s mode",
    (mode) => {
      expect(validateRomCount(one, mode).valid).toBe(true);
      expect(validateRomCount([...two, rom("C", 1024)], mode).valid).toBe(true);
    }
  );

  it.each<LayoutMode>(ALL_MODES)("refuses an empty selection in %s mode", (mode) => {
    expect(validateRomCount([], mode).valid).toBe(false);
  });

  it("requires two ROMs for interleaving, since one cannot interleave with itself", () => {
    expect(validateRomCount(one, "interleaved").valid).toBe(false);
    expect(validateRomCount(two, "interleaved").valid).toBe(true);
  });

  it.each<LayoutMode>(["mirrored", "split"])(
    "allows exactly one ROM in %s mode and refuses a second",
    (mode) => {
      expect(validateRomCount(one, mode).valid).toBe(true);
      expect(validateRomCount(two, mode).valid).toBe(false);
    }
  );

  it("names the mode and the requirement in its refusal", () => {
    expect(validateRomCount(one, "interleaved").error).toBe(
      "Interleaved mode requires at least 2 ROMs"
    );
    expect(validateRomCount(two, "mirrored").error).toBe(
      "Mirrored mode supports at most 1 ROM"
    );
  });

  it("pluralises the requirement correctly", () => {
    // "at least 1 ROM", not "1 ROMs".
    expect(validateRomCount([], "pack").error).toBe("Pack mode requires at least 1 ROM");
  });
});

describe("validatePackOptions", () => {
  it("accepts anything, because pack mode has no constraints", () => {
    expect(validatePackOptions()).toEqual({ valid: true, error: null, warnings: [] });
    expect(validateLayoutOptions([], { mode: "pack" })).toEqual({ valid: true, error: null, warnings: [] });
  });
});

describe("validateSlotOptions", () => {
  const options = { ...getDefaultSlotOptions(), slotSize: 2048 };

  it("accepts ROMs that fit their slot", () => {
    expect(validateSlotOptions(two, options).valid).toBe(true);
  });

  it("accepts a ROM exactly the size of its slot", () => {
    expect(validateSlotOptions([rom("A", 2048)], options).valid).toBe(true);
  });

  it("refuses a ROM larger than its slot, naming the ROM and both sizes", () => {
    const result = validateSlotOptions([rom("Big", 4096)], options);
    expect(result.valid).toBe(false);
    expect(result.error).toContain("Big");
    expect(result.error).toContain("4 KB");
    expect(result.error).toContain("2 KB");
  });

  it("stops at the first oversized ROM rather than reporting all of them", () => {
    const result = validateSlotOptions([rom("Big", 4096), rom("Bigger", 8192)], options);
    expect(result.error).toContain("Big");
    expect(result.error).not.toContain("Bigger");
  });

  it("warns, but still allows, a slot size that is not a power of two", () => {
    // It will work; it just makes the address decoding awkward.
    const result = validateSlotOptions(one, { ...options, slotSize: 3000 });
    expect(result.valid).toBe(true);
    expect(result.warnings).toContain(
      "Slot size is not a power of 2, which may cause addressing issues"
    );
  });

  it("does not warn about a power-of-two slot size", () => {
    expect(validateSlotOptions(one, options).warnings).toEqual([]);
  });

  it("warns how many slots become filler under MSB addressing", () => {
    const three = [...two, rom("C", 1024)];
    const result = validateSlotOptions(three, { ...options, addressingDirection: "msb" });
    expect(result.warnings).toContain(
      "MSB addressing spreads 3 ROMs over 4 slots; 1 will be filler"
    );
  });

  it("scales the filler warning to wider spreads", () => {
    // Five ROMs need three address bits, so eight slots and three fillers.
    // Carried over from the suite this file replaced, which used exactly this
    // arity; the narrower 3-over-4 case above does not exercise it.
    const five = [0, 1, 2, 3, 4].map((index) => rom(`ROM${index}`, 512));
    const result = validateSlotOptions(five, { ...options, addressingDirection: "msb" });
    expect(result.warnings.join(" ")).toMatch(/5 ROMs.*8 slots.*3 will be filler/);
  });

  it("names inverted addressing rather than MSB when that is the cause", () => {
    const three = [...two, rom("C", 1024)];
    const result = validateSlotOptions(three, { ...options, invertAddressBits: true });
    expect(result.warnings[0]).toContain("Inverted addressing");
  });

  it("does not warn about filler when the slots divide evenly", () => {
    const result = validateSlotOptions(two, { ...options, addressingDirection: "msb" });
    expect(result.warnings).toEqual([]);
  });
});

describe("validatePageAlignedOptions", () => {
  const options = getDefaultPageAlignedOptions();

  it("accepts the default page size", () => {
    expect(validatePageAlignedOptions(one, options).valid).toBe(true);
  });

  it("refuses a page size below one byte", () => {
    expect(validatePageAlignedOptions(one, { ...options, pageSize: 0 }).error).toBe(
      "Page size must be at least 1 byte"
    );
  });

  it("accepts a single-byte page, which is degenerate but legal", () => {
    expect(validatePageAlignedOptions(one, { ...options, pageSize: 1 }).valid).toBe(true);
  });

  it("warns about a page size that is not a power of two", () => {
    const result = validatePageAlignedOptions(one, { ...options, pageSize: 100 });
    expect(result.valid).toBe(true);
    expect(result.warnings).toContain(
      "Page size is not a power of 2, which may cause addressing issues"
    );
  });

  it("does not constrain ROM size, because page alignment pads rather than refuses", () => {
    expect(validatePageAlignedOptions([rom("Huge", 1 << 20)], options).valid).toBe(true);
  });
});

describe("validateBankedOptions", () => {
  const options = { ...getDefaultBankedOptions(), bankSize: 2048 };

  it("accepts ROMs that fit their bank", () => {
    expect(validateBankedOptions(two, options).valid).toBe(true);
  });

  it("refuses a ROM larger than its bank", () => {
    const result = validateBankedOptions([rom("Big", 4096)], options);
    expect(result.valid).toBe(false);
    expect(result.error).toContain("exceeds bank size");
  });

  it("warns about a bank size that is not a power of two", () => {
    const result = validateBankedOptions(one, { ...options, bankSize: 3000 });
    expect(result.warnings).toContain(
      "Bank size is not a power of 2, which may cause addressing issues"
    );
  });

  it("warns how many banks become filler under MSB addressing", () => {
    const three = [...two, rom("C", 1024)];
    const result = validateBankedOptions(three, { ...options, addressingDirection: "msb" });
    expect(result.warnings).toContain(
      "MSB addressing spreads 3 ROMs over 4 banks; 1 will be filler"
    );
  });

  it("does not warn about banks under plain LSB addressing", () => {
    const three = [...two, rom("C", 1024)];
    expect(validateBankedOptions(three, options).warnings).toEqual([]);
  });
});

describe("validateInterleavedOptions", () => {
  const options = getDefaultInterleavedOptions();

  it("accepts two equally sized ROMs with no warnings", () => {
    expect(validateInterleavedOptions(two, options)).toEqual({
      valid: true,
      error: null,
      warnings: [],
    });
  });

  it("refuses a single ROM", () => {
    expect(validateInterleavedOptions(one, options).error).toBe(
      "Interleaved mode requires at least 2 ROMs"
    );
  });

  it("warns about mismatched sizes, quantifying the difference", () => {
    const result = validateInterleavedOptions(
      [rom("A", 2048), rom("B", 1024)],
      { ...options, padShorter: true }
    );
    expect(result.valid).toBe(true);
    expect(result.warnings[0]).toBe(
      "ROM sizes differ by 1 KB (50%). Shorter ROMs will be padded."
    );
  });

  it("says the output may have gaps when padding is off", () => {
    // Pinned as it behaves, and it is wrong: generateInterleavedBinary
    // allocates `new Uint8Array(outputSize)`, which is zero-initialised, and
    // only calls `.fill(fillerByte)` when padShorter is set. So with padding
    // off the shorter ROM's region is zeros, not gaps - the real difference is
    // zero versus the configured filler byte. Reported, not changed here.
    const result = validateInterleavedOptions(
      [rom("A", 2048), rom("B", 1024)],
      { ...options, padShorter: false }
    );
    expect(result.warnings[0]).toBe(
      "ROM sizes differ by 1 KB (50%). Output may have gaps."
    );
  });

  it("does not warn about size when the ROMs match", () => {
    const result = validateInterleavedOptions(two, { ...options, padShorter: false });
    expect(result.warnings).toEqual([]);
  });

  it.each(["word", "dword"] as const)(
    "warns about a ROM not aligned to the %s boundary",
    (unit) => {
    const result = validateInterleavedOptions(
      [rom("A", 1025), rom("B", 1025)],
      { ...options, unit }
    );
      expect(result.warnings).toContain(`ROM "A" size is not aligned to ${unit} boundary`);
    }
  );

  it("never reports misalignment for byte units, where everything is aligned", () => {
    const result = validateInterleavedOptions(
      [rom("A", 1025), rom("B", 1025)],
      { ...options, unit: "byte" }
    );
    expect(result.warnings).toEqual([]);
  });

  it("names every misaligned ROM, not just the first", () => {
    const result = validateInterleavedOptions(
      [rom("A", 1025), rom("B", 1027)],
      { ...options, unit: "word" }
    );
    expect(result.warnings.filter((w) => w.includes("not aligned"))).toHaveLength(2);
  });
});

describe("validateMirroredOptions", () => {
  const base = getDefaultMirroredOptions();

  it("accepts a target that is a whole multiple of the ROM", () => {
    expect(
      validateMirroredOptions([rom("A", 1024)], { ...base, targetSize: 4096 })
    ).toEqual({ valid: true, error: null, warnings: [] });
  });

  it("refuses more than one ROM", () => {
    expect(validateMirroredOptions(two, base).error).toBe(
      "Mirrored mode requires exactly 1 ROM"
    );
  });

  it("refuses an empty selection", () => {
    expect(validateMirroredOptions([], base).valid).toBe(false);
  });

  it("refuses a target smaller than the ROM, and says how to allow it", () => {
    const result = validateMirroredOptions([rom("A", 4096)], {
      ...base,
      targetSize: 2048,
      truncateToTarget: false,
    });
    expect(result.valid).toBe(false);
    expect(result.error).toContain("Truncate if larger");
  });

  it("allows a smaller target once truncation is enabled, but warns", () => {
    const result = validateMirroredOptions([rom("A", 4096)], {
      ...base,
      targetSize: 2048,
      truncateToTarget: true,
    });
    expect(result.valid).toBe(true);
    expect(result.warnings).toContain("ROM will be truncated from 4 KB to 2 KB");
  });

  it("warns about a target that is not a power of two", () => {
    const result = validateMirroredOptions([rom("A", 1000)], {
      ...base,
      targetSize: 3000,
    });
    expect(result.warnings).toContain(
      "Target size is not a power of 2, which may cause addressing issues"
    );
  });

  it("warns that the end is filled when the target is not a whole number of mirrors", () => {
    const result = validateMirroredOptions([rom("A", 1024)], {
      ...base,
      targetSize: 2560,
    });
    expect(result.warnings).toContain(
      "Target size is not a multiple of ROM size. What is left after the last whole mirror is filled with the filler byte."
    );
  });

  it("does not warn about a partial mirror when truncating instead", () => {
    const result = validateMirroredOptions([rom("A", 4096)], {
      ...base,
      targetSize: 2048,
      truncateToTarget: true,
    });
    expect(result.warnings.join(" ")).not.toContain("after the last whole mirror");
  });
});

describe("validateSplitOptions", () => {
  const base = getDefaultSplitOptions();

  it("accepts a ROM that divides evenly into words", () => {
    expect(validateSplitOptions([rom("A", 2048)], base)).toEqual({
      valid: true,
      error: null,
      warnings: [],
    });
  });

  it("refuses more than one ROM", () => {
    expect(validateSplitOptions(two, base).error).toBe("Split mode requires exactly 1 ROM");
  });

  it("refuses an empty selection", () => {
    expect(validateSplitOptions([], base).valid).toBe(false);
  });

  it("refuses a ROM smaller than a single word", () => {
    const result = validateSplitOptions([rom("A", 2)], { ...base, wordSize: 32 });
    expect(result.valid).toBe(false);
    expect(result.error).toContain("smaller than word size");
  });

  it("accepts a ROM of exactly one word", () => {
    expect(validateSplitOptions([rom("A", 4)], { ...base, wordSize: 32 }).valid).toBe(true);
  });

  it("warns how many trailing bytes a ragged ROM will lose", () => {
    // Silent truncation of real ROM data is worth a warning.
    const result = validateSplitOptions([rom("A", 2050)], { ...base, wordSize: 32 });
    expect(result.warnings).toContain("ROM size is not a multiple of word size. Last 2 bytes will be dropped.");
  });

  it("counts one lost byte as one: it said 'byte(s)'", () => {
    const result = validateSplitOptions([rom("A", 2049)], { ...base, wordSize: 16 });
    expect(result.warnings).toContain("ROM size is not a multiple of word size. Last 1 byte will be dropped.");
  });

  it("does not warn when nothing is lost", () => {
    expect(validateSplitOptions([rom("A", 2048)], { ...base, wordSize: 32 }).warnings).toEqual(
      []
    );
  });
});

describe("validateLayoutOptions", () => {
  it.each<LayoutMode>(ALL_MODES)("dispatches %s to its own validator", (mode) => {
    const roms = mode === "interleaved" ? two : one;
    const options = {
      pack: getDefaultPackOptions(),
      slot: { ...getDefaultSlotOptions(), slotSize: 2048 },
      "page-aligned": getDefaultPageAlignedOptions(),
      banked: { ...getDefaultBankedOptions(), bankSize: 2048 },
      interleaved: getDefaultInterleavedOptions(),
      mirrored: { ...getDefaultMirroredOptions(), targetSize: 4096 },
      split: getDefaultSplitOptions(),
    }[mode];
    expect(validateLayoutOptions(roms, options).valid).toBe(true);
  });

  it("returns the same result as calling the mode's validator directly", () => {
    const options = { ...getDefaultSlotOptions(), slotSize: 512 };
    expect(validateLayoutOptions(two, options)).toEqual(validateSlotOptions(two, options));
  });

  it("propagates a refusal from the validator it dispatched to", () => {
    const options = { ...getDefaultSlotOptions(), slotSize: 512 };
    expect(validateLayoutOptions([rom("Big", 4096)], options).valid).toBe(false);
  });
});

/*
 * A mode's name and how many ROMs it takes stood written out three times: in
 * the table the wizard draws from, and again inside each of the two checks
 * here, with a third copy of the interleaved limit as a literal. A limit
 * changed in the table would have been enforced nowhere.
 */
describe("a layout mode's name and limits", () => {
  afterEach(() => jest.restoreAllMocks());

  it("are the table's, in the count check, the availability check and the interleaved check", () => {
    jest.replaceProperty(LAYOUT_MODE_INFO, "interleaved", { ...LAYOUT_MODE_INFO.interleaved, name: "Woven", minRoms: 3 });

    expect(validateRomCount(two, "interleaved").error).toBe("Woven mode requires at least 3 ROMs");
    expect(isModeAvailable(two, "interleaved")).toEqual({ available: false, reason: "Requires 3+ ROMs" });
    expect(validateInterleavedOptions(two, getDefaultInterleavedOptions()).error).toBe("Woven mode requires at least 3 ROMs");
  });

  it("are the table's for a mode that takes one ROM only", () => {
    jest.replaceProperty(LAYOUT_MODE_INFO, "mirrored", { ...LAYOUT_MODE_INFO.mirrored, name: "Echoed", maxRoms: 2 });

    expect(validateRomCount(two, "mirrored").valid).toBe(true);
    expect(isModeAvailable(two, "mirrored")).toEqual({ available: true });
    expect(validateRomCount([...two, rom("C", 1024)], "mirrored").error).toBe("Echoed mode supports at most 2 ROMs");
  });
});

describe("isModeAvailable", () => {
  it.each<LayoutMode>(ALL_MODES)("offers %s for a single ROM where the mode allows it", (mode) => {
    const expected = mode !== "interleaved";
    expect(isModeAvailable(one, mode).available).toBe(expected);
  });

  it("withholds interleaved until a second ROM is selected", () => {
    expect(isModeAvailable(one, "interleaved")).toEqual({
      available: false,
      reason: "Requires 2+ ROMs",
    });
    expect(isModeAvailable(two, "interleaved").available).toBe(true);
  });

  it.each<LayoutMode>(["mirrored", "split"])(
    "withholds %s once a second ROM is selected",
    (mode) => {
      expect(isModeAvailable(two, mode)).toEqual({
        available: false,
        reason: "Requires exactly 1 ROM",
      });
    }
  );

  it("gives a reason only when the mode is unavailable", () => {
    expect(isModeAvailable(one, "pack")).toEqual({ available: true });
  });

  it.each<LayoutMode>(ALL_MODES)("withholds %s for an empty selection", (mode) => {
    expect(isModeAvailable([], mode).available).toBe(false);
  });

  it("agrees with validateRomCount about what is allowed", () => {
    // The wizard disables a tile using isModeAvailable and then refuses the
    // export using validateRomCount; the two disagreeing would show an
    // enabled tile that cannot proceed.
    for (const mode of ALL_MODES) {
      for (const roms of [[], one, two]) {
        expect(isModeAvailable(roms, mode).available).toBe(validateRomCount(roms, mode).valid);
      }
    }
  });
});
