/**
 * Unit tests for Binary ROM Editor formatting utilities
 */

import {
  isPrintableAscii,
  byteToAscii,
  bytesToAscii,
  formatFileSize,
  formatBytesDetailed,
  formatByte,
  getByteWidth,
  formatByteRow,
  formatOffset,
  getOffsetWidth,
  formatSelectionRange,
  formatStatusOffset,
  getGroupingLabel,
  getDisplayModeLabel,
  formatChecksum,
  formatTimestamp,
  formatRelativeTime,
  getRegionTypeLabel,
  getRegionTypeColor,
} from "../utils/formatting";
import { DEFAULT_DISPLAY_SETTINGS } from "../types";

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
      expect(formatFileSize(0)).toBe("0 Bytes");
      expect(formatFileSize(1)).toBe("1 Bytes");
      expect(formatFileSize(512)).toBe("512 Bytes");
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

  describe("formatBytesDetailed", () => {
    it("should show exact byte count for small files", () => {
      expect(formatBytesDetailed(512)).toBe("512 bytes");
    });

    it("should show both exact and human-readable for large files", () => {
      expect(formatBytesDetailed(1024)).toBe("1,024 bytes (1 KB)");
      expect(formatBytesDetailed(1048576)).toBe("1,048,576 bytes (1 MB)");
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

  describe("getByteWidth", () => {
    it("should return correct widths for each mode", () => {
      expect(getByteWidth("hex")).toBe(2);
      expect(getByteWidth("binary")).toBe(8);
      expect(getByteWidth("decimal")).toBe(3);
      expect(getByteWidth("octal")).toBe(3);
    });
  });

  describe("formatByteRow", () => {
    it("should format row with default settings", () => {
      const bytes = new Uint8Array([0x00, 0xFF, 0xAB]);
      const result = formatByteRow(bytes, DEFAULT_DISPLAY_SETTINGS);
      expect(result).toBe("00 FF AB");
    });

    it("should format with grouping", () => {
      const bytes = new Uint8Array([0x00, 0xFF, 0xAB, 0xCD]);
      const settings = { ...DEFAULT_DISPLAY_SETTINGS, grouping: 2 as const };
      const result = formatByteRow(bytes, settings);
      // With grouping of 2, bytes within a group are space-separated,
      // and groups are space-separated (single space between groups)
      expect(result).toBe("00 FF AB CD");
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

  describe("getOffsetWidth", () => {
    it("should return minimum of 4 for small files", () => {
      expect(getOffsetWidth(100, "hex")).toBe(4);
      expect(getOffsetWidth(100, "decimal")).toBe(4);
    });

    it("should scale for larger files", () => {
      expect(getOffsetWidth(1000000, "hex")).toBeGreaterThan(4);
      expect(getOffsetWidth(1000000, "decimal")).toBeGreaterThan(4);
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

  describe("formatStatusOffset", () => {
    it("should format hex with prefix", () => {
      expect(formatStatusOffset(255, "hex")).toBe("0xFF");
      expect(formatStatusOffset(4096, "hex")).toBe("0x1000");
    });

    it("should format decimal without prefix", () => {
      expect(formatStatusOffset(255, "decimal")).toBe("255");
      expect(formatStatusOffset(4096, "decimal")).toBe("4096");
    });
  });
});

describe("Label Functions", () => {
  describe("getGroupingLabel", () => {
    it("should return correct labels", () => {
      expect(getGroupingLabel(1)).toBe("None");
      expect(getGroupingLabel(2)).toBe("Word (2 bytes)");
      expect(getGroupingLabel(4)).toBe("DWord (4 bytes)");
      expect(getGroupingLabel(8)).toBe("QWord (8 bytes)");
    });
  });

  describe("getDisplayModeLabel", () => {
    it("should return correct labels", () => {
      expect(getDisplayModeLabel("hex")).toBe("Hexadecimal");
      expect(getDisplayModeLabel("binary")).toBe("Binary");
      expect(getDisplayModeLabel("decimal")).toBe("Decimal");
      expect(getDisplayModeLabel("octal")).toBe("Octal");
    });
  });
});

describe("Checksum Formatting", () => {
  describe("formatChecksum", () => {
    it("should format CRC32 in uppercase", () => {
      expect(formatChecksum("deadbeef", "crc32")).toBe("DEADBEEF");
    });

    it("should group other checksums", () => {
      const md5 = "d41d8cd98f00b204e9800998ecf8427e";
      const formatted = formatChecksum(md5, "md5");
      expect(formatted).toContain(" ");
      expect(formatted.split(" ").length).toBeGreaterThan(1);
    });

    it("should handle undefined", () => {
      expect(formatChecksum(undefined, "md5")).toBe("Not calculated");
    });
  });
});

describe("Time Formatting", () => {
  describe("formatTimestamp", () => {
    it("should format timestamp as locale string", () => {
      const timestamp = Date.now();
      const formatted = formatTimestamp(timestamp);
      expect(typeof formatted).toBe("string");
      expect(formatted.length).toBeGreaterThan(0);
    });
  });

  describe("formatRelativeTime", () => {
    it("should show 'Just now' for recent times", () => {
      expect(formatRelativeTime(Date.now())).toBe("Just now");
    });

    it("should show minutes ago", () => {
      const fiveMinutesAgo = Date.now() - 5 * 60 * 1000;
      expect(formatRelativeTime(fiveMinutesAgo)).toBe("5 minutes ago");
    });

    it("should show hours ago", () => {
      const twoHoursAgo = Date.now() - 2 * 60 * 60 * 1000;
      expect(formatRelativeTime(twoHoursAgo)).toBe("2 hours ago");
    });

    it("should show days ago", () => {
      const threeDaysAgo = Date.now() - 3 * 24 * 60 * 60 * 1000;
      expect(formatRelativeTime(threeDaysAgo)).toBe("3 days ago");
    });

    it("should use singular form correctly", () => {
      const oneMinuteAgo = Date.now() - 1 * 60 * 1000;
      expect(formatRelativeTime(oneMinuteAgo)).toBe("1 minute ago");

      const oneHourAgo = Date.now() - 1 * 60 * 60 * 1000;
      expect(formatRelativeTime(oneHourAgo)).toBe("1 hour ago");

      const oneDayAgo = Date.now() - 1 * 24 * 60 * 60 * 1000;
      expect(formatRelativeTime(oneDayAgo)).toBe("1 day ago");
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
