/**
 * useChipLayout Hook
 * ==================
 *
 * Calculates and memoizes layout dimensions for the chip internals visualization.
 */

import { useMemo } from 'react';
import type { GalType, OperatingMode, PinInfo, OLMCConfig } from '@/tools/gal/lib/compiler/types';
import {
  calculateLayout,
  getInputColumns,
  getOLMCDisplayInfos,
} from '@/tools/gal/lib/chip-internals/layoutCalculator';
import type {
  ChipInternalsLayout,
  InputColumnInfo,
  OLMCDisplayInfo,
} from '@/tools/gal/lib/chip-internals/chipInternalsTypes';

interface UseChipLayoutOptions {
  galType: GalType;
  mode?: OperatingMode;
  pinInfo: PinInfo[];
  olmcConfigs: OLMCConfig[];
}

interface UseChipLayoutReturn {
  layout: ChipInternalsLayout;
  inputColumns: InputColumnInfo[];
  olmcDisplayInfos: OLMCDisplayInfo[];
}

/**
 * Hook for calculating chip layout information.
 */
export function useChipLayout({
  galType,
  mode,
  pinInfo,
  olmcConfigs,
}: UseChipLayoutOptions): UseChipLayoutReturn {
  /**
   * Calculate base layout dimensions.
   */
  const layout = useMemo(
    () => calculateLayout(galType),
    [galType]
  );

  /**
   * Calculate input column information.
   */
  const inputColumns = useMemo(
    () => getInputColumns(galType, mode, pinInfo),
    [galType, mode, pinInfo]
  );

  /**
   * Calculate OLMC display information.
   */
  const olmcDisplayInfos = useMemo(
    () => getOLMCDisplayInfos(galType, pinInfo, olmcConfigs, mode),
    [galType, pinInfo, olmcConfigs, mode]
  );

  return {
    layout,
    inputColumns,
    olmcDisplayInfos,
  };
}
