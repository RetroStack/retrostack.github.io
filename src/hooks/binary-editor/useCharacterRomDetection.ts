/**
 * Character ROM Detection Hook
 *
 * React hook for detecting character ROM regions in binary data.
 * Provides async detection with progress tracking.
 *
 * @module hooks/binary-editor/useCharacterRomDetection
 */
"use client";

import { useState, useCallback, useRef, useEffect } from "react";
import type {
  CharacterRomRegion,
  DetectionOptions,
} from "@/lib/binary-editor/analysis/characterRom";
import {
  detectCharacterRomRegions,
  toCharacterSetConfig,
} from "@/lib/binary-editor/analysis/characterRom";
import type { CharacterSetConfig } from "@/lib/character-editor/types";

/**
 * Options for the useCharacterRomDetection hook
 */
export interface UseCharacterRomDetectionOptions {
  /** Binary data to analyze */
  data: Uint8Array;
  /** Whether to auto-detect on data change */
  autoDetect?: boolean;
  /** Detection options */
  detectionOptions?: DetectionOptions;
}

/**
 * Return type for useCharacterRomDetection hook
 */
export interface UseCharacterRomDetectionResult {
  /** Detected character ROM regions */
  regions: CharacterRomRegion[];
  /** Whether detection is in progress */
  isDetecting: boolean;
  /** Error message if detection failed */
  error: string | null;
  /** Detection time in milliseconds */
  detectionTime: number;

  /** Run detection manually */
  detect: (options?: DetectionOptions) => Promise<CharacterRomRegion[]>;
  /** Clear detection results */
  clear: () => void;

  /** Get CharacterSetConfig for a region */
  getConfig: (region: CharacterRomRegion) => CharacterSetConfig;
  /** Get the best (highest confidence) region */
  bestRegion: CharacterRomRegion | null;
  /** Check if any regions were detected */
  hasRegions: boolean;
}

/**
 * Hook for detecting character ROM regions in binary data
 *
 * @param options - Hook options
 * @returns Detection state and functions
 *
 * @example
 * ```typescript
 * const detection = useCharacterRomDetection({
 *   data: binaryData,
 *   autoDetect: true,
 * });
 *
 * // Access detected regions
 * for (const region of detection.regions) {
 *   console.log(`Found ${region.characterCount} characters at offset 0x${region.startOffset.toString(16)}`);
 * }
 *
 * // Get config for opening in Character Editor
 * if (detection.bestRegion) {
 *   const config = detection.getConfig(detection.bestRegion);
 * }
 * ```
 */
export function useCharacterRomDetection(
  options: UseCharacterRomDetectionOptions
): UseCharacterRomDetectionResult {
  const { data, autoDetect = false, detectionOptions } = options;

  // State
  const [regions, setRegions] = useState<CharacterRomRegion[]>([]);
  const [isDetecting, setIsDetecting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [detectionTime, setDetectionTime] = useState(0);

  // Ref to track latest data
  const dataRef = useRef(data);
  useEffect(() => {
    dataRef.current = data;
  }, [data]);

  // Abort controller for cancelling detection
  const abortRef = useRef<boolean>(false);

  /**
   * Run character ROM detection
   */
  const detect = useCallback(
    async (opts?: DetectionOptions): Promise<CharacterRomRegion[]> => {
      if (dataRef.current.length === 0) {
        setRegions([]);
        return [];
      }

      setIsDetecting(true);
      setError(null);
      abortRef.current = false;

      const startTime = performance.now();

      try {
        // Run detection (this is synchronous but we wrap in async for consistency)
        const mergedOptions = { ...detectionOptions, ...opts };
        const result = detectCharacterRomRegions(dataRef.current, mergedOptions);

        if (abortRef.current) {
          return [];
        }

        const endTime = performance.now();
        setDetectionTime(endTime - startTime);
        setRegions(result);
        return result;
      } catch (err) {
        if (!abortRef.current) {
          setError(err instanceof Error ? err.message : "Detection failed");
        }
        return [];
      } finally {
        if (!abortRef.current) {
          setIsDetecting(false);
        }
      }
    },
    [detectionOptions]
  );

  /**
   * Clear detection results
   */
  const clear = useCallback(() => {
    abortRef.current = true;
    setRegions([]);
    setError(null);
    setDetectionTime(0);
    setIsDetecting(false);
  }, []);

  /**
   * Get CharacterSetConfig for a region
   */
  const getConfig = useCallback(
    (region: CharacterRomRegion): CharacterSetConfig => {
      return toCharacterSetConfig(region);
    },
    []
  );

  // Auto-detect when data changes
  useEffect(() => {
    if (autoDetect && data.length > 0) {
      detect();
    } else if (data.length === 0) {
      clear();
    }
  }, [data, autoDetect, detect, clear]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      abortRef.current = true;
    };
  }, []);

  // Computed values
  const bestRegion = regions.length > 0 ? regions[0] : null;
  const hasRegions = regions.length > 0;

  return {
    regions,
    isDetecting,
    error,
    detectionTime,

    detect,
    clear,

    getConfig,
    bestRegion,
    hasRegions,
  };
}
