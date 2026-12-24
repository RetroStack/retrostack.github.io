import { formatFileSize } from "@/core/lib/utils/formatting";
import {
  formatSize,
  calculateCharacterCount,
  defaultChipForSystem,
  clampInt,
} from "@/tools/character-editor/lib/utils";
import { CharacterSetConfig } from "@/tools/character-editor/lib/types";
import { SYSTEMS, getRomChipsForSystem } from "@/core/lib/reference/systems";

describe("formatFileSize", () => {
  it("formats bytes correctly", () => {
    expect(formatFileSize(0)).toBe("0 bytes");
    expect(formatFileSize(1)).toBe("1 byte");
    expect(formatFileSize(512)).toBe("512 bytes");
    expect(formatFileSize(1023)).toBe("1023 bytes");
  });

  it("formats kilobytes correctly", () => {
    expect(formatFileSize(1024)).toBe("1 KB");
    expect(formatFileSize(1536)).toBe("1.5 KB");
    expect(formatFileSize(2048)).toBe("2 KB");
    expect(formatFileSize(10240)).toBe("10 KB");
    expect(formatFileSize(1024 * 1024 - 1)).toBe("1024 KB");
  });

  it("formats megabytes correctly", () => {
    expect(formatFileSize(1024 * 1024)).toBe("1 MB");
    expect(formatFileSize(1024 * 1024 * 1.5)).toBe("1.5 MB");
    expect(formatFileSize(1024 * 1024 * 10)).toBe("10 MB");
    expect(formatFileSize(1024 * 1024 * 100)).toBe("100 MB");
  });

  it("handles large file sizes (gigabytes)", () => {
    expect(formatFileSize(1024 * 1024 * 1024)).toBe("1 GB");
    expect(formatFileSize(1024 * 1024 * 2048)).toBe("2 GB");
  });
});

describe("formatSize", () => {
  it("formats standard character sizes", () => {
    const config: CharacterSetConfig = {
      width: 8,
      height: 8,
      padding: "right",
      bitDirection: "msb",
    };
    expect(formatSize(config)).toBe("8x8");
  });

  it("formats non-square sizes", () => {
    const config: CharacterSetConfig = {
      width: 8,
      height: 16,
      padding: "right",
      bitDirection: "msb",
    };
    expect(formatSize(config)).toBe("8x16");
  });

  it("formats minimum size", () => {
    const config: CharacterSetConfig = {
      width: 1,
      height: 1,
      padding: "right",
      bitDirection: "msb",
    };
    expect(formatSize(config)).toBe("1x1");
  });

  it("formats maximum size", () => {
    const config: CharacterSetConfig = {
      width: 16,
      height: 16,
      padding: "right",
      bitDirection: "msb",
    };
    expect(formatSize(config)).toBe("16x16");
  });
});

describe("calculateCharacterCount", () => {
  it("calculates character count for standard 8x8 characters", () => {
    const config: CharacterSetConfig = {
      width: 8,
      height: 8,
      padding: "right",
      bitDirection: "msb",
    };
    // 8x8 = 8 bytes per character
    expect(calculateCharacterCount(2048, config)).toBe(256); // 2KB ROM
    expect(calculateCharacterCount(4096, config)).toBe(512); // 4KB ROM
    expect(calculateCharacterCount(8, config)).toBe(1);
    expect(calculateCharacterCount(16, config)).toBe(2);
  });

  it("calculates for 8x16 characters", () => {
    const config: CharacterSetConfig = {
      width: 8,
      height: 16,
      padding: "right",
      bitDirection: "msb",
    };
    // 8x16 = 16 bytes per character
    expect(calculateCharacterCount(4096, config)).toBe(256);
    expect(calculateCharacterCount(16, config)).toBe(1);
  });

  it("calculates for 16x16 characters", () => {
    const config: CharacterSetConfig = {
      width: 16,
      height: 16,
      padding: "right",
      bitDirection: "msb",
    };
    // 16x16 = 2 bytes per line * 16 lines = 32 bytes per character
    expect(calculateCharacterCount(8192, config)).toBe(256);
    expect(calculateCharacterCount(32, config)).toBe(1);
  });

  it("calculates for non-byte-aligned widths", () => {
    const config: CharacterSetConfig = {
      width: 5,
      height: 8,
      padding: "right",
      bitDirection: "msb",
    };
    // 5 pixels wide = 1 byte per line (ceil(5/8)), 8 lines = 8 bytes per char
    expect(calculateCharacterCount(2048, config)).toBe(256);
  });

  it("calculates for 12-pixel wide characters", () => {
    const config: CharacterSetConfig = {
      width: 12,
      height: 8,
      padding: "right",
      bitDirection: "msb",
    };
    // 12 pixels wide = 2 bytes per line (ceil(12/8)), 8 lines = 16 bytes per char
    expect(calculateCharacterCount(4096, config)).toBe(256);
  });

  it("handles partial characters at end of file", () => {
    const config: CharacterSetConfig = {
      width: 8,
      height: 8,
      padding: "right",
      bitDirection: "msb",
    };
    // 8 bytes per character, 20 bytes = 2 complete characters
    expect(calculateCharacterCount(20, config)).toBe(2);
  });

  it("returns 0 for file size smaller than one character", () => {
    const config: CharacterSetConfig = {
      width: 8,
      height: 8,
      padding: "right",
      bitDirection: "msb",
    };
    expect(calculateCharacterCount(7, config)).toBe(0);
    expect(calculateCharacterCount(0, config)).toBe(0);
  });

  it("returns 0 for empty file", () => {
    const config: CharacterSetConfig = {
      width: 8,
      height: 8,
      padding: "right",
      bitDirection: "msb",
    };
    expect(calculateCharacterCount(0, config)).toBe(0);
  });
});

describe("defaultChipForSystem", () => {
  it("suggests the system's first known ROM chip as manufacturer and part number", () => {
    const system = SYSTEMS.find((entry) => getRomChipsForSystem(entry.id).length > 0)!;
    const [first] = getRomChipsForSystem(system.id);
    expect(defaultChipForSystem(system.id)).toBe(`${first.manufacturer} ${first.partNumber}`);
  });

  it("suggests nothing for an empty or unknown system", () => {
    expect(defaultChipForSystem("")).toBeNull();
    expect(defaultChipForSystem("no-such-system")).toBeNull();
  });
});

/*
 * The importers' number fields read `parseInt(text) || fallback`, which takes
 * zero for no number at all (an End Code of 0 became 255) and lets anything
 * else through, whatever the field's own least and most.
 */
describe("clampInt", () => {
  it("keeps a number within its bounds as it is, zero included", () => {
    expect(clampInt("12", 1, 32, 8)).toBe(12);
    expect(clampInt("0", 0, 65535, 255)).toBe(0);
  });

  it("holds a number outside its bounds to the nearer one", () => {
    expect(clampInt("-8", 0, 1000, 0)).toBe(0);
    expect(clampInt("0", 1, 32, 8)).toBe(1);
    expect(clampInt("100000000", 0, 256, 0)).toBe(256);
  });

  it("takes the fallback for a field that holds no number", () => {
    expect(clampInt("", 1, 32, 8)).toBe(8);
    expect(clampInt("abc", 0, 256, 0)).toBe(0);
  });

  it("reads the whole number of a decimal", () => {
    expect(clampInt("7.9", 1, 32, 8)).toBe(7);
  });
});

