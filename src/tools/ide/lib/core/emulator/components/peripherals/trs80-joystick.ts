import type { BusComponent } from "@/tools/ide/lib/types/emulator";

/** The five switches of an Atari-type joystick: whether each is closed. */
export interface JoystickSwitches {
  up: boolean;
  down: boolean;
  left: boolean;
  right: boolean;
  fire: boolean;
}

/**
 * TRS-80 joystick interface, as Alpha Products sold it for the Model I.
 *
 * It takes an Atari-type joystick, which is five switches, and puts them on
 * one input port. Nothing is written to it. A bit is low while its switch is
 * closed, so an idle stick reads 255, and the maker's instructions read it
 * with `A=255-INP(0)`:
 *
 *   Bit 0 (1)  — up
 *   Bit 1 (2)  — down
 *   Bit 2 (4)  — left
 *   Bit 3 (8)  — right
 *   Bit 4 (16) — fire
 *
 * The port is 0 (configurable here). The earlier STICK-80 had no line for
 * fire and signalled it as up and down together; the Alpha Joystick's switch
 * chose between that and a bit of its own. This is the bit of its own.
 *
 * Sources: the Alpha Products instruction sheet for the Alpha Joystick, and
 * trs-80.org on the STICK-80 and the Alpha Joystick.
 *
 * The main thread says which switches are closed: from the on-screen stick, a
 * gamepad, or an agent.
 */
export class Trs80Joystick implements BusComponent {
  readonly id: string;
  readonly type = "trs80-joystick";
  readonly category = "io" as const;
  readonly ioPortRange: { start: number; end: number };

  private held: JoystickSwitches = { up: false, down: false, left: false, right: false, fire: false };

  constructor(id: string, config: Record<string, unknown>) {
    this.id = id;
    const port = (config.port as number) ?? 0x00;
    this.ioPortRange = { start: port, end: port };
  }

  ioRead(port: number): number | undefined {
    if (port !== this.ioPortRange.start) return undefined;

    let value = 0xff;
    if (this.held.up) value &= ~0x01;
    if (this.held.down) value &= ~0x02;
    if (this.held.left) value &= ~0x04;
    if (this.held.right) value &= ~0x08;
    if (this.held.fire) value &= ~0x10;
    return value;
  }

  reset(): void {
    this.held = { up: false, down: false, left: false, right: false, fire: false };
  }

  getState(): Record<string, unknown> {
    return { ...this.held };
  }

  /** Which switches are closed now, as the main thread reports them. */
  setJoystickState(held: JoystickSwitches): void {
    this.held = { up: !!held.up, down: !!held.down, left: !!held.left, right: !!held.right, fire: !!held.fire };
  }
}
