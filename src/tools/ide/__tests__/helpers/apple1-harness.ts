/**
 * Apple I test harness.
 * Extends MachineTestHarness with Apple I-specific character encoding,
 * PIA keyboard handling, and Woz Monitor interaction helpers.
 */
import type { MachineConfig } from "@/tools/ide/lib/types/machine-config";
import { Apple1IO } from "@/tools/ide/lib/core/emulator/components/apple1/apple1-io";
import { asciiToApple1 } from "@/tools/ide/lib/keyboard-maps";
import { MachineTestHarness } from "./machine-harness";
import apple1Config from "@/tools/ide/lib/machines/apple1.json";

export class Apple1TestHarness extends MachineTestHarness {
  private pia!: Apple1IO;

  constructor() {
    super(apple1Config as MachineConfig);
  }

  // ---------------------------------------------------------------------------
  // Abstract method implementations
  // ---------------------------------------------------------------------------

  /** Apple I uses 7-bit ASCII in its display buffer */
  decodeChar(byte: number): string {
    if (byte >= 0x20 && byte <= 0x7e) return String.fromCharCode(byte);
    return " ";
  }

  getDisplayBuffer(): { data: Uint8Array; cols: number; rows: number } {
    return {
      data: this.pia.getDisplayBuffer(),
      cols: 40,
      rows: 24,
    };
  }

  sendKeyDown(key: string): void {
    const code = asciiToApple1(key);
    if (code !== null) {
      this.pia.keyDown(0, code);
    }
  }

  sendKeyUp(key: string): void {
    this.pia.keyUp(0, 0);
  }

  // ---------------------------------------------------------------------------
  // Lifecycle overrides
  // ---------------------------------------------------------------------------

  protected onBoot(): void {
    this.pia = this.machine.getComponent("pia") as Apple1IO;
    if (!this.pia) throw new Error("Apple1IO (pia) component not found");
  }

  /** Boot and wait for Woz Monitor prompt */
  boot(): void {
    super.boot();
    this.waitForText("\\");
  }
}
