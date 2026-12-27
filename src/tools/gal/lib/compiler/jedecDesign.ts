/**
 * A DESIGN READ BACK FROM ITS FUSES
 * =================================
 *
 * What the views show of a compiled design, worked out from a JEDEC file
 * alone: the operating mode, what each macrocell is, and the pin table. It is
 * the generator read backwards, by the same rules the generator writes by.
 *
 * A fuse map holds less than its source did, and what is gone stays gone:
 *
 * - Pins have no names. They are P1, P2 and so on, and a pin the design does
 *   not use is NC, as a source would name it.
 * - A macrocell nothing was written for and an active-low output that is
 *   never true (`/Y = GND`) are the same fuses. They read as not used.
 * - An enable that is always on reads as that, whether the source asked for
 *   it (`Y.E = VCC`) or left it out.
 * - An input and an unused pin of the GAL20RA10 differ only in whether a
 *   term reads the pin, so that is how they are told apart.
 *
 * @module tools/gal/lib/compiler/jedecDesign
 */

import { buildPinInfo } from './compile';
import { CONTROL_ROW_OFFSETS, createInitialOLMCConfigs, getChipConfig, getPinToFuseMapping } from './constants';
import { calculateFileChecksum } from './jedec';
import { JedecParseError, type ParsedJedec } from './jedecParse';
import type { CompileResult, GalType, JedecData, OLMCConfig, OperatingMode, PinInfo } from './types';

/** A row with every link intact is never true; with none left it is always true; anything else is a term. */
type RowKind = 'never' | 'always' | 'term';

function rowKind(jedec: JedecData, numColumns: number, row: number): RowKind {
  let intact = false;
  let blown = false;
  for (let i = row * numColumns; i < (row + 1) * numColumns; i++) {
    if (jedec.fuseMatrix[i] === 0) intact = true;
    else blown = true;
  }
  return !blown ? 'never' : !intact ? 'always' : 'term';
}

/** The operating mode the SYN and AC0 fuses select, on the devices that have modes. */
function modeOf(galType: GalType, jedec: JedecData): OperatingMode | undefined {
  if (getChipConfig(galType).archBits === null) return undefined;
  if (jedec.synBit === 1) return jedec.ac0Bit === 1 ? 'MODE2' : 'MODE1';
  if (jedec.ac0Bit === 1) return 'MODE3';
  throw new JedecParseError(`The file's SYN and AC0 fuses are both 0, which selects none of the ${galType}'s three modes.`);
}

/** A design as the views take one, from a JEDEC file that was read: `jedecText` is the file as it is. */
export function designFromJedec(parsed: ParsedJedec, jedecText: string): CompileResult {
  const { galType, jedec } = parsed;
  const config = getChipConfig(galType);
  const mode = modeOf(galType, jedec);
  const { numColumns, numOLMCs, olmcRows, olmcSizes, firstOLMCPin } = config;
  const columns = getPinToFuseMapping(galType, mode);

  /** The rows that can be true, each once: an unused row has every link intact and reads every pin. */
  const liveRows: number[] = [];
  for (let row = 0; row < config.rowSize; row++) if (rowKind(jedec, numColumns, row) !== 'never') liveRows.push(row);
  /** Whether any term reads the pin, as itself or negated. */
  const isRead = (pin: number) => {
    const column = columns[pin - 1]!;
    return column >= 0 && liveRows.some((row) => jedec.fuseMatrix[row * numColumns + column] === 0 || jedec.fuseMatrix[row * numColumns + column + 1] === 0);
  };

  const olmcConfigs = createInitialOLMCConfigs(numOLMCs + (config.pseudoOlmcs !== null ? 2 : 0));
  for (let i = 0; i < numOLMCs; i++) {
    const olmc = olmcConfigs[i]!;
    const bit = numOLMCs - 1 - i;
    const rows = Array.from({ length: olmcSizes[i]! }, (_, offset) => rowKind(jedec, numColumns, olmcRows[i]! + offset));
    const activeHigh = jedec.xorBits[bit] === 1;
    const enable = rows[0]!;
    const drives = (pinType: OLMCConfig['pinType'], enableDefault: OLMCConfig['triCon']) => {
      olmc.pinType = pinType;
      olmc.active = activeHigh ? 'HIGH' : 'LOW';
      olmc.triCon = enable === 'term' ? 'DEFINED' : enableDefault;
    };
    olmc.hasFeedback = isRead(firstOLMCPin + i);

    if (config.perOlmcAsyncControls) {
      // Enable, clock, reset and preset rows, then the output's terms. A register is one that has a clock.
      if (enable === 'never') olmc.pinType = olmc.hasFeedback ? 'INPUT' : 'NOTUSED';
      else if (rows[CONTROL_ROW_OFFSETS.CLK] !== 'never') {
        drives('REGOUT', 'NONE');
        olmc.hasClock = true;
        olmc.hasARST = rows[CONTROL_ROW_OFFSETS.ARST] !== 'never';
        olmc.hasAPRST = rows[CONTROL_ROW_OFFSETS.APRST] !== 'never';
      } else drives('TRIOUT', 'VCC');
    } else if (config.interleavesS1) {
      // S1 says combinational; the first row is the enable either way.
      const combinational = jedec.s1Bits[bit] === 1;
      if (enable === 'never') olmc.pinType = combinational ? 'INPUT' : 'NOTUSED';
      else drives(combinational ? 'TRIOUT' : 'REGOUT', combinational ? 'VCC' : 'NONE');
    } else {
      // AC1 says input or tristate. Without it the macrocell drives its pin: combinational in mode 1, a register in mode 3.
      const unwritten = !activeHigh && rows.every((row) => row === 'never');
      if (jedec.ac1Bits[bit] === 1) {
        if (mode === 'MODE1' || enable === 'never') olmc.pinType = 'INPUT';
        else drives('TRIOUT', 'VCC');
      } else if (mode === 'MODE2' || unwritten) olmc.pinType = 'NOTUSED';
      else {
        olmc.pinType = mode === 'MODE1' ? 'COMOUT' : 'REGOUT';
        olmc.active = activeHigh ? 'HIGH' : 'LOW';
      }
    }
  }
  // The GAL22V10's reset and preset terms, one row each: written when they are a term.
  if (config.pseudoOlmcs !== null) {
    for (const index of [config.pseudoOlmcs.ar, config.pseudoOlmcs.sp]) {
      if (rowKind(jedec, numColumns, olmcRows[index]!) === 'term') olmcConfigs[index]!.pinType = 'COMOUT';
    }
  }

  const pins = Array.from({ length: config.numPins }, (_, index) => {
    const pinNumber = index + 1;
    const name = pinNumber === config.numPins / 2 ? 'GND' : pinNumber === config.numPins ? 'VCC' : `P${pinNumber}`;
    return { name, pinNumber, isNegated: false };
  });
  // A pin the design does not use is NC, as a source names it: a macrocell nothing was
  // written for, and an input no term reads.
  const pinInfo = buildPinInfo(galType, pins, olmcConfigs, mode).map((pin): PinInfo => {
    const unused = pin.type === 'NC' || (pin.type === 'INPUT' && pin.olmcIndex === undefined && !isRead(pin.number));
    return unused ? { number: pin.number, name: 'NC', type: 'NC', olmcIndex: undefined, isNegated: false } : pin;
  });

  return {
    success: true,
    galType,
    mode,
    jedec,
    jedecText,
    pinInfo,
    olmcConfigs,
    fuseChecksum: parsed.fuseChecksum,
    fileChecksum: calculateFileChecksum(jedecText),
  };
}
