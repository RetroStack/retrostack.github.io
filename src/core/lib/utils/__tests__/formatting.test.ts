/**
 * Tests for shared formatting utilities
 */

import {
  formatFileSize,
  formatBytesDetailed,
  formatRelativeTime,
  formatDateWithTime,
  formatTimestamp,
  formatCount,
  fileTooLargeMessage,
  pluralOf,
} from "../formatting";

describe("formatFileSize", () => {
  describe("bytes", () => {
    it("formats zero bytes", () => {
      expect(formatFileSize(0)).toBe("0 bytes");
    });

    it("formats singular byte", () => {
      expect(formatFileSize(1)).toBe("1 byte");
    });

    it("formats plural bytes", () => {
      expect(formatFileSize(2)).toBe("2 bytes");
      expect(formatFileSize(512)).toBe("512 bytes");
      expect(formatFileSize(1023)).toBe("1023 bytes");
    });
  });

  describe("kilobytes", () => {
    it("formats exact kilobytes", () => {
      expect(formatFileSize(1024)).toBe("1 KB");
      expect(formatFileSize(2048)).toBe("2 KB");
      expect(formatFileSize(10240)).toBe("10 KB");
    });

    it("formats fractional kilobytes", () => {
      expect(formatFileSize(1536)).toBe("1.5 KB");
      expect(formatFileSize(2560)).toBe("2.5 KB");
    });
  });

  describe("megabytes", () => {
    it("formats exact megabytes", () => {
      expect(formatFileSize(1024 * 1024)).toBe("1 MB");
      expect(formatFileSize(1024 * 1024 * 10)).toBe("10 MB");
    });

    it("formats fractional megabytes", () => {
      expect(formatFileSize(1024 * 1024 * 1.5)).toBe("1.5 MB");
    });
  });

  describe("gigabytes", () => {
    it("formats gigabytes", () => {
      expect(formatFileSize(1024 * 1024 * 1024)).toBe("1 GB");
      expect(formatFileSize(1024 * 1024 * 1024 * 2)).toBe("2 GB");
    });
  });

  /*
   * The units stopped at GB and nothing held the index to them, so a size
   * past them was given a unit that does not exist: a browser that reports a
   * storage quota of a terabyte or more read "1.1 undefined" in the storage
   * meter on Files and in the Save and Open dialogs.
   */
  describe("past gigabytes", () => {
    it("formats terabytes and petabytes", () => {
      expect(formatFileSize(2 ** 40)).toBe("1 TB");
      expect(formatFileSize(1.5 * 2 ** 40)).toBe("1.5 TB");
      expect(formatFileSize(2 ** 50)).toBe("1 PB");
    });

    it("stays in the largest unit it has for anything larger still", () => {
      expect(formatFileSize(2 ** 60)).toBe("1024 PB");
    });
  });

  describe("what is not a size", () => {
    it.each([0.4, -1, -2048, Number.NaN, Number.POSITIVE_INFINITY])("says there are no bytes for %p, where it named no unit", (value) => {
      expect(formatFileSize(value)).toBe("0 bytes");
    });
  });

  describe("decimal places", () => {
    it("respects custom decimal places", () => {
      expect(formatFileSize(1536, 0)).toBe("2 KB");
      expect(formatFileSize(1536, 1)).toBe("1.5 KB");
      expect(formatFileSize(1536, 2)).toBe("1.5 KB");
    });

    it("uses default of 1 decimal place", () => {
      expect(formatFileSize(1536)).toBe("1.5 KB");
    });
  });
});

describe("formatBytesDetailed", () => {
  it("shows only byte count for small files", () => {
    expect(formatBytesDetailed(0)).toBe("0 bytes");
    expect(formatBytesDetailed(512)).toBe("512 bytes");
    expect(formatBytesDetailed(1023)).toBe("1,023 bytes");
  });

  it("shows both exact and human-readable for larger files", () => {
    expect(formatBytesDetailed(1024)).toBe("1,024 bytes (1 KB)");
    expect(formatBytesDetailed(1536)).toBe("1,536 bytes (1.5 KB)");
    expect(formatBytesDetailed(1048576)).toBe("1,048,576 bytes (1 MB)");
  });

  it("formats large numbers with thousand separators", () => {
    expect(formatBytesDetailed(1000000)).toMatch(/^1,000,000 bytes/);
  });
});

describe("formatRelativeTime", () => {
  const NOW = Date.now();

  it('returns "Just now" for very recent times', () => {
    expect(formatRelativeTime(NOW)).toBe("Just now");
    expect(formatRelativeTime(NOW - 30 * 1000)).toBe("Just now");
  });

  it("formats minutes ago", () => {
    expect(formatRelativeTime(NOW - 1 * 60 * 1000)).toBe("1 minute ago");
    expect(formatRelativeTime(NOW - 5 * 60 * 1000)).toBe("5 minutes ago");
    expect(formatRelativeTime(NOW - 59 * 60 * 1000)).toBe("59 minutes ago");
  });

  it("formats hours ago", () => {
    expect(formatRelativeTime(NOW - 1 * 60 * 60 * 1000)).toBe("1 hour ago");
    expect(formatRelativeTime(NOW - 2 * 60 * 60 * 1000)).toBe("2 hours ago");
    expect(formatRelativeTime(NOW - 23 * 60 * 60 * 1000)).toBe("23 hours ago");
  });

  it("formats days ago", () => {
    expect(formatRelativeTime(NOW - 1 * 24 * 60 * 60 * 1000)).toBe("1 day ago");
    expect(formatRelativeTime(NOW - 3 * 24 * 60 * 60 * 1000)).toBe("3 days ago");
    expect(formatRelativeTime(NOW - 7 * 24 * 60 * 60 * 1000)).toBe("7 days ago");
  });

  it("uses singular form correctly", () => {
    expect(formatRelativeTime(NOW - 1 * 60 * 1000)).toBe("1 minute ago");
    expect(formatRelativeTime(NOW - 1 * 60 * 60 * 1000)).toBe("1 hour ago");
    expect(formatRelativeTime(NOW - 1 * 24 * 60 * 60 * 1000)).toBe("1 day ago");
  });
});

describe("formatDateWithTime", () => {
  it("returns a formatted date string", () => {
    const timestamp = new Date("2024-01-15T15:30:00").getTime();
    const result = formatDateWithTime(timestamp);

    // Check that it contains expected parts (exact format depends on locale)
    expect(typeof result).toBe("string");
    expect(result.length).toBeGreaterThan(0);
    expect(result).toContain("2024");
    expect(result).toContain("15");
  });
});

describe("formatTimestamp", () => {
  it("returns a locale-formatted date string", () => {
    const timestamp = Date.now();
    const result = formatTimestamp(timestamp);

    expect(typeof result).toBe("string");
    expect(result.length).toBeGreaterThan(0);
  });
});

describe("formatFileSize in decimal units", () => {
  it("counts in thousands when asked, as a download size and a disk's label are quoted", () => {
    // The assistant quoted model sizes in millions of bytes with a formatter of
    // its own; the Files meter counts in 1024s. One formatter, told which.
    expect(formatFileSize(1_000, { base: 1000 })).toBe("1 KB");
    expect(formatFileSize(637_400_000, { base: 1000, decimals: 0 })).toBe("637 MB");
    expect(formatFileSize(1_360_000_000, { base: 1000 })).toBe("1.4 GB");
    expect(formatFileSize(999, { base: 1000 })).toBe("999 bytes");
  });

  it("names the unit exactly at each thousand", () => {
    expect(formatFileSize(1e6, { base: 1000 })).toBe("1 MB");
    expect(formatFileSize(1e9, { base: 1000 })).toBe("1 GB");
    expect(formatFileSize(1e12, { base: 1000 })).toBe("1 TB");
    expect(formatFileSize(1e15, { base: 1000 })).toBe("1 PB");
  });

  it("counts in 1024s unless told otherwise", () => {
    expect(formatFileSize(1_000)).toBe("1000 bytes");
    expect(formatFileSize(1_000_000)).toBe("976.6 KB");
    expect(formatFileSize(1536, { decimals: 0 })).toBe("2 KB");
  });
});

describe("formatCount", () => {
  it("says one of a thing in the singular", () => {
    // "must be at least 1 characters", "Showing 0 of 1 songs".
    expect(formatCount(1, "character")).toBe("1 character");
    expect(formatCount(1, "song")).toBe("1 song");
  });

  it("says none, and several, in the plural", () => {
    expect(formatCount(0, "item")).toBe("0 items");
    expect(formatCount(2, "item")).toBe("2 items");
    expect(formatCount(1500, "byte")).toBe("1500 bytes");
  });

  it("takes a plural that is not the singular with an s", () => {
    expect(formatCount(1, "entry", "entries")).toBe("1 entry");
    expect(formatCount(3, "entry", "entries")).toBe("3 entries");
    expect(formatCount(2, "character set", "character sets")).toBe("2 character sets");
  });

  it("says a fraction and a negative number in the plural", () => {
    expect(formatCount(0.5, "bar")).toBe("0.5 bars");
    expect(formatCount(-1, "step")).toBe("-1 steps");
  });
});

/*
 * "File too large. Maximum size is 16 MB." was written out wherever a file
 * was refused, the size typed beside a constant that held it: "16MB" in four
 * parsers, "5MB", "10MB" and "1MB" in the character importers.
 */
describe("fileTooLargeMessage", () => {
  it("names the limit it is given, in the units a file size is shown in", () => {
    expect(fileTooLargeMessage(16 * 1024 * 1024)).toBe("File too large. Maximum size is 16 MB.");
    expect(fileTooLargeMessage(1024 * 1024)).toBe("File too large. Maximum size is 1 MB.");
    expect(fileTooLargeMessage(1536 * 1024)).toBe("File too large. Maximum size is 1.5 MB.");
  });
});

describe("pluralOf", () => {
  it("is the word alone, singular for exactly one", () => {
    expect(pluralOf(1, "match", "matches")).toBe("match");
    expect(pluralOf(0, "match", "matches")).toBe("matches");
    expect(pluralOf(2, "byte")).toBe("bytes");
  });

  it("is the word formatCount puts after the number", () => {
    for (const count of [0, 1, 2, 10_000]) {
      expect(formatCount(count, "entry", "entries")).toBe(`${count} ${pluralOf(count, "entry", "entries")}`);
    }
  });
});
