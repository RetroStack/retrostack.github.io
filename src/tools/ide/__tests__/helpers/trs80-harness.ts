/**
 * TRS-80 Model 1 test harness.
 * Extends MachineTestHarness with TRS-80-specific character encoding,
 * keyboard matrix handling, and BASIC interaction helpers.
 */
import type { MachineConfig } from "@/tools/ide/lib/types/machine-config";
import { KeyboardMatrix } from "@/tools/ide/lib/core/emulator/components/generic/keyboard-matrix";
import { VideoRAM } from "@/tools/ide/lib/core/emulator/components/generic/video-ram";
import { TRS80_KEY_MAP, TRS80_SHIFT_MAP } from "@/tools/ide/lib/keyboard-maps";
import { MachineTestHarness } from "./machine-harness";
import trs80Config from "@/tools/ide/lib/machines/trs80-model1.json";

export class Trs80TestHarness extends MachineTestHarness {
  private keyboard!: KeyboardMatrix;
  private videoRam!: VideoRAM;

  constructor(config?: MachineConfig) {
    super((config ?? trs80Config) as MachineConfig);
  }

  // ---------------------------------------------------------------------------
  // Abstract method implementations
  // ---------------------------------------------------------------------------

  /**
   * TRS-80 Model 1 character encoding:
   *   0x00-0x1F → uppercase (@, A-Z, [\]^_) = byte + 0x40
   *   0x20-0x3F → space, punctuation, digits (standard ASCII)
   *   0x40-0x5F → same as 0x00-0x1F (no lowercase on original)
   *   0x60-0x7F → lowercase (with mod) = standard ASCII
   *   0x80-0xFF → block graphics → space
   */
  decodeChar(byte: number): string {
    if (byte >= 0x00 && byte <= 0x1f) return String.fromCharCode(byte + 0x40);
    if (byte >= 0x20 && byte <= 0x7f) return String.fromCharCode(byte);
    return " ";
  }

  getDisplayBuffer(): { data: Uint8Array; cols: number; rows: number } {
    return {
      data: this.videoRam.getDisplayBuffer(),
      cols: this.videoRam.cols,
      rows: this.videoRam.rows,
    };
  }

  sendKeyDown(key: string): void {
    const { row, bit, shift } = this.resolveKey(key);
    if (shift) {
      this.keyboard.keyDown(7, 0);
    }
    this.keyboard.keyDown(row, bit);
    // Fire NMI on keypress for EI config (haltTriggersNmi=false)
    // Real TRS-80 NMI is edge-triggered from keyboard circuit
    if (!this.config.haltTriggersNmi) {
      const cpu = this.machine.getCpu();
      if (cpu.triggerNmi) {
        const cycles = cpu.triggerNmi();
        this.machine.bus.tick(cycles);
        this.machine.addCycles(cycles);
      }
    }
  }

  sendKeyUp(key: string): void {
    const { row, bit, shift } = this.resolveKey(key);
    this.keyboard.keyUp(row, bit);
    if (shift) {
      this.keyboard.keyUp(7, 0);
    }
  }

  // ---------------------------------------------------------------------------
  // Lifecycle overrides
  // ---------------------------------------------------------------------------

  protected onBoot(): void {
    this.keyboard = this.machine.getComponent("keyboard") as KeyboardMatrix;
    this.videoRam = this.machine.getComponent("video-ram") as VideoRAM;
    if (!this.keyboard) throw new Error("Keyboard component not found");
    if (!this.videoRam) throw new Error("VideoRAM component not found");
  }

  /** Boot and wait for BASIC's MEM SIZE? prompt */
  boot(): void {
    super.boot();
    this.waitForText("MEM SIZE?");
  }

  /** Reset and wait for MEM SIZE? prompt */
  reset(): void {
    super.reset();
    this.waitForText("MEM SIZE?");
  }

  // ---------------------------------------------------------------------------
  // TRS-80 BASIC helpers
  // ---------------------------------------------------------------------------

  /** Accept default memory size and wait for READY prompt */
  respondToMemorySize(): void {
    this.pressEnter();
    this.waitForText("READY");
  }

  /**
   * Accept MEM SIZE?, type in program lines, and RUN.
   * Each element should be a full BASIC line (e.g. "10 PRINT \"HELLO\"").
   */
  loadBasicProgram(lines: string[]): void {
    this.respondToMemorySize();
    for (const line of lines) {
      this.typeLineAndEnter(line);
      this.runMs(50);
    }
    this.typeLineAndEnter("RUN");
  }

  // ---------------------------------------------------------------------------
  // Private
  // ---------------------------------------------------------------------------

  private resolveKey(key: string): { row: number; bit: number; shift: boolean } {
    const direct = TRS80_KEY_MAP[key];
    if (direct) {
      return { ...direct, shift: false };
    }

    if (key.length === 1 && key >= "A" && key <= "Z") {
      const mapping = TRS80_KEY_MAP[key.toLowerCase()];
      if (mapping) {
        return { ...mapping, shift: true };
      }
    }

    const baseKey = TRS80_SHIFT_MAP[key];
    if (baseKey) {
      const mapping = TRS80_KEY_MAP[baseKey];
      if (mapping) {
        return { ...mapping, shift: true };
      }
    }

    throw new Error(`Unknown key: "${key}" — not in TRS80_KEY_MAP or TRS80_SHIFT_MAP`);
  }
}
