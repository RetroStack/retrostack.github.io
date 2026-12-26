/**
 * Which drive is in use: what its LED shows.
 *
 * The drive panel's "activity" light was on for any drive with a disk in it,
 * and never said which drive the machine was using. The controller did not
 * know: it kept the drive the latch selected, and not for how long.
 */
import { MOTOR_ON_CYCLES } from "@/tools/ide/lib/core/emulator/components/trs80/trs80-fdc-base";
import { WD1771 } from "@/tools/ide/lib/core/emulator/components/trs80/wd1771";
import { WD1793 } from "@/tools/ide/lib/core/emulator/components/trs80/wd1793";
import { registerAllPlugins } from "@/tools/ide/lib/core/register-plugins";

// The disk formats a drive reads are registered with the rest.
beforeAll(registerAllPlugins);

const BASE = 0x37e0;
const COMMAND = BASE + 0x0c;
const NONE = [false, false, false, false];

describe.each([
  ["WD1771", () => new WD1771("fdc", { start: BASE, size: 0x10 })],
  ["WD1793", () => new WD1793("fdc", { start: BASE, size: 0x10 })],
])("the drive a %s has in use", (_name, make) => {
  const active = (fdc: WD1771 | WD1793) => fdc.getDriveState().map((drive) => drive.active);
  function withDisks() {
    const fdc = make();
    fdc.loadDisk(0, new Uint8Array(35 * 10 * 256), "jv1");
    fdc.loadDisk(1, new Uint8Array(35 * 10 * 256), "jv1");
    return fdc;
  }

  it("is none until one is selected, whatever disks are in", () => {
    expect(active(withDisks())).toEqual(NONE);
  });

  it("is the drive the latch selects, for as long as its motor is kept running", () => {
    const fdc = withDisks();

    fdc.write(BASE, 0x02);
    expect(active(fdc)).toEqual([false, true, false, false]);

    fdc.tick(MOTOR_ON_CYCLES - 1);
    expect(active(fdc)).toEqual([false, true, false, false]);

    fdc.tick(1);
    expect(active(fdc)).toEqual(NONE);
  });

  it("is kept in use by each write to the latch", () => {
    const fdc = withDisks();
    fdc.write(BASE, 0x01);
    fdc.tick(MOTOR_ON_CYCLES - 10);

    fdc.write(BASE, 0x01);
    fdc.tick(MOTOR_ON_CYCLES - 10);

    expect(active(fdc)).toEqual([true, false, false, false]);
  });

  it("is one drive at a time: the one selected last", () => {
    const fdc = withDisks();

    fdc.write(BASE, 0x01);
    fdc.write(BASE, 0x04);

    expect(active(fdc)).toEqual([false, false, true, false]);
  });

  it("is let go at once when the latch selects no drive", () => {
    const fdc = withDisks();
    fdc.write(BASE, 0x01);

    fdc.write(BASE, 0x00);

    expect(active(fdc)).toEqual(NONE);
  });

  it("is a drive with no disk in it too: the light is the drive's, not the disk's", () => {
    const fdc = make();

    fdc.write(BASE, 0x08);

    expect(active(fdc)).toEqual([false, false, false, true]);
  });

  it("is the drive a command is at work on, though nothing wrote the latch", () => {
    const fdc = withDisks();

    fdc.write(COMMAND, 0x00); // RESTORE: the head is on its way
    expect(active(fdc)).toEqual([true, false, false, false]);

    fdc.tick(100_000);
    expect(active(fdc)).toEqual(NONE);
  });

  it("is none after a reset", () => {
    const fdc = withDisks();
    fdc.write(BASE, 0x01);

    fdc.reset();

    expect(active(fdc)).toEqual(NONE);
  });
});
