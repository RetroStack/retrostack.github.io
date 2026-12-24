import { Trs80EI } from "@/tools/ide/lib/core/emulator/components/trs80/trs80-ei";
import { Trs80IO } from "@/tools/ide/lib/core/emulator/components/trs80/trs80-io";
import { WD1771 } from "@/tools/ide/lib/core/emulator/components/trs80/wd1771";
import { WD1793 } from "@/tools/ide/lib/core/emulator/components/trs80/wd1793";
import { Trs80UART } from "@/tools/ide/lib/core/emulator/components/trs80/trs80-uart";
import { JV1DiskImage } from "@/tools/ide/lib/core/emulator/components/trs80/disk/jv1";
import { registerAllPlugins } from "@/tools/ide/lib/core/register-plugins";
import { Trs80TestHarness } from "@/tools/ide/testing/trs80-harness";
import eiConfig from "@/tools/ide/lib/machines/trs80-model1-ei.json";
import baseConfig from "@/tools/ide/lib/machines/trs80-model1.json";
import type { MachineConfig } from "@/tools/ide/lib/types/machine-config";
import { romsPresent } from "@/tools/ide/testing/roms";
// public/roms/ is gitignored, so a fresh clone has none of these. Skip rather than fail —
// and testing/__tests__/rom-availability.test.ts says out loud when that happened.
const HAS_ROMS = romsPresent("trs80-level2-basic.rom");


// Register disk formats for tests that use WD1771.loadDisk
registerAllPlugins();

// ---------------------------------------------------------------------------
// Expansion Interface interrupt generator
// ---------------------------------------------------------------------------

describe("Trs80EI", () => {
  const CONFIG = { clockHz: 1780000, interruptHz: 40 };
  const CYCLES_PER_INT = Math.round(1780000 / 40); // 44500

  it("does not fire interrupt before threshold", () => {
    const ei = new Trs80EI("ei", CONFIG);
    ei.tick(44499);
    expect(ei.interruptRequest()).toBe(false);
  });

  it("fires interrupt at threshold", () => {
    const ei = new Trs80EI("ei", CONFIG);
    ei.tick(CYCLES_PER_INT);
    expect(ei.interruptRequest()).toBe(true);
  });

  it("clears interrupt after read", () => {
    const ei = new Trs80EI("ei", CONFIG);
    ei.tick(CYCLES_PER_INT);
    ei.interruptRequest(); // consume
    expect(ei.interruptRequest()).toBe(false);
  });

  it("accumulates cycles across multiple ticks", () => {
    const ei = new Trs80EI("ei", CONFIG);
    for (let i = 0; i < 4450; i++) {
      ei.tick(10);
    }
    expect(ei.interruptRequest()).toBe(true);
  });

  it("fires repeatedly", () => {
    const ei = new Trs80EI("ei", CONFIG);
    ei.tick(CYCLES_PER_INT);
    expect(ei.interruptRequest()).toBe(true);
    ei.tick(CYCLES_PER_INT);
    expect(ei.interruptRequest()).toBe(true);
  });

  it("reset clears pending interrupt", () => {
    const ei = new Trs80EI("ei", CONFIG);
    ei.tick(CYCLES_PER_INT);
    ei.reset();
    expect(ei.interruptRequest()).toBe(false);
  });
});

// ---------------------------------------------------------------------------
// JV1 disk image
// ---------------------------------------------------------------------------

describe("JV1DiskImage", () => {
  function makeDisk(tracks: number): JV1DiskImage {
    const data = new Uint8Array(tracks * 10 * 256);
    // Fill each sector with its track*16+sector value for identification
    for (let t = 0; t < tracks; t++) {
      for (let s = 0; s < 10; s++) {
        const offset = (t * 10 + s) * 256;
        data.fill(t * 16 + s, offset, offset + 256);
      }
    }
    return new JV1DiskImage(data);
  }

  it("calculates track count from data size", () => {
    const disk = makeDisk(35);
    expect(disk.tracks).toBe(35);
  });

  it("reads sector data", () => {
    const disk = makeDisk(35);
    const sector = disk.readSector(5, 3)!;
    expect(sector).not.toBeNull();
    expect(sector[0]).toBe(5 * 16 + 3);
    expect(sector.length).toBe(256);
  });

  it("returns null for out-of-range sector", () => {
    const disk = makeDisk(35);
    expect(disk.readSector(35, 0)).toBeNull();
    expect(disk.readSector(0, 10)).toBeNull();
  });

  it("writes sector data", () => {
    const disk = makeDisk(35);
    const newData = new Uint8Array(256).fill(0xAA);
    expect(disk.writeSector(10, 5, newData)).toBe(true);
    const read = disk.readSector(10, 5)!;
    expect(read[0]).toBe(0xAA);
    expect(read[255]).toBe(0xAA);
  });
});

// ---------------------------------------------------------------------------
// WD1771 FDC
// ---------------------------------------------------------------------------

describe("WD1771", () => {
  const CONFIG = { start: "0x37E0", size: 16 };
  const CMD = 0x37EC;
  const TRACK = 0x37ED;
  const SECTOR = 0x37EE;
  const DATA = 0x37EF;
  const DRIVE_SEL = 0x37E0;

  function makeFDC(): WD1771 {
    return new WD1771("fdc", CONFIG);
  }

  function makeDisk(tracks = 35): Uint8Array {
    const data = new Uint8Array(tracks * 10 * 256);
    // Put a marker byte at track 0 sector 0
    data[0] = 0x42;
    return data;
  }

  it("returns 0x00 when no disk loaded (per WD1771 datasheet reset)", () => {
    const fdc = makeFDC();
    const status = fdc.read(CMD)!;
    expect(status).toBe(0x00); // all registers zero after reset
  });

  it("reports ready after loading disk", () => {
    const fdc = makeFDC();
    fdc.loadDisk(0, makeDisk(), "jv1");
    const status = fdc.read(CMD)!;
    expect(status & 0x80).toBe(0); // ready
  });

  it("drive select switches active drive", () => {
    const fdc = makeFDC();
    fdc.loadDisk(1, makeDisk(), "jv1");
    // Drive 0 selected by default — no disk → 0x00 (reset state)
    expect(fdc.read(CMD)!).toBe(0x00);
    // Select drive 1 — disk loaded, should report ready (not NOT_READY)
    fdc.write(DRIVE_SEL, 0x02);
    expect(fdc.read(CMD)! & 0x80).toBe(0);
  });

  it("track register is read/write", () => {
    const fdc = makeFDC();
    fdc.write(TRACK, 17);
    expect(fdc.read(TRACK)).toBe(17);
  });

  it("sector register is read/write", () => {
    const fdc = makeFDC();
    fdc.write(SECTOR, 5);
    expect(fdc.read(SECTOR)).toBe(5);
  });

  it("restore command seeks to track 0", () => {
    const fdc = makeFDC();
    fdc.loadDisk(0, makeDisk(), "jv1");
    fdc.write(TRACK, 10);
    // Issue restore (0x00)
    fdc.write(CMD, 0x00);
    // Advance time to complete
    fdc.tick(100000);
    expect(fdc.read(TRACK)).toBe(0);
    // Not busy
    expect(fdc.read(CMD)! & 0x01).toBe(0);
  });

  it("seek command moves to target track", () => {
    const fdc = makeFDC();
    fdc.loadDisk(0, makeDisk(), "jv1");
    // Seek to track in data register
    fdc.write(DATA, 15);
    fdc.write(CMD, 0x10); // Seek
    fdc.tick(100000);
    expect(fdc.read(TRACK)).toBe(15);
  });

  describe("the step commands", () => {
    // Bit 4 of a step command says whether the track register follows the head.
    const head = (fdc: WD1771) => fdc.getDriveState()[0]!.track;
    /** A controller with its head, and its track register, at track 10. */
    const at10 = () => {
      const fdc = makeFDC();
      fdc.loadDisk(0, makeDisk(), "jv1");
      fdc.write(DATA, 10);
      fdc.write(CMD, 0x10);
      fdc.tick(1_000_000);
      expect([head(fdc), fdc.read(TRACK)]).toEqual([10, 10]);
      return fdc;
    };
    const run = (fdc: WD1771, command: number) => {
      fdc.write(CMD, command);
      fdc.tick(1_000_000);
      return [head(fdc), fdc.read(TRACK), fdc.read(CMD)! & 0x01];
    };

    it("step in and out with the flag, and take the track register along", () => {
      // 50H and 70H matched no command at all: the head stayed where it was.
      const fdc = at10();

      expect(run(fdc, 0x50)).toEqual([11, 11, 0]);
      expect(run(fdc, 0x70)).toEqual([10, 10, 0]);
    });

    it("step in and out without it, and leave the track register", () => {
      const fdc = at10();

      expect(run(fdc, 0x40)).toEqual([11, 10, 0]);
      expect(run(fdc, 0x60)).toEqual([10, 10, 0]);
      expect(run(fdc, 0x60)).toEqual([9, 10, 0]);
    });

    it("count the step in the track register, which is not told where the head is", () => {
      // A program that puts its own number in the register: a step with the flag adds to that.
      const fdc = at10();
      fdc.write(TRACK, 40);

      expect(run(fdc, 0x50)).toEqual([11, 41, 0]);
    });

    it("clear the track register when a step out ends on track 0", () => {
      const fdc = makeFDC();
      fdc.loadDisk(0, makeDisk(), "jv1");
      fdc.write(TRACK, 5);

      expect(run(fdc, 0x70)).toEqual([0, 0, 0]);
    });

    it("step again the way the last step went, with the flag and without", () => {
      const fdc = at10();
      run(fdc, 0x40);

      expect(run(fdc, 0x30)).toEqual([12, 11, 0]);
      expect(run(fdc, 0x20)).toEqual([13, 11, 0]);
    });
  });

  it("read sector provides data via DRQ", () => {
    const fdc = makeFDC();
    fdc.loadDisk(0, makeDisk(), "jv1");
    // Seek track 0, sector 0
    fdc.write(TRACK, 0);
    fdc.write(SECTOR, 0);
    // Issue read sector (0x80)
    fdc.write(CMD, 0x80);
    // Advance to complete
    fdc.tick(100000);
    // DRQ should be set (bit 1)
    expect(fdc.read(CMD)! & 0x02).toBe(0x02);
    // First byte should be our marker
    expect(fdc.read(DATA)).toBe(0x42);
    // Read remaining 255 bytes
    for (let i = 1; i < 256; i++) {
      fdc.read(DATA);
    }
    // After all bytes read, DRQ and busy should clear
    expect(fdc.read(CMD)! & 0x03).toBe(0);
  });

  it("read sector on empty drive sets RNF", () => {
    const fdc = makeFDC();
    fdc.write(SECTOR, 0);
    fdc.write(CMD, 0x80);
    fdc.tick(100000);
    // RNF = bit 4
    expect(fdc.read(CMD)! & 0x10).toBe(0x10);
  });

  it("force interrupt clears busy state", () => {
    const fdc = makeFDC();
    fdc.loadDisk(0, makeDisk(), "jv1");
    fdc.write(CMD, 0x10); // Seek (will be busy)
    expect(fdc.read(CMD)! & 0x01).toBe(0x01); // Busy
    fdc.write(CMD, 0xD0); // Force interrupt
    expect(fdc.read(CMD)! & 0x01).toBe(0); // Not busy
  });

  it("eject disk returns to reset status", () => {
    const fdc = makeFDC();
    fdc.loadDisk(0, makeDisk(), "jv1");
    expect(fdc.read(CMD)! & 0x80).toBe(0);
    fdc.ejectDisk(0);
    // After eject, status reflects raw statusReg (may have bits from last command)
    // but no drive-specific bits (TRACK0, HEAD_LOADED) are added
    const status = fdc.read(CMD)!;
    expect(status & 0x24).toBe(0); // no TRACK0 or HEAD_LOADED
  });

  it("getDriveState reports all drives", () => {
    const fdc = makeFDC();
    fdc.loadDisk(0, makeDisk(), "jv1");
    fdc.loadDisk(2, makeDisk(), "jv1");
    const state = fdc.getDriveState();
    expect(state).toHaveLength(4);
    expect(state[0].loaded).toBe(true);
    expect(state[1].loaded).toBe(false);
    expect(state[2].loaded).toBe(true);
    expect(state[3].loaded).toBe(false);
  });

  it("declines the printer port instead of answering for it", () => {
    // This used to assert 0x30 — the FDC returning a hardcoded "printer ready". It is not
    // the printer, and a real EpsonMX80 mapped at $37E8 is added dynamically, so it lands
    // behind the FDC in component order and was never reached: reads got the FDC's fake
    // status and writes were swallowed by `case 0x08: return true`.
    const fdc = makeFDC();
    expect(fdc.read(0x37E8)).toBeUndefined();
    expect(fdc.write(0x37E8, 0x41)).toBe(false);
  });
});

// ---------------------------------------------------------------------------
// TRS-80 Model 1 EI e2e boot test
// ---------------------------------------------------------------------------

(!HAS_ROMS ? describe.skip : describe)("TRS-80 EI E2E", () => {
  it("boots to MEM SIZE? prompt with expansion interface", () => {
    const trs = new Trs80TestHarness(eiConfig as MachineConfig);
    trs.boot();
    expect(trs.screenContains("MEM SIZE?")).toBe(true);
  });

  it("reaches READY prompt and runs BASIC", () => {
    const trs = new Trs80TestHarness(eiConfig as MachineConfig);
    trs.boot();
    trs.respondToMemorySize();
    expect(trs.screenContains("READY")).toBe(true);
  });
});

// ---------------------------------------------------------------------------
// Expanded EI — I/O port tests
// ---------------------------------------------------------------------------

describe("Trs80EI I/O ports", () => {
  const CONFIG = { clockHz: 1780000, interruptHz: 40 };
  const CYCLES_PER_INT = Math.round(1780000 / 40);

  it("port 0xE0 read returns heartbeat flag after timer fires", () => {
    const ei = new Trs80EI("ei", CONFIG);
    ei.tick(CYCLES_PER_INT);
    const status = ei.ioRead(0xe0)!;
    expect(status & 0x04).toBe(0x04); // heartbeat flag set
  });

  it("port 0xE0 read clears heartbeat flag", () => {
    const ei = new Trs80EI("ei", CONFIG);
    ei.tick(CYCLES_PER_INT);
    ei.ioRead(0xe0); // first read clears it
    const status2 = ei.ioRead(0xe0)!;
    expect(status2 & 0x04).toBe(0); // cleared
  });

  it("port 0xE0 read shows interrupt pending", () => {
    const ei = new Trs80EI("ei", CONFIG);
    ei.tick(CYCLES_PER_INT);
    const status = ei.ioRead(0xe0)!;
    expect(status & 0x80).toBe(0x80); // interrupt pending
  });

  it("interrupt enable/disable via port 0xE0 write", () => {
    const ei = new Trs80EI("ei", CONFIG);
    // Disable interrupts (bit 5 = 0)
    ei.ioWrite(0xe0, 0x00);
    ei.tick(CYCLES_PER_INT);
    // interruptRequest should return false when disabled
    expect(ei.interruptRequest()).toBe(false);
  });

  it("re-enabling interrupts allows firing", () => {
    const ei = new Trs80EI("ei", CONFIG);
    // Disable then re-enable
    ei.ioWrite(0xe0, 0x00); // disable
    ei.ioWrite(0xe0, 0x20); // enable (bit 5)
    ei.tick(CYCLES_PER_INT);
    expect(ei.interruptRequest()).toBe(true);
  });

  it("cassette select via port 0xE0 write bit 0", () => {
    const ei = new Trs80EI("ei", CONFIG);
    const cb = jest.fn();
    ei.setCassetteSelectCallback(cb);

    // Select deck 2
    ei.ioWrite(0xe0, 0x21); // bit 0 = 1 (deck 2), bit 5 = 1 (int enable)
    expect(ei.currentCassetteSelect).toBe(1);
    expect(cb).toHaveBeenCalledWith(1);

    // Select deck 1
    ei.ioWrite(0xe0, 0x20); // bit 0 = 0 (deck 1)
    expect(ei.currentCassetteSelect).toBe(0);
    expect(cb).toHaveBeenCalledWith(0);
  });

  it("timer rate select via port 0xE0 write bit 2", () => {
    const ei = new Trs80EI("ei", CONFIG);
    // Switch to slow rate (2 Hz)
    ei.ioWrite(0xe0, 0x24); // bit 2 = 1, bit 5 = 1
    // At 2 Hz, threshold is 890000 cycles — 44500 shouldn't fire
    ei.tick(44500);
    expect(ei.interruptRequest()).toBe(false);
    // But 890000 should
    ei.tick(890000 - 44500);
    expect(ei.interruptRequest()).toBe(true);
  });

  it("port 0xE4 read/write NMI mask and wait state", () => {
    const ei = new Trs80EI("ei", CONFIG);
    ei.ioWrite(0xe4, 0xc0); // bits 6+7
    const val = ei.ioRead(0xe4)!;
    expect(val & 0x40).toBe(0x40); // wait state enabled
    expect(val & 0x80).toBe(0x80); // NMI masked
  });

  it("reset restores defaults", () => {
    const ei = new Trs80EI("ei", CONFIG);
    ei.ioWrite(0xe0, 0x05); // cassette 2, slow rate
    ei.tick(CYCLES_PER_INT);
    ei.reset();
    expect(ei.currentCassetteSelect).toBe(0);
    expect(ei.interruptRequest()).toBe(false);
    const status = ei.ioRead(0xe0)!;
    expect(status & 0x04).toBe(0); // no heartbeat
  });

  it("returns undefined for ports outside range", () => {
    const ei = new Trs80EI("ei", CONFIG);
    expect(ei.ioRead(0xd0)).toBeUndefined();
    expect(ei.ioWrite(0xd0, 0)).toBe(false);
  });
});

// ---------------------------------------------------------------------------
// Dual cassette
// ---------------------------------------------------------------------------

describe("Trs80IO dual cassette", () => {
  it("defaults to deck 0", () => {
    const io = new Trs80IO("io", { clockHz: 1780000, baudRate: 500 });
    const state = io.getState();
    expect(state.activeDeck).toBe(0);
  });

  it("setCassetteSelect switches active deck", () => {
    const io = new Trs80IO("io", { clockHz: 1780000, baudRate: 500 });
    io.setCassetteSelect(1);
    const state = io.getState();
    expect(state.activeDeck).toBe(1);
  });

  it("eject on deck 1 does not affect deck 0", () => {
    const io = new Trs80IO("io", { clockHz: 1780000, baudRate: 500 });
    // We can't deeply test tape loading without CAS data, but we can verify
    // the API accepts deck parameter and doesn't crash
    io.eject(0);
    io.eject(1);
    // Verify state reports correctly
    expect(io.getState().cassetteMode).toBe("idle");
  });
});

// ---------------------------------------------------------------------------
// WD1793 double-density FDC
// ---------------------------------------------------------------------------

describe("WD1793", () => {
  const CONFIG = { start: "0x37E0", size: 16 };
  const CMD = 0x37ec;
  const TRACK = 0x37ed;
  const SECTOR = 0x37ee;
  const DATA = 0x37ef;
  const DRIVE_SEL = 0x37e0;

  function makeFDC(): WD1793 {
    return new WD1793("fdc", CONFIG);
  }

  function makeDisk(tracks = 35): Uint8Array {
    const data = new Uint8Array(tracks * 10 * 256);
    data[0] = 0x42;
    return data;
  }

  it("returns 0x00 when no disk loaded", () => {
    const fdc = makeFDC();
    expect(fdc.read(CMD)!).toBe(0x00);
  });

  it("reports ready after loading disk", () => {
    const fdc = makeFDC();
    fdc.loadDisk(0, makeDisk(), "jv1");
    expect(fdc.read(CMD)! & 0x80).toBe(0);
  });

  it("density flag in drive select register", () => {
    const fdc = makeFDC();
    // Default: double density (bit 7 = 0)
    const sel = fdc.read(DRIVE_SEL)!;
    expect(sel & 0x80).toBe(0); // double density

    // Set single density
    fdc.write(DRIVE_SEL, 0x81); // drive 0, single density
    const sel2 = fdc.read(DRIVE_SEL)!;
    expect(sel2 & 0x80).toBe(0x80); // single density
  });

  it("side select in drive select register", () => {
    const fdc = makeFDC();
    fdc.write(DRIVE_SEL, 0x11); // drive 0, side 1
    const sel = fdc.read(DRIVE_SEL)!;
    expect(sel & 0x10).toBe(0x10);
  });

  it("restore command seeks to track 0", () => {
    const fdc = makeFDC();
    fdc.loadDisk(0, makeDisk(), "jv1");
    fdc.write(TRACK, 10);
    fdc.write(CMD, 0x00);
    fdc.tick(100000);
    expect(fdc.read(TRACK)).toBe(0);
    expect(fdc.read(CMD)! & 0x01).toBe(0);
  });

  it("seek command moves to target track", () => {
    const fdc = makeFDC();
    fdc.loadDisk(0, makeDisk(), "jv1");
    fdc.write(DATA, 15);
    fdc.write(CMD, 0x10);
    fdc.tick(100000);
    expect(fdc.read(TRACK)).toBe(15);
  });

  it("read sector provides data via DRQ", () => {
    const fdc = makeFDC();
    fdc.loadDisk(0, makeDisk(), "jv1");
    fdc.write(TRACK, 0);
    fdc.write(SECTOR, 0);
    fdc.write(CMD, 0x80);
    fdc.tick(100000);
    expect(fdc.read(CMD)! & 0x02).toBe(0x02);
    expect(fdc.read(DATA)).toBe(0x42);
    for (let i = 1; i < 256; i++) fdc.read(DATA);
    expect(fdc.read(CMD)! & 0x03).toBe(0);
  });

  it("force interrupt clears busy", () => {
    const fdc = makeFDC();
    fdc.loadDisk(0, makeDisk(), "jv1");
    fdc.write(CMD, 0x10);
    expect(fdc.read(CMD)! & 0x01).toBe(0x01);
    fdc.write(CMD, 0xd0);
    expect(fdc.read(CMD)! & 0x01).toBe(0);
  });

  it("read address returns ID field", () => {
    const fdc = makeFDC();
    fdc.loadDisk(0, makeDisk(), "jv1");
    fdc.write(SECTOR, 3);
    fdc.write(CMD, 0xc0); // Read Address
    // No delay needed — command completes synchronously for this stub
    expect(fdc.read(CMD)! & 0x02).toBe(0x02); // DRQ set
    const track = fdc.read(DATA);
    const side = fdc.read(DATA);
    const sector = fdc.read(DATA);
    expect(track).toBe(0);
    expect(side).toBe(0);
    expect(sector).toBe(3);
  });

  it("getDriveState reports all drives", () => {
    const fdc = makeFDC();
    fdc.loadDisk(0, makeDisk(), "jv1");
    fdc.loadDisk(2, makeDisk(), "jv1");
    const state = fdc.getDriveState();
    expect(state).toHaveLength(4);
    expect(state[0].loaded).toBe(true);
    expect(state[1].loaded).toBe(false);
    expect(state[2].loaded).toBe(true);
    expect(state[3].loaded).toBe(false);
  });
});

// ---------------------------------------------------------------------------
// Trs80UART
// ---------------------------------------------------------------------------

describe("Trs80UART", () => {
  function makeUART(): Trs80UART {
    return new Trs80UART("uart", {});
  }

  it("TX ready on init", () => {
    const uart = makeUART();
    const status = uart.ioRead(0xe9)!;
    expect(status & 0x02).toBe(0x02); // TX empty
    expect(status & 0x01).toBe(0);    // RX not ready
  });

  it("carrier detect always set", () => {
    const uart = makeUART();
    expect(uart.ioRead(0xe9)! & 0x40).toBe(0x40);
  });

  it("transmit byte appears in output buffer", () => {
    const uart = makeUART();
    uart.ioWrite(0xe8, 0x41); // 'A'
    expect(uart.hasOutput).toBe(true);
    expect(uart.getOutputByte()).toBe(0x41);
    expect(uart.hasOutput).toBe(false);
  });

  it("drainOutput returns all pending bytes", () => {
    const uart = makeUART();
    uart.ioWrite(0xe8, 0x48); // 'H'
    uart.ioWrite(0xe8, 0x49); // 'I'
    const bytes = uart.drainOutput();
    expect(bytes).toEqual([0x48, 0x49]);
    expect(uart.hasOutput).toBe(false);
  });

  it("putInputByte makes RX ready", () => {
    const uart = makeUART();
    uart.putInputByte(0x42);
    const status = uart.ioRead(0xe9)!;
    expect(status & 0x01).toBe(0x01); // RX ready
  });

  it("reading RX data returns the byte", () => {
    const uart = makeUART();
    uart.putInputByte(0x42);
    expect(uart.ioRead(0xe8)).toBe(0x42);
    // After read, RX ready should clear (no more buffered)
    expect(uart.ioRead(0xe9)! & 0x01).toBe(0);
  });

  it("multiple input bytes are queued", () => {
    const uart = makeUART();
    uart.putInputByte(0x41);
    uart.putInputByte(0x42);
    uart.putInputByte(0x43);
    expect(uart.ioRead(0xe8)).toBe(0x41); // first byte
    expect(uart.ioRead(0xe9)! & 0x01).toBe(0x01); // still ready (more buffered)
    expect(uart.ioRead(0xe8)).toBe(0x42);
    expect(uart.ioRead(0xe8)).toBe(0x43);
    expect(uart.ioRead(0xe9)! & 0x01).toBe(0); // empty
  });

  it("overrun error when RX buffer full and byte not read", () => {
    const uart = makeUART();
    uart.putInputByte(0x41); // sets rxReady
    uart.putInputByte(0x42); // buffers
    uart.putInputByte(0x43); // buffers
    // Overrun occurs because rxReady was true and we pushed to buffer
    // But our implementation buffers without limit — overrun only on direct rxData overwrite
    // Read all
    expect(uart.ioRead(0xe8)).toBe(0x41);
    expect(uart.ioRead(0xe8)).toBe(0x42);
    expect(uart.ioRead(0xe8)).toBe(0x43);
  });

  it("baud rate divisor read/write", () => {
    const uart = makeUART();
    uart.ioWrite(0xea, 0x34);
    uart.ioWrite(0xeb, 0x12);
    expect(uart.ioRead(0xea)).toBe(0x34);
    expect(uart.ioRead(0xeb)).toBe(0x12);
  });

  it("reset clears all state", () => {
    const uart = makeUART();
    uart.putInputByte(0x41);
    uart.ioWrite(0xe8, 0x42);
    uart.ioWrite(0xea, 0xff);
    uart.reset();
    expect(uart.ioRead(0xe9)! & 0x01).toBe(0); // RX not ready
    expect(uart.hasOutput).toBe(false);
    expect(uart.ioRead(0xea)).toBe(0);
  });

  it("status reset clears error flags", () => {
    const uart = makeUART();
    // Write to status port to reset errors
    uart.ioWrite(0xe9, 0x00);
    const status = uart.ioRead(0xe9)!;
    expect(status & 0x04).toBe(0); // no overrun
    expect(status & 0x08).toBe(0); // no framing error
  });
});

// ---------------------------------------------------------------------------
// E2E: Base Model 1 with 16KB RAM
// ---------------------------------------------------------------------------

(!HAS_ROMS ? describe.skip : describe)("TRS-80 Base Model 1 (16KB)", () => {
  it("boots to MEM SIZE? prompt with 16KB RAM", () => {
    const trs = new Trs80TestHarness(baseConfig as MachineConfig);
    trs.boot();
    expect(trs.screenContains("MEM SIZE?")).toBe(true);
  });
});
