import type { BusComponent } from "@/tools/ide/lib/types/emulator";
import { parseComponentRange } from "@/tools/ide/lib/core/emulator/components/config-utils";
import type { DiskImage } from "@/tools/ide/lib/core/emulator/disk/types";
import { createDiskImage } from "@/tools/ide/lib/core/emulator/disk/detect";
import { trackBytesOf, writtenTrack } from "@/tools/ide/lib/core/emulator/disk/track-format";

// Status register bits
export const STATUS_BUSY = 0x01;
export const STATUS_DRQ = 0x02;
export const STATUS_TRACK0 = 0x04;      // Type I: head at track 0
export const STATUS_LOST_DATA = 0x04;   // Type II/III: lost data
export const STATUS_CRC_ERROR = 0x08;
export const STATUS_SEEK_ERROR = 0x10;  // Type I
export const STATUS_RNF = 0x10;         // Type II/III: record not found
export const STATUS_HEAD_LOADED = 0x20; // Type I
export const STATUS_WRITE_FAULT = 0x20; // Type II/III writes: the drive did not take what was written
export const STATUS_WRITE_PROT = 0x40;
export const STATUS_NOT_READY = 0x80;

// Command types
export const CMD_RESTORE = 0x00;
export const CMD_SEEK = 0x10;
export const CMD_STEP = 0x20;
export const CMD_STEP_IN = 0x40;
export const CMD_STEP_OUT = 0x60;
export const CMD_READ_SECTOR = 0x80;
export const CMD_WRITE_SECTOR = 0xa0;
export const CMD_READ_ADDR = 0xc0;
export const CMD_READ_TRACK = 0xe0;
export const CMD_WRITE_TRACK = 0xf0;
export const CMD_FORCE_INT = 0xd0;

// Simulated command completion delays (in T-states at 1.78 MHz)
const SEEK_STEP_CYCLES = 1780;   // ~1ms per step
const SECTOR_OP_CYCLES = 17800;  // ~10ms for a sector read/write

/** One turn of a 5.25-inch disk, at 300 a minute: how long Write Track waits for a byte before it gives up. */
export const REVOLUTION_CYCLES = 356_000;

/**
 * How long a drive stays in use after the program last wrote the select
 * latch. The expansion interface holds the selected drive, with its motor
 * running, for a few seconds and then lets it go; a DOS writes the latch
 * again before each thing it does. Two seconds here, which is the light's
 * time on the panel and not a measured one.
 */
export const MOTOR_ON_CYCLES = 2 * 1_780_000;

/**
 * Base class for the TRS-80's floppy disk controller card (WD1771 / WD1793).
 *
 * Named for the card, not the chip. A bare WD1771 has four registers at consecutive
 * addresses; the layout this decodes — drive select at offset 0x00, the printer port it
 * has to keep its hands off at 0x08, the four chip registers at 0x0C-0x0F — is the
 * TRS-80 Expansion Interface's memory map, which is also why this lives under trs80/.
 *
 * Implements all shared FDC logic: register access, Type I/II commands, Read Track and
 * Write Track, tick timing, disk management API.
 *
 * Subclasses override:
 *   - decodeDriveSelect(value): drive/side/density selection
 *   - readDriveSelect(): current drive select register value
 *   - get sectorSize: bytes per sector
 *   - get mfm: whether the card is set to double density
 *   - readAddress(): the Read Address command
 *   - getExtraState(): additional state for getState()
 */
export abstract class Trs80FdcBase implements BusComponent {
  readonly id: string;
  abstract readonly type: string;
  readonly category = "io" as const;
  readonly start: number;
  readonly size: number;

  // FDC registers
  protected statusReg = 0;
  protected trackReg = 0;
  protected sectorReg = 0;
  protected dataReg = 0;

  // Internal state
  protected busy = false;
  protected drq = false;
  protected busyCyclesRemaining = 0;
  protected pendingCommand: (() => void) | null = null;
  protected stepDirection = 1; // +1 = in, -1 = out
  /** Which command class last ran — the status register's bits 2 and 5 depend on it.
   *  The chip comes out of reset having done a Restore, which is Type I. */
  protected lastCommandClass: 1 | 2 | 3 = 1;

  // Drive state
  protected currentDrive = 0;
  /** What is left of the time the selected drive is held, with its motor running. */
  private motorCyclesRemaining = 0;
  protected headPosition: number[] = [0, 0, 0, 0];
  protected disks: (DiskImage | null)[] = [null, null, null, null];

  // Sector data buffer for Type II read/write
  protected sectorBuffer: Uint8Array | null = null;
  protected sectorBufferIndex = 0;

  /** Write Track: the bytes the program has sent so far, and how much of the track they fill. */
  private trackStream: number[] | null = null;
  private trackFilled = 0;

  constructor(id: string, config: Record<string, unknown>, defaultStart: number) {
    this.id = id;
    const range = parseComponentRange(config, { start: defaultStart, size: 0x10 });
    this.start = range.start;
    this.size = range.size;
  }

  /** Bytes per sector — override in subclasses for density-dependent sizing. */
  protected get sectorSize(): number {
    return 256;
  }

  /** The side of the disk the head is on. A card with no side select has the first. */
  protected get side(): number {
    return 0;
  }

  /** Whether the card is set to double density (MFM). One that has only single density never is. */
  protected get mfm(): boolean {
    return false;
  }

  /** Decode drive select register write (drive number, side, density, etc.). */
  protected abstract decodeDriveSelect(value: number): void;

  /** Read the drive select register value. */
  protected abstract readDriveSelect(): number;

  /** Read Address. A card that does not have it answers Record Not Found. */
  protected readAddress(): void {
    this.busy = false;
    this.statusReg |= STATUS_RNF;
  }

  /** Return extra state fields for getState(). */
  protected getExtraState(): Record<string, unknown> {
    return {};
  }

  /** What a read would give, with nothing changed by it: for a debugger looking at the register. */
  peek(address: number): number | undefined {
    return this.read(address, true);
  }

  read(address: number, quiet = false): number | undefined {
    const offset = address - this.start;
    if (offset < 0 || offset >= this.size) return undefined;

    switch (offset) {
      case 0x00: // Drive select
        return this.readDriveSelect();

      // 0x08 is the printer port, not ours. Answering it with a hardcoded "ready" is
      // what kept a real printer component mapped at $37E8 from ever being reached —
      // it is added dynamically, so it lands behind the FDC in component order.
      case 0x08:
        return undefined;

      case 0x0c: // Status register
        return this.getStatus();

      case 0x0d: // Track register
        return this.trackReg;

      case 0x0e: // Sector register
        return this.sectorReg;

      case 0x0f: // Data register
        // A look shows the byte a read would take, and leaves it to be taken.
        if (quiet) return this.sectorBuffer && this.drq ? this.sectorBuffer[this.sectorBufferIndex] : this.dataReg;
        if (this.sectorBuffer && this.drq) {
          this.dataReg = this.sectorBuffer[this.sectorBufferIndex++];
          if (this.sectorBufferIndex >= this.sectorBuffer.length) {
            this.drq = false;
            this.busy = false;
            this.sectorBuffer = null;
          }
        }
        return this.dataReg;

      default:
        return 0xff;
    }
  }

  write(address: number, value: number): boolean {
    const offset = address - this.start;
    if (offset < 0 || offset >= this.size) return false;

    switch (offset) {
      case 0x00: // Drive select
        this.decodeDriveSelect(value);
        // A drive bit holds that drive for a while. None lets the drive go at once.
        this.motorCyclesRemaining = value & 0x0f ? MOTOR_ON_CYCLES : 0;
        return true;

      // Printer data: decline, so the write falls through to whatever is mapped there.
      // Returning true accepted the byte and dropped it on the floor.
      case 0x08:
        return false;

      case 0x0c: // Command register
        this.executeCommand(value);
        return true;

      case 0x0d: // Track register
        this.trackReg = value;
        return true;

      case 0x0e: // Sector register
        this.sectorReg = value;
        return true;

      case 0x0f: // Data register
        this.dataReg = value;
        if (this.trackStream && this.drq) {
          this.trackStream.push(value);
          // F7 is written as the two bytes of a CRC; every other byte as one.
          this.trackFilled += value === 0xf7 ? 2 : 1;
          if (this.trackFilled >= trackBytesOf(this.mfm)) this.finishWriteTrack(false);
          // The disk turns on: the program has a turn of it to send the next.
          else this.busyCyclesRemaining = REVOLUTION_CYCLES;
          return true;
        }
        if (this.sectorBuffer && this.drq) {
          this.sectorBuffer[this.sectorBufferIndex++] = value;
          if (this.sectorBufferIndex >= this.sectorBuffer.length) {
            this.drq = false;
            this.finishWriteSector();
          }
        }
        return true;

      default:
        return true;
    }
  }

  tick(tStates: number): void {
    if (this.motorCyclesRemaining > 0) this.motorCyclesRemaining = Math.max(0, this.motorCyclesRemaining - tStates);
    if (!this.busy || this.busyCyclesRemaining <= 0) return;

    this.busyCyclesRemaining -= tStates;
    if (this.busyCyclesRemaining <= 0) {
      this.busyCyclesRemaining = 0;
      if (this.pendingCommand) {
        const cmd = this.pendingCommand;
        this.pendingCommand = null;
        cmd();
      }
    }
  }

  reset(): void {
    this.statusReg = 0;
    this.trackReg = 0;
    this.sectorReg = 0;
    this.dataReg = 0;
    this.busy = false;
    this.drq = false;
    this.busyCyclesRemaining = 0;
    this.pendingCommand = null;
    this.stepDirection = 1;
    this.lastCommandClass = 1;
    this.currentDrive = 0;
    this.motorCyclesRemaining = 0;
    this.headPosition.fill(0);
    this.sectorBuffer = null;
    this.sectorBufferIndex = 0;
    this.trackStream = null;
  }

  getState(): Record<string, unknown> {
    return {
      currentDrive: this.currentDrive,
      trackReg: this.trackReg,
      sectorReg: this.sectorReg,
      dataReg: this.dataReg,
      status: this.getStatus(),
      busy: this.busy,
      headPositions: [...this.headPosition],
      disksLoaded: this.disks.map((d) => d !== null),
      ...this.getExtraState(),
    };
  }

  // --- Disk management API (duck-typed for worker discovery) ---

  loadDisk(drive: number, data: Uint8Array, format: string): void {
    if (drive < 0 || drive > 3) return;
    this.disks[drive] = createDiskImage(data, format);
    this.headPosition[drive] = 0;
  }

  ejectDisk(drive: number): void {
    if (drive < 0 || drive > 3) return;
    this.disks[drive] = null;
  }

  getDiskBytes(drive: number): Uint8Array | null {
    return this.disks[drive]?.toBytes() ?? null;
  }

  getDriveState(): { drive: number; track: number; loaded: boolean; active: boolean }[] {
    return this.disks.map((disk, i) => ({
      drive: i,
      track: this.headPosition[i],
      loaded: disk !== null,
      // The drive's light: the one selected, while it is held or a command is at work on it. Disk or no disk.
      active: i === this.currentDrive && (this.motorCyclesRemaining > 0 || this.busy),
    }));
  }

  // --- Private ---

  protected getStatus(): number {
    // No disk loaded: return raw statusReg (0x00 after reset per WD1771 datasheet).
    // This makes the FDC invisible to the Level II BASIC NMI handler at 0x0066,
    // which reads 0x37EC and boots from disk only if (status + 1) >= 2.
    if (!this.disks[this.currentDrive]) return this.statusReg;
    // Disk loaded: reflect actual drive state
    let status = this.statusReg & ~STATUS_NOT_READY;
    if (this.busy) status |= STATUS_BUSY;
    if (this.drq) status |= STATUS_DRQ;
    // Bits 2 and 5 mean different things depending on which class of command last ran:
    // TRACK 0 / HEAD LOADED after a Type I, LOST DATA / RECORD TYPE after a Type II or
    // III. Setting them unconditionally told every driver that a sector read had lost
    // data — whenever the head happened to be sitting on track 0.
    if (this.lastCommandClass === 1) {
      if (this.headPosition[this.currentDrive] === 0) status |= STATUS_TRACK0;
      status |= STATUS_HEAD_LOADED;
    }
    return status;
  }

  private executeCommand(cmd: number): void {
    // Force interrupt always works, even when busy
    if ((cmd & 0xf0) === CMD_FORCE_INT) {
      // Per the datasheet, Force Interrupt leaves the status register in its Type I form.
      this.lastCommandClass = 1;
      this.busy = false;
      this.drq = false;
      this.busyCyclesRemaining = 0;
      this.pendingCommand = null;
      this.sectorBuffer = null;
      // A track half sent is given up: nothing of it is written.
      this.trackStream = null;
      return;
    }

    // Ignore commands while busy
    if (this.busy) return;

    const cmdGroup = cmd & 0xf0;
    if (cmdGroup < 0x80) {
      this.lastCommandClass = 1;
      this.executeTypeI(cmd);
    } else if (cmdGroup < 0xc0) {
      this.lastCommandClass = 2;
      this.executeTypeII(cmd);
    } else {
      this.lastCommandClass = 3;
      this.executeTypeIII(cmd);
    }
  }

  private executeTypeI(cmd: number): void {
    // RESTORE and SEEK are told apart by bit 4. In the three step commands
    // bit 4 is a flag - take the track register along with the head - and no
    // part of which command it is: read as part of it, 30H, 50H and 70H
    // were no command, and the head did not move.
    const isStep = cmd >= 0x20;
    const cmdType = isStep ? cmd & 0xe0 : cmd & 0xf0;
    const updateTrack = isStep && (cmd & 0x10) !== 0;

    this.busy = true;
    this.drq = false;
    this.statusReg &= ~(STATUS_SEEK_ERROR | STATUS_CRC_ERROR);

    let targetTrack: number;

    switch (cmdType) {
      case CMD_RESTORE:
        targetTrack = 0;
        break;
      case CMD_SEEK:
        targetTrack = this.dataReg;
        break;
      case CMD_STEP:
        targetTrack = this.headPosition[this.currentDrive] + this.stepDirection;
        break;
      case CMD_STEP_IN:
        this.stepDirection = 1;
        targetTrack = this.headPosition[this.currentDrive] + 1;
        break;
      case CMD_STEP_OUT:
        this.stepDirection = -1;
        targetTrack = this.headPosition[this.currentDrive] - 1;
        break;
      default:
        this.busy = false;
        return;
    }

    targetTrack = Math.max(0, targetTrack);
    const steps = Math.abs(targetTrack - this.headPosition[this.currentDrive]);
    const delayCycles = Math.max(SEEK_STEP_CYCLES, steps * SEEK_STEP_CYCLES);

    this.busyCyclesRemaining = delayCycles;
    const stepped = this.stepDirection;
    this.pendingCommand = () => {
      this.headPosition[this.currentDrive] = targetTrack;
      if (cmdType === CMD_RESTORE || cmdType === CMD_SEEK) {
        this.trackReg = targetTrack;
      } else if (updateTrack) {
        // The register counts the step. The controller does not know where
        // the head is, only that it reached track 0 when the drive says so.
        this.trackReg = targetTrack === 0 && stepped < 0 ? 0 : (this.trackReg + stepped) & 0xff;
      }
      this.busy = false;
    };
  }

  private executeTypeII(cmd: number): void {
    const isWrite = !!(cmd & 0x20);
    const disk = this.disks[this.currentDrive];

    this.busy = true;
    this.drq = false;
    this.statusReg &= ~(STATUS_LOST_DATA | STATUS_RNF | STATUS_CRC_ERROR | STATUS_WRITE_PROT | STATUS_WRITE_FAULT);

    if (!disk) {
      this.statusReg |= STATUS_RNF;
      this.busy = false;
      return;
    }

    // A protected disk ends a write before a byte is asked for. The bit was
    // only ever cleared, and a protected image was written to.
    if (isWrite && disk.writeProtected) {
      this.statusReg |= STATUS_WRITE_PROT;
      this.busy = false;
      return;
    }

    this.busyCyclesRemaining = SECTOR_OP_CYCLES;
    this.pendingCommand = () => {
      if (isWrite) {
        this.startWriteSector(disk);
      } else {
        this.startReadSector(disk);
      }
    };
  }

  /** Type III: Read Address, Read Track and Write Track. */
  private executeTypeIII(cmd: number): void {
    switch (cmd & 0xf0) {
      case CMD_WRITE_TRACK:
        this.startWriteTrack();
        break;
      case CMD_READ_ADDR:
        this.readAddress();
        break;
      default:
        this.startReadTrack();
    }
  }

  /**
   * Read Track: the whole track as it lies on the disk, gaps and marks and
   * CRCs and all, from one index pulse to the next. No CRC is checked. The
   * bytes are offered as fast as the program takes them, as a sector's are.
   */
  private startReadTrack(): void {
    const disk = this.disks[this.currentDrive];
    this.statusReg &= ~(STATUS_LOST_DATA | STATUS_RNF | STATUS_CRC_ERROR | STATUS_WRITE_PROT | STATUS_WRITE_FAULT);
    if (!disk) {
      this.statusReg |= STATUS_RNF;
      return;
    }
    this.busy = true;
    this.busyCyclesRemaining = SECTOR_OP_CYCLES;
    this.pendingCommand = () => {
      this.sectorBuffer = disk.readTrack(this.headPosition[this.currentDrive], this.side, this.mfm);
      this.sectorBufferIndex = 0;
      this.drq = true;
    };
  }

  /**
   * Write Track, which a DOS formats a disk with. As the FD179X data sheet
   * has it: a byte is asked for at once; the track is written from one index
   * pulse to the next; a first byte that never comes ends the command with
   * Lost Data and nothing written, and a later one is written as zeroes.
   *
   * Here the bytes are taken as fast as the program sends them, for one
   * turn's worth, and the program is given a turn of the disk for each.
   */
  private startWriteTrack(): void {
    const disk = this.disks[this.currentDrive];
    this.statusReg &= ~(STATUS_LOST_DATA | STATUS_RNF | STATUS_CRC_ERROR | STATUS_WRITE_PROT | STATUS_WRITE_FAULT);
    if (!disk) {
      this.statusReg |= STATUS_RNF;
      return;
    }
    if (disk.writeProtected) {
      this.statusReg |= STATUS_WRITE_PROT;
      return;
    }
    this.trackStream = [];
    this.trackFilled = 0;
    this.busy = true;
    this.drq = true;
    this.busyCyclesRemaining = REVOLUTION_CYCLES;
    this.pendingCommand = () => this.finishWriteTrack(true);
  }

  /** The track is on the disk: laid out in the image, or refused by it. */
  private finishWriteTrack(lostData: boolean): void {
    const stream = this.trackStream ?? [];
    const disk = this.disks[this.currentDrive];
    this.trackStream = null;
    this.drq = false;
    this.busy = false;
    this.busyCyclesRemaining = 0;
    this.pendingCommand = null;
    if (lostData) this.statusReg |= STATUS_LOST_DATA;
    if (stream.length === 0 || !disk) return;
    const written = writtenTrack(stream, this.mfm, trackBytesOf(this.mfm));
    // An image that cannot hold the layout did not take the write, and says so as a drive does.
    if (!disk.formatTrack(this.headPosition[this.currentDrive], this.side, written)) this.statusReg |= STATUS_WRITE_FAULT;
  }

  private startReadSector(disk: DiskImage): void {
    const data = disk.readSector(this.headPosition[this.currentDrive], this.sectorReg, this.side);
    if (!data) {
      this.statusReg |= STATUS_RNF;
      this.busy = false;
      return;
    }
    this.sectorBuffer = new Uint8Array(data);
    this.sectorBufferIndex = 0;
    this.drq = true;
  }

  private startWriteSector(disk: DiskImage): void {
    // The controller looks for the sector's ID before it asks for a byte.
    // This asked only whether the numbers were within the disk's size: a
    // sector the track does not have was taken whole, dropped, and the
    // command ended clean.
    if (!disk.readSector(this.headPosition[this.currentDrive], this.sectorReg, this.side)) {
      this.statusReg |= STATUS_RNF;
      this.busy = false;
      return;
    }
    this.sectorBuffer = new Uint8Array(this.sectorSize);
    this.sectorBufferIndex = 0;
    this.drq = true;
  }

  private finishWriteSector(): void {
    const disk = this.disks[this.currentDrive];
    // A write the image did not take is not one that happened.
    if (disk && this.sectorBuffer && !disk.writeSector(this.headPosition[this.currentDrive], this.sectorReg, this.sectorBuffer, this.side)) {
      this.statusReg |= STATUS_RNF;
    }
    this.sectorBuffer = null;
    this.busy = false;
  }
}
