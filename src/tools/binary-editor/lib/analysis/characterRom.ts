/**
 * Character ROM Detection
 *
 * Algorithms for detecting character ROM regions in binary data.
 * Uses heuristics to identify patterns typical of character set data.
 *
 * @module lib/binary-editor/analysis/characterRom
 */

import type { CharacterSetConfig } from "@/core/lib/rom/types";

/**
 * Common character ROM configurations for detection
 */
export interface CharacterRomConfig {
  /** Width of characters in pixels */
  width: number;
  /** Height of characters in pixels */
  height: number;
  /** Bytes per character */
  bytesPerChar: number;
  /** Common character counts for this config */
  commonCounts: number[];
  /** Description of this format */
  description: string;
}

/**
 * Result of character ROM detection
 */
export interface CharacterRomRegion {
  /** Start offset in the binary data */
  startOffset: number;
  /** End offset in the binary data (exclusive) */
  endOffset: number;
  /** Detected configuration */
  config: CharacterRomConfig;
  /** Confidence score (0-1) */
  confidence: number;
  /** Number of characters detected */
  characterCount: number;
  /** Reason for detection */
  reason: string;
}

/**
 * Detection options
 */
export interface DetectionOptions {
  /** Minimum confidence to include (0-1, default 0.5) */
  minConfidence?: number;
  /** Maximum number of regions to return (default 10) */
  maxRegions?: number;
  /** Specific configs to search for (default: all common configs) */
  configs?: CharacterRomConfig[];
  /** Whether to analyze byte patterns (slower but more accurate) */
  analyzePatterns?: boolean;
}

/**
 * Detection statistics for a region
 */
export interface PatternStats {
  /** Percentage of bytes that are 0x00 */
  zeroPercent: number;
  /** Percentage of bytes that are 0xFF */
  ffPercent: number;
  /** Entropy of the data (0-8 bits) */
  entropy: number;
  /** Standard deviation of byte values */
  stdDev: number;
  /** Whether the data has periodic patterns */
  hasPeriodicity: boolean;
}

/**
 * Common character ROM configurations
 */
export const COMMON_CONFIGS: CharacterRomConfig[] = [
  // 8x8 character sets (most common)
  {
    width: 8,
    height: 8,
    bytesPerChar: 8,
    commonCounts: [128, 256, 512],
    description: "8x8 standard character set",
  },
  // 8x16 character sets (VGA, PC)
  {
    width: 8,
    height: 16,
    bytesPerChar: 16,
    commonCounts: [256, 512],
    description: "8x16 VGA-style character set",
  },
  // 8x14 character sets (EGA)
  {
    width: 8,
    height: 14,
    bytesPerChar: 14,
    commonCounts: [256],
    description: "8x14 EGA-style character set",
  },
  // 8x10 character sets
  {
    width: 8,
    height: 10,
    bytesPerChar: 10,
    commonCounts: [256],
    description: "8x10 character set",
  },
  // 6x8 character sets (some early systems)
  {
    width: 6,
    height: 8,
    bytesPerChar: 8,
    commonCounts: [64, 128, 256],
    description: "6x8 character set (6-bit width)",
  },
  // 5x7 character sets (LED displays, etc.)
  {
    width: 5,
    height: 7,
    bytesPerChar: 7,
    commonCounts: [96, 128],
    description: "5x7 character set (LED display style)",
  },
];

/**
 * Calculate Shannon entropy of data (bits per byte, 0-8)
 */
export function calculateEntropy(data: Uint8Array): number {
  if (data.length === 0) return 0;

  // Count byte frequencies
  const counts = new Uint32Array(256);
  for (let i = 0; i < data.length; i++) {
    counts[data[i]]++;
  }

  // Calculate entropy
  let entropy = 0;
  const len = data.length;
  for (let i = 0; i < 256; i++) {
    if (counts[i] > 0) {
      const p = counts[i] / len;
      entropy -= p * Math.log2(p);
    }
  }

  return entropy;
}

/**
 * Calculate pattern statistics for a data region
 */
export function calculatePatternStats(data: Uint8Array): PatternStats {
  if (data.length === 0) {
    return {
      zeroPercent: 0,
      ffPercent: 0,
      entropy: 0,
      stdDev: 0,
      hasPeriodicity: false,
    };
  }

  // Count special bytes
  let zeroCount = 0;
  let ffCount = 0;
  let sum = 0;

  for (let i = 0; i < data.length; i++) {
    const byte = data[i];
    if (byte === 0x00) zeroCount++;
    if (byte === 0xff) ffCount++;
    sum += byte;
  }

  const mean = sum / data.length;

  // Calculate standard deviation
  let variance = 0;
  for (let i = 0; i < data.length; i++) {
    const diff = data[i] - mean;
    variance += diff * diff;
  }
  variance /= data.length;
  const stdDev = Math.sqrt(variance);

  // Check for periodicity (simplified)
  const hasPeriodicity = checkPeriodicity(data);

  return {
    zeroPercent: zeroCount / data.length,
    ffPercent: ffCount / data.length,
    entropy: calculateEntropy(data),
    stdDev,
    hasPeriodicity,
  };
}

/**
 * Check if data has periodic patterns (for character ROM detection)
 */
function checkPeriodicity(data: Uint8Array): boolean {
  if (data.length < 32) return false;

  // Check for common periodicities (8, 16 bytes)
  for (const period of [8, 16]) {
    if (data.length < period * 4) continue;

    let matches = 0;
    const checks = Math.min(32, Math.floor(data.length / period) - 1);

    for (let i = 0; i < checks; i++) {
      const offset = i * period;
      // Check if there's some correlation between periods
      // Character ROMs often have similar first/last bytes in characters
      if (data[offset] === data[offset + period] || data[offset + period - 1] === data[offset + period * 2 - 1]) {
        matches++;
      }
    }

    if (matches / checks > 0.3) return true;
  }

  return false;
}

/**
 * Score a potential character ROM region
 */
function scoreRegion(
  data: Uint8Array,
  config: CharacterRomConfig,
  analyzePatterns: boolean,
): { confidence: number; reason: string } {
  const { bytesPerChar, commonCounts } = config;

  // Check if size is exact match for common counts
  const charCount = Math.floor(data.length / bytesPerChar);
  const exactMatch = commonCounts.includes(charCount);
  const nearMatch = commonCounts.some((count) => Math.abs(charCount - count) <= 2);

  let confidence = 0;
  const reasons: string[] = [];

  // Size-based scoring
  if (exactMatch) {
    confidence += 0.4;
    reasons.push(`Exact match: ${charCount} characters`);
  } else if (nearMatch) {
    confidence += 0.2;
    reasons.push(`Near match: ${charCount} characters`);
  } else if (charCount >= 64 && charCount <= 1024) {
    confidence += 0.1;
    reasons.push(`Reasonable character count: ${charCount}`);
  }

  // Check for clean boundaries (size is multiple of bytesPerChar)
  if (data.length % bytesPerChar === 0) {
    confidence += 0.1;
    reasons.push("Clean boundary alignment");
  }

  // Pattern-based scoring (more expensive)
  if (analyzePatterns && data.length >= bytesPerChar * 4) {
    const stats = calculatePatternStats(data);

    // Character ROMs typically have moderate entropy (not random, not uniform)
    if (stats.entropy >= 2 && stats.entropy <= 6) {
      confidence += 0.2;
      reasons.push(`Good entropy: ${stats.entropy.toFixed(2)} bits`);
    }

    // Some zero bytes are expected (empty parts of characters)
    if (stats.zeroPercent >= 0.1 && stats.zeroPercent <= 0.6) {
      confidence += 0.1;
      reasons.push(`Expected zero byte ratio: ${(stats.zeroPercent * 100).toFixed(1)}%`);
    }

    // Check for periodicity
    if (stats.hasPeriodicity) {
      confidence += 0.15;
      reasons.push("Periodic pattern detected");
    }

    // Standard deviation should be moderate
    if (stats.stdDev >= 30 && stats.stdDev <= 100) {
      confidence += 0.05;
      reasons.push(`Moderate variance: σ=${stats.stdDev.toFixed(1)}`);
    }
  }

  return {
    confidence: Math.min(1, confidence),
    reason: reasons.join("; "),
  };
}

/**
 * Detect character ROM regions in binary data
 *
 * @param data - Binary data to analyze
 * @param options - Detection options
 * @returns Array of detected regions sorted by confidence
 */
/** What the editor's Character ROM Detection panel looks for: up to five regions, at 30% confidence or more. */
export const PANEL_DETECTION_OPTIONS: DetectionOptions = { minConfidence: 0.3, maxRegions: 5, analyzePatterns: true };

export function detectCharacterRomRegions(data: Uint8Array, options: DetectionOptions = {}): CharacterRomRegion[] {
  const { minConfidence = 0.3, maxRegions = 10, configs = COMMON_CONFIGS, analyzePatterns = true } = options;

  const regions: CharacterRomRegion[] = [];

  // Check whole file first for each config
  for (const config of configs) {
    const charCount = Math.floor(data.length / config.bytesPerChar);
    if (charCount >= 32) {
      const regionSize = charCount * config.bytesPerChar;
      const regionData = data.slice(0, regionSize);
      const { confidence, reason } = scoreRegion(regionData, config, analyzePatterns);

      if (confidence >= minConfidence) {
        regions.push({
          startOffset: 0,
          endOffset: regionSize,
          config,
          confidence,
          characterCount: charCount,
          reason,
        });
      }
    }
  }

  // Look for aligned regions at common boundaries
  const commonBoundaries = [0x0000, 0x0100, 0x0200, 0x0400, 0x0800, 0x1000, 0x2000, 0x4000, 0x8000];

  for (const boundary of commonBoundaries) {
    if (boundary >= data.length) continue;

    for (const config of configs) {
      for (const count of config.commonCounts) {
        const regionSize = count * config.bytesPerChar;
        if (boundary + regionSize > data.length) continue;

        // Skip if this would be the whole file (already checked)
        if (boundary === 0 && regionSize === data.length) continue;

        const regionData = data.slice(boundary, boundary + regionSize);
        const { confidence, reason } = scoreRegion(regionData, config, analyzePatterns);

        if (confidence >= minConfidence) {
          regions.push({
            startOffset: boundary,
            endOffset: boundary + regionSize,
            config,
            confidence,
            characterCount: count,
            reason: `${reason}; Aligned at 0x${boundary.toString(16).toUpperCase()}`,
          });
        }
      }
    }
  }

  // Sort by confidence (descending) and limit results
  regions.sort((a, b) => b.confidence - a.confidence);

  // Remove overlapping regions (keep higher confidence)
  const filtered: CharacterRomRegion[] = [];
  for (const region of regions) {
    const overlaps = filtered.some(
      (r) =>
        (region.startOffset >= r.startOffset && region.startOffset < r.endOffset) ||
        (region.endOffset > r.startOffset && region.endOffset <= r.endOffset) ||
        (region.startOffset <= r.startOffset && region.endOffset >= r.endOffset),
    );

    if (!overlaps) {
      filtered.push(region);
      if (filtered.length >= maxRegions) break;
    }
  }

  return filtered;
}

/**
 * Convert detected region config to CharacterSetConfig
 */
export function toCharacterSetConfig(region: CharacterRomRegion): CharacterSetConfig {
  return {
    width: region.config.width,
    height: region.config.height,
    padding: "right",
    bitDirection: "msb",
    byteOrder: "big",
  };
}

/**
 * Get confidence level description
 */
export function getConfidenceLevel(confidence: number): string {
  if (confidence >= 0.8) return "High";
  if (confidence >= 0.5) return "Medium";
  if (confidence >= 0.3) return "Low";
  return "Very Low";
}

/**
 * Format region size for display
 */
export function formatRegionSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} bytes`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
