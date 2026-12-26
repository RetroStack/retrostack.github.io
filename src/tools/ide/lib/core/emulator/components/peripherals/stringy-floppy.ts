import type { BusComponent } from "@/tools/ide/lib/types/emulator";

/**
 * Exatron Stringy Floppy — endless-loop tape cartridge drive.
 *
 * A faster alternative to cassette storage for the TRS-80. Uses small
 * tape cartridges ("wafers") in a continuous loop.
 *
 * This is a simplified drive with two ports and commands of its own, for a
 * program written to them. The Exatron unit was worked through its own ROM,
 * enabled from BASIC with SYSTEM and /12345, over a bit-serial line at 7200
 * bits a second (trs-80.org, "The Exatron Stringy Floppy"). None of that is
 * modelled, so the ROM's @SAVE and @LOAD do not run on this.
 *
 * I/O port (configurable, default 0xF8):
 *   Read:  Status register
 *     Bit 0 — Data ready (byte available to read)
 *     Bit 1 — Write ready
 *     Bit 2 — Motor running
 *     Bit 3 — Write protected
 *     Bit 4 — At index marker (start of loop)
 *     Bit 7 — Busy
 *   Write: Command/data register
 *     When motor off: command byte
 *       0x01 = Start motor
 *       0x02 = Stop motor
 *       0x10 = Read mode
 *       0x20 = Write mode
 *       0x40 = Rewind to index
 *     When in write mode: data byte to record
 *
 * Data port (configurable, default 0xF9):
 *   Read:  Data byte from tape
 *   Write: Data byte to tape
 */
export class StringyFloppy implements BusComponent {
  readonly id: string;
  readonly type = "stringy-floppy";
  readonly category = "io" as const;
  readonly ioPortRange: { start: number; end: number };

  private statusPort: number;
  private dataPort: number;

  // Motor and mode state
  private motorOn = false;
  private readMode = false;
  private writeMode = false;
  private writeProtected = false;

  // Tape data — represents the endless loop
  private waferData: Uint8Array | null = null;
  private waferLength = 0;
  private position = 0; // current byte position in the loop
  private atIndex = true; // at the start/index marker

  // Data I/O
  private dataReady = false;
  private readByte = 0;
  private busy = false;

  // Timing
  private cycleCounter = 0;
  private readonly cyclesPerByte: number;

  constructor(id: string, config: Record<string, unknown>) {
    this.id = id;
    this.statusPort = (config.statusPort as number) ?? 0xf8;
    this.dataPort = (config.dataPort as number) ?? 0xf9;
    this.ioPortRange = {
      start: Math.min(this.statusPort, this.dataPort),
      end: Math.max(this.statusPort, this.dataPort),
    };
    const clockHz = (config.clockHz as number) ?? 1780000;
    // ~300 bytes/second transfer rate (typical for stringy floppy)
    this.cyclesPerByte = Math.round(clockHz / 300);
  }

  /** What a read of the port would give, with nothing changed by it: for a debugger looking at it. */
  ioPeek(port: number): number | undefined {
    return this.ioRead(port, true);
  }

  ioRead(port: number, quiet = false): number | undefined {
    if (port === this.statusPort) {
      let status = 0;
      if (this.dataReady) status |= 0x01;
      if (!this.writeMode || !this.busy) status |= 0x02; // write ready
      if (this.motorOn) status |= 0x04;
      if (this.writeProtected) status |= 0x08;
      if (this.atIndex) status |= 0x10;
      if (this.busy) status |= 0x80;
      return status;
    }
    if (port === this.dataPort) {
      if (!quiet) this.dataReady = false;
      return this.readByte;
    }
    return undefined;
  }

  ioWrite(port: number, value: number): boolean {
    if (port === this.statusPort) {
      // Command register
      if (value & 0x01) this.motorOn = true;
      if (value & 0x02) { this.motorOn = false; this.readMode = false; this.writeMode = false; }
      if (value & 0x10) { this.readMode = true; this.writeMode = false; }
      if (value & 0x20) { this.writeMode = true; this.readMode = false; }
      if (value & 0x40) { this.position = 0; this.atIndex = true; }
      return true;
    }
    if (port === this.dataPort) {
      if (this.writeMode && this.waferData && !this.writeProtected) {
        this.waferData[this.position] = value & 0xff;
        this.advancePosition();
      }
      return true;
    }
    return false;
  }

  tick(tStates: number): void {
    if (!this.motorOn || !this.readMode || !this.waferData) return;

    this.cycleCounter += tStates;
    if (this.cycleCounter >= this.cyclesPerByte) {
      this.cycleCounter -= this.cyclesPerByte;
      this.readByte = this.waferData[this.position];
      this.dataReady = true;
      this.advancePosition();
    }
  }

  reset(): void {
    this.motorOn = false;
    this.readMode = false;
    this.writeMode = false;
    this.position = 0;
    this.atIndex = true;
    this.dataReady = false;
    this.readByte = 0;
    this.busy = false;
    this.cycleCounter = 0;
    // Keep wafer loaded across resets
  }

  getState(): Record<string, unknown> {
    return {
      motorOn: this.motorOn,
      readMode: this.readMode,
      writeMode: this.writeMode,
      position: this.position,
      waferLength: this.waferLength,
      atIndex: this.atIndex,
      dataReady: this.dataReady,
      writeProtected: this.writeProtected,
      waferLoaded: this.waferData !== null,
    };
  }

  // --- Wafer management API ---

  /** Load a wafer (tape cartridge) */
  loadWafer(data: Uint8Array, writeProtect = false): void {
    this.waferData = new Uint8Array(data);
    this.waferLength = data.length;
    this.position = 0;
    this.atIndex = true;
    this.writeProtected = writeProtect;
  }

  /** Create a blank wafer of given size */
  createBlankWafer(size: number): void {
    this.waferData = new Uint8Array(size);
    this.waferLength = size;
    this.position = 0;
    this.atIndex = true;
    this.writeProtected = false;
  }

  /** The wafer as it is now, with what was written to it: a copy. Null while the drive is empty. */
  getWaferBytes(): Uint8Array | null {
    return this.waferData ? this.waferData.slice() : null;
  }

  /** Eject the wafer */
  ejectWafer(): Uint8Array | null {
    const data = this.waferData;
    this.waferData = null;
    this.waferLength = 0;
    this.position = 0;
    // The tab is the wafer's, and goes with it.
    this.writeProtected = false;
    this.motorOn = false;
    this.readMode = false;
    this.writeMode = false;
    return data;
  }

  // --- Private ---

  private advancePosition(): void {
    if (!this.waferData) return;
    this.position = (this.position + 1) % this.waferLength;
    this.atIndex = this.position === 0;
  }
}
