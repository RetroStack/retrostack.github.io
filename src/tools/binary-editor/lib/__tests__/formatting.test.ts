/**
 * Unit tests for Binary ROM Editor formatting utilities
 */

import { formatFileSize } from "@/core/lib/utils/formatting";
import {
  isPrintableAscii,
  byteToAscii,
  bytesToAscii,
  formatByte,
  formatOffset,
  formatSelectionRange,
  getRegionTypeLabel,
  getRegionTypeColor,
} from "../utils/formatting";

describe("ASCII Formatting", () => {
  describe("isPrintableAscii", () => {
    it("should return true for printable characters", () => {
      expect(isPrintableAscii(32)).toBe(true); // Space
      expect(isPrintableAscii(65)).toBe(true); // A
      expect(isPrintableAscii(126)).toBe(true); // ~
    });

    it("should return false for non-printable characters", () => {
      expect(isPrintableAscii(0)).toBe(false); // NUL
      expect(isPrintableAscii(31)).toBe(false); // Control char
      expect(isPrintableAscii(127)).toBe(false); // DEL
      expect(isPrintableAscii(255)).toBe(false); // Extended ASCII
    });
  });

  describe("byteToAscii", () => {
    it("should convert printable bytes to characters", () => {
      expect(byteToAscii(65)).toBe("A");
      expect(byteToAscii(32)).toBe(" ");
      expect(byteToAscii(126)).toBe("~");
    });

    it("should use placeholder for non-printable bytes", () => {
      expect(byteToAscii(0)).toBe(".");
      expect(byteToAscii(127)).toBe(".");
      expect(byteToAscii(255)).toBe(".");
    });

    it("should use custom placeholder", () => {
      expect(byteToAscii(0, "?")).toBe("?");
      expect(byteToAscii(0, " ")).toBe(" ");
    });
  });

  describe("bytesToAscii", () => {
    it("should convert byte array to ASCII string", () => {
      const bytes = new Uint8Array([72, 101, 108, 108, 111]); // "Hello"
      expect(bytesToAscii(bytes)).toBe("Hello");
    });

    it("should replace non-printable bytes", () => {
      const bytes = new Uint8Array([72, 0, 108, 127, 111]);
      expect(bytesToAscii(bytes)).toBe("H.l.o");
    });
  });
});

describe("File Size Formatting", () => {
  describe("formatFileSize", () => {
    it("should format bytes", () => {
      expect(formatFileSize(0)).toBe("0 bytes");
      expect(formatFileSize(1)).toBe("1 byte");
      expect(formatFileSize(512)).toBe("512 bytes");
    });

    it("should format kilobytes", () => {
      expect(formatFileSize(1024)).toBe("1 KB");
      expect(formatFileSize(1536)).toBe("1.5 KB");
      expect(formatFileSize(10240)).toBe("10 KB");
    });

    it("should format megabytes", () => {
      expect(formatFileSize(1048576)).toBe("1 MB");
      expect(formatFileSize(1572864)).toBe("1.5 MB");
    });

    it("should format gigabytes", () => {
      expect(formatFileSize(1073741824)).toBe("1 GB");
    });

    it("should respect decimal places", () => {
      expect(formatFileSize(1536, 0)).toBe("2 KB");
      expect(formatFileSize(1536, 1)).toBe("1.5 KB");
      expect(formatFileSize(1536, 3)).toBe("1.5 KB");
    });
  });
});

describe("Display Mode Formatting", () => {
  describe("formatByte", () => {
    it("should format as hex", () => {
      expect(formatByte(255, "hex")).toBe("FF");
      expect(formatByte(0, "hex")).toBe("00");
    });

    it("should format as binary", () => {
      expect(formatByte(255, "binary")).toBe("11111111");
      expect(formatByte(0, "binary")).toBe("00000000");
    });

    it("should format as decimal", () => {
      expect(formatByte(255, "decimal")).toBe("255");
      expect(formatByte(0, "decimal")).toBe("000");
    });

    it("should format as octal", () => {
      expect(formatByte(255, "octal")).toBe("377");
      expect(formatByte(0, "octal")).toBe("000");
    });

    it("should respect uppercase setting", () => {
      expect(formatByte(171, "hex", true)).toBe("AB");
      expect(formatByte(171, "hex", false)).toBe("ab");
    });
  });
});

describe("Offset Formatting", () => {
  describe("formatOffset", () => {
    it("should format as hex", () => {
      expect(formatOffset(0, "hex", 1000)).toBe("0000");
      expect(formatOffset(255, "hex", 1000)).toBe("00FF");
      expect(formatOffset(4096, "hex", 65536)).toBe("01000");
    });

    it("should format as decimal", () => {
      expect(formatOffset(0, "decimal", 1000)).toBe("   0");
      expect(formatOffset(255, "decimal", 1000)).toBe(" 255");
    });

    it("should scale width based on data length", () => {
      // Small file - 4 digits minimum
      expect(formatOffset(0, "hex", 100).length).toBe(4);
      // Large file (16MB) - 7 digits (log2(16777216)/4 = 6, ceil = 6, max(4,6) = 6, but +1 due to 0-indexing)
      expect(formatOffset(0, "hex", 16777216).length).toBeGreaterThan(4);
    });
  });

  describe("formatSelectionRange", () => {
    it("should format hex range", () => {
      const result = formatSelectionRange(0, 255, "hex");
      expect(result).toBe("0x0 - 0xFF (0x100 bytes)");
    });

    it("should format decimal range", () => {
      const result = formatSelectionRange(0, 255, "decimal");
      expect(result).toBe("0 - 255 (256 bytes)");
    });
  });
});

describe("Region Formatting", () => {
  describe("getRegionTypeLabel", () => {
    it("should return correct labels for all types", () => {
      expect(getRegionTypeLabel("header")).toBe("Header");
      expect(getRegionTypeLabel("character-rom")).toBe("Character ROM");
      expect(getRegionTypeLabel("program")).toBe("Program");
      expect(getRegionTypeLabel("data")).toBe("Data");
      expect(getRegionTypeLabel("checksum")).toBe("Checksum");
      expect(getRegionTypeLabel("padding")).toBe("Padding");
      expect(getRegionTypeLabel("unknown")).toBe("Unknown");
      expect(getRegionTypeLabel("custom")).toBe("Custom");
    });
  });

  describe("getRegionTypeColor", () => {
    it("should return hex color codes for all types", () => {
      const types = [
        "header",
        "character-rom",
        "program",
        "data",
        "checksum",
        "padding",
        "unknown",
        "custom",
      ] as const;

      for (const type of types) {
        const color = getRegionTypeColor(type);
        expect(color).toMatch(/^#[0-9a-fA-F]{6}$/);
      }
    });
  });
});
