/**
 * Fuse Path Tracer
 * ================
 *
 * Traces active signal paths through the GAL chip's fuse matrix.
 * Identifies which fuses form connections and generates Boolean expressions.
 */

import type { GalType, JedecData, OLMCConfig, OperatingMode } from '@/tools/gal/lib/compiler/types';
import { controlRows, getChipConfig, getOLMCRowMapping, getOLMCSize, type ControlSuffix } from '@/tools/gal/lib/compiler/constants';
import type { InputColumnInfo, PseudoTermRole } from './chipInternalsTypes';
import { findSignalForColumn, getPseudoTermInfos } from './layoutCalculator';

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

/** A row that is no term of the output: the OLMC's enable, clock, reset or preset. */
export type TracedControlTerm = TracedProductTerm & { control: ControlSuffix };

/**
 * Result of tracing an OLMC output.
 */
export interface TracedOLMC {
  index: number;
  /** The output's own terms: what `sumOfProducts` sums. */
  activeTerms: TracedProductTerm[];
  /** The control rows an equation wrote (one left always true or never true is not listed). */
  controlTerms: TracedControlTerm[];
  sumOfProducts: string;
  isActiveHigh: boolean;
  finalExpression: string;
}

/**
 * Trace all active paths through the fuse matrix.
 *
 * `olmcConfigs` says which of an OLMC's first rows are control terms (its
 * enable; on the GAL20RA10 its clock, reset and preset as well) rather than
 * terms of its output. Those were ORed into the output with the rest, so an
 * output with an enable equation was reported as `enable + terms`.
 */
export function traceActivePaths(
  galType: GalType,
  mode: OperatingMode | undefined,
  jedec: JedecData,
  inputColumns: InputColumnInfo[],
  olmcConfigs: readonly OLMCConfig[]
): TracedOLMC[] {
  const config = getChipConfig(galType);
  const rowMapping = getOLMCRowMapping(galType);
  const results: TracedOLMC[] = [];

  for (let olmcIdx = 0; olmcIdx < config.numOLMCs; olmcIdx++) {
    const startRow = rowMapping[olmcIdx];
    const numTerms = getOLMCSize(galType, olmcIdx);
    const controls = controlRows(galType, mode, olmcIdx, olmcConfigs[olmcIdx].pinType);
    const activeTerms: TracedProductTerm[] = [];
    const controlTerms: TracedControlTerm[] = [];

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

      if (termIdx < controls.length) {
        // Listed when an equation wrote it: some links kept, some not.
        if (tracedTerm.isActive && tracedTerm.activeInputs.length > 0) {
          controlTerms.push({ ...tracedTerm, control: controls[termIdx] });
        }
      } else if (tracedTerm.isActive) {
        activeTerms.push(tracedTerm);
      }
    }

    // Build sum of products expression
    //
    // The XOR bits are stored back to front. `generator.ts` writes OLMC `i` at
    // `numOLMCs - 1 - i`, because that is the order the JEDEC file lists them
    // in, while everything else here — the row mapping, `olmcConfigs`, and
    // `pinInfo.olmcIndex` — counts OLMCs the other way. Reading `xorBits`
    // straight mixed the two conventions and reported the polarity of a
    // different pin: `W = A * B * C` came out as `/(C * B * A)`.
    //
    // Indexed against `numOLMCs`, not `xorBits.length` — the array is allocated
    // with ten slots regardless of how many OLMCs the device actually has.
    const xorIndex = config.numOLMCs - 1 - olmcIdx;
    const isActiveHigh =
      xorIndex >= 0 && xorIndex < jedec.xorBits.length ? jedec.xorBits[xorIndex] === 1 : true;
    const sumOfProducts = activeTerms
      .map((t) => t.booleanExpression)
      .join(' + ') || '0';

    const finalExpression = isActiveHigh ? sumOfProducts : `/(${sumOfProducts})`;

    results.push({
      index: olmcIdx,
      activeTerms,
      controlTerms,
      sumOfProducts,
      isActiveHigh,
      finalExpression,
    });
  }

  return results;
}

/** One of the device's own terms, read from its row: the GAL22V10's AR or SP. */
export type TracedPseudoTerm = TracedProductTerm & { control: PseudoTermRole };

/**
 * Trace the terms that are no macrocell's: the GAL22V10's AR and SP, each in
 * a row of its own outside the macrocells' rows. Listed, as a control row is,
 * when an equation wrote it: some links kept, some not.
 */
export function tracePseudoTerms(galType: GalType, jedec: JedecData, inputColumns: InputColumnInfo[]): TracedPseudoTerm[] {
  const { numColumns } = getChipConfig(galType);
  return getPseudoTermInfos(galType).flatMap((pseudo) => {
    const term = traceProductTerm(pseudo.row, pseudo.index, 0, jedec.fuseMatrix, numColumns, inputColumns);
    return term.isActive && term.activeInputs.length > 0 ? [{ ...term, control: pseudo.role }] : [];
  });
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
  let allFusesIntact = true;

  for (let col = 0; col < numColumns; col++) {
    const fuseIndex = globalRow * numColumns + col;
    // 0 is intact, 1 is blown — the JEDEC convention, and what the generator
    // writes. This read it the other way round, which made every OLMC equation
    // and every fuse tooltip in the Internals tab describe the complement of the
    // real term: `W = A * B * C` was reported as a 29-literal expression listing
    // every signal that is NOT in it, including NC pins and W itself.
    const isIntact = fuseMatrix[fuseIndex] === 0;

    if (isIntact) {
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

  // An intact link wires its input into the term. A row with every link
  // intact ANDs each input with its own complement and is never true: that
  // is how an unused row is left, and it is no term. Any other row is one,
  // the row with no link left included: nothing is wired into it, so it is
  // always true (`Y = VCC`). That row was read as unused, and `Y = VCC`
  // was reported as `Y = 0`.
  const isActive = !allFusesIntact;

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
 * Format OLMC equation for display.
 */
export function formatOLMCEquation(
  tracedOLMC: TracedOLMC,
  pinName: string
): string {
  if (tracedOLMC.activeTerms.length === 0) {
    // No term is ever true, so the sum is 0, and an active-low output inverts
    // it: `/Y = GND` holds the pin high. It was reported as 0 either way.
    return `${pinName} = ${tracedOLMC.isActiveHigh ? '0' : '1'}`;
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
