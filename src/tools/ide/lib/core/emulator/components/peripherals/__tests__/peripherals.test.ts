import { EpsonMX80 } from "@/tools/ide/lib/core/emulator/components/peripherals/epson-mx80";
import { ScreenPrinter } from "@/tools/ide/lib/core/emulator/components/peripherals/screen-printer";
import { VotraxSC01, PHONEME_NAMES } from "@/tools/ide/lib/core/emulator/components/peripherals/votrax-sc01";
import { Trs80Joystick } from "@/tools/ide/lib/core/emulator/components/peripherals/trs80-joystick";
import { Orchestra85 } from "@/tools/ide/lib/core/emulator/components/peripherals/orchestra85";
import { StringyFloppy } from "@/tools/ide/lib/core/emulator/components/peripherals/stringy-floppy";
import { isOutputProvider, isPortProvider } from "@/tools/ide/lib/types/peripheral-port";

// ---------------------------------------------------------------------------
// Epson MX-80
// ---------------------------------------------------------------------------

describe("EpsonMX80", () => {
  it("memory-mapped write buffers characters", () => {
    const p = new EpsonMX80("printer", { start: "0x37E8" });
    p.write(0x37e8, 0x48); // H
    p.write(0x37e8, 0x49); // I
    expect(p.drainPeripheralOutput()).toEqual({ kind: "printer", bytes: [0x48, 0x49] });
    expect(p.drainPeripheralOutput()).toBeNull();
  });

  it("is an OutputProvider, so the worker drains it without naming its type", () => {
    expect(isOutputProvider(new EpsonMX80("printer", { start: "0x37E8" }))).toBe(true);
    expect(isOutputProvider({ drainOutput: () => [] })).toBe(false);
  });

  it("read returns ready status 0x30", () => {
    const p = new EpsonMX80("printer", { start: "0x37E8" });
    expect(p.read(0x37e8)).toBe(0x30);
  });

  it("hands what was written to the panel, once, in the order it came", () => {
    const p = new EpsonMX80("printer", { start: "0x37E8" });
    for (const byte of [0x48, 0x45, 0x4c, 0x4c, 0x4f]) p.write(0x37e8, byte); // HELLO

    expect(p.drainPeripheralOutput()).toEqual({ kind: "printer", bytes: [0x48, 0x45, 0x4c, 0x4c, 0x4f] });
    // Drained is gone: the next frame has nothing to send.
    expect(p.drainPeripheralOutput()).toBeNull();
  });

  it("passes a line feed on as the byte it is", () => {
    const p = new EpsonMX80("printer", { start: "0x37E8" });
    p.write(0x37e8, 0x41); // A
    p.write(0x37e8, 0x0a); // LF
    p.write(0x37e8, 0x42); // B

    expect(p.drainPeripheralOutput()).toEqual({ kind: "printer", bytes: [0x41, 0x0a, 0x42] });
  });

  it("implements PortProvider", () => {
    const p = new EpsonMX80("printer", {});
    expect(isPortProvider(p)).toBe(true);
    const ports = p.getPorts();
    expect(ports).toHaveLength(2);
    expect(ports.map((p) => p.type).sort()).toEqual(["parallel", "serial"]);
  });

  it("serial port receive feeds into printer", () => {
    const p = new EpsonMX80("printer", {});
    const handler = p.getPortHandler("serial-in");
    expect(handler).not.toBeNull();
    (handler as { receive(b: number): void }).receive(0x41);
    expect(p.drainPeripheralOutput()).toEqual({ kind: "printer", bytes: [0x41] });
  });

  it("ignores addresses outside range", () => {
    const p = new EpsonMX80("printer", { start: "0x37E8" });
    expect(p.read(0x37e9)).toBeUndefined();
    expect(p.write(0x37e9, 0x41)).toBe(false);
  });
});

// ---------------------------------------------------------------------------
// Screen Printer
// ---------------------------------------------------------------------------

describe("ScreenPrinter", () => {
  it("creates with defaults", () => {
    const sp = new ScreenPrinter("sp", {});
    expect(sp.getLastCapture()).toBe("");
  });

  it("capture returns empty without bus", () => {
    const sp = new ScreenPrinter("sp", {});
    expect(sp.capture()).toBe("");
  });
});

// ---------------------------------------------------------------------------
// Votrax SC-01
// ---------------------------------------------------------------------------

describe("VotraxSC01", () => {
  it("has 64 phoneme names", () => {
    expect(PHONEME_NAMES).toHaveLength(64);
  });

  it("writing phoneme sets busy flag", () => {
    const v = new VotraxSC01("votrax", { port: 0x10, clockHz: 1780000 });
    v.ioWrite(0x10, 0x20); // phoneme 0x20 = 'A'
    expect(v.ioRead(0x10)! & 0x80).toBe(0x80); // busy
  });

  it("busy clears after enough cycles", () => {
    const v = new VotraxSC01("votrax", { port: 0x10, clockHz: 1780000 });
    v.ioWrite(0x10, 0x03); // PA0 — shortest phoneme (47ms)
    // 47ms at 1.78MHz = ~83660 cycles
    v.tick(100000);
    expect(v.ioRead(0x10)! & 0x80).toBe(0); // not busy
  });

  it("drainPeripheralOutput returns the queued phonemes", () => {
    const v = new VotraxSC01("votrax", { port: 0x10, clockHz: 1780000 });
    v.ioWrite(0x10, 0x20); // A
    v.ioWrite(0x10, 0x27 | 0x40); // I with inflection
    expect(v.drainPeripheralOutput()).toEqual({
      kind: "phoneme",
      phonemes: [
        { code: 0x20, inflection: false },
        { code: 0x27, inflection: true },
      ],
    });
    expect(v.drainPeripheralOutput()).toBeNull();
  });

  it("returns undefined for wrong port", () => {
    const v = new VotraxSC01("votrax", { port: 0x10, clockHz: 1780000 });
    expect(v.ioRead(0x11)).toBeUndefined();
    expect(v.ioWrite(0x11, 0)).toBe(false);
  });

  it("reset clears state", () => {
    const v = new VotraxSC01("votrax", { port: 0x10, clockHz: 1780000 });
    v.ioWrite(0x10, 0x20);
    v.reset();
    expect(v.ioRead(0x10)! & 0x80).toBe(0);
    expect(v.drainPeripheralOutput()).toBeNull();
  });
});

// ---------------------------------------------------------------------------
// Joystick
// ---------------------------------------------------------------------------

/*
 * The Alpha Products joystick interface took an Atari-type stick: five
 * switches, read at port 0 with nothing written, each bit low while its
 * switch is closed. Its instructions read it with A=255-INP(0), where up,
 * down, left and right are bits 0 to 3 and fire is 16.
 *
 * The component compared two analog positions with a threshold the program
 * wrote, which is no joystick a TRS-80 program was written for.
 */
describe("Trs80Joystick", () => {
  const stick = () => new Trs80Joystick("joy", { port: 0x00 });
  const RELEASED = { up: false, down: false, left: false, right: false, fire: false };

  it("reads 255 while nothing is pressed", () => {
    expect(stick().ioRead(0x00)).toBe(255);
  });

  it.each([
    ["up", 254],
    ["down", 253],
    ["left", 251],
    ["right", 247],
    ["fire", 239],
  ] as const)("reads %s as its own bit, low: %i", (which, value) => {
    const j = stick();

    j.setJoystickState({ ...RELEASED, [which]: true });

    expect(j.ioRead(0x00)).toBe(value);
    // As the instructions read it.
    expect(255 - j.ioRead(0x00)!).toBe(255 - value);
  });

  it("reads a diagonal with fire as three bits low", () => {
    const j = stick();

    j.setJoystickState({ ...RELEASED, up: true, left: true, fire: true });

    expect(255 - j.ioRead(0x00)!).toBe(1 + 4 + 16);
  });

  it("is read at its own port and no other, and takes no writes: another device may listen there", () => {
    const j = new Trs80Joystick("joy", { port: 0x40 });

    expect(j.ioRead(0x40)).toBe(255);
    expect(j.ioRead(0x00)).toBeUndefined();
    expect("ioWrite" in j).toBe(false);
  });

  it("lets go of everything on a reset, and says what is held", () => {
    const j = stick();
    j.setJoystickState({ ...RELEASED, down: true, fire: true });
    expect(j.getState()).toEqual({ ...RELEASED, down: true, fire: true });

    j.reset();

    expect(j.ioRead(0x00)).toBe(255);
    expect(j.getState()).toEqual(RELEASED);
  });
});

// ---------------------------------------------------------------------------
// Orchestra-85
// ---------------------------------------------------------------------------

/*
 * The Orchestra-85 is two 8-bit DACs: what a program writes to a port is the
 * level that channel's output stands at until the next write. It handed the
 * page the values written in a frame, with nothing to say when, and they were
 * dropped there. It hands over sound: the level as it stood at each sample.
 *
 * On a Model I its ports are B5 and B9 (trs-80.com's port list); 75 and 79,
 * which it was plugged in at, are the Orchestra-90's on a Model III.
 */
describe("Orchestra85", () => {
  // A clock of ten ticks to a sample keeps the numbers whole.
  const RATE = 44100;
  const orchestra = () => new Orchestra85("orch", { portLeft: 0xb5, portRight: 0xb9, clockHz: RATE * 10 });
  const HIGH = (255 - 128) / 128;
  const LOW = (0 - 128) / 128;
  const audio = (o: Orchestra85) => {
    const output = o.drainPeripheralOutput();
    if (output?.kind !== "audio") throw new Error("the Orchestra-85 handed over no sound");
    return output;
  };

  it("writes to left and right channels", () => {
    const o = orchestra();
    o.ioWrite(0xb5, 200);
    o.ioWrite(0xb9, 50);
    expect(o.ioRead(0xb5)).toBe(200);
    expect(o.ioRead(0xb9)).toBe(50);
  });

  it("is at B5 and B9 unless it is told otherwise, where a Model I program writes", () => {
    const o = new Orchestra85("orch", {});
    expect(o.ioWrite(0xb5, 1)).toBe(true);
    expect(o.ioWrite(0xb9, 1)).toBe(true);
    expect(o.ioWrite(0x75, 1)).toBe(false);
    expect(o.ioPortRange).toEqual({ start: 0xb5, end: 0xb9 });
  });

  it("hands over the level each channel stood at, sample by sample, from when it was written", () => {
    const o = orchestra();
    o.ioWrite(0xb5, 255);
    o.tick(100); // ten samples
    o.ioWrite(0xb5, 0);
    o.ioWrite(0xb9, 255);
    o.tick(50); // five more

    const { sampleRate, left, right } = audio(o);

    expect(sampleRate).toBe(RATE);
    expect([...left]).toEqual([...new Array(10).fill(HIGH), ...new Array(5).fill(LOW)]);
    expect([...right]).toEqual([...new Array(10).fill(0), ...new Array(5).fill(HIGH)]);
  });

  it("carries a level, and a part of a sample, from one frame to the next", () => {
    const o = orchestra();
    o.ioWrite(0xb5, 255);
    o.tick(25); // two samples and half of a third

    expect(audio(o).left).toHaveLength(2);

    o.tick(25); // the other half, and two more
    const { left } = audio(o);
    expect([...left]).toEqual([HIGH, HIGH, HIGH]);
  });

  it("goes quiet when the program has left it alone for a while, and starts again at the next write", () => {
    const o = orchestra();
    o.ioWrite(0xb5, 255);
    o.tick(100);
    expect(audio(o).left).toHaveLength(10);

    // Frames with nothing written: the level is held, and soon nothing is handed over.
    let frames = 0;
    while (frames < 100) {
      o.tick(100);
      if (o.drainPeripheralOutput() === null) break;
      frames++;
    }
    expect(frames).toBeLessThan(20);
    o.tick(100_000);
    expect(o.drainPeripheralOutput()).toBeNull();

    // The time it was quiet for is not played back when it sounds again.
    o.ioWrite(0xb5, 0);
    o.tick(100);
    expect([...audio(o).left]).toEqual(new Array(10).fill(LOW));
  });

  it("hands over nothing while nothing has been written", () => {
    const o = orchestra();
    o.tick(10_000);
    expect(o.drainPeripheralOutput()).toBeNull();
  });

  it("implements PortProvider", () => {
    const o = orchestra();
    expect(isPortProvider(o)).toBe(true);
    expect(o.getPorts()).toHaveLength(2);
  });

  it("reset clears buffers to center", () => {
    const o = orchestra();
    o.ioWrite(0xb5, 255);
    o.reset();
    expect(o.ioRead(0xb5)).toBe(128);
    expect(o.drainPeripheralOutput()).toBeNull();
  });
});

// ---------------------------------------------------------------------------
// Stringy Floppy
// ---------------------------------------------------------------------------

describe("StringyFloppy", () => {
  const STATUS = 0xf8;
  const DATA = 0xf9;

  it("initial status: motor off, no wafer", () => {
    const sf = new StringyFloppy("sf", { statusPort: STATUS, dataPort: DATA, clockHz: 1780000 });
    const status = sf.ioRead(STATUS)!;
    expect(status & 0x04).toBe(0); // motor off
  });

  it("start/stop motor", () => {
    const sf = new StringyFloppy("sf", { statusPort: STATUS, dataPort: DATA, clockHz: 1780000 });
    sf.ioWrite(STATUS, 0x01); // start
    expect(sf.ioRead(STATUS)! & 0x04).toBe(0x04); // motor on
    sf.ioWrite(STATUS, 0x02); // stop
    expect(sf.ioRead(STATUS)! & 0x04).toBe(0); // motor off
  });

  it("load wafer and read data", () => {
    const sf = new StringyFloppy("sf", { statusPort: STATUS, dataPort: DATA, clockHz: 1780000 });
    const wafer = new Uint8Array([0x41, 0x42, 0x43, 0x44]);
    sf.loadWafer(wafer);

    sf.ioWrite(STATUS, 0x01 | 0x10); // start motor + read mode

    // Tick enough cycles to read one byte (~5933 cycles at 300 bytes/sec)
    sf.tick(6000);
    expect(sf.ioRead(STATUS)! & 0x01).toBe(0x01); // data ready
    expect(sf.ioRead(DATA)).toBe(0x41); // first byte

    // Read next byte
    sf.tick(6000);
    expect(sf.ioRead(DATA)).toBe(0x42);
  });

  it("wafer loops around", () => {
    const sf = new StringyFloppy("sf", { statusPort: STATUS, dataPort: DATA, clockHz: 1780000 });
    sf.loadWafer(new Uint8Array([0x01, 0x02]));
    sf.ioWrite(STATUS, 0x01 | 0x10); // motor + read

    sf.tick(6000); sf.ioRead(DATA); // byte 0 → position advances to 1
    sf.tick(6000); sf.ioRead(DATA); // byte 1 → position advances to 0 (wrap)
    sf.tick(6000);
    // Should have read byte 0 again (looped)
    expect(sf.ioRead(DATA)).toBe(0x01);
  });

  it("write mode writes data to wafer", () => {
    const sf = new StringyFloppy("sf", { statusPort: STATUS, dataPort: DATA, clockHz: 1780000 });
    sf.createBlankWafer(4);
    sf.ioWrite(STATUS, 0x01 | 0x20); // motor + write mode
    sf.ioWrite(DATA, 0xAA);
    sf.ioWrite(DATA, 0xBB);

    // Read back
    sf.ioWrite(STATUS, 0x02); // stop
    sf.ioWrite(STATUS, 0x40); // rewind
    sf.ioWrite(STATUS, 0x01 | 0x10); // motor + read

    sf.tick(6000);
    expect(sf.ioRead(DATA)).toBe(0xAA);
    sf.tick(6000);
    expect(sf.ioRead(DATA)).toBe(0xBB);
  });

  it("write protected wafer cannot be written", () => {
    const sf = new StringyFloppy("sf", { statusPort: STATUS, dataPort: DATA, clockHz: 1780000 });
    sf.loadWafer(new Uint8Array([0x00, 0x00]), true);
    expect(sf.ioRead(STATUS)! & 0x08).toBe(0x08); // write protected

    sf.ioWrite(STATUS, 0x01 | 0x20); // motor + write
    sf.ioWrite(DATA, 0xFF); // should be ignored

    // Rewind and read back
    sf.ioWrite(STATUS, 0x02);
    sf.ioWrite(STATUS, 0x40);
    sf.ioWrite(STATUS, 0x01 | 0x10);
    sf.tick(6000);
    expect(sf.ioRead(DATA)).toBe(0x00); // unchanged
  });

  it("ejectWafer returns data", () => {
    const sf = new StringyFloppy("sf", { statusPort: STATUS, dataPort: DATA, clockHz: 1780000 });
    sf.loadWafer(new Uint8Array([0x41, 0x42]));
    const ejected = sf.ejectWafer();
    expect(ejected).not.toBeNull();
    expect(ejected![0]).toBe(0x41);
    expect(sf.getState().waferLoaded).toBe(false);
  });

  it("reset keeps wafer loaded", () => {
    const sf = new StringyFloppy("sf", { statusPort: STATUS, dataPort: DATA, clockHz: 1780000 });
    sf.loadWafer(new Uint8Array([0x01]));
    sf.ioWrite(STATUS, 0x01);
    sf.reset();
    expect(sf.getState().motorOn).toBe(false);
    expect(sf.getState().waferLoaded).toBe(true);
  });
});
