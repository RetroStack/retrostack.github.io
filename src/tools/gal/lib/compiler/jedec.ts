/**
 * GAL COMPILER JEDEC OUTPUT FORMATTER
 * ====================================
 *
 * The JEDEC formatter is the final stage of the compilation pipeline. It takes
 * the generated fuse data and formats it according to the JEDEC (Joint Electron
 * Device Engineering Council) standard for programmable logic devices.
 *
 * JEDEC FILE FORMAT
 * -----------------
 * The JEDEC format is a text-based file format used by device programmers.
 * It consists of:
 *
 * 1. HEADER: Human-readable information (not part of checksum)
 * 2. STX: Start of data marker (ASCII 0x02)
 * 3. COMMANDS: Fields starting with * containing fuse data
 * 4. ETX: End of data marker (ASCII 0x03)
 * 5. CHECKSUM: File checksum (hex, 4 digits)
 *
 * JEDEC COMMANDS
 * --------------
 * - *F0: Default fuse state (0 = unprogrammed, 1 = programmed)
 * - *G0/G1: Security fuse (0 = off, 1 = on)
 * - *QFnnnn: Total number of fuses
 * - *Lnnnn data: Fuse data at address nnnn
 * - *Cxxxx: Fuse checksum (16-bit hex)
 *
 * CHECKSUM CALCULATION
 * --------------------
 * Two checksums are used:
 * 1. Fuse checksum: Sum of all fuse bits, grouped into bytes
 * 2. File checksum: Sum of all characters between STX and ETX (inclusive)
 *
 * Both are 16-bit values displayed as 4 hex digits.
 */

import type { GalType, JedecData } from './types';
import { getChipConfig, SIG_SIZE } from './constants';

/**
 * Format JEDEC data into a string suitable for programming.
 */
export function formatJedec(
  galType: GalType,
  jedec: JedecData,
  securityFuse: boolean = false
): { text: string; fuseChecksum: number; fileChecksum: number } {
  const formatter = new JedecFormatter(galType, jedec, securityFuse);
  return formatter.format();
}

/**
 * Calculate only the fuse checksum (useful for verification).
 */
export function calculateFuseChecksum(galType: GalType, jedec: JedecData): number {
  const formatter = new JedecFormatter(galType, jedec, false);
  return formatter.calculateFuseChecksum();
}

/**
 * The JedecFormatter class handles JEDEC file generation.
 */
class JedecFormatter {
  private galType: GalType;
  private jedec: JedecData;
  private securityFuse: boolean;
  private config: ReturnType<typeof getChipConfig>;
  private lines: string[] = [];

  constructor(galType: GalType, jedec: JedecData, securityFuse: boolean) {
    this.galType = galType;
    this.jedec = jedec;
    this.securityFuse = securityFuse;
    this.config = getChipConfig(galType);
  }

  /**
   * Format the complete JEDEC file.
   */
  format(): { text: string; fuseChecksum: number; fileChecksum: number } {
    // Build the JEDEC content
    this.writeHeader();
    this.lines.push('\x02'); // STX - Start of data
    this.writeBody();
    this.lines.push('\x03'); // ETX - End of data

    // Calculate checksums
    const fuseChecksum = this.calculateFuseChecksum();
    const bodyText = this.lines.join('\n');
    const fileChecksum = this.calculateFileChecksum(bodyText);

    // Add file checksum
    const fullText = bodyText + '\n' + fileChecksum.toString(16).padStart(4, '0');

    return {
      text: fullText,
      fuseChecksum,
      fileChecksum,
    };
  }

  /**
   * Write the header section (human-readable info).
   */
  private writeHeader(): void {
    this.lines.push('');
    this.lines.push('Used Program:   GALasm 2.1');
    this.lines.push('GAL-Assembler:  GALasm 2.1');
    this.lines.push(`Device:         ${this.galType}`);
    this.lines.push('');
  }

  /**
   * Write the body section (JEDEC commands).
   */
  private writeBody(): void {
    // Default fuse state
    this.lines.push('*F0');

    // Security fuse
    this.lines.push(this.securityFuse ? '*G1' : '*G0');

    // Total number of fuses
    this.lines.push(`*QF${this.config.numFuses}`);

    // Fuse matrix data
    this.writeFuseMatrix();

    // XOR bits
    this.writeXorBits();

    // Signature
    this.writeSignature();

    // AC1, PT, SYN and AC0 bits (only chips with operating modes have them)
    const arch = this.config.archBits;
    if (arch !== null) {
      this.writeAC1Bits(arch.ac1);
      this.writePTBits(arch.pt);
      this.writeSYNBit(arch.syn);
      this.writeAC0Bit(arch.ac0);
    }

    // Fuse checksum
    const fuseChecksum = this.calculateFuseChecksum();
    this.lines.push(`*C${fuseChecksum.toString(16).padStart(4, '0')}`);

    // Closing asterisk
    this.lines.push('*');
  }

  /**
   * Write the fuse matrix data.
   * Only writes rows that contain at least one set fuse (1).
   */
  private writeFuseMatrix(): void {
    const { rowSize, numColumns } = this.config;

    for (let row = 0; row < rowSize; row++) {
      const rowStart = row * numColumns;
      const rowEnd = rowStart + numColumns;

      // Check if this row has any set fuses
      let hasSetFuse = false;
      for (let i = rowStart; i < rowEnd; i++) {
        if (this.jedec.fuseMatrix[i] === 1) {
          hasSetFuse = true;
          break;
        }
      }

      // Only output rows with set fuses
      if (hasSetFuse) {
        let rowData = '';
        for (let i = rowStart; i < rowEnd; i++) {
          rowData += this.jedec.fuseMatrix[i].toString();
        }
        this.lines.push(`*L${rowStart.toString().padStart(4, '0')} ${rowData}`);
      }
    }
  }

  /**
   * Write the XOR (polarity) bits.
   */
  private writeXorBits(): void {
    const xorSize = this.config.numOLMCs;
    const bitNum = this.config.xorAddress;
    let data = '';

    for (let i = 0; i < xorSize; i++) {
      data += this.jedec.xorBits[i].toString();

      if (this.config.interleavesS1) {
        data += this.jedec.s1Bits[i].toString();
      }
    }

    this.lines.push(`*L${bitNum.toString().padStart(4, '0')} ${data}`);
  }

  /**
   * Write the signature.
   */
  private writeSignature(): void {
    const sigAddress = this.config.signatureAddress;
    let data = '';
    for (let i = 0; i < SIG_SIZE; i++) {
      data += this.jedec.signature[i].toString();
    }
    this.lines.push(`*L${sigAddress.toString().padStart(4, '0')} ${data}`);
  }

  /**
   * Write AC1 bits (GAL16V8/GAL20V8).
   */
  private writeAC1Bits(address: number): void {
    let data = '';
    for (let i = 0; i < 8; i++) {
      data += this.jedec.ac1Bits[i].toString();
    }
    this.lines.push(`*L${address.toString().padStart(4, '0')} ${data}`);
  }

  /**
   * Write PT bits (GAL16V8/GAL20V8).
   */
  private writePTBits(address: number): void {
    let data = '';
    for (let i = 0; i < 64; i++) {
      data += this.jedec.ptBits[i].toString();
    }
    this.lines.push(`*L${address.toString().padStart(4, '0')} ${data}`);
  }

  /**
   * Write SYN bit (GAL16V8/GAL20V8).
   */
  private writeSYNBit(address: number): void {
    this.lines.push(`*L${address.toString().padStart(4, '0')} ${this.jedec.synBit}`);
  }

  /**
   * Write AC0 bit (GAL16V8/GAL20V8).
   */
  private writeAC0Bit(address: number): void {
    this.lines.push(`*L${address.toString().padStart(4, '0')} ${this.jedec.ac0Bit}`);
  }

  /**
   * Calculate the fuse checksum.
   * This is a 16-bit sum of all fuse bits, grouped into bytes (8 bits).
   */
  calculateFuseChecksum(): number {
    let checksum = 0;
    let byte = 0;
    let bitCount = 0;

    // This follows the original C algorithm for each GAL type
    const data = this.collectFuseData();

    for (let i = 0; i < data.length; i++) {
      byte |= data[i] << (bitCount % 8);
      bitCount++;

      if (bitCount % 8 === 0) {
        checksum = (checksum + byte) % 0x10000;
        byte = 0;
      }
    }

    // Add any remaining bits
    if (bitCount % 8 !== 0) {
      checksum = (checksum + byte) % 0x10000;
    }

    return checksum;
  }

  /**
   * Collect all fuse data in order for checksum calculation.
   */
  private collectFuseData(): number[] {
    const data: number[] = [];

    // Add fuse matrix
    const logicSize = this.config.logicSize;
    for (let i = 0; i < logicSize; i++) {
      data.push(this.jedec.fuseMatrix[i]);
    }

    // Add XOR bits (with the S1 bits interleaved where the chip has them)
    const xorSize = this.config.numOLMCs;
    for (let i = 0; i < xorSize; i++) {
      data.push(this.jedec.xorBits[i]);
      if (this.config.interleavesS1) {
        data.push(this.jedec.s1Bits[i]);
      }
    }

    // Add signature
    for (let i = 0; i < SIG_SIZE; i++) {
      data.push(this.jedec.signature[i]);
    }

    // Chips with operating modes: add AC1, PT, SYN, AC0
    if (this.config.archBits !== null) {
      for (let i = 0; i < 8; i++) {
        data.push(this.jedec.ac1Bits[i]);
      }
      for (let i = 0; i < 64; i++) {
        data.push(this.jedec.ptBits[i]);
      }
      data.push(this.jedec.synBit);
      data.push(this.jedec.ac0Bit);
    }

    return data;
  }

  /**
   * Calculate the file checksum.
   * Sum of all characters between STX (0x02) and ETX (0x03), inclusive.
   */
  private calculateFileChecksum(text: string): number {
    return calculateFileChecksum(text);
  }
}

/**
 * The file checksum of a JEDEC text: the sum of its characters from STX
 * (0x02) to ETX (0x03), both counted. A text with no STX has none to sum.
 */
export function calculateFileChecksum(text: string): number {
  let checksum = 0;
  let inData = false;

  for (let i = 0; i < text.length; i++) {
    const char = text.charCodeAt(i);

    if (char === 0x02) {
      // Start of data
      inData = true;
    }

    if (inData) {
      checksum = (checksum + char) % 0x10000;

      if (char === 0x03) {
        // End of data
        break;
      }
    }
  }

  return checksum;
}
