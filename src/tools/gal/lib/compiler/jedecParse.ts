/**
 * JEDEC FILE READER
 * =================
 *
 * The other way round from `jedec.ts`: a JEDEC fuse map's text into the fuses
 * it programs, sorted into the fields the rest of the tool reads them by.
 *
 * A JEDEC file (JESD3) is a run of fields, each opened by a letter and closed
 * by an asterisk, between an STX and an ETX character:
 *
 *   QF<n>          how many fuses the device has
 *   F<0|1>         what a fuse is where no list sets it
 *   G<0|1>         the security fuse
 *   L<addr> <bits> fuses, from an address on
 *   C<hex>         the checksum of all the fuses
 *
 * Notes, test vectors and the rest are passed over. The device is known by
 * its fuse count, which is different for each of the four GALs.
 *
 * The text is a file's, so nothing in it is taken on trust: the fuse count
 * has to be one of the four, a list has to lie within it, and the whole is
 * read in one pass.
 *
 * @module tools/gal/lib/compiler/jedecParse
 */

import { AC1_SIZE, getChipConfig, PT_SIZE, SIG_SIZE } from './constants';
import { calculateFuseChecksum } from './jedec';
import { GAL_TYPES, type GalType, type JedecData } from './types';

/** What a JEDEC file cannot be read for, in words for the person who opened it. */
export class JedecParseError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'JedecParseError';
  }
}

export interface ParsedJedec {
  /** The device, by the file's fuse count. */
  galType: GalType;
  jedec: JedecData;
  /** Whether the file sets the security fuse (its G field). */
  securityFuse: boolean;
  /** The checksum of the fuses as they were read. */
  fuseChecksum: number;
  /** The checksum the file states (its C field), when it states one. */
  statedFuseChecksum?: number;
}

/** A GAL's fuse map is a few kilobytes. This is room for one with notes and test vectors, and no more. */
export const MAX_JEDEC_CHARS = 1_000_000;
/** What a file over that is refused with, by whoever sees its size first. */
export const JEDEC_TOO_LARGE = "The file is too large to be a GAL's JEDEC fuse map.";

const STX = '\x02';
const ETX = '\x03';

const DEVICES = GAL_TYPES.map((galType) => `${galType} (${getChipConfig(galType).numFuses} fuses)`).join(', ');

const isSpace = (char: string) => char === ' ' || char === '\n' || char === '\r' || char === '\t';

/** The fields between STX and ETX; a file that has lost them (pasted from somewhere) is read whole. */
function fieldsOf(text: string): string[] {
  const start = text.indexOf(STX);
  const end = text.indexOf(ETX, start + 1);
  const body = text.slice(start + 1, end < 0 ? text.length : end);
  // What stands before the first asterisk is the design's description, not a field.
  return body.split('*').slice(1);
}

/** Reads a JEDEC fuse map for one of the four GALs. Throws a JedecParseError that says what is wrong with the file. */
export function parseJedec(text: string): ParsedJedec {
  if (text.length > MAX_JEDEC_CHARS) throw new JedecParseError(JEDEC_TOO_LARGE);

  // Said first, and of the file as a whole: a source or a letter opened as a fuse map has
  // asterisks too, and would otherwise be told of a checksum or a fuse list it never had.
  const fields = fieldsOf(text).map((field) => field.trim());
  if (!fields.some((field) => /^Q\s*F/i.test(field))) throw new JedecParseError('The file states no fuse count (QF), so it is not a JEDEC fuse map.');

  let galType: GalType | undefined;
  let fuses: number[] | undefined;
  let defaultFuse = 0;
  let securityFuse = false;
  let statedFuseChecksum: number | undefined;

  for (const field of fields) {
    const value = field.slice(1).trim();
    switch (field[0]?.toUpperCase()) {
      case 'Q': {
        if (value[0]?.toUpperCase() !== 'F') break;
        const count = value.slice(1).trim();
        if (fuses) throw new JedecParseError('The file states its fuse count (QF) twice.');
        // A refusal is read by people and by agents: it quotes digits of the file, and nothing else of it.
        if (!/^\d+$/.test(count)) throw new JedecParseError('The file\'s fuse count (QF) is not a number.');
        const device = count.length <= 7 ? GAL_TYPES.find((candidate) => getChipConfig(candidate).numFuses === Number(count)) : undefined;
        if (!device) throw new JedecParseError(`The file is for a device with ${count.slice(0, 12)} fuses. The GAL Assembler reads ${DEVICES}.`);
        galType = device;
        // Not set yet: a fuse no list names takes the default, which may stand after the lists.
        fuses = new Array<number>(getChipConfig(device).numFuses).fill(-1);
        break;
      }
      case 'F':
        if (value !== '0' && value !== '1') throw new JedecParseError('The default fuse state (F) is neither 0 nor 1.');
        defaultFuse = Number(value);
        break;
      case 'G':
        if (value !== '0' && value !== '1') throw new JedecParseError('The security fuse (G) is neither 0 nor 1.');
        securityFuse = value === '1';
        break;
      case 'L': {
        if (!fuses) throw new JedecParseError('The file lists fuses (L) before it states how many there are (QF).');
        let at = 0;
        while (at < value.length && !isSpace(value[at]!)) at++;
        const address = value.slice(0, at);
        if (!/^\d{1,7}$/.test(address)) throw new JedecParseError('A fuse list (L) does not start with a fuse number.');
        let fuse = Number(address);
        for (; at < value.length; at++) {
          const bit = value[at]!;
          if (isSpace(bit)) continue;
          if (bit !== '0' && bit !== '1') throw new JedecParseError(`The fuse list at ${address} holds something other than 0 and 1.`);
          if (fuse >= fuses.length) throw new JedecParseError(`The fuse list at ${address} runs past the device's last fuse (${fuses.length - 1}).`);
          fuses[fuse++] = bit === '1' ? 1 : 0;
        }
        break;
      }
      case 'C':
        if (!/^[0-9a-fA-F]{1,4}$/.test(value)) throw new JedecParseError('The fuse checksum (C) is not a hexadecimal number of up to four digits.');
        statedFuseChecksum = parseInt(value, 16);
        break;
      default:
        // Notes, test vectors, pin counts and whatever else a programmer's file carries.
        break;
    }
  }

  // There is a QF field, or the file was refused above; it named a device, or was refused where it stood.
  if (!galType || !fuses) throw new JedecParseError('The file states no fuse count (QF), so it is not a JEDEC fuse map.');
  for (let i = 0; i < fuses.length; i++) if (fuses[i] === -1) fuses[i] = defaultFuse;

  const jedec = fieldsOfFuses(galType, fuses);
  return { galType, jedec, securityFuse, fuseChecksum: calculateFuseChecksum(galType, jedec), ...(statedFuseChecksum !== undefined && { statedFuseChecksum }) };
}

/**
 * The fuses of a device, sorted into the fields `formatJedec` writes them from. A field the
 * device does not have is as the generator leaves it, so a file read back equals what was written.
 */
function fieldsOfFuses(galType: GalType, fuses: readonly number[]): JedecData {
  const config = getChipConfig(galType);
  const xorBits = new Array<number>(10).fill(0);
  const s1Bits = new Array<number>(10).fill(0);
  let at = config.xorAddress;
  for (let i = 0; i < config.numOLMCs; i++) {
    xorBits[i] = fuses[at++]!;
    if (config.interleavesS1) s1Bits[i] = fuses[at++]!;
  }
  const arch = config.archBits;
  return {
    fuseMatrix: fuses.slice(0, config.logicSize),
    xorBits,
    signature: fuses.slice(config.signatureAddress, config.signatureAddress + SIG_SIZE),
    ac1Bits: arch ? fuses.slice(arch.ac1, arch.ac1 + AC1_SIZE) : new Array<number>(AC1_SIZE).fill(0),
    ptBits: arch ? fuses.slice(arch.pt, arch.pt + PT_SIZE) : new Array<number>(PT_SIZE).fill(1),
    synBit: arch ? fuses[arch.syn]! : 0,
    ac0Bit: arch ? fuses[arch.ac0]! : 0,
    s1Bits,
  };
}
