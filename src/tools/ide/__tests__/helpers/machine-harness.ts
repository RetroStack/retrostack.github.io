/**
 * Abstract base class for machine end-to-end test harnesses.
 * Provides generic emulator operations (cycle execution, screen reading,
 * keyboard typing, waitForText) that work across all machine types.
 * Subclasses implement machine-specific display decoding and input handling.
 */
import * as fs from "fs";
import * as path from "path";
import { Machine } from "@/tools/ide/lib/core/emulator/machine";
import { registerAllPlugins } from "@/tools/ide/lib/core/register-plugins";
import type { MachineConfig } from "@/tools/ide/lib/types/machine-config";

// The production bootstrap, once at module load. This used to call registerAllComponents()
// plus registerCpuComponents() — a second path with zero production callers that skipped
// the peripheral and cassette registrations and the TRS-80 disk formats entirely.
registerAllPlugins();

export abstract class MachineTestHarness {
  machine!: Machine;
  protected readonly config: MachineConfig;

  constructor(config: MachineConfig) {
    this.config = config;
  }

  // ---------------------------------------------------------------------------
  // Abstract methods — subclasses MUST implement
  // ---------------------------------------------------------------------------

  /** Convert a display buffer byte to a printable character */
  abstract decodeChar(byte: number): string;

  /** Get the raw display buffer and its dimensions */
  abstract getDisplayBuffer(): { data: Uint8Array; cols: number; rows: number };

  /** Send a key-down event to the emulated machine */
  abstract sendKeyDown(key: string): void;

  /** Send a key-up event to the emulated machine */
  abstract sendKeyUp(key: string): void;

  // ---------------------------------------------------------------------------
  // Overridable properties
  // ---------------------------------------------------------------------------

  /** Clock speed in Hz — used to convert ms to cycles */
  get clockHz(): number {
    return this.config.clockSpeedHz;
  }

  /** How long to hold a key in ms */
  get keyHoldMs(): number {
    return 50;
  }

  /** Gap between successive key presses in ms */
  get keyGapMs(): number {
    return 30;
  }

  // ---------------------------------------------------------------------------
  // Derived timing helpers
  // ---------------------------------------------------------------------------

  private get cyclesPerMs(): number {
    return this.clockHz / 1000;
  }

  private get keyHoldCycles(): number {
    return Math.round(this.cyclesPerMs * this.keyHoldMs);
  }

  private get keyGapCycles(): number {
    return Math.round(this.cyclesPerMs * this.keyGapMs);
  }

  // ---------------------------------------------------------------------------
  // Machine lifecycle
  // ---------------------------------------------------------------------------

  /** Create the machine, load ROMs, reset. Subclasses can override to add post-boot waits. */
  boot(): void {
    this.machine = new Machine(this.config);
    this.machine.loadRoms((file) => {
      try {
        const romPath = path.join(process.cwd(), "public/roms", file);
        return new Uint8Array(fs.readFileSync(romPath));
      } catch {
        return null;
      }
    });
    this.machine.reset();
    this.onBoot();
  }

  /** Called during boot() after the machine is created. Override to cache component refs. */
  protected onBoot(): void {
    // default no-op
  }

  /** Reset the machine. Subclasses can override to add wait-for-prompt. */
  reset(): void {
    this.machine.reset();
  }

  /** Run the given number of T-state cycles */
  runCycles(n: number): void {
    const cpu = this.machine.getCpu();
    let run = 0;
    while (run < n && !cpu.halted) run += this.machine.step();
  }

  /** Run for the given number of milliseconds (emulated time) */
  runMs(ms: number): void {
    this.runCycles(Math.round(ms * this.cyclesPerMs));
  }

  // ---------------------------------------------------------------------------
  // Screen reading
  // ---------------------------------------------------------------------------

  /** Read the full screen as a string with newline-separated rows */
  getScreenText(): string {
    const { data, cols, rows } = this.getDisplayBuffer();
    const lines: string[] = [];
    for (let row = 0; row < rows; row++) {
      let line = "";
      for (let col = 0; col < cols; col++) {
        line += this.decodeChar(data[row * cols + col]);
      }
      lines.push(line.trimEnd());
    }
    return lines.join("\n");
  }

  /** Read a specific screen line (0-indexed) */
  getScreenLine(row: number): string {
    const { data, cols } = this.getDisplayBuffer();
    let line = "";
    for (let col = 0; col < cols; col++) {
      line += this.decodeChar(data[row * cols + col]);
    }
    return line.trimEnd();
  }

  /** Check if the given text appears anywhere on screen */
  screenContains(text: string): boolean {
    return this.getScreenText().includes(text);
  }

  /**
   * Run cycles in chunks until the given text appears on screen.
   * Throws with a screen dump if the timeout is exceeded.
   */
  waitForText(text: string, timeoutMs: number = 5000): void {
    const chunkCycles = Math.round(this.cyclesPerMs * 50);
    const maxCycles = Math.round(timeoutMs * this.cyclesPerMs);
    let elapsed = 0;

    while (elapsed < maxCycles) {
      if (this.screenContains(text)) return;
      this.runCycles(chunkCycles);
      elapsed += chunkCycles;
    }

    if (this.screenContains(text)) return;

    const screen = this.getScreenText();
    throw new Error(
      `Timed out waiting for "${text}" after ${timeoutMs}ms.\nScreen contents:\n${screen}`
    );
  }

  // ---------------------------------------------------------------------------
  // Keyboard input
  // ---------------------------------------------------------------------------

  /** Press a key (delegates to sendKeyDown) */
  pressKey(key: string): void {
    this.sendKeyDown(key);
  }

  /** Release a key (delegates to sendKeyUp) */
  releaseKey(key: string): void {
    this.sendKeyUp(key);
  }

  /** Press and release a single key with appropriate timing */
  typeChar(key: string): void {
    this.pressKey(key);
    this.runCycles(this.keyHoldCycles);
    this.releaseKey(key);
    this.runCycles(this.keyGapCycles);
  }

  /** Type a string character by character */
  typeText(text: string): void {
    for (const ch of text) {
      this.typeChar(ch);
    }
  }

  /** Press Enter with timing */
  pressEnter(): void {
    this.typeChar("Enter");
  }

  /** Type a line of text and press Enter */
  typeLineAndEnter(text: string): void {
    this.typeText(text);
    this.pressEnter();
  }
}
