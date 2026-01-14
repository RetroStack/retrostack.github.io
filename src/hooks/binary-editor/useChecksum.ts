/**
 * Checksum Hook
 *
 * React hook for calculating checksums on binary data.
 * Supports CRC32, MD5, SHA-1, SHA-256 and region calculations.
 *
 * @module hooks/binary-editor/useChecksum
 */
"use client";

import { useState, useCallback, useRef, useEffect } from "react";
import type { ChecksumAlgorithm, AllChecksums } from "@/lib/binary-editor/analysis/checksum";
import {
  calculateChecksum,
  calculateAllChecksums,
  calculateRegionChecksum,
  verifyChecksum,
} from "@/lib/binary-editor/analysis/checksum";

/**
 * Options for the useChecksum hook
 */
export interface UseChecksumOptions {
  /** Binary data to calculate checksums for */
  data: Uint8Array;
  /** Whether to auto-calculate on data change */
  autoCalculate?: boolean;
  /** Default algorithms to calculate */
  defaultAlgorithms?: ChecksumAlgorithm[];
}

/**
 * Checksum result for a single algorithm
 */
export interface ChecksumResult {
  algorithm: ChecksumAlgorithm;
  value: string | null;
  isCalculating: boolean;
  error: string | null;
  calculationTime: number;
}

/**
 * Return type for useChecksum hook
 */
export interface UseChecksumResult {
  /** All calculated checksums */
  checksums: AllChecksums | null;
  /** Whether any calculation is in progress */
  isCalculating: boolean;
  /** Error message if calculation failed */
  error: string | null;
  /** Time taken to calculate all checksums (ms) */
  calculationTime: number;

  /** Calculate all common checksums */
  calculateAll: () => Promise<AllChecksums | null>;
  /** Calculate a specific checksum */
  calculate: (algorithm: ChecksumAlgorithm) => Promise<string | null>;
  /** Calculate checksum for a region */
  calculateRegion: (
    start: number,
    end: number,
    algorithm: ChecksumAlgorithm
  ) => Promise<string | null>;
  /** Verify a checksum */
  verify: (expected: string, algorithm: ChecksumAlgorithm) => Promise<boolean>;
  /** Clear all checksums */
  clear: () => void;

  /** Individual checksum values for quick access */
  crc32: string | null;
  md5: string | null;
  sha1: string | null;
  sha256: string | null;
}

/**
 * Hook for calculating checksums on binary data
 *
 * @param options - Hook options
 * @returns Checksum state and calculation functions
 *
 * @example
 * ```typescript
 * const checksum = useChecksum({ data: binaryData, autoCalculate: true });
 *
 * // Access pre-calculated checksums
 * console.log(checksum.crc32);
 * console.log(checksum.sha256);
 *
 * // Calculate specific checksum
 * const sha512 = await checksum.calculate('sha512');
 *
 * // Calculate for a region
 * const regionCrc = await checksum.calculateRegion(0x1000, 0x1FFF, 'crc32');
 * ```
 */
export function useChecksum(options: UseChecksumOptions): UseChecksumResult {
  const { data, autoCalculate = false } = options;

  // State
  const [checksums, setChecksums] = useState<AllChecksums | null>(null);
  const [isCalculating, setIsCalculating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [calculationTime, setCalculationTime] = useState(0);

  // Ref to track latest data
  const dataRef = useRef(data);
  useEffect(() => {
    dataRef.current = data;
  }, [data]);

  // Abort controller for cancelling calculations
  const abortRef = useRef<boolean>(false);

  /**
   * Calculate all common checksums
   */
  const calculateAll = useCallback(async (): Promise<AllChecksums | null> => {
    if (dataRef.current.length === 0) {
      setChecksums(null);
      return null;
    }

    setIsCalculating(true);
    setError(null);
    abortRef.current = false;

    const startTime = performance.now();

    try {
      const result = await calculateAllChecksums(dataRef.current);

      if (abortRef.current) {
        return null;
      }

      const endTime = performance.now();
      setCalculationTime(endTime - startTime);
      setChecksums(result);
      return result;
    } catch (err) {
      if (!abortRef.current) {
        setError(err instanceof Error ? err.message : "Calculation failed");
      }
      return null;
    } finally {
      if (!abortRef.current) {
        setIsCalculating(false);
      }
    }
  }, []);

  /**
   * Calculate a specific checksum
   */
  const calculate = useCallback(
    async (algorithm: ChecksumAlgorithm): Promise<string | null> => {
      if (dataRef.current.length === 0) {
        return null;
      }

      try {
        return await calculateChecksum(dataRef.current, algorithm);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Calculation failed");
        return null;
      }
    },
    []
  );

  /**
   * Calculate checksum for a region
   */
  const calculateRegionFn = useCallback(
    async (
      start: number,
      end: number,
      algorithm: ChecksumAlgorithm
    ): Promise<string | null> => {
      if (dataRef.current.length === 0) {
        return null;
      }

      if (start < 0 || end >= dataRef.current.length || start > end) {
        setError("Invalid region bounds");
        return null;
      }

      try {
        return await calculateRegionChecksum(dataRef.current, start, end, algorithm);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Calculation failed");
        return null;
      }
    },
    []
  );

  /**
   * Verify a checksum
   */
  const verify = useCallback(
    async (expected: string, algorithm: ChecksumAlgorithm): Promise<boolean> => {
      if (dataRef.current.length === 0) {
        return false;
      }

      try {
        return await verifyChecksum(dataRef.current, expected, algorithm);
      } catch {
        return false;
      }
    },
    []
  );

  /**
   * Clear all checksums
   */
  const clear = useCallback(() => {
    abortRef.current = true;
    setChecksums(null);
    setError(null);
    setCalculationTime(0);
    setIsCalculating(false);
  }, []);

  // Auto-calculate when data changes
  useEffect(() => {
    if (autoCalculate && data.length > 0) {
      calculateAll();
    } else if (data.length === 0) {
      clear();
    }
  }, [data, autoCalculate, calculateAll, clear]);

  // Clear on unmount
  useEffect(() => {
    return () => {
      abortRef.current = true;
    };
  }, []);

  return {
    checksums,
    isCalculating,
    error,
    calculationTime,

    calculateAll,
    calculate,
    calculateRegion: calculateRegionFn,
    verify,
    clear,

    // Quick access to individual checksums
    crc32: checksums?.crc32 ?? null,
    md5: checksums?.md5 ?? null,
    sha1: checksums?.sha1 ?? null,
    sha256: checksums?.sha256 ?? null,
  };
}
