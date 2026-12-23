/**
 * Tests for Checksum Calculations
 *
 * Tests the checksum functionality including:
 * - CRC32 calculation
 * - MD5 calculation
 * - SHA algorithms (via Web Crypto API)
 * - Region checksums
 * - Verification
 */

import {
  calculateCRC32,
  crc32Hex,
  md5Hex,
  sha1Hex,
  sha256Hex,
  isCryptoAvailable,
  calculateChecksum,
  calculateAllChecksums,
  calculateRegionChecksum,
  verifyChecksum,
  getAlgorithmInfo,
  CHECKSUM_ALGORITHMS,
  byteSum,
  byteXor,
} from "../checksum";

// The SHA cases need Web Crypto, which jest.setup.ts installs. They used to be
// skipped where it was missing: no longer possible, and a skip nobody would
// have seen. This says so if the setup ever stops providing it.
it("runs with the Web Crypto the SHA cases need", () => {
  expect(isCryptoAvailable()).toBe(true);
});

describe("CRC32", () => {
  describe("calculateCRC32", () => {
    it("should return 0 for empty data", () => {
      const result = calculateCRC32(new Uint8Array(0));
      expect(result).toBe(0);
    });

    it("should calculate CRC32 for simple data", () => {
      // "123456789" has well-known CRC32 value
      const data = new Uint8Array([0x31, 0x32, 0x33, 0x34, 0x35, 0x36, 0x37, 0x38, 0x39]);
      const result = calculateCRC32(data);
      expect(result).toBe(0xcbf43926);
    });

    it("should calculate CRC32 for single byte", () => {
      const data = new Uint8Array([0x00]);
      const result = calculateCRC32(data);
      expect(result).toBeGreaterThan(0);
    });

    it("should produce different results for different data", () => {
      const data1 = new Uint8Array([0x01, 0x02, 0x03]);
      const data2 = new Uint8Array([0x01, 0x02, 0x04]);
      expect(calculateCRC32(data1)).not.toBe(calculateCRC32(data2));
    });
  });

  describe("crc32Hex", () => {
    it("should return 8-character hex string", () => {
      const data = new Uint8Array([0x01, 0x02, 0x03]);
      const result = crc32Hex(data);
      expect(result).toHaveLength(8);
      expect(result).toMatch(/^[0-9A-F]{8}$/);
    });

    it("should return uppercase hex", () => {
      const data = new Uint8Array([0xAB, 0xCD, 0xEF]);
      const result = crc32Hex(data);
      expect(result).toBe(result.toUpperCase());
    });

    it("should pad with zeros for small values", () => {
      const data = new Uint8Array(0);
      const result = crc32Hex(data);
      expect(result).toBe("00000000");
    });
  });
});

describe("MD5", () => {
  describe("md5Hex", () => {
    it("should return 32-character hex string", () => {
      const data = new Uint8Array([0x01, 0x02, 0x03]);
      const result = md5Hex(data);
      expect(result).toHaveLength(32);
      expect(result).toMatch(/^[0-9A-F]{32}$/);
    });

    it("should calculate correct MD5 for empty data", () => {
      // MD5("") = d41d8cd98f00b204e9800998ecf8427e
      const data = new Uint8Array(0);
      const result = md5Hex(data);
      expect(result).toBe("D41D8CD98F00B204E9800998ECF8427E");
    });

    it("should calculate correct MD5 for known string", () => {
      // MD5("hello") = 5d41402abc4b2a76b9719d911017c592
      const data = new Uint8Array([0x68, 0x65, 0x6c, 0x6c, 0x6f]);
      const result = md5Hex(data);
      expect(result).toBe("5D41402ABC4B2A76B9719D911017C592");
    });

    it("should calculate correct MD5 for longer data", () => {
      // MD5("The quick brown fox jumps over the lazy dog")
      // = 9e107d9d372bb6826bd81d3542a419d6
      const text = "The quick brown fox jumps over the lazy dog";
      const data = new Uint8Array(text.split("").map((c) => c.charCodeAt(0)));
      const result = md5Hex(data);
      expect(result).toBe("9E107D9D372BB6826BD81D3542A419D6");
    });

    it("should produce different results for different data", () => {
      const data1 = new Uint8Array([0x01, 0x02, 0x03]);
      const data2 = new Uint8Array([0x01, 0x02, 0x04]);
      expect(md5Hex(data1)).not.toBe(md5Hex(data2));
    });
  });
});

// SHA algorithms require Web Crypto API which may not be available in Jest
// These tests are conditionally run
describe("SHA algorithms", () => {
  describe("sha1Hex", () => {
    it("should return 40-character hex string", async () => {
      const data = new Uint8Array([0x01, 0x02, 0x03]);
      const result = await sha1Hex(data);
      expect(result).toHaveLength(40);
      expect(result).toMatch(/^[0-9A-F]{40}$/);
    });

    it("should calculate correct SHA-1 for empty data", async () => {
      // SHA1("") = da39a3ee5e6b4b0d3255bfef95601890afd80709
      const data = new Uint8Array(0);
      const result = await sha1Hex(data);
      expect(result).toBe("DA39A3EE5E6B4B0D3255BFEF95601890AFD80709");
    });

    it("should calculate correct SHA-1 for known string", async () => {
      // SHA1("hello") = aaf4c61ddcc5e8a2dabede0f3b482cd9aea9434d
      const data = new Uint8Array([0x68, 0x65, 0x6c, 0x6c, 0x6f]);
      const result = await sha1Hex(data);
      expect(result).toBe("AAF4C61DDCC5E8A2DABEDE0F3B482CD9AEA9434D");
    });
  });

  describe("sha256Hex", () => {
    it("should return 64-character hex string", async () => {
      const data = new Uint8Array([0x01, 0x02, 0x03]);
      const result = await sha256Hex(data);
      expect(result).toHaveLength(64);
      expect(result).toMatch(/^[0-9A-F]{64}$/);
    });

    it("should calculate correct SHA-256 for empty data", async () => {
      // SHA256("") = e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855
      const data = new Uint8Array(0);
      const result = await sha256Hex(data);
      expect(result).toBe("E3B0C44298FC1C149AFBF4C8996FB92427AE41E4649B934CA495991B7852B855");
    });

    it("should calculate correct SHA-256 for known string", async () => {
      // SHA256("hello") = 2cf24dba5fb0a30e26e83b2ac5b9e29e1b161e5c1fa7425e73043362938b9824
      const data = new Uint8Array([0x68, 0x65, 0x6c, 0x6c, 0x6f]);
      const result = await sha256Hex(data);
      expect(result).toBe("2CF24DBA5FB0A30E26E83B2AC5B9E29E1B161E5C1FA7425E73043362938B9824");
    });
  });
});

describe("calculateChecksum", () => {
  const testData = new Uint8Array([0x01, 0x02, 0x03, 0x04, 0x05]);

  it("should calculate CRC32", async () => {
    const result = await calculateChecksum(testData, "crc32");
    expect(result).toHaveLength(8);
  });

  it("should calculate MD5", async () => {
    const result = await calculateChecksum(testData, "md5");
    expect(result).toHaveLength(32);
  });

  // SHA tests require Web Crypto API
  it("should calculate SHA-1", async () => {
    const result = await calculateChecksum(testData, "sha1");
    expect(result).toHaveLength(40);
  });

  it("should calculate SHA-256", async () => {
    const result = await calculateChecksum(testData, "sha256");
    expect(result).toHaveLength(64);
  });

  it("should throw for unknown algorithm", async () => {
    await expect(
      calculateChecksum(testData, "unknown" as never)
    ).rejects.toThrow("Unknown algorithm");
  });
});

// calculateAllChecksums requires Web Crypto API for SHA
describe("calculateAllChecksums", () => {
  it("should calculate all common checksums", async () => {
    const data = new Uint8Array([0x01, 0x02, 0x03]);
    const result = await calculateAllChecksums(data);

    expect(result.crc32).toHaveLength(8);
    expect(result.md5).toHaveLength(32);
    expect(result.sha1).toHaveLength(40);
    expect(result.sha256).toHaveLength(64);
  });

  it("should handle empty data", async () => {
    const data = new Uint8Array(0);
    const result = await calculateAllChecksums(data);

    expect(result.crc32).toBe("00000000");
    expect(result.md5).toBe("D41D8CD98F00B204E9800998ECF8427E");
  });
});

describe("calculateRegionChecksum", () => {
  it("should calculate checksum for a region", async () => {
    const data = new Uint8Array([0x00, 0x01, 0x02, 0x03, 0x04, 0x05]);
    const fullCrc = await calculateChecksum(data.slice(2, 5), "crc32");
    const regionCrc = await calculateRegionChecksum(data, 2, 4, "crc32");

    expect(regionCrc).toBe(fullCrc);
  });

  it("should handle single byte region", async () => {
    const data = new Uint8Array([0x00, 0xFF, 0x00]);
    const result = await calculateRegionChecksum(data, 1, 1, "crc32");
    expect(result).toHaveLength(8);
  });

  it("should handle full data region", async () => {
    const data = new Uint8Array([0x01, 0x02, 0x03]);
    const fullCrc = await calculateChecksum(data, "crc32");
    const regionCrc = await calculateRegionChecksum(data, 0, 2, "crc32");
    expect(regionCrc).toBe(fullCrc);
  });
});

describe("verifyChecksum", () => {
  const testData = new Uint8Array([0x68, 0x65, 0x6c, 0x6c, 0x6f]); // "hello"

  it("should return true for matching checksum", async () => {
    const md5 = "5D41402ABC4B2A76B9719D911017C592";
    const result = await verifyChecksum(testData, md5, "md5");
    expect(result).toBe(true);
  });

  it("should return true for lowercase expected value", async () => {
    const md5 = "5d41402abc4b2a76b9719d911017c592";
    const result = await verifyChecksum(testData, md5, "md5");
    expect(result).toBe(true);
  });

  it("should return false for non-matching checksum", async () => {
    const wrongMd5 = "0000000000000000000000000000000";
    const result = await verifyChecksum(testData, wrongMd5, "md5");
    expect(result).toBe(false);
  });
});

describe("getAlgorithmInfo", () => {
  it("should return correct info for CRC32", () => {
    const info = getAlgorithmInfo("crc32");
    expect(info.name).toBe("CRC-32");
    expect(info.bits).toBe(32);
    expect(info.hexLength).toBe(8);
  });

  it("should return correct info for MD5", () => {
    const info = getAlgorithmInfo("md5");
    expect(info.name).toBe("MD5");
    expect(info.bits).toBe(128);
    expect(info.hexLength).toBe(32);
  });

  it("should return correct info for SHA-256", () => {
    const info = getAlgorithmInfo("sha256");
    expect(info.name).toBe("SHA-256");
    expect(info.bits).toBe(256);
    expect(info.hexLength).toBe(64);
  });

  it("should throw for unknown algorithm", () => {
    expect(() => getAlgorithmInfo("unknown" as never)).toThrow("Unknown algorithm");
  });
});

describe("CHECKSUM_ALGORITHMS", () => {
  it("should include all common algorithms", () => {
    expect(CHECKSUM_ALGORITHMS).toContain("crc32");
    expect(CHECKSUM_ALGORITHMS).toContain("md5");
    expect(CHECKSUM_ALGORITHMS).toContain("sha1");
    expect(CHECKSUM_ALGORITHMS).toContain("sha256");
  });

  it("should have 6 algorithms", () => {
    expect(CHECKSUM_ALGORITHMS).toHaveLength(6);
  });
});

describe("byteSum", () => {
  it("should return 0 for empty data", () => {
    const result = byteSum(new Uint8Array(0));
    expect(result).toBe(0);
  });

  it("should sum all bytes", () => {
    const data = new Uint8Array([0x01, 0x02, 0x03, 0x04]);
    const result = byteSum(data);
    expect(result).toBe(10); // 1+2+3+4
  });

  it("should handle overflow correctly", () => {
    const data = new Uint8Array(5).fill(0xff);
    const result = byteSum(data);
    expect(result).toBe(5 * 255);
  });
});

describe("byteXor", () => {
  it("should return 0 for empty data", () => {
    const result = byteXor(new Uint8Array(0));
    expect(result).toBe(0);
  });

  it("should XOR all bytes", () => {
    const data = new Uint8Array([0x01, 0x02, 0x03]);
    const result = byteXor(data);
    expect(result).toBe(0x01 ^ 0x02 ^ 0x03); // 0
  });

  it("should return 0 for identical pairs", () => {
    const data = new Uint8Array([0xAB, 0xAB, 0xCD, 0xCD]);
    const result = byteXor(data);
    expect(result).toBe(0);
  });

  it("should handle single byte", () => {
    const data = new Uint8Array([0x42]);
    const result = byteXor(data);
    expect(result).toBe(0x42);
  });
});
