import { Trs80FdcBase, STATUS_RNF } from "./trs80-fdc-base";
import { idCrc } from "@/tools/ide/lib/core/emulator/disk/crc";

/**
 * WD1793 Double-Density Floppy Disk Controller.
 *
 * Superset of the WD1771 with MFM (double-density) support.
 * Memory-mapped at 0x37E0-0x37EF in the TRS-80 Model 1 Expansion Interface:
 *   0x37E0       — Drive select + density control
 *                   Bits 0-3: drive select (active-high)
 *                   Bit 4: side select (0=side 0, 1=side 1)
 *                   Bit 6: wait enable
 *                   Bit 7: density (0=double/MFM, 1=single/FM)
 *   0x37E8       — Printer port (write: data out, read: status)
 *   0x37EC       — Command (write) / Status (read)
 *   0x37ED       — Track register (R/W)
 *   0x37EE       — Sector register (R/W)
 *   0x37EF       — Data register (R/W)
 */
export class WD1793 extends Trs80FdcBase {
  readonly type = "wd1793";

  private sideSelect = 0;       // 0 or 1
  private doubleDensity = true;  // true = MFM, false = FM

  constructor(id: string, config: Record<string, unknown>) {
    super(id, config, 0x37e0);
  }

  protected override get sectorSize(): number {
    return this.doubleDensity ? 256 : 256; // Both use 256 for TRS-80 compatibility
  }

  private get sectorsPerTrack(): number {
    return this.doubleDensity ? 18 : 10;
  }

  /** The side the latch selects is the side that is read and written. */
  protected override get side(): number {
    return this.sideSelect;
  }

  protected decodeDriveSelect(value: number): void {
    for (let i = 0; i < 4; i++) {
      if (value & (1 << i)) {
        this.currentDrive = i;
        break;
      }
    }
    this.sideSelect = (value & 0x10) ? 1 : 0;
    this.doubleDensity = !(value & 0x80); // bit 7: 0=double, 1=single
  }

  protected readDriveSelect(): number {
    return (1 << this.currentDrive) |
           (this.sideSelect ? 0x10 : 0) |
           (this.doubleDensity ? 0 : 0x80);
  }

  override reset(): void {
    super.reset();
    this.sideSelect = 0;
    this.doubleDensity = true;
  }

  protected override getExtraState(): Record<string, unknown> {
    return {
      sideSelect: this.sideSelect,
      doubleDensity: this.doubleDensity,
    };
  }

  protected executeTypeIII(cmd: number): void {
    const cmdType = cmd & 0xf0;
    if (cmdType === 0xc0) { // CMD_READ_ADDR
      const disk = this.disks[this.currentDrive];
      if (!disk) {
        this.statusReg |= STATUS_RNF;
        this.busy = false;
        return;
      }
      // Build a 6-byte ID field: track, side, sector, length code, CRC1, CRC2
      const lengthCode = this.doubleDensity ? 1 : 0; // 0=128, 1=256
      const id = [this.headPosition[this.currentDrive], this.sideSelect, this.sectorReg || 1, lengthCode];
      // The field ends with its CRC, high byte first. Two zero bytes stood
      // here, so software that checks what it read saw an error on every one.
      const crc = idCrc(id, this.doubleDensity);
      this.sectorBuffer = new Uint8Array([...id, crc >> 8, crc & 0xff]);
      this.sectorBufferIndex = 0;
      this.busy = true;
      this.drq = true;
    } else {
      this.busy = false;
      this.statusReg |= STATUS_RNF;
    }
  }
}
