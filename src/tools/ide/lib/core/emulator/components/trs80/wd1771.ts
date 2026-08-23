import { Trs80FdcBase, STATUS_RNF } from "./trs80-fdc-base";

/**
 * WD1771 Floppy Disk Controller (single-density FM).
 *
 * Memory-mapped at 0x37E0-0x37EF in the TRS-80 Model 1 Expansion Interface:
 *   0x37E0       — Drive select (active-high bits: bit0=drive0 .. bit3=drive3)
 *   0x37E8       — Printer port (write: data out, read: status)
 *   0x37EC       — Command (write) / Status (read)
 *   0x37ED       — Track register (R/W)
 *   0x37EE       — Sector register (R/W)
 *   0x37EF       — Data register (R/W)
 */
export class WD1771 extends Trs80FdcBase {
  readonly type = "wd1771";

  constructor(id: string, config: Record<string, unknown>) {
    super(id, config, 0x37e0);
  }

  protected decodeDriveSelect(value: number): void {
    for (let i = 0; i < 4; i++) {
      if (value & (1 << i)) {
        this.currentDrive = i;
        break;
      }
    }
  }

  protected readDriveSelect(): number {
    return 1 << this.currentDrive;
  }

  protected executeTypeIII(_cmd: number): void {
    // Read Address, Read Track, Write Track — stub with error
    this.busy = false;
    this.statusReg |= STATUS_RNF;
  }
}
