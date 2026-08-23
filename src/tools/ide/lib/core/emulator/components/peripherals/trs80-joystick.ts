import type { BusComponent } from "@/tools/ide/lib/types/emulator";

/**
 * TRS-80 Joystick Interface (Alpha Products style).
 *
 * Uses a comparator-based analog-to-digital conversion scheme.
 * The CPU writes a threshold value and reads back whether each axis
 * exceeds that threshold.
 *
 * I/O port (configurable, default 0x00):
 *   Write: Set comparator threshold (0-255)
 *   Read:  Bit 0 = X axis > threshold
 *          Bit 1 = Y axis > threshold
 *          Bit 2 = Button 1 pressed
 *          Bit 3 = Button 2 pressed
 *
 * The main thread sends joystick position updates from the Gamepad API.
 * X and Y are 0-255 values (128 = center).
 */
export class Trs80Joystick implements BusComponent {
  readonly id: string;
  readonly type = "trs80-joystick";
  readonly category = "io" as const;
  readonly ioPortRange: { start: number; end: number };

  private threshold = 0;
  private posX = 128; // center
  private posY = 128; // center
  private button1 = false;
  private button2 = false;

  constructor(id: string, config: Record<string, unknown>) {
    this.id = id;
    const port = (config.port as number) ?? 0x00;
    this.ioPortRange = { start: port, end: port };
  }

  ioRead(port: number): number | undefined {
    if (port !== this.ioPortRange.start) return undefined;

    let value = 0;
    if (this.posX > this.threshold) value |= 0x01;
    if (this.posY > this.threshold) value |= 0x02;
    if (this.button1) value |= 0x04;
    if (this.button2) value |= 0x08;
    return value;
  }

  ioWrite(port: number, value: number): boolean {
    if (port !== this.ioPortRange.start) return false;
    this.threshold = value & 0xff;
    return true;
  }

  reset(): void {
    this.threshold = 0;
    this.posX = 128;
    this.posY = 128;
    this.button1 = false;
    this.button2 = false;
  }

  getState(): Record<string, unknown> {
    return {
      threshold: this.threshold,
      posX: this.posX,
      posY: this.posY,
      button1: this.button1,
      button2: this.button2,
    };
  }

  /** Update joystick state — called by worker when receiving state from main thread */
  setJoystickState(x: number, y: number, buttons: number): void {
    this.posX = Math.max(0, Math.min(255, x));
    this.posY = Math.max(0, Math.min(255, y));
    this.button1 = !!(buttons & 0x01);
    this.button2 = !!(buttons & 0x02);
  }
}
