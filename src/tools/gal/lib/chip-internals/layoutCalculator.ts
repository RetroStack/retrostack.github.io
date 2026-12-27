/**
 * Layout Calculator
 * =================
 *
 * Calculates dimensions and positions for chip internals visualization.
 * First calculates the circuit bounds, then sizes the IC body to fit around it,
 * and finally positions pins equally spaced on both sides.
 */

import type { GalType, OperatingMode, PinInfo } from '@/tools/gal/lib/compiler/types';
import {
  controlRows,
  getChipConfig,
  getPinToFuseMapping,
  getOLMCRowMapping,
  getOLMCSize,
} from '@/tools/gal/lib/compiler/constants';
import type {
  ChipInternalsLayout,
  InputColumnInfo,
  OLMCDisplayInfo,
  PseudoTermInfo,
} from './chipInternalsTypes';

/**
 * Base cell dimensions for the fuse matrix.
 */
const BASE_CELL_WIDTH = 8;
const BASE_CELL_HEIGHT = 5;

/**
 * Spacing and margin constants.
 */
const PIN_WIDTH = 40;
const PIN_HEIGHT = 16;
const CHIP_BODY_PADDING_X = 30;
const CHIP_BODY_PADDING_Y = 40;
const AND_GATE_WIDTH = 18;
const OR_GATE_WIDTH = 22;
const OLMC_WIDTH = 120;
const MARGIN = 40;
const BUFFER_WIDTH = 60;

/**
 * Calculate layout dimensions for a specific GAL type.
 * The circuit is laid out first, then the IC body is sized to contain it.
 */
export function calculateLayout(galType: GalType): ChipInternalsLayout {
  const config = getChipConfig(galType);
  const numColumns = config.numColumns;
  const numRows = config.rowSize;
  const numPins = config.numPins;
  const halfPins = numPins / 2;

  // Header height for labels
  const headerHeight = 40;

  // ========================================
  // Step 1: Calculate circuit dimensions
  // ========================================

  // AND array dimensions
  const andArrayWidth = numColumns * BASE_CELL_WIDTH;
  const andArrayHeight = numRows * BASE_CELL_HEIGHT;

  // Circuit width (from buffer input to OLMC output)
  const circuitWidth = BUFFER_WIDTH + 20 + andArrayWidth + AND_GATE_WIDTH + 10 + OR_GATE_WIDTH + 15 + OLMC_WIDTH;

  // Circuit height is the AND array height (OLMCs align with it)
  const circuitHeight = andArrayHeight;

  // ========================================
  // Step 2: Size IC body to fit circuit
  // ========================================

  // IC body dimensions with padding around the circuit
  const chipBodyWidth = circuitWidth + 2 * CHIP_BODY_PADDING_X;
  const chipBodyHeight = circuitHeight + 2 * CHIP_BODY_PADDING_Y;

  // IC body position
  const chipBodyLeft = MARGIN + PIN_WIDTH;
  const chipBodyRight = chipBodyLeft + chipBodyWidth;
  const chipBodyTop = headerHeight + 20;
  const chipBodyBottom = chipBodyTop + chipBodyHeight;

  // ========================================
  // Step 3: Position circuit centered in IC body
  // ========================================

  // Circuit starts after left padding
  const circuitLeft = chipBodyLeft + CHIP_BODY_PADDING_X;
  const circuitTop = chipBodyTop + CHIP_BODY_PADDING_Y;

  // Position internal components
  const bufferX = circuitLeft;
  const andArrayX = bufferX + BUFFER_WIDTH + 20;
  const andArrayY = circuitTop;
  const orGateX = andArrayX + andArrayWidth + AND_GATE_WIDTH + 10;
  const olmcAreaX = orGateX + OR_GATE_WIDTH + 15;

  // ========================================
  // Step 4: Position pins equally spaced on IC body
  // ========================================

  const leftPinX = MARGIN;
  const rightPinX = chipBodyRight;

  // Calculate pin spacing to distribute pins evenly along IC body height
  // Leave some margin at top and bottom of IC body for the pins
  const pinMarginY = 25;
  const availablePinHeight = chipBodyHeight - 2 * pinMarginY;
  const pinSpacing = availablePinHeight / (halfPins - 1);

  // First pin Y position
  const firstPinY = chipBodyTop + pinMarginY;

  // ========================================
  // Step 5: Calculate total dimensions
  // ========================================

  const totalWidth = chipBodyRight + PIN_WIDTH + MARGIN;
  const totalHeight = chipBodyBottom + MARGIN;

  return {
    totalWidth,
    totalHeight,

    // Input buffer area
    inputBufferX: bufferX,
    inputBufferWidth: BUFFER_WIDTH,

    // AND array - centered in chip body
    andArrayX,
    andArrayY,
    andArrayWidth,
    andArrayHeight,
    cellWidth: BASE_CELL_WIDTH,
    cellHeight: BASE_CELL_HEIGHT,
    numColumns,
    numRows,

    // OLMC area - aligned with AND array
    olmcAreaX,
    olmcBlockWidth: OLMC_WIDTH,

    // Chip package - pins equally spaced on both sides
    leftPinX,
    rightPinX,
    pinWidth: PIN_WIDTH,
    pinHeight: PIN_HEIGHT,
    pinSpacing,
    halfPins,
    numPins,

    // Gate positions
    andGateWidth: AND_GATE_WIDTH,
    orGateX,
    orGateWidth: OR_GATE_WIDTH,

    // Chip body bounds
    chipBodyLeft,
    chipBodyRight,
    chipBodyTop,
    chipBodyBottom,

    // First pin Y position for consistent pin placement
    firstPinY,
  };
}

/**
 * Get input column information for rendering input buffers.
 */
export function getInputColumns(
  galType: GalType,
  mode: OperatingMode | undefined,
  pinInfo: PinInfo[]
): InputColumnInfo[] {
  const pinToFuse = getPinToFuseMapping(galType, mode);
  const config = getChipConfig(galType);
  const columns: InputColumnInfo[] = [];
  const seenColumns = new Set<number>();

  for (let pinNum = 1; pinNum <= config.numPins; pinNum++) {
    const fuseCol = pinToFuse[pinNum - 1];
    if (fuseCol === -1) continue;
    if (seenColumns.has(fuseCol)) continue;
    seenColumns.add(fuseCol);

    const pin = pinInfo.find(p => p.number === pinNum);
    const pinName = pin?.name || `P${pinNum}`;
    const isFeedback = pin?.type === 'OUTPUT';

    columns.push({
      pinNumber: pinNum,
      pinName,
      trueColumn: fuseCol,
      complementColumn: fuseCol + 1,
      isFeedback,
    });
  }

  columns.sort((a, b) => a.trueColumn - b.trueColumn);
  return columns;
}

/**
 * Get OLMC display information with positioning based on product term rows.
 */
export function getOLMCDisplayInfos(
  galType: GalType,
  pinInfo: PinInfo[],
  olmcConfigs: import('@/tools/gal/lib/compiler/types').OLMCConfig[],
  mode: OperatingMode | undefined
): OLMCDisplayInfo[] {
  const config = getChipConfig(galType);
  const rowMapping = getOLMCRowMapping(galType);
  const displays: OLMCDisplayInfo[] = [];

  for (let i = 0; i < config.numOLMCs; i++) {
    const olmcConfig = olmcConfigs[i];
    const startRow = rowMapping[i];
    const numProductTerms = getOLMCSize(galType, i);

    const pin = pinInfo.find(p => p.olmcIndex === i);
    const pinNumber = pin?.number || (config.firstOLMCPin + i);
    const pinName = pin?.name || `OLMC${i}`;

    const hasActiveOutput = olmcConfig.pinType !== 'NOTUSED' && olmcConfig.pinType !== 'INPUT';

    displays.push({
      index: i,
      pinNumber,
      pinName,
      config: olmcConfig,
      startRow,
      numProductTerms,
      controlRows: controlRows(galType, mode, i, olmcConfig.pinType),
      hasActiveOutput,
    });
  }

  return displays;
}

/**
 * Where a macrocell's block is drawn and where its parts sit in it: the block
 * itself, its register and its output buffer, and the two points a wire from
 * a pin ends on, the register's clock input and the buffer's enable.
 *
 * The block draws itself from these, and the package wires to them.
 */
export function olmcBlockGeometry(layout: ChipInternalsLayout, olmc: Pick<OLMCDisplayInfo, 'startRow' | 'numProductTerms'>) {
  const x = layout.olmcAreaX;
  const width = layout.olmcBlockWidth;
  // Centred on the macrocell's rows, where its OR gate's output is.
  const startY = layout.andArrayY + olmc.startRow * layout.cellHeight;
  const endY = layout.andArrayY + (olmc.startRow + olmc.numProductTerms) * layout.cellHeight;
  const centerY = (startY + endY) / 2;
  // As tall as its rows, capped for readability.
  const height = Math.min(olmc.numProductTerms * layout.cellHeight - 4, 50);
  const y = centerY - height / 2;
  const ffX = x + 55;
  const ffWidth = 35;
  const ffHeight = Math.min(30, height * 0.7);
  const bufferX = x + 105;
  const bufferWidth = 20;
  const bufferHeight = Math.min(20, height * 0.5);
  return {
    x,
    y,
    width,
    height,
    centerY,
    ffX,
    ffWidth,
    ffHeight,
    bufferX,
    bufferWidth,
    bufferHeight,
    /** The point of the register's clock mark, on its left edge. */
    clock: { x: ffX, y: centerY - ffHeight / 2 + ffHeight * 0.85 },
    /** The top of the buffer's EN input. */
    enable: { x: bufferX + bufferWidth / 2, y: centerY - bufferHeight / 2 - 8 },
  };
}

/**
 * The device's terms that are no output's, with their rows: the GAL22V10's AR
 * and SP. They have a row each, outside every macrocell's rows, so nothing
 * that goes through the macrocells meets them.
 */
export function getPseudoTermInfos(galType: GalType): PseudoTermInfo[] {
  const { pseudoOlmcs, olmcRows } = getChipConfig(galType);
  if (pseudoOlmcs === null) return [];
  return [
    { role: 'AR', index: pseudoOlmcs.ar, row: olmcRows[pseudoOlmcs.ar]! },
    { role: 'SP', index: pseudoOlmcs.sp, row: olmcRows[pseudoOlmcs.sp]! },
  ];
}

/**
 * Which signal a fuse column carries, or null for a column no input drives.
 */
export function findSignalForColumn(
  column: number,
  inputColumns: InputColumnInfo[]
): { name: string; isComplement: boolean } | null {
  for (const input of inputColumns) {
    if (column === input.trueColumn) {
      return { name: input.pinName, isComplement: false };
    }
    if (column === input.complementColumn) {
      return { name: input.pinName, isComplement: true };
    }
  }
  return null;
}

/**
 * Get signal name for a fuse column, with the column number where it has none.
 */
export function getSignalName(
  column: number,
  inputColumns: InputColumnInfo[]
): { name: string; isComplement: boolean } {
  return findSignalForColumn(column, inputColumns) ?? { name: `C${column}`, isComplement: false };
}
