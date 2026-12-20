import type { BusComponent, Bus, CpuComponent } from "@/tools/ide/lib/types/emulator";

/**
 * The status lamps of an 8080 front panel, in the order the panel draws
 * them. A lamp's place here is its bit in `statusLeds`.
 */
export const FRONT_PANEL_STATUS_LAMPS = ["MEMR", "INP", "M1", "OUT", "HLTA", "STACK", "WO", "INT"] as const;

const lamp = (name: (typeof FRONT_PANEL_STATUS_LAMPS)[number]) => 1 << FRONT_PANEL_STATUS_LAMPS.indexOf(name);

/** What the switches can be made to do, beyond being set. */
export type FrontPanelAction = "examine" | "examineNext" | "deposit" | "depositNext";

/**
 * Front panel interface for Altair 8800 / IMSAI 8080: sixteen switches, the
 * lamps on the address bus, the data bus and the status lines, and the
 * EXAMINE and DEPOSIT switches.
 *
 * What they do is the machine's. EXAMINE puts the address on the switches
 * into the program counter; DEPOSIT stores the right-hand eight switches
 * where the program counter stands; the NEXT forms move it on one first. A
 * program reads the left-hand eight, the sense switches, at port FF.
 *
 * The lamps show the buses. A stopped 8080 sits in an instruction fetch, so
 * they show the program counter, the byte there, and MEMR, M1 and WO (HLTA
 * for M1 once it has halted). While the machine runs, bus cycles go by far
 * faster than a frame; the one the panel holds on to is the last output to
 * port FF: the port's number on both halves of the address bus, the byte on
 * the data bus, and OUT. That is what a program lights the lamps with.
 */
export class FrontPanel implements BusComponent {
  readonly id: string;
  readonly type = "front-panel";
  readonly category = "other" as const;
  readonly ioPortRange = { start: 0xff, end: 0xff };
  readonly style: "altair" | "imsai";

  /** The sixteen switches, A15 on the left. */
  private switches = 0;
  /** What the program last put out at port FF, since it was last started afresh. */
  private output: number | null = null;
  private bus: Bus | null = null;
  private cpu: CpuComponent | null = null;

  constructor(id: string, config: Record<string, unknown>) {
    this.id = id;
    this.style = (config.style as "altair" | "imsai") ?? "altair";
  }

  attach(bus: Bus): void {
    this.bus = bus;
    this.cpu = (bus.getComponents().find((component) => "step" in component && "pc" in component) as CpuComponent | undefined) ?? null;
  }

  /** The switches stay where they are: a reset does not move them. */
  reset(): void {
    this.output = null;
  }

  getState(): Record<string, unknown> {
    return { style: this.style, switches: this.switches, ...this.getFrameState() };
  }

  getFrameState(running = false): Record<string, unknown> {
    return { ...this.lamps(running), panelSwitches: this.switches };
  }

  private lamps(running: boolean): { addressBus: number; dataBus: number; statusLeds: number } {
    if (running && this.output !== null) return { addressBus: 0xffff, dataBus: this.output, statusLeds: lamp("OUT") };
    const pc = (this.cpu?.pc ?? 0) & 0xffff;
    // Read past the bus's hooks: a lamp is not the program reading memory.
    const data = this.bus ? (this.bus.readByteRaw?.(pc) ?? this.bus.readByte(pc)) : 0;
    return { addressBus: pc, dataBus: data, statusLeds: lamp("MEMR") | lamp("WO") | (this.cpu?.halted ? lamp("HLTA") : lamp("M1")) };
  }

  setSwitches(value: number): void {
    this.switches = value & 0xffff;
  }

  getSwitches(): number {
    return this.switches;
  }

  /** EXAMINE and DEPOSIT, with their NEXT forms. The board ignores them while it runs; so does whoever calls this. */
  press(action: FrontPanelAction): void {
    const { cpu, bus } = this;
    if (!cpu || !bus) return;
    this.output = null;
    if (action === "examine") cpu.pc = this.switches;
    if (action === "examineNext" || action === "depositNext") cpu.pc = (cpu.pc + 1) & 0xffff;
    if (action === "deposit" || action === "depositNext") bus.writeByte(cpu.pc, this.switches & 0xff);
  }

  /** The sense switches: the left-hand eight, at port FF. */
  ioRead(port: number): number | undefined {
    return port === 0xff ? this.switches >> 8 : undefined;
  }

  ioWrite(port: number, value: number): boolean {
    if (port !== 0xff) return false;
    this.output = value & 0xff;
    return true;
  }
}
