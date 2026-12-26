import type { BusComponent, Bus } from "@/tools/ide/lib/types/emulator";

/**
 * Screen Printer — captures the current video RAM contents as text.
 *
 * This is a utility peripheral with no I/O ports. It reads the video RAM
 * component from the bus and produces a text snapshot, which can be
 * sent to the printer output panel.
 *
 * Triggered by a UI button rather than software commands: the machine's
 * `screenCapture` command, which the Printer Output panel's Print Screen sends.
 */
export class ScreenPrinter implements BusComponent {
  readonly id: string;
  readonly type = "screen-printer";
  readonly category = "other" as const;

  private bus: Bus | null = null;
  private videoRamId: string;
  private cols: number;
  private rows: number;
  private lastCapture = "";

  constructor(id: string, config: Record<string, unknown>) {
    this.id = id;
    this.videoRamId = (config.videoRamId as string) ?? "video-ram";
    this.cols = (config.cols as number) ?? 64;
    this.rows = (config.rows as number) ?? 16;
  }

  /** The bus the video RAM is read through. A machine calls this as it takes the component. */
  attach(bus: Bus): void {
    this.bus = bus;
  }

  reset(): void {
    this.lastCapture = "";
  }

  getState(): Record<string, unknown> {
    return { lastCaptureLength: this.lastCapture.length };
  }

  /**
   * Capture the current screen contents as text.
   * Reads video RAM and converts each byte to a printable character.
   */
  capture(): string {
    if (!this.bus) return "";

    const videoRam = this.bus.getComponent(this.videoRamId);
    if (!videoRam || !("getDisplayBuffer" in videoRam)) return "";

    const buffer = (videoRam as { getDisplayBuffer(): Uint8Array }).getDisplayBuffer();
    const lines: string[] = [];

    for (let row = 0; row < this.rows; row++) {
      let line = "";
      for (let col = 0; col < this.cols; col++) {
        const idx = row * this.cols + col;
        const byte = idx < buffer.length ? buffer[idx] : 0x20;
        // TRS-80 character encoding: 0x00-0x1F → uppercase (byte+0x40)
        // 0x20-0x7F → standard ASCII, 0x80-0xFF → graphics → space
        if (byte >= 0x00 && byte <= 0x1f) {
          line += String.fromCharCode(byte + 0x40);
        } else if (byte >= 0x20 && byte <= 0x7f) {
          line += String.fromCharCode(byte);
        } else {
          line += " ";
        }
      }
      // Trim trailing spaces for cleaner output
      lines.push(line.trimEnd());
    }

    this.lastCapture = lines.join("\n");
    return this.lastCapture;
  }

  /** Get the last captured text */
  getLastCapture(): string {
    return this.lastCapture;
  }
}
