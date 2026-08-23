/**
 * Fuse Path Tracer
 * ================
 *
 * Traces active signal paths through the GAL chip's fuse matrix.
 * Identifies which fuses form connections and generates Boolean expressions.
 */

import type { GalType, JedecData, OperatingMode } from '@/tools/gal/lib/compiler/types';
import { getChipConfig, getOLMCRowMapping, getOLMCSize } from '@/tools/gal/lib/compiler/constants';
import type { InputColumnInfo } from './chipInternalsTypes';

/**
 * Result of tracing a product term.
 */
export interface TracedProductTerm {
  olmcIndex: number;
  termIndex: number;
  globalRow: number;
  activeInputs: Array<{
    column: number;
    signalName: string;
    isComplement: boolean;
  }>;
  booleanExpression: string;
  isActive: boolean;
}

/**
 * Result of tracing an OLMC output.
 */
export interface TracedOLMC {
  index: number;
  activeTerms: TracedProductTerm[];
  sumOfProducts: string;
  isActiveHigh: boolean;
  finalExpression: string;
}

/**
 * Trace all active paths through the fuse matrix.
 */
export function traceActivePaths(
  galType: GalType,
  mode: OperatingMode | undefined,
  jedec: JedecData,
  inputColumns: InputColumnInfo[]
): TracedOLMC[] {
  const config = getChipConfig(galType);
  const rowMapping = getOLMCRowMapping(galType);
  const results: TracedOLMC[] = [];

  for (let olmcIdx = 0; olmcIdx < config.numOLMCs; olmcIdx++) {
    const startRow = rowMapping[olmcIdx];
    const numTerms = getOLMCSize(galType, olmcIdx);
    const activeTerms: TracedProductTerm[] = [];

    // Trace each product term for this OLMC
    for (let termIdx = 0; termIdx < numTerms; termIdx++) {
      const globalRow = startRow + termIdx;
      const tracedTerm = traceProductTerm(
        globalRow,
        olmcIdx,
        termIdx,
        jedec.fuseMatrix,
        config.numColumns,
        inputColumns
      );

      if (tracedTerm.isActive) {
        activeTerms.push(tracedTerm);
      }
    }

    // Build sum of products expression
    const isActiveHigh = olmcIdx < jedec.xorBits.length ? jedec.xorBits[olmcIdx] === 1 : true;
    const sumOfProducts = activeTerms
      .map((t) => t.booleanExpression)
      .join(' + ') || '0';

    const finalExpression = isActiveHigh ? sumOfProducts : `/(${sumOfProducts})`;

    results.push({
      index: olmcIdx,
      activeTerms,
      sumOfProducts,
      isActiveHigh,
      finalExpression,
    });
  }

  return results;
}

/**
 * Trace a single product term row.
 */
function traceProductTerm(
  globalRow: number,
  olmcIndex: number,
  termIndex: number,
  fuseMatrix: number[],
  numColumns: number,
  inputColumns: InputColumnInfo[]
): TracedProductTerm {
  const activeInputs: TracedProductTerm['activeInputs'] = [];
  let allFusesBlown = true;
  let allFusesIntact = true;

  for (let col = 0; col < numColumns; col++) {
    const fuseIndex = globalRow * numColumns + col;
    const isIntact = fuseMatrix[fuseIndex] === 1;

    if (isIntact) {
      allFusesBlown = false;

      // Find which signal this column represents
      const signal = findSignalForColumn(col, inputColumns);
      if (signal) {
        activeInputs.push({
          column: col,
          signalName: signal.name,
          isComplement: signal.isComplement,
        });
      }
    } else {
      allFusesIntact = false;
    }
  }

  // A product term is active if it has some fuses blown (programmed)
  // and not all fuses are intact (unused/unprogrammed state)
  // Note: In GAL logic, intact fuse = connection exists = input is part of term
  const isActive = !allFusesBlown && !allFusesIntact;

  // Build Boolean expression
  const booleanExpression = buildBooleanExpression(activeInputs);

  return {
    olmcIndex: olmcIndex,
    termIndex,
    globalRow,
    activeInputs,
    booleanExpression,
    isActive,
  };
}

/**
 * Find which signal a column represents.
 */
function findSignalForColumn(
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
 * Build a Boolean expression from active inputs.
 */
function buildBooleanExpression(
  activeInputs: TracedProductTerm['activeInputs']
): string {
  if (activeInputs.length === 0) return '1'; // No inputs = always true

  return activeInputs
    .map((input) => (input.isComplement ? `/${input.signalName}` : input.signalName))
    .join(' * ');
}

/**
 * Get all fuse indices that are part of active paths.
 */
export function getActiveFuseIndices(
  tracedOLMCs: TracedOLMC[],
  numColumns: number
): Set<number> {
  const activeFuses = new Set<number>();

  for (const olmc of tracedOLMCs) {
    for (const term of olmc.activeTerms) {
      for (const input of term.activeInputs) {
        const fuseIndex = term.globalRow * numColumns + input.column;
        activeFuses.add(fuseIndex);
      }
    }
  }

  return activeFuses;
}

/**
 * Get all active product term rows.
 */
export function getActiveRows(tracedOLMCs: TracedOLMC[]): Set<number> {
  const activeRows = new Set<number>();

  for (const olmc of tracedOLMCs) {
    for (const term of olmc.activeTerms) {
      activeRows.add(term.globalRow);
    }
  }

  return activeRows;
}

/**
 * Format OLMC equation for display.
 */
export function formatOLMCEquation(
  tracedOLMC: TracedOLMC,
  pinName: string
): string {
  if (tracedOLMC.activeTerms.length === 0) {
    return `${pinName} = 0`;
  }

  const terms = tracedOLMC.activeTerms.map((t) => t.booleanExpression);

  if (terms.length === 1) {
    const expr = tracedOLMC.isActiveHigh ? terms[0] : `/(${terms[0]})`;
    return `${pinName} = ${expr}`;
  }

  const sumExpr = terms.join('\n       + ');
  const expr = tracedOLMC.isActiveHigh ? sumExpr : `/(${sumExpr})`;
  return `${pinName} = ${expr}`;
}
