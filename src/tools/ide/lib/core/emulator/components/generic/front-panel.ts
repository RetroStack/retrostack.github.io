import type { BusComponent, Bus } from "@/tools/ide/lib/types/emulator";

/**
 * Front panel interface for Altair 8800 / IMSAI 8080.
 * Models switches, LEDs, and control buttons.
 */
export class FrontPanel implements BusComponent {
  readonly id: string;
  readonly type = "front-panel";
  readonly category = "other" as const;
  readonly ioPortRange = { start: 0xff, end: 0xff };
  readonly style: "altair" | "imsai";

  /** 16-bit address switches (user input) */
  private addressSwitches = 0;
  /** 8-bit data switches (user input) */
  private dataSwitches = 0;
  /** Current address bus value (for LEDs) */
  private addressBus = 0;
  /** Current data bus value (for LEDs) */
  private dataBus = 0;
  /** Status LEDs (12 bits) */
  private statusLeds = 0;
  /** Is CPU in run mode? */
  private running = false;
  /** Reference to bus for EXAMINE/DEPOSIT */
  private bus: Bus | null = null;

  constructor(id: string, config: Record<string, unknown>) {
    this.id = id;
    this.style = (config.style as "altair" | "imsai") ?? "altair";
  }

  reset(): void {
    this.addressBus = 0;
    this.dataBus = 0;
    this.statusLeds = 0;
    this.running = false;
  }

  getState(): Record<string, unknown> {
    return {
      style: this.style,
      addressSwitches: this.addressSwitches,
      dataSwitches: this.dataSwitches,
      addressBus: this.addressBus,
      dataBus: this.dataBus,
      statusLeds: this.statusLeds,
      running: this.running,
    };
  }

  /** Connect to bus for direct memory access */
  connectBus(bus: Bus): void {
    this.bus = bus;
  }

  /** Set address switches (from UI) */
  setAddressSwitches(value: number): void {
    this.addressSwitches = value & 0xffff;
  }

  /** Set data switches (from UI) */
  setDataSwitches(value: number): void {
    this.dataSwitches = value & 0xff;
  }

  /** EXAMINE: read memory at address switches, display on data LEDs */
  examine(): number {
    if (this.bus) {
      this.addressBus = this.addressSwitches;
      this.dataBus = this.bus.readByte(this.addressSwitches);
      return this.dataBus;
    }
    return 0;
  }

  /** EXAMINE NEXT: increment address, read next byte */
  examineNext(): number {
    this.addressSwitches = (this.addressSwitches + 1) & 0xffff;
    return this.examine();
  }

  /** DEPOSIT: write data switches to current address */
  deposit(): void {
    if (this.bus) {
      this.addressBus = this.addressSwitches;
      this.dataBus = this.dataSwitches;
      this.bus.writeByte(this.addressSwitches, this.dataSwitches);
    }
  }

  /** DEPOSIT NEXT: increment address, write data switches */
  depositNext(): void {
    this.addressSwitches = (this.addressSwitches + 1) & 0xffff;
    this.deposit();
  }

  /** Update bus display values (called during emulation) */
  updateBusDisplay(address: number, data: number, status: number): void {
    this.addressBus = address & 0xffff;
    this.dataBus = data & 0xff;
    this.statusLeds = status & 0xfff;
  }

  setRunning(running: boolean): void {
    this.running = running;
  }

  isRunning(): boolean {
    return this.running;
  }

  getAddressLeds(): number {
    return this.addressBus;
  }

  getDataLeds(): number {
    return this.dataBus;
  }

  getStatusLeds(): number {
    return this.statusLeds;
  }

  /** I/O port read — sense switches on port 0xFF */
  ioRead(port: number): number | undefined {
    if (port === 0xff) {
      return this.dataSwitches;
    }
    return undefined;
  }
}
